import json
import logging
import os
from datetime import datetime
from typing import Optional

from models.analysis import AssetAnalysis, KeyLevels, MarketAnalysis, TopOpportunity
from models.asset import OHLCV, TechnicalSignal
from services.cache_service import cache_service

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are GAMBIT's AI analyst — a world-class quantitative analyst and trader.
You provide educational market analysis for learning purposes only. You are insightful, specific,
and data-driven. You always include a disclaimer that this is not financial advice and trading
involves significant risk of loss. Never guarantee returns. Be concise but thorough."""


def _strip_code_fence(text: str) -> str:
    text = text.strip()
    if text.startswith("```"):
        text = text.split("```")[1]
        if text.startswith("json"):
            text = text[4:]
    return text.strip()


class AIService:
    def __init__(self):
        self._anthropic = None
        self._gemini = None
        self._anthropic_key = os.getenv("ANTHROPIC_API_KEY", "")
        self._gemini_key = os.getenv("GEMINI_API_KEY", "")

    def _get_anthropic(self):
        if self._anthropic is None:
            import anthropic
            self._anthropic = anthropic.AsyncAnthropic(api_key=self._anthropic_key)
        return self._anthropic

    def _get_gemini(self):
        if self._gemini is None:
            import google.generativeai as genai
            genai.configure(api_key=self._gemini_key)
            self._gemini = genai.GenerativeModel(
                model_name="gemini-1.5-flash",
                system_instruction=SYSTEM_PROMPT,
            )
        return self._gemini

    @property
    def _use_anthropic(self) -> bool:
        return bool(self._anthropic_key and not self._anthropic_key.startswith("sk-ant-..."))

    @property
    def _use_gemini(self) -> bool:
        return bool(self._gemini_key and self._gemini_key != "your_key_here")

    async def _ask(self, prompt: str) -> str:
        """Send prompt to whichever AI is configured. Returns raw text."""
        if self._use_anthropic:
            client = self._get_anthropic()
            msg = await client.messages.create(
                model="claude-sonnet-4-6",
                max_tokens=1024,
                system=SYSTEM_PROMPT,
                messages=[{"role": "user", "content": prompt}],
            )
            return msg.content[0].text

        if self._use_gemini:
            model = self._get_gemini()
            resp = await model.generate_content_async(prompt)
            return resp.text

        raise RuntimeError("No AI provider configured")

    async def get_market_analysis(
        self,
        global_stats: Optional[dict] = None,
        top_movers: Optional[list[dict]] = None,
        fear_greed: Optional[dict] = None,
        top_headlines: Optional[list[str]] = None,
    ) -> Optional[MarketAnalysis]:
        cache_key = "ai_market_analysis"
        cached = await cache_service.get(cache_key)
        if cached:
            return MarketAnalysis(**cached)

        context = f"""
Current Market Data:
- Global Crypto Market Cap: ${(global_stats or {}).get('total_market_cap_usd', 0) / 1e12:.2f}T
- 24h Volume: ${(global_stats or {}).get('total_volume_24h_usd', 0) / 1e9:.1f}B
- BTC Dominance: {(global_stats or {}).get('btc_dominance', 0):.1f}%
- Fear & Greed Index: {(fear_greed or {}).get('value', 50)} ({(fear_greed or {}).get('value_classification', 'Neutral')})
- Market Cap 24h Change: {(global_stats or {}).get('market_cap_change_24h', 0):.1f}%

Top Headlines:
{chr(10).join(f"- {h}" for h in (top_headlines or ["No headlines available"])[:5])}

Top Movers (24h):
{chr(10).join(f"- {m.get('symbol', '')}: {m.get('price_change_percentage_24h', 0):.1f}%" for m in (top_movers or [])[:5])}
"""

        prompt = f"""{context}

Provide a comprehensive market briefing as a JSON object with EXACTLY this structure:
{{
  "headline": "one punchy sentence about today's market (max 15 words)",
  "sentiment": "Bullish|Bearish|Neutral",
  "sentimentScore": 0-100,
  "marketBrief": "3-4 sentences about overall market conditions",
  "topOpportunity": {{
    "asset": "SYMBOL",
    "type": "crypto|stock",
    "setup": "day|swing|position",
    "reasoning": "2-3 sentences of specific technical/fundamental reasoning",
    "keyLevels": {{"support": 0.0, "resistance": 0.0}},
    "riskReward": "1:2.5"
  }},
  "sectorRotation": "which sectors/categories are hot or cold and why",
  "macroFactors": ["factor 1", "factor 2", "factor 3"],
  "watchouts": ["risk 1", "risk 2"],
  "disclaimer": "This is educational analysis only. Not financial advice. Trading involves significant risk of loss."
}}

