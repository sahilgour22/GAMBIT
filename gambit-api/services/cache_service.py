import json
import logging
import os
from typing import Any, Optional

import redis.asyncio as aioredis

logger = logging.getLogger(__name__)

CACHE_TTL = {
    "crypto_list": 30,
    "crypto_detail": 60,
    "stock_quote": 60,
    "stock_history": 300,
    "news": 300,
    "fear_greed": 3600,
    "ai_analysis": 600,
    "trending": 180,
    "global_stats": 120,
    "search": 120,
    "technicals": 120,
}


class CacheService:
    def __init__(self, redis_url: str):
        self.redis_url = redis_url
        self._client: Optional[aioredis.Redis] = None

    async def connect(self):
        try:
            self._client = aioredis.from_url(self.redis_url, decode_responses=True)
            await self._client.ping()
            logger.info("Redis connected")
        except Exception as e:
            logger.warning(f"Redis unavailable, running without cache: {e}")
            self._client = None

    async def disconnect(self):
        if self._client:
            await self._client.aclose()

    async def get(self, key: str) -> Optional[Any]:
        if not self._client:
            return None
        try:
            data = await self._client.get(key)
            return json.loads(data) if data else None
        except Exception as e:
            logger.warning(f"Cache get error for {key}: {e}")
            return None

    async def set(self, key: str, value: Any, ttl_key: str = "global_stats"):
        if not self._client:
            return
        try:
            ttl = CACHE_TTL.get(ttl_key, 120)
            await self._client.setex(key, ttl, json.dumps(value))
        except Exception as e:
            logger.warning(f"Cache set error for {key}: {e}")

    async def delete(self, key: str):
        if not self._client:
            return
        try:
            await self._client.delete(key)
        except Exception as e:
            logger.warning(f"Cache delete error for {key}: {e}")

    async def exists(self, key: str) -> bool:
        if not self._client:
            return False
        try:
            return bool(await self._client.exists(key))
        except Exception:
            return False


cache_service = CacheService(os.getenv("REDIS_URL", "redis://localhost:6379"))
