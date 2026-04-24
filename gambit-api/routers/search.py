import asyncio

from fastapi import APIRouter, Query

from services.crypto_service import crypto_service
from services.stock_service import stock_service

router = APIRouter(prefix="/api/search", tags=["search"])


@router.get("/")
async def search(q: str = Query(..., min_length=1)):
    if len(q) < 1:
        return []

    crypto_results, stock_results = await asyncio.gather(
        crypto_service.search_crypto(q),
        stock_service.search_stocks(q),
        return_exceptions=True,
    )

    results = []
    if not isinstance(crypto_results, Exception):
        results.extend(crypto_results)
    if not isinstance(stock_results, Exception):
        results.extend(stock_results)

    return results[:15]
