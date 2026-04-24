"""
StockService — Finnhub (primary) + yfinance (fallback for history/fundamentals)
Finnhub free tier: 60 calls/min, real-time US quotes, no auth issues.
"""
import asyncio
import logging
import os
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Optional

import httpx
import yfinance as yf

from models.asset import OHLCV, StockAsset, StockFundamentals
from services.cache_service import cache_service

logger = logging.getLogger(__name__)

FINNHUB_KEY = os.getenv("FINNHUB_API_KEY", "")
FINNHUB_BASE = "https://finnhub.io/api/v1"

_executor = ThreadPoolExecutor(max_workers=6)

# Static name map — instant lookup, zero network calls
STOCK_NAMES: dict[str, str] = {
    "AAPL": "Apple Inc.", "MSFT": "Microsoft Corp.", "NVDA": "NVIDIA Corp.",
    "GOOGL": "Alphabet Inc.", "AMZN": "Amazon.com Inc.", "META": "Meta Platforms",
    "TSLA": "Tesla Inc.", "BRK-B": "Berkshire Hathaway B", "JPM": "JPMorgan Chase",
    "LLY": "Eli Lilly & Co.", "V": "Visa Inc.", "UNH": "UnitedHealth Group",
    "XOM": "Exxon Mobil", "JNJ": "Johnson & Johnson", "WMT": "Walmart Inc.",
    "MA": "Mastercard Inc.", "PG": "Procter & Gamble", "HD": "Home Depot Inc.",
    "CVX": "Chevron Corp.", "ABBV": "AbbVie Inc.", "MRK": "Merck & Co.",
    "COST": "Costco Wholesale", "AVGO": "Broadcom Inc.", "PEP": "PepsiCo Inc.",
    "AMD": "AMD Inc.", "CRM": "Salesforce Inc.", "ADBE": "Adobe Inc.",
    "NFLX": "Netflix Inc.", "TMO": "Thermo Fisher", "ACN": "Accenture PLC",
    "ORCL": "Oracle Corp.", "WFC": "Wells Fargo", "BAC": "Bank of America",
    "INTC": "Intel Corp.", "DIS": "Walt Disney Co.", "QCOM": "Qualcomm Inc.",
    "SBUX": "Starbucks Corp.", "PYPL": "PayPal Holdings", "UBER": "Uber Technologies",
    "SHOP": "Shopify Inc.", "SPOT": "Spotify Technology", "COIN": "Coinbase Global",
    "PLTR": "Palantir Technologies", "SNOW": "Snowflake Inc.", "ARM": "ARM Holdings",
    "NET": "Cloudflare Inc.", "CRWD": "CrowdStrike Holdings", "MU": "Micron Technology",
    "GS": "Goldman Sachs", "MS": "Morgan Stanley", "C": "Citigroup Inc.",
    "T": "AT&T Inc.", "VZ": "Verizon Communications", "KO": "Coca-Cola Co.",
    "PFE": "Pfizer Inc.", "NKE": "Nike Inc.", "BABA": "Alibaba Group",
}

# Featured stocks shown on home page & dashboard
FEATURED_STOCKS = [
    "AAPL", "MSFT", "NVDA", "GOOGL", "AMZN", "META",
    "TSLA", "JPM", "V", "NFLX", "AMD", "COIN",
    "PLTR", "CRWD", "NET", "SHOP", "UBER", "GS",
    "KO", "PFE",
]

TOP_US_STOCKS = list(STOCK_NAMES.keys())


# ─── Finnhub helpers ──────────────────────────────────────────────────────────

