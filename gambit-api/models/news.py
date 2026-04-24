from pydantic import BaseModel
from typing import Optional


class NewsArticle(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    url: str
    source: str
    source_domain: Optional[str] = None
    published_at: str
    image_url: Optional[str] = None
    sentiment: str = "neutral"
    sentiment_score: float = 50.0
    mentioned_assets: list[str] = []
    category: str = "general"
    is_trending: bool = False
