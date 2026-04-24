from fastapi import APIRouter, Query

from services.news_service import news_service

router = APIRouter(prefix="/api/news", tags=["news"])


@router.get("/")
async def get_news(limit: int = Query(20, le=50)):
    articles = await news_service.get_financial_news(limit=limit)
    return [a.model_dump() for a in articles]


@router.get("/asset/{symbol}")
async def get_asset_news(symbol: str, limit: int = Query(10, le=20)):
    articles = await news_service.get_asset_news(symbol.upper(), limit=limit)
    return [a.model_dump() for a in articles]