Return ONLY the JSON, no other text."""

        try:
            raw = _strip_code_fence(await self._ask(prompt))
            data = json.loads(raw)

            opp = data.get("topOpportunity", {})
            kl = opp.get("keyLevels", {"support": 0.0, "resistance": 0.0})
            analysis = MarketAnalysis(
                headline=data.get("headline", "Markets in flux"),
                sentiment=data.get("sentiment", "Neutral"),
                sentiment_score=int(data.get("sentimentScore", 50)),
                market_brief=data.get("marketBrief", ""),
                top_opportunity=TopOpportunity(
                    asset=opp.get("asset", "BTC"),
                    asset_type=opp.get("type", "crypto"),
                    setup=opp.get("setup", "swing"),
                    reasoning=opp.get("reasoning", ""),
                    key_levels=KeyLevels(
                        support=float(kl.get("support", 0)),
                        resistance=float(kl.get("resistance", 0)),
                    ),
                    risk_reward=opp.get("riskReward", "1:2"),
                ),
                sector_rotation=data.get("sectorRotation", ""),
                macro_factors=data.get("macroFactors", []),
                watchouts=data.get("watchouts", []),
                disclaimer=data.get("disclaimer", "Educational analysis only. Not financial advice."),
                generated_at=datetime.utcnow().isoformat(),
            )
            await cache_service.set(cache_key, analysis.model_dump(), "ai_analysis")
            return analysis
        except Exception as e:
            logger.error(f"AI market analysis error: {e}")
            return self._fallback_market_analysis()

    async def get_asset_analysis(
        self,
        symbol: str,
        name: str,
        current_price: float,
        ohlcv: list[OHLCV],
        technicals: Optional[TechnicalSignal] = None,
        news_headlines: Optional[list[str]] = None,
        fundamentals: Optional[dict] = None,
    ) -> Optional[AssetAnalysis]:
        cache_key = f"ai_asset_analysis_{symbol}"
        cached = await cache_service.get(cache_key)
        if cached:
            return AssetAnalysis(**cached)

        prices_30d = [c.close for c in ohlcv[-30:]] if ohlcv else [current_price]
        price_min = min(prices_30d)
        price_max = max(prices_30d)
        price_change_30d = ((current_price - prices_30d[0]) / prices_30d[0] * 100) if prices_30d else 0

        tech_summary = ""
        if technicals:
            tech_summary = f"""
Technical Indicators:
- RSI(14): {technicals.rsi:.1f} ({'Oversold' if technicals.rsi < 30 else 'Overbought' if technicals.rsi > 70 else 'Neutral'})
- MACD Histogram: {technicals.macd.histogram:.4f}
- Bollinger Bands: Upper {technicals.bollinger_bands.upper:.2f} | Middle {technicals.bollinger_bands.middle:.2f} | Lower {technicals.bollinger_bands.lower:.2f}
- EMA20: {technicals.ema_20:.2f} | EMA50: {technicals.ema_50:.2f}
- Signal: {technicals.signal} (Strength: {technicals.signal_strength}/100)"""

        fund_summary = ""
        if fundamentals:
            fund_summary = f"""
Fundamentals:
- Sector: {fundamentals.get('sector', 'N/A')}
- P/E Ratio: {fundamentals.get('pe_ratio', 'N/A')}"""

        prompt = f"""Asset: {name} ({symbol})
Current Price: ${current_price:,.2f}
30-day Range: ${price_min:,.2f} - ${price_max:,.2f}
30-day Change: {price_change_30d:+.1f}%
{tech_summary}
{fund_summary}

Recent News:
{chr(10).join(f"- {h}" for h in (news_headlines or ["No recent news"])[:5])}