async def _finnhub_quote(client: httpx.AsyncClient, symbol: str) -> Optional[dict]:
    """Fetch real-time quote from Finnhub. Returns None on any error."""
    try:
        r = await client.get(
            f"{FINNHUB_BASE}/quote",
            params={"symbol": symbol, "token": FINNHUB_KEY},
            timeout=6.0,
        )
        if r.status_code != 200:
            return None
        d = r.json()
        price = d.get("c", 0)
        if not price:
            return None
        prev = d.get("pc", price) or price
        change = price - prev
        pct = (change / prev * 100) if prev else 0.0
        return {
            "id": symbol,
            "symbol": symbol,
            "name": STOCK_NAMES.get(symbol, symbol),
            "current_price": round(float(price), 4),
            "price_change_24h": round(float(change), 4),
            "price_change_percentage_24h": round(float(pct), 4),
            "high_24h": float(d.get("h", price)),
            "low_24h": float(d.get("l", price)),
            "volume": float(d.get("v", 0)),
            "market_cap": None,
            "exchange": None,
            "currency": "USD",
            "sparkline_7d": [],
            "asset_type": "stock",
        }
    except Exception as e:
        logger.debug(f"Finnhub quote failed for {symbol}: {e}")
        return None


async def _finnhub_candles(
    client: httpx.AsyncClient, symbol: str, resolution: str, from_ts: int, to_ts: int
) -> list[dict]:
    """Fetch OHLCV candles from Finnhub."""
    try:
        r = await client.get(
            f"{FINNHUB_BASE}/stock/candle",
            params={
                "symbol": symbol,
                "resolution": resolution,
                "from": from_ts,
                "to": to_ts,
                "token": FINNHUB_KEY,
            },
            timeout=10.0,
        )
        if r.status_code != 200:
            return []
        d = r.json()
        if d.get("s") != "ok":
            return []
        timestamps = d.get("t", [])
        opens = d.get("o", [])
        highs = d.get("h", [])
        lows = d.get("l", [])
        closes = d.get("c", [])
        volumes = d.get("v", [])
        result = []
        for i, ts in enumerate(timestamps):
            result.append({
                "time": int(ts),
                "open": float(opens[i]),
                "high": float(highs[i]),
                "low": float(lows[i]),
                "close": float(closes[i]),
                "volume": float(volumes[i]),
            })
        return result
    except Exception as e:
        logger.debug(f"Finnhub candles failed for {symbol}: {e}")
        return []


async def _finnhub_profile(client: httpx.AsyncClient, symbol: str) -> Optional[dict]:
    """Fetch company profile from Finnhub for market cap & exchange info."""
    try:
        r = await client.get(
            f"{FINNHUB_BASE}/stock/profile2",
            params={"symbol": symbol, "token": FINNHUB_KEY},
            timeout=6.0,
        )
        if r.status_code != 200:
            return None
        d = r.json()
        if not d.get("name"):
            return None
        return {
            "name": d.get("name") or STOCK_NAMES.get(symbol, symbol),
            "market_cap": float(d.get("marketCapitalization", 0) or 0) * 1_000_000,
            "exchange": d.get("exchange"),
            "industry": d.get("finnhubIndustry"),
            "website": d.get("weburl"),
            "logo": d.get("logo"),
            "country": d.get("country"),
            "currency": d.get("currency", "USD"),
        }
    except Exception as e:
        logger.debug(f"Finnhub profile failed for {symbol}: {e}")
        return None


async def _finnhub_metrics(client: httpx.AsyncClient, symbol: str) -> Optional[dict]:
    """Fetch fundamental metrics from Finnhub."""
    try:
        r = await client.get(
            f"{FINNHUB_BASE}/stock/metric",
            params={"symbol": symbol, "metric": "all", "token": FINNHUB_KEY},
            timeout=8.0,
        )
        if r.status_code != 200:
            return None
        d = r.json().get("metric", {})
        return d
    except Exception as e:
        logger.debug(f"Finnhub metrics failed for {symbol}: {e}")
        return None


