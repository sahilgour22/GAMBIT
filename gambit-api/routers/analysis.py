import asyncio
import logging

from fastapi import APIRouter, HTTPException, Query

from services.ai_service import ai_service
from services.crypto_service import crypto_service
from services.indicators_service import generate_signal
from services.news_service import news_service
from services.stock_service import stock_service

router = APIRouter(prefix="/api/analysis", tags=["analysis"])
logger = logging.getLogger(__name__)

# In-process cache: ticker → CoinGecko slug (e.g. "eth" → "ethereum")
_SYMBOL_ID_CACHE: dict[str, str] = {
    "btc": "bitcoin", "eth": "ethereum", "sol": "solana", "bnb": "binancecoin",
    "xrp": "ripple", "ada": "cardano", "doge": "dogecoin", "avax": "avalanche-2",
    "dot": "polkadot", "matic": "matic-network", "link": "chainlink",
    "uni": "uniswap", "ltc": "litecoin", "atom": "cosmos", "near": "near",
}


async def _resolve_crypto_id(raw: str) -> str:
    """Converts ticker symbols like 'ETH' to CoinGecko slugs like 'ethereum'."""
    if len(raw) > 6 or "-" in raw:
        return raw  # Already looks like a slug
    if raw in _SYMBOL_ID_CACHE:
        return _SYMBOL_ID_CACHE[raw]
    try:
        results = await crypto_service.search_crypto(raw)
        if results:
            slug = results[0]["id"]
            _SYMBOL_ID_CACHE[raw] = slug
            return slug
    except Exception:
        pass
    return raw


@router.post("/market")
async def get_market_analysis():
    global_stats, fear_greed, top_crypto, news = await asyncio.gather(
        crypto_service.get_global_stats(),
        crypto_service.get_fear_greed(),
        crypto_service.get_top_crypto(limit=10),
        news_service.get_financial_news(limit=5),
        return_exceptions=True,
    )

    top_movers = []
    if not isinstance(top_crypto, Exception) and top_crypto:
        sorted_by_change = sorted(top_crypto, key=lambda x: abs(x.price_change_percentage_24h), reverse=True)
        top_movers = [{"symbol": a.symbol, "price_change_percentage_24h": a.price_change_percentage_24h} for a in sorted_by_change[:5]]

    headlines = []
    if not isinstance(news, Exception) and news:
        headlines = [a.title for a in news[:5]]

    analysis = await ai_service.get_market_analysis(
        global_stats=global_stats.model_dump() if global_stats and not isinstance(global_stats, Exception) else None,
        top_movers=top_movers,
        fear_greed=fear_greed.model_dump() if fear_greed and not isinstance(fear_greed, Exception) else None,
        top_headlines=headlines,
    )
    if not analysis:
        raise HTTPException(status_code=500, detail="Failed to generate market analysis")
    return analysis.model_dump()


@router.post("/asset/{symbol}")
async def get_asset_analysis(symbol: str, asset_type: str = Query("auto")):
    # Keep original for display; resolve CoinGecko slug separately
    display_symbol = symbol.upper()

    name = display_symbol
    current_price = 0.0
    ohlcv = []
    fundamentals_dict = None

    if asset_type in ("crypto", "auto"):
        # Resolve "ETH" → "ethereum", "BTC" → "bitcoin", etc.
        coin_id = await _resolve_crypto_id(symbol.lower())
        logger.info(f"Resolved crypto ID: {symbol!r} → {coin_id!r}")

        # Fetch detail and history in parallel
        detail, ohlcv_raw = await asyncio.gather(
            crypto_service.get_crypto_detail(coin_id),
            crypto_service.get_crypto_history(coin_id, days=30),
            return_exceptions=True,
        )
        detail = detail if not isinstance(detail, Exception) else None
        ohlcv = ohlcv_raw if not isinstance(ohlcv_raw, Exception) else []

        if detail:
            name = detail.name
            current_price = detail.current_price

    if asset_type == "stock" or (asset_type == "auto" and not ohlcv):
        quote = await stock_service.get_stock_quote(display_symbol)
        if quote:
            name = quote.name
            current_price = quote.current_price
            ohlcv = await stock_service.get_stock_history(display_symbol, "1mo")
            fund = await stock_service.get_stock_fundamentals(display_symbol)
            if fund:
                fundamentals_dict = fund.model_dump()

    if not ohlcv:
        raise HTTPException(status_code=404, detail=f"No data for {symbol}")

    prices = [c.close for c in ohlcv]
    technicals = generate_signal(prices) if len(prices) >= 14 else None
    news = await news_service.get_asset_news(display_symbol, limit=5)
    headlines = [a.title for a in news]

    analysis = await ai_service.get_asset_analysis(
        symbol=display_symbol,
        name=name,
        current_price=current_price,
        ohlcv=ohlcv,
        technicals=technicals,
        news_headlines=headlines,
        fundamentals=fundamentals_dict,
    )
    if not analysis:
        raise HTTPException(status_code=500, detail="Failed to generate asset analysis")
    return analysis.model_dump()
