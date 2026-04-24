import asyncio
import logging

from fastapi import APIRouter, Query

from services.crypto_service import crypto_service
from services.stock_service import stock_service

router = APIRouter(prefix="/api/market", tags=["market"])
logger = logging.getLogger(__name__)


@router.get("/overview")
async def get_market_overview():
    """
    Returns crypto data immediately; stocks fetched in parallel with a hard 12s timeout
    so a slow yfinance call never blocks the whole page.
    """
    # Crypto calls are fast (<3s). Stock calls are slow (up to 12s).
    # Use gather with return_exceptions so either can fail independently.
    results = await asyncio.gather(
        _with_timeout(crypto_service.get_global_stats(), 8),
        _with_timeout(crypto_service.get_fear_greed(), 8),
        _with_timeout(crypto_service.get_trending(), 8),
        _with_timeout(crypto_service.get_top_crypto(limit=50), 12),
        _with_timeout(stock_service.get_top_stocks("active"), 15),
        return_exceptions=True,
    )

    global_stats, fear_greed, trending, top_crypto, top_stocks = [
        r if not isinstance(r, Exception) else None for r in results
    ]

    return {
        "global_stats": global_stats.model_dump() if global_stats else None,
        "fear_greed": fear_greed.model_dump() if fear_greed else None,
        "trending": [t.model_dump() for t in (trending or [])],
        "top_crypto": [c.model_dump() for c in (top_crypto or [])[:20]],
        "top_stocks": [s.model_dump() for s in (top_stocks or [])[:20]],
    }


async def _with_timeout(coro, seconds: float):
    """Wrap a coroutine with a timeout; returns None on timeout instead of raising."""
    try:
        return await asyncio.wait_for(coro, timeout=seconds)
    except asyncio.TimeoutError:
        logger.warning(f"Timeout after {seconds}s in market overview")
        return None
    except Exception as e:
        logger.warning(f"Error in market overview component: {e}")
        return None


@router.get("/crypto")
async def get_top_crypto(limit: int = Query(100, le=250)):
    assets = await _with_timeout(crypto_service.get_top_crypto(limit=limit), 15) or []
    return [a.model_dump() for a in assets]


@router.get("/stocks")
async def get_top_stocks(category: str = Query("active")):
    assets = await _with_timeout(stock_service.get_top_stocks(category), 20) or []
    return [a.model_dump() for a in assets]


@router.get("/global")
async def get_global_stats():
    stats = await _with_timeout(crypto_service.get_global_stats(), 8)
    return stats.model_dump() if stats else {}


@router.get("/fear-greed")
async def get_fear_greed():
    fg = await _with_timeout(crypto_service.get_fear_greed(), 8)
    return fg.model_dump() if fg else {}


@router.get("/trending")
async def get_trending():
    trending = await _with_timeout(crypto_service.get_trending(), 8) or []
    return [t.model_dump() for t in trending]


@router.get("/heatmap")
async def get_heatmap():
    crypto, stocks = await asyncio.gather(
        _with_timeout(crypto_service.get_top_crypto(limit=100), 15),
        _with_timeout(stock_service.get_top_stocks("active"), 15),
        return_exceptions=True,
    )
    crypto = crypto if isinstance(crypto, list) else []
    stocks = stocks if isinstance(stocks, list) else []
    return {
        "crypto": [
            {
                "id": a.id,
                "symbol": a.symbol,
                "name": a.name,
                "image": a.image,
                "market_cap": a.market_cap,
                "price_change_percentage_24h": a.price_change_percentage_24h,
            }
            for a in crypto
        ],
        "stocks": [
            {
                "id": a.symbol,
                "symbol": a.symbol,
                "name": a.name,
                "market_cap": a.market_cap or 0,
                "price_change_percentage_24h": a.price_change_percentage_24h,
            }
            for a in stocks
        ],
    }