async def _finnhub_recommendation(client: httpx.AsyncClient, symbol: str) -> Optional[str]:
    """Get latest analyst recommendation from Finnhub."""
    try:
        r = await client.get(
            f"{FINNHUB_BASE}/stock/recommendation",
            params={"symbol": symbol, "token": FINNHUB_KEY},
            timeout=6.0,
        )
        if r.status_code != 200 or not r.json():
            return None
        latest = r.json()[0]
        buy = latest.get("buy", 0)
        hold = latest.get("hold", 0)
        sell = latest.get("sell", 0)
        strong_buy = latest.get("strongBuy", 0)
        strong_sell = latest.get("strongSell", 0)
        total = buy + hold + sell + strong_buy + strong_sell
        if total == 0:
            return None
        bull_score = (strong_buy * 2 + buy) / total
        bear_score = (strong_sell * 2 + sell) / total
        if bull_score > 0.5:
            return "strong buy" if strong_buy > buy else "buy"
        elif bear_score > 0.4:
            return "sell"
        return "hold"
    except Exception as e:
        logger.debug(f"Finnhub rec failed for {symbol}: {e}")
        return None


# ─── yfinance fallback helpers ────────────────────────────────────────────────

def _yf_history_sync(symbol: str, period: str) -> list[dict]:
    try:
        ticker = yf.Ticker(symbol)
        interval = "60m" if period in ("1d", "5d") else "1d"
        hist = ticker.history(period=period, interval=interval, auto_adjust=True)
        if hist.empty:
            return []
        result = []
        for idx, row in hist.iterrows():
            result.append({
                "time": int(idx.timestamp()),
                "open": float(row["Open"]),
                "high": float(row["High"]),
                "low": float(row["Low"]),
                "close": float(row["Close"]),
                "volume": float(row["Volume"]),
            })
        return result
    except Exception as e:
        logger.warning(f"yfinance history failed for {symbol}: {e}")
        return []


def _yf_fundamentals_sync(symbol: str) -> Optional[dict]:
    try:
        info = yf.Ticker(symbol).info
        if not info or not info.get("longName"):
            return None
        return {
            "symbol": symbol,
            "name": info.get("longName") or STOCK_NAMES.get(symbol, symbol),
            "sector": info.get("sector"),
            "industry": info.get("industry"),
            "description": info.get("longBusinessSummary"),
            "employees": info.get("fullTimeEmployees"),
            "pe_ratio": info.get("trailingPE"),
            "pb_ratio": info.get("priceToBook"),
            "ps_ratio": info.get("priceToSalesTrailing12Months"),
            "peg_ratio": info.get("pegRatio"),
            "dividend_yield": info.get("dividendYield"),
            "beta": info.get("beta"),
            "eps": info.get("trailingEps"),
            "revenue": info.get("totalRevenue"),
            "gross_profit": info.get("grossProfits"),
            "ebitda": info.get("ebitda"),
            "debt_to_equity": info.get("debtToEquity"),
            "roe": info.get("returnOnEquity"),
            "roa": info.get("returnOnAssets"),
            "current_ratio": info.get("currentRatio"),
            "quick_ratio": info.get("quickRatio"),
            "fifty_two_week_high": info.get("fiftyTwoWeekHigh"),
            "fifty_two_week_low": info.get("fiftyTwoWeekLow"),
            "analyst_target": info.get("targetMeanPrice"),
            "recommendation": info.get("recommendationKey"),
            "website": info.get("website"),
            "country": info.get("country"),
        }
    except Exception as e:
        logger.warning(f"yfinance fundamentals failed for {symbol}: {e}")
        return None


# ─── StockService ─────────────────────────────────────────────────────────────

