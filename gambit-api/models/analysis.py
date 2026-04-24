from pydantic import BaseModel
from typing import Optional


class KeyLevels(BaseModel):
    support: float
    resistance: float


class TopOpportunity(BaseModel):
    asset: str
    asset_type: str
    setup: str
    reasoning: str
    key_levels: KeyLevels
    risk_reward: str


class MarketAnalysis(BaseModel):
    headline: str
    sentiment: str
    sentiment_score: int
    market_brief: str
    top_opportunity: TopOpportunity
    sector_rotation: str
    macro_factors: list[str]
    watchouts: list[str]
    disclaimer: str
    generated_at: str


class AssetAnalysis(BaseModel):
    symbol: str
    name: str
    current_price: float
    sentiment: str
    sentiment_score: int
    trend: str
    trade_setup: str
    entry_zone_low: float
    entry_zone_high: float
    target_price: float
    stop_loss: float
    risk_reward: str
    key_support: float
    key_resistance: float
    reasoning: list[str]
    risk_assessment: str
    position_sizing: dict
    timeframe: str
    confidence: str
    disclaimer: str
    generated_at: str
