import asyncio
import logging

from fastapi import APIRouter, HTTPException, Query

from services.crypto_service import crypto_service
from services.indicators_service import generate_signal
from services.stock_service import stock_service

router = APIRouter(prefix="/api/asset", tags=["asset"])
logger = logging.getLogger(__name__)


async def _t(coro, seconds: float, default=None):
    """Wrap coro with a hard timeout; return default instead of raising."""
    try:
        return await asyncio.wait_for(coro, timeout=seconds)
    except (asyncio.TimeoutError, Exception) as e:
        logger.warning(f"Asset fetch timed out or failed: {e}")
        return default


@router.get("/{symbol}")
async def get_asset(symbol: str, asset_type: str = Query("auto")):
    coin_id = symbol.lower()  # "ethereum", "bitcoin", etc. — CoinGecko slug

    if asset_type == "crypto" or asset_type == "auto":
        # Fetch detail and 30-day history in parallel — halves load time
        detail, history = await asyncio.gather(
            _t(crypto_service.get_crypto_detail(coin_id), 12),
            _t(crypto_service.get_crypto_history(coin_id, days=30), 12, default=[]),
        )
        if detail:
            prices = [c.close for c in (history or [])]
            technicals = generate_signal(prices) if len(prices) >= 14 else None
            return {
                "asset": detail.model_dump(),
                "history": [h.model_dump() for h in (history or [])],
                "technicals": technicals.model_dump() if technicals else None,
                "asset_type": "crypto",
            }

    if asset_type == "stock" or asset_type == "auto":
        sym = symbol.upper()
        quote = await _t(stock_service.get_stock_quote(sym), 10)
        if quote:
            history, fundamentals = await asyncio.gather(
                _t(stock_service.get_stock_history(sym, "1mo"), 15, default=[]),
                _t(stock_service.get_stock_fundamentals(sym), 20),
            )
            prices = [c.close for c in (history or [])]
            technicals = generate_signal(prices) if len(prices) >= 14 else None
            return {
                "asset": quote.model_dump(),
                "history": [h.model_dump() for h in (history or [])],
                "technicals": technicals.model_dump() if technicals else None,
                "fundamentals": fundamentals.model_dump() if fundamentals else None,
                "asset_type": "stock",
            }

    raise HTTPException(status_code=404, detail=f"Asset {symbol} not found")


@router.get("/{symbol}/history")
async def get_asset_history(
    symbol: str,
    period: str = Query("1mo"),
    asset_type: str = Query("auto"),
    days: int = Query(30),
):
    if asset_type == "crypto" or asset_type == "auto":
        history = await _t(crypto_service.get_crypto_history(symbol.lower(), days=days), 12, default=[])
        if history:
            return [h.model_dump() for h in history]

    history = await _t(stock_service.get_stock_history(symbol.upper(), period=period), 15, default=[])
    return [h.model_dump() for h in (history or [])]


@router.get("/{symbol}/technicals")
async def get_technicals(symbol: str, asset_type: str = Query("auto")):
    if asset_type == "crypto" or asset_type == "auto":
        history = await _t(crypto_service.get_crypto_history(symbol.lower(), days=60), 12, default=[])
        if history:
            prices = [c.close for c in history]
            return generate_signal(prices).model_dump()

    history = await _t(stock_service.get_stock_history(symbol.upper(), "3mo"), 15, default=[])
    if history:
        prices = [c.close for c in history]
        return generate_signal(prices).model_dump()

    raise HTTPException(status_code=404, detail=f"No data for {symbol}")
