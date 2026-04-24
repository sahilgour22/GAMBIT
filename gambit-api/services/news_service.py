import hashlib
import logging
import os
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from typing import Optional

import httpx

from models.news import NewsArticle
from services.cache_service import cache_service

logger = logging.getLogger(__name__)

NEWS_API_BASE = "https://newsapi.org/v2"

# Free crypto news RSS feeds — no API key required
RSS_FEEDS = [
    ("CoinTelegraph", "cointelegraph.com", "https://cointelegraph.com/rss"),
    ("Decrypt", "decrypt.co", "https://decrypt.co/feed"),
    ("CryptoSlate", "cryptoslate.com", "https://cryptoslate.com/feed/"),
    ("Bitcoin Magazine", "bitcoinmagazine.com", "https://bitcoinmagazine.com/.rss/full/"),
]

FINANCE_RSS_FEEDS = [
    ("Yahoo Finance", "finance.yahoo.com", "https://finance.yahoo.com/rss/topstories"),
    ("MarketWatch", "marketwatch.com", "https://feeds.content.dowjones.io/public/rss/mw_realtimeheadlines"),
]


class NewsService:
    def __init__(self):
        self._client: Optional[httpx.AsyncClient] = None
        self.news_api_key = os.getenv("NEWS_API_KEY", "")

    @property
    def client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(timeout=12.0, follow_redirects=True)
        return self._client

    async def close(self):
        if self._client and not self._client.is_closed:
            await self._client.aclose()

    def _make_id(self, url: str) -> str:
        return hashlib.md5(url.encode()).hexdigest()[:12]

    def _extract_domain(self, url: str) -> str:
        try:
            from urllib.parse import urlparse
            return urlparse(url).netloc.replace("www.", "")
        except Exception:
            return ""

    def _parse_rss_date(self, date_str: str) -> str:
        try:
            dt = parsedate_to_datetime(date_str)
            return dt.isoformat()
        except Exception:
            return datetime.now(timezone.utc).isoformat()

    async def _fetch_rss(self, source: str, domain: str, url: str, category: str = "crypto") -> list[NewsArticle]:
        try:
            resp = await self.client.get(url)
            if resp.status_code != 200:
                return []
            root = ET.fromstring(resp.text)
            channel = root.find("channel")
            items = channel.findall("item") if channel is not None else root.findall(".//item")
            articles = []
            for item in items[:6]:
                title = (item.findtext("title") or "").strip()
                link = (item.findtext("link") or "").strip()
                desc = (item.findtext("description") or "").strip()[:300]
                pub = (item.findtext("pubDate") or "").strip()
                if not title or not link:
                    continue
                articles.append(NewsArticle(
                    id=self._make_id(link),
                    title=title,
                    description=desc or None,
                    url=link,
                    source=source,
                    source_domain=domain,
                    published_at=self._parse_rss_date(pub),
                    sentiment="neutral",
                    sentiment_score=50.0,
                    category=category,
                    mentioned_assets=self._extract_assets(title + " " + desc),
                ))
            return articles
        except Exception as e:
            logger.warning(f"RSS fetch failed for {source}: {e}")
            return []

    async def get_financial_news(self, limit: int = 20) -> list[NewsArticle]:
        cache_key = f"financial_news_{limit}"
        cached = await cache_service.get(cache_key)
        if cached:
            return [NewsArticle(**item) for item in cached]

        import asyncio
        articles: list[NewsArticle] = []

        # NewsAPI (if key is set)
        if self.news_api_key and len(self.news_api_key) >= 30:
            try:
                resp = await self.client.get(
                    f"{NEWS_API_BASE}/everything",
                    params={
                        "q": "stocks OR crypto OR bitcoin OR finance OR market",
                        "language": "en",
                        "sortBy": "publishedAt",
                        "pageSize": min(limit, 20),
                        "apiKey": self.news_api_key,
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    for art in data.get("articles", []):
                        if not art.get("title") or art["title"] == "[Removed]":
                            continue
                        domain = self._extract_domain(art.get("url", ""))
                        articles.append(NewsArticle(
                            id=self._make_id(art.get("url", art["title"])),
                            title=art["title"],
                            description=art.get("description"),
                            url=art.get("url", ""),
                            source=art.get("source", {}).get("name", "Unknown"),
                            source_domain=domain,
                            published_at=art.get("publishedAt", datetime.now(timezone.utc).isoformat()),
                            sentiment="neutral",
                            sentiment_score=50.0,
                            category="finance",
                            mentioned_assets=self._extract_assets(
                                art.get("title", "") + " " + (art.get("description") or "")
                            ),
                        ))
                else:
                    logger.warning(f"NewsAPI returned {resp.status_code}: {resp.text[:200]}")
            except Exception as e:
                logger.warning(f"NewsAPI error: {e}")

        # RSS feeds (always free, always available)
        all_feeds = RSS_FEEDS + FINANCE_RSS_FEEDS
        rss_tasks = [self._fetch_rss(n, d, u, "crypto" if i < len(RSS_FEEDS) else "finance")
                     for i, (n, d, u) in enumerate(all_feeds)]
        rss_results = await asyncio.gather(*rss_tasks, return_exceptions=True)
        for result in rss_results:
            if isinstance(result, list):
                articles.extend(result)

        # Deduplicate by id
        seen: set[str] = set()
        unique: list[NewsArticle] = []
        for a in articles:
            if a.id not in seen:
                seen.add(a.id)
                unique.append(a)

        # Sort by date descending
        unique.sort(key=lambda a: a.published_at, reverse=True)

        if not unique:
            unique = self._get_fallback_news()

        await cache_service.set(cache_key, [a.model_dump() for a in unique[:limit]], "news")
        return unique[:limit]

    async def get_asset_news(self, symbol: str, limit: int = 10) -> list[NewsArticle]:
        cache_key = f"asset_news_{symbol}_{limit}"
        cached = await cache_service.get(cache_key)
        if cached:
            return [NewsArticle(**item) for item in cached]

        articles: list[NewsArticle] = []

        if self.news_api_key and len(self.news_api_key) >= 30:
            try:
                resp = await self.client.get(
                    f"{NEWS_API_BASE}/everything",
                    params={
                        "q": symbol,
                        "language": "en",
                        "sortBy": "publishedAt",
                        "pageSize": limit,
                        "apiKey": self.news_api_key,
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    for art in data.get("articles", [])[:limit]:
                        if not art.get("title") or art["title"] == "[Removed]":
                            continue
                        domain = self._extract_domain(art.get("url", ""))
                        articles.append(NewsArticle(
                            id=self._make_id(art.get("url", art["title"])),
                            title=art["title"],
                            description=art.get("description"),
                            url=art.get("url", ""),
                            source=art.get("source", {}).get("name", "Unknown"),
                            source_domain=domain,
                            published_at=art.get("publishedAt", datetime.now(timezone.utc).isoformat()),
                            sentiment="neutral",
                            sentiment_score=50.0,
                            category="asset",
                            mentioned_assets=[symbol],
                        ))
            except Exception as e:
                logger.warning(f"Asset news error for {symbol}: {e}")

        if not articles:
            articles = (await self.get_financial_news(limit=20))[:limit]

        await cache_service.set(cache_key, [a.model_dump() for a in articles], "news")
        return articles

    def _extract_assets(self, text: str) -> list[str]:
        known = ["BTC", "ETH", "BNB", "SOL", "XRP", "ADA", "DOGE", "AVAX", "DOT",
                 "AAPL", "MSFT", "GOOGL", "AMZN", "TSLA", "NVDA", "META", "JPM"]
        text_upper = text.upper()
        return [a for a in known if a in text_upper][:5]

    def _get_fallback_news(self) -> list[NewsArticle]:
        now = datetime.now(timezone.utc).isoformat()
        return [
            NewsArticle(
                id="fallback_1",
                title="Global Markets Mixed as Investors Await Key Economic Data",
                description="Markets are showing mixed signals with tech stocks outperforming energy.",
                url="https://finance.yahoo.com",
                source="Yahoo Finance",
                source_domain="finance.yahoo.com",
                published_at=now,
                sentiment="neutral",
                sentiment_score=50.0,
                category="finance",
            ),
            NewsArticle(
                id="fallback_2",
                title="Bitcoin Consolidates Near Key Support as Volume Remains Steady",
                description="Bitcoin is consolidating near critical support levels as traders await direction.",
                url="https://cointelegraph.com",
                source="CoinTelegraph",
                source_domain="cointelegraph.com",
                published_at=now,
                sentiment="neutral",
                sentiment_score=52.0,
                category="crypto",
                mentioned_assets=["BTC"],
            ),
            NewsArticle(
                id="fallback_3",
                title="Ethereum Network Activity Increases Amid DeFi Growth",
                description="On-chain activity on Ethereum is rising as DeFi protocols see renewed interest.",
                url="https://decrypt.co",
                source="Decrypt",
                source_domain="decrypt.co",
                published_at=now,
                sentiment="bullish",
                sentiment_score=65.0,
                category="crypto",
                mentioned_assets=["ETH"],
            ),
        ]


news_service = NewsService()