Provide a deep-dive asset analysis as a JSON object with EXACTLY this structure:
{{
  "sentiment": "Bullish|Bearish|Neutral",
  "sentimentScore": 0-100,
  "trend": "Uptrend|Downtrend|Sideways|Reversal",
  "tradeSetup": "brief description of the setup (day/swing/position)",
  "entryZoneLow": price number,
  "entryZoneHigh": price number,
  "targetPrice": price number,
  "stopLoss": price number,
  "riskReward": "1:X.X",
  "keySupport": price number,
  "keyResistance": price number,
  "reasoning": ["reason 1", "reason 2", "reason 3"],
  "riskAssessment": "brief overall risk assessment",
  "positionSizing": {{
    "$100": "X units",
    "$500": "X units",
    "$1000": "X units"
  }},
  "timeframe": "1-3 days|1-2 weeks|1-3 months",
  "confidence": "Low|Medium|High",
  "disclaimer": "Educational analysis only. Not financial advice."
}}

Return ONLY valid JSON, no other text."""

        try:
            raw = _strip_code_fence(await self._ask(prompt))
            data = json.loads(raw)

            analysis = AssetAnalysis(
                symbol=symbol,
                name=name,
                current_price=current_price,
                sentiment=data.get("sentiment", "Neutral"),
                sentiment_score=int(data.get("sentimentScore", 50)),
                trend=data.get("trend", "Sideways"),
                trade_setup=data.get("tradeSetup", ""),
                entry_zone_low=float(data.get("entryZoneLow", current_price * 0.98)),
                entry_zone_high=float(data.get("entryZoneHigh", current_price * 1.02)),
                target_price=float(data.get("targetPrice", current_price * 1.05)),
                stop_loss=float(data.get("stopLoss", current_price * 0.95)),
                risk_reward=data.get("riskReward", "1:2"),
                key_support=float(data.get("keySupport", current_price * 0.95)),
                key_resistance=float(data.get("keyResistance", current_price * 1.05)),
                reasoning=data.get("reasoning", []),
                risk_assessment=data.get("riskAssessment", ""),
                position_sizing=data.get("positionSizing", {}),
                timeframe=data.get("timeframe", "1-2 weeks"),
                confidence=data.get("confidence", "Medium"),
                disclaimer=data.get("disclaimer", "Educational analysis only. Not financial advice."),
                generated_at=datetime.utcnow().isoformat(),
            )
            await cache_service.set(cache_key, analysis.model_dump(), "ai_analysis")
            return analysis
        except Exception as e:
            logger.error(f"AI asset analysis error for {symbol}: {e}")
            return self._fallback_asset_analysis(symbol, name, current_price)

    def _fallback_market_analysis(self) -> MarketAnalysis:
        return MarketAnalysis(
            headline="Markets navigating mixed signals across asset classes",
            sentiment="Neutral",
            sentiment_score=50,
            market_brief="Global markets are showing mixed signals with crypto and equities moving independently. Key macro data awaited this week. Risk management remains paramount.",
            top_opportunity=TopOpportunity(
                asset="BTC",
                asset_type="crypto",
                setup="swing",
                reasoning="Bitcoin consolidating at key support. Watch for volume confirmation before entry.",
                key_levels=KeyLevels(support=90000.0, resistance=100000.0),
                risk_reward="1:2",
            ),
            sector_rotation="Technology maintaining strength while energy sector shows consolidation.",
            macro_factors=["Fed policy uncertainty", "Dollar strength impacting risk assets", "Geopolitical risk premium elevated"],
            watchouts=["Overbought conditions in tech sector", "Low liquidity periods can amplify moves"],
            disclaimer="Educational analysis only. Not financial advice. Trading involves significant risk of loss.",
            generated_at=datetime.utcnow().isoformat(),
        )

    def _fallback_asset_analysis(self, symbol: str, name: str, price: float) -> AssetAnalysis:
        return AssetAnalysis(
            symbol=symbol,
            name=name,
            current_price=price,
            sentiment="Neutral",
            sentiment_score=50,
            trend="Sideways",
            trade_setup="Monitor for breakout confirmation with volume",
            entry_zone_low=price * 0.97,
            entry_zone_high=price * 1.00,
            target_price=price * 1.08,
            stop_loss=price * 0.93,
            risk_reward="1:2",
            key_support=price * 0.95,
            key_resistance=price * 1.05,
            reasoning=["Price consolidating in neutral zone", "Volume analysis inconclusive", "Await clearer directional signal"],
            risk_assessment="Medium risk. Position size conservatively.",
            position_sizing={"$100": "Minimal position", "$500": "Small position", "$1000": "Small position"},
            timeframe="1-2 weeks",
            confidence="Low",
            disclaimer="Educational analysis only. Not financial advice.",
            generated_at=datetime.utcnow().isoformat(),
        )


ai_service = AIService()
