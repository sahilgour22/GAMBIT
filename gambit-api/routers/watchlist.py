import asyncio

from fastapi import APIRouter, Body

from services.crypto_service import crypto_service
from services.stock_service import stock_service

router = APIRouter(prefix="/api/watchlist", tags=["watchlist"])


@router.post("/prices")
async def get_watchlist_prices(symbols: list[str] = Body(...)):
    results = []
    for symbol in symbols[:50]:
        sym = symbol.upper()
        # Try crypto first
        crypto_list = await crypto_service.get_top_crypto(limit=250)
        match = next((c for c in crypto_list if c.symbol == sym), None)
        if match:
            results.append({
                "symbol": sym,
                "name": match.name,
                "price": match.current_price,
                "change_24h": match.price_change_percentage_24h,
                "image": match.image,
                "asset_type": "crypto",
            })
            continue
        # Try stock
        stock = await stock_service.get_stock_quote(sym)
        if stock:
            results.append({
                "symbol": sym,
                "name": stock.name,
                "price": stock.current_price,
                "change_24h": stock.price_change_percentage_24h,
                "image": None,
                "asset_type": "stock",
            })
    return results