class StockService:
    def __init__(self):
        self._client: Optional[httpx.AsyncClient] = None

    def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(
                headers={"User-Agent": "GAMBIT/1.0"},
                timeout=10.0,
            )
        return self._client

    async def close(self):
        if self._client and not self._client.is_closed:
            await self._client.aclose()

    async def _run_sync(self, fn, *args, timeout: float = 15.0):
        loop = asyncio.get_event_loop()
        try:
            future = loop.run_in_executor(_executor, fn, *args)
            return await asyncio.wait_for(future, timeout=timeout)
        except asyncio.TimeoutError:
            logger.warning(f"Sync timeout for {args[0] if args else '?'}")
            return None
        except Exception as e:
            logger.warning(f"Sync executor error: {e}")
            return None

    # ── Public API ────────────────────────────────────────────────────────────

    async def get_stock_quote(self, symbol: str) -> Optional[StockAsset]:
        cache_key = f"stock_quote_{symbol}"
        cached = await cache_service.get(cache_key)
        if cached:
            return StockAsset(**cached)

        client = self._get_client()

        # Try Finnhub first
        data = await _finnhub_quote(client, symbol)

        # Enrich with profile data (market cap, exchange)
        if data:
            profile = await _finnhub_profile(client, symbol)
            if profile:
                data["market_cap"] = profile.get("market_cap")
                data["exchange"] = profile.get("exchange")
                data["name"] = profile.get("name") or data["name"]

        if not data:
            logger.warning(f"Finnhub failed for {symbol}, no fallback available")
            return None

        asset = StockAsset(**data)
        await cache_service.set(cache_key, asset.model_dump(), "stock_quote")
        return asset

    async def get_stock_history(self, symbol: str, period: str = "1mo") -> list[OHLCV]:
        cache_key = f"stock_history_{symbol}_{period}"
        cached = await cache_service.get(cache_key)
        if cached:
            return [OHLCV(**item) for item in cached]

        client = self._get_client()
        now = int(time.time())

        # Map period to Finnhub resolution and from timestamp
        period_map = {
            "1d": ("5", now - 86_400),
            "5d": ("15", now - 5 * 86_400),
            "1mo": ("D", now - 30 * 86_400),
            "3mo": ("D", now - 90 * 86_400),
            "6mo": ("D", now - 180 * 86_400),
            "1y": ("W", now - 365 * 86_400),
            "2y": ("W", now - 730 * 86_400),
        }
        resolution, from_ts = period_map.get(period, ("D", now - 30 * 86_400))

        raw = await _finnhub_candles(client, symbol, resolution, from_ts, now)

        # Fallback to yfinance if Finnhub returned nothing
        if not raw:
            logger.info(f"Finnhub candles empty for {symbol}, trying yfinance")
            raw = await self._run_sync(_yf_history_sync, symbol, period) or []

        ohlcv = [OHLCV(**item) for item in raw]
        if ohlcv:
            await cache_service.set(cache_key, [o.model_dump() for o in ohlcv], "stock_history")
        return ohlcv

    async def get_top_stocks(self, category: str = "active") -> list[StockAsset]:
        cache_key = f"top_stocks_{category}"
        cached = await cache_service.get(cache_key)
        if cached:
            return [StockAsset(**item) for item in cached]

        client = self._get_client()

        # Fetch all featured stocks concurrently via Finnhub
        tasks = [_finnhub_quote(client, sym) for sym in FEATURED_STOCKS]
        results = await asyncio.gather(*tasks)
        raw_assets = [r for r in results if r]

        # Enrich top 10 with profile (market cap) in parallel — don't block on slow ones
        profile_tasks = [_finnhub_profile(client, a["symbol"]) for a in raw_assets[:10]]
        profiles = await asyncio.gather(*profile_tasks)
        for i, profile in enumerate(profiles):
            if profile and i < len(raw_assets):
                raw_assets[i]["market_cap"] = profile.get("market_cap")
                raw_assets[i]["exchange"] = profile.get("exchange")
                raw_assets[i]["name"] = profile.get("name") or raw_assets[i]["name"]

        assets = [StockAsset(**a) for a in raw_assets]

        if category == "gainers":
            assets.sort(key=lambda x: x.price_change_percentage_24h, reverse=True)
        elif category == "losers":
            assets.sort(key=lambda x: x.price_change_percentage_24h)
        else:
            assets.sort(key=lambda x: x.volume, reverse=True)

        if assets:
            await cache_service.set(cache_key, [a.model_dump() for a in assets], "stock_quote")
        return assets

    async def get_stock_fundamentals(self, symbol: str) -> Optional[StockFundamentals]:
        cache_key = f"stock_fundamentals_{symbol}"
        cached = await cache_service.get(cache_key)
        if cached:
            return StockFundamentals(**cached)

        client = self._get_client()

        # Fetch profile + metrics + recommendation concurrently from Finnhub
        profile, metrics, rec = await asyncio.gather(
            _finnhub_profile(client, symbol),
            _finnhub_metrics(client, symbol),
            _finnhub_recommendation(client, symbol),
        )

        if profile or metrics:
            m = metrics or {}
            data = {
                "symbol": symbol,
                "name": (profile or {}).get("name") or STOCK_NAMES.get(symbol, symbol),
                "sector": None,
                "industry": (profile or {}).get("industry"),
                "description": None,
                "employees": None,
                "pe_ratio": m.get("peBasicExclExtraTTM") or m.get("peNormalizedAnnual"),
                "pb_ratio": m.get("pbAnnual"),
                "ps_ratio": m.get("psAnnual"),
                "peg_ratio": m.get("pegAnnual"),
                "dividend_yield": m.get("dividendYieldIndicatedAnnual"),
                "beta": m.get("beta"),
                "eps": m.get("epsBasicExclExtraItemsTTM"),
                "revenue": m.get("revenuePerShareTTM"),
                "gross_profit": None,
                "ebitda": None,
                "debt_to_equity": m.get("totalDebt/totalEquityAnnual"),
                "roe": m.get("roeRfy"),
                "roa": m.get("roaRfy"),
                "current_ratio": m.get("currentRatioAnnual"),
                "quick_ratio": m.get("quickRatioAnnual"),
                "fifty_two_week_high": m.get("52WeekHigh"),
                "fifty_two_week_low": m.get("52WeekLow"),
                "analyst_target": m.get("targetPrice"),
                "recommendation": rec,
                "website": (profile or {}).get("website"),
                "country": (profile or {}).get("country"),
            }
        else:
            # Full fallback to yfinance
            logger.info(f"Finnhub fundamentals empty for {symbol}, trying yfinance")
            data = await self._run_sync(_yf_fundamentals_sync, symbol, timeout=25.0)
            if not data:
                return None

        fund = StockFundamentals(**data)
        await cache_service.set(cache_key, fund.model_dump(), "stock_history")
        return fund

    async def search_stocks(self, query: str) -> list[dict]:
        """Search Finnhub for symbol matches, enrich with cached prices."""
        client = self._get_client()
        results = []

        try:
            r = await client.get(
                f"{FINNHUB_BASE}/search",
                params={"q": query, "token": FINNHUB_KEY},
                timeout=5.0,
            )
            if r.status_code == 200:
                data = r.json()
                for item in data.get("result", [])[:8]:
                    sym = item.get("symbol", "")
                    # Only US stocks (no dots, no =)
                    if not sym or "." in sym or "=" in sym:
                        continue
                    display = item.get("displaySymbol", sym)
                    name = item.get("description", STOCK_NAMES.get(sym, sym))
                    cached = await cache_service.get(f"stock_quote_{sym}")
                    results.append({
                        "id": sym,
                        "symbol": display,
                        "name": name,
                        "image": None,
                        "current_price": cached.get("current_price") if cached else None,
                        "price_change_percentage_24h": cached.get("price_change_percentage_24h") if cached else None,
                        "asset_type": "stock",
                        "market_cap_rank": None,
                    })
                    if len(results) >= 5:
                        break
        except Exception as e:
            logger.warning(f"Finnhub search failed: {e}")

        # Fallback: local name map search
        if not results:
            q = query.upper()
            matches = [s for s in STOCK_NAMES if q in s or q.lower() in STOCK_NAMES[s].lower()][:5]
            for symbol in matches:
                cached = await cache_service.get(f"stock_quote_{symbol}")
                results.append({
                    "id": symbol,
                    "symbol": symbol,
                    "name": STOCK_NAMES.get(symbol, symbol),
                    "image": None,
                    "current_price": cached.get("current_price") if cached else None,
                    "price_change_percentage_24h": cached.get("price_change_percentage_24h") if cached else None,
                    "asset_type": "stock",
                    "market_cap_rank": None,
                })

        return results


stock_service = StockService()
