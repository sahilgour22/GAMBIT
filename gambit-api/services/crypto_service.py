import asyncio
import logging
import os
from typing import Optional

import httpx

from models.asset import (
    OHLCV,
    CryptoAsset,
    CryptoDetailAsset,
    FearGreedData,
    GlobalStats,
    TrendingAsset,
)
from services.cache_service import cache_service

logger = logging.getLogger(__name__)

COINGECKO_BASE = "https://api.coingecko.com/api/v3"
CMC_BASE = "https://pro-api.coinmarketcap.com/v1"
FEAR_GREED_BASE = "https://api.alternative.me"


class CryptoService:
    def __init__(self):
        self._client: Optional[httpx.AsyncClient] = None
        self._cg_key = os.getenv("COINGECKO_DEMO_KEY", "")
        self._cmc_key = os.getenv("COINMARKETCAP_API_KEY", "")

    @property
    def client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            headers = {"Accept": "application/json"}
            if self._cg_key:
                headers["x-cg-demo-api-key"] = self._cg_key
            self._client = httpx.AsyncClient(timeout=20.0, headers=headers)
        return self._client

    async def close(self):
        if self._client and not self._client.is_closed:
            await self._client.aclose()

    async def _get_with_retry(self, url: str, params: dict, max_retries: int = 2) -> Optional[dict | list]:
        """GET with backoff for CoinGecko 429. Max 2 retries to keep latency low."""
        for attempt in range(max_retries):
            try:
                resp = await self.client.get(url, params=params)
                if resp.status_code == 200:
                    return resp.json()
                if resp.status_code == 429:
                    wait = (attempt + 1) * 2  # 2s, 4s — fast enough to not block UI
                    logger.warning(f"CoinGecko 429. Waiting {wait}s (attempt {attempt+1})")
                    await asyncio.sleep(wait)
                    continue
                logger.warning(f"CoinGecko {url} → {resp.status_code}")
                return None
            except Exception as e:
                logger.warning(f"CoinGecko request error ({attempt+1}/{max_retries}): {e}")
                if attempt < max_retries - 1:
                    await asyncio.sleep(1)
        return None

    async def get_top_crypto(self, limit: int = 100) -> list[CryptoAsset]:
        cache_key = f"crypto_list_{limit}"
        cached = await cache_service.get(cache_key)
        if cached:
            return [CryptoAsset(**item) for item in cached]

        data = await self._get_with_retry(
            f"{COINGECKO_BASE}/coins/markets",
            {
                "vs_currency": "usd",
                "order": "market_cap_desc",
                "per_page": min(limit, 250),
                "page": 1,
                "sparkline": "true",
                "price_change_percentage": "24h,7d",
            },
        )

        if not data or not isinstance(data, list):
            logger.warning("CoinGecko markets returned no data — trying CoinMarketCap fallback")
            return await self._get_top_crypto_cmc(limit)

        assets = []
        for item in data:
            sparkline: list[float] = []
            if item.get("sparkline_in_7d") and isinstance(item["sparkline_in_7d"].get("price"), list):
                sparkline = item["sparkline_in_7d"]["price"]
            assets.append(CryptoAsset(
                id=item.get("id", ""),
                symbol=(item.get("symbol") or "").upper(),
                name=item.get("name", ""),
                image=item.get("image"),
                current_price=float(item.get("current_price") or 0.0),
                market_cap=float(item.get("market_cap") or 0.0),
                market_cap_rank=item.get("market_cap_rank"),
                price_change_24h=float(item.get("price_change_24h") or 0.0),
                price_change_percentage_24h=float(item.get("price_change_percentage_24h") or 0.0),
                price_change_percentage_7d=item.get("price_change_percentage_7d_in_currency"),
                total_volume=float(item.get("total_volume") or 0.0),
                high_24h=float(item.get("high_24h") or 0.0),
                low_24h=float(item.get("low_24h") or 0.0),
                circulating_supply=item.get("circulating_supply"),
                total_supply=item.get("total_supply"),
                sparkline_7d=sparkline,
            ))
        await cache_service.set(cache_key, [a.model_dump() for a in assets], "crypto_list")
        return assets

    async def _get_top_crypto_cmc(self, limit: int = 100) -> list[CryptoAsset]:
        """CoinMarketCap fallback for when CoinGecko is rate-limited."""
        if not self._cmc_key:
            return []
        try:
            resp = await self.client.get(
                f"{CMC_BASE}/cryptocurrency/listings/latest",
                params={"limit": min(limit, 200), "convert": "USD"},
                headers={"X-CMC_PRO_API_KEY": self._cmc_key, "Accept": "application/json"},
            )
            if resp.status_code != 200:
                logger.warning(f"CMC listings returned {resp.status_code}")
                return []
            data = resp.json().get("data", [])
            assets = []
            for item in data:
                q = (item.get("quote") or {}).get("USD", {})
                price = float(q.get("price") or 0.0)
                pct_24h = float(q.get("percent_change_24h") or 0.0)
                price_change_24h = price * pct_24h / 100
                assets.append(CryptoAsset(
                    id=item.get("slug", item.get("symbol", "").lower()),
                    symbol=(item.get("symbol") or "").upper(),
                    name=item.get("name", ""),
                    image=None,
                    current_price=price,
                    market_cap=float(q.get("market_cap") or 0.0),
                    market_cap_rank=item.get("cmc_rank"),
                    price_change_24h=price_change_24h,
                    price_change_percentage_24h=pct_24h,
                    price_change_percentage_7d=q.get("percent_change_7d"),
                    total_volume=float(q.get("volume_24h") or 0.0),
                    high_24h=0.0,
                    low_24h=0.0,
                    circulating_supply=item.get("circulating_supply"),
                    total_supply=item.get("total_supply"),
                    sparkline_7d=[],
                ))
            logger.info(f"CMC fallback returned {len(assets)} assets")
            cache_key = f"crypto_list_{limit}"
            if assets:
                await cache_service.set(cache_key, [a.model_dump() for a in assets], "crypto_list")
            return assets
        except Exception as e:
            logger.warning(f"CMC fallback error: {e}")
            return []

    async def _get_global_stats_cmc(self) -> Optional[GlobalStats]:
        """CoinMarketCap fallback for global stats."""
        if not self._cmc_key:
            return None
        try:
            resp = await self.client.get(
                f"{CMC_BASE}/global-metrics/quotes/latest",
                params={"convert": "USD"},
                headers={"X-CMC_PRO_API_KEY": self._cmc_key, "Accept": "application/json"},
            )
            if resp.status_code != 200:
                return None
            d = resp.json().get("data", {})
            q = (d.get("quote") or {}).get("USD", {})
            return GlobalStats(
                total_market_cap_usd=float(q.get("total_market_cap") or 0.0),
                total_volume_24h_usd=float(q.get("total_volume_24h") or 0.0),
                btc_dominance=float(d.get("btc_dominance") or 0.0),
                eth_dominance=float(d.get("eth_dominance") or 0.0),
                market_cap_change_24h=float(q.get("total_market_cap_yesterday_percentage_change") or 0.0),
                active_cryptocurrencies=int(d.get("active_cryptocurrencies") or 0),
                markets=int(d.get("active_market_pairs") or 0),
            )
        except Exception as e:
            logger.warning(f"CMC global stats error: {e}")
            return None

    async def get_crypto_detail(self, coin_id: str) -> Optional[CryptoDetailAsset]:
        cache_key = f"crypto_detail_{coin_id}"
        cached = await cache_service.get(cache_key)
        if cached:
            return CryptoDetailAsset(**cached)

        data = await self._get_with_retry(
            f"{COINGECKO_BASE}/coins/{coin_id}",
            {
                "localization": "false",
                "tickers": "false",
                "market_data": "true",
                "community_data": "true",
                "developer_data": "true",
            },
        )

        if not data or not isinstance(data, dict):
            return None

        md = data.get("market_data", {})
        asset = CryptoDetailAsset(
            id=data["id"],
            symbol=(data.get("symbol") or "").upper(),
            name=data.get("name", ""),
            image=data.get("image", {}).get("large"),
            current_price=float(md.get("current_price", {}).get("usd") or 0.0),
            market_cap=float(md.get("market_cap", {}).get("usd") or 0.0),
            market_cap_rank=data.get("market_cap_rank"),
            price_change_24h=float(md.get("price_change_24h") or 0.0),
            price_change_percentage_24h=float(md.get("price_change_percentage_24h") or 0.0),
            price_change_percentage_7d=md.get("price_change_percentage_7d"),
            total_volume=float(md.get("total_volume", {}).get("usd") or 0.0),
            high_24h=float(md.get("high_24h", {}).get("usd") or 0.0),
            low_24h=float(md.get("low_24h", {}).get("usd") or 0.0),
            circulating_supply=md.get("circulating_supply"),
            total_supply=md.get("total_supply"),
            description=(data.get("description") or {}).get("en", ""),
            homepage=next(iter((data.get("links") or {}).get("homepage") or []), None),
            github=next(iter(((data.get("links") or {}).get("repos_url") or {}).get("github") or []), None),
            reddit=(data.get("links") or {}).get("subreddit_url"),
            twitter=(data.get("links") or {}).get("twitter_screen_name"),
            genesis_date=data.get("genesis_date"),
            sentiment_votes_up=data.get("sentiment_votes_up_percentage"),
            sentiment_votes_down=data.get("sentiment_votes_down_percentage"),
            developer_score=data.get("developer_score"),
            community_score=data.get("community_score"),
            liquidity_score=data.get("liquidity_score"),
            public_interest_score=data.get("public_interest_score"),
            categories=data.get("categories") or [],
            ath=(md.get("ath") or {}).get("usd"),
            ath_change_percentage=(md.get("ath_change_percentage") or {}).get("usd"),
            atl=(md.get("atl") or {}).get("usd"),
            atl_change_percentage=(md.get("atl_change_percentage") or {}).get("usd"),
        )
        await cache_service.set(cache_key, asset.model_dump(), "crypto_detail")
        return asset

    async def get_global_stats(self) -> Optional[GlobalStats]:
        cache_key = "global_stats"
        cached = await cache_service.get(cache_key)
        if cached:
            return GlobalStats(**cached)

        data = await self._get_with_retry(f"{COINGECKO_BASE}/global", {})
        if not data or not isinstance(data, dict):
            logger.warning("CoinGecko global stats failed — trying CMC fallback")
            return await self._get_global_stats_cmc()

        d = data.get("data", {})
        stats = GlobalStats(
            total_market_cap_usd=float((d.get("total_market_cap") or {}).get("usd") or 0.0),
            total_volume_24h_usd=float((d.get("total_volume") or {}).get("usd") or 0.0),
            btc_dominance=float((d.get("market_cap_percentage") or {}).get("btc") or 0.0),
            eth_dominance=float((d.get("market_cap_percentage") or {}).get("eth") or 0.0),
            market_cap_change_24h=float(d.get("market_cap_change_percentage_24h_usd") or 0.0),
            active_cryptocurrencies=int(d.get("active_cryptocurrencies") or 0),
            markets=int(d.get("markets") or 0),
        )
        await cache_service.set(cache_key, stats.model_dump(), "global_stats")
        return stats

    async def get_trending(self) -> list[TrendingAsset]:
        cache_key = "trending_crypto"
        cached = await cache_service.get(cache_key)
        if cached:
            return [TrendingAsset(**item) for item in cached]

        data = await self._get_with_retry(f"{COINGECKO_BASE}/search/trending", {})
        if not data or not isinstance(data, dict):
            return []

        assets = []
        for idx, item in enumerate((data.get("coins") or [])[:10]):
            coin = item.get("item") or {}
            coin_data = coin.get("data") or {}
            fg = coin_data.get("price_change_percentage_24h") or {}
            assets.append(TrendingAsset(
                id=coin.get("id", ""),
                symbol=(coin.get("symbol") or "").upper(),
                name=coin.get("name", ""),
                image=coin.get("large"),
                market_cap_rank=coin.get("market_cap_rank"),
                price_btc=coin.get("price_btc"),
                current_price=coin_data.get("price"),
                price_change_24h=fg.get("usd") if isinstance(fg, dict) else None,
                sparkline=None,
                rank=idx + 1,
            ))
        await cache_service.set(cache_key, [a.model_dump() for a in assets], "trending")
        return assets

    async def get_crypto_history(self, coin_id: str, days: int = 30) -> list[OHLCV]:
        cache_key = f"crypto_history_{coin_id}_{days}"
        cached = await cache_service.get(cache_key)
        if cached:
            return [OHLCV(**item) for item in cached]

        raw = await self._get_with_retry(
            f"{COINGECKO_BASE}/coins/{coin_id}/ohlc",
            {"vs_currency": "usd", "days": str(days)},
        )
        if not raw or not isinstance(raw, list):
            return []

        ohlcv = [
            OHLCV(time=int(row[0] / 1000), open=float(row[1]), high=float(row[2]),
                  low=float(row[3]), close=float(row[4]), volume=0.0)
            for row in raw if len(row) >= 5
        ]
        await cache_service.set(cache_key, [o.model_dump() for o in ohlcv], "stock_history")
        return ohlcv

    async def get_fear_greed(self) -> Optional[FearGreedData]:
        cache_key = "fear_greed"
        cached = await cache_service.get(cache_key)
        if cached:
            return FearGreedData(**cached)

        try:
            resp = await self.client.get(f"{FEAR_GREED_BASE}/fng/", params={"limit": 30})
            if resp.status_code != 200:
                return FearGreedData(value=50, value_classification="Neutral", timestamp="", history=[])
            data = resp.json()
            current = data["data"][0]
            history = [
                {"value": int(d["value"]), "classification": d["value_classification"], "timestamp": d["timestamp"]}
                for d in data["data"]
            ]
            fg = FearGreedData(
                value=int(current["value"]),
                value_classification=current["value_classification"],
                timestamp=current["timestamp"],
                history=history,
            )
            await cache_service.set(cache_key, fg.model_dump(), "fear_greed")
            return fg
        except Exception as e:
            logger.warning(f"Fear/Greed error: {e}")
            return FearGreedData(value=50, value_classification="Neutral", timestamp="", history=[])

    async def search_crypto(self, query: str) -> list[dict]:
        try:
            resp = await self.client.get(f"{COINGECKO_BASE}/search", params={"query": query})
            if resp.status_code != 200:
                return []
            data = resp.json()
            return [
                {
                    "id": coin["id"],
                    "symbol": (coin.get("symbol") or "").upper(),
                    "name": coin.get("name", ""),
                    "image": coin.get("large") or coin.get("thumb"),
                    "market_cap_rank": coin.get("market_cap_rank"),
                    "asset_type": "crypto",
                    "current_price": None,
                    "price_change_percentage_24h": None,
                }
                for coin in (data.get("coins") or [])[:10]
            ]
        except Exception as e:
            logger.warning(f"Crypto search error: {e}")
            return []


crypto_service = CryptoService()
