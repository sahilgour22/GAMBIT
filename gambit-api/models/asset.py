from pydantic import BaseModel, Field
from typing import Optional


class OHLCV(BaseModel):
    time: int
    open: float
    high: float
    low: float
    close: float
    volume: float


class CryptoAsset(BaseModel):
    id: str
    symbol: str
    name: str
    image: Optional[str] = None
    current_price: float
    market_cap: float
    market_cap_rank: Optional[int] = None
    price_change_24h: float
    price_change_percentage_24h: float
    price_change_percentage_7d: Optional[float] = None
    total_volume: float
    high_24h: float
    low_24h: float
    circulating_supply: Optional[float] = None
    total_supply: Optional[float] = None
    sparkline_7d: Optional[list[float]] = None
    asset_type: str = "crypto"


class CryptoDetailAsset(CryptoAsset):
    description: Optional[str] = None
    homepage: Optional[str] = None
    github: Optional[str] = None
    reddit: Optional[str] = None
    twitter: Optional[str] = None
    genesis_date: Optional[str] = None
    sentiment_votes_up: Optional[float] = None
    sentiment_votes_down: Optional[float] = None
    developer_score: Optional[float] = None
    community_score: Optional[float] = None
    liquidity_score: Optional[float] = None
    public_interest_score: Optional[float] = None
    categories: list[str] = []
    ath: Optional[float] = None
    ath_change_percentage: Optional[float] = None
    atl: Optional[float] = None
    atl_change_percentage: Optional[float] = None


class StockAsset(BaseModel):
    id: str = ""          # equals symbol — set by service layer
    symbol: str
    name: str
    current_price: float
    price_change_24h: float
    price_change_percentage_24h: float
    high_24h: Optional[float] = None
    low_24h: Optional[float] = None
    volume: float
    market_cap: Optional[float] = None
    sector: Optional[str] = None
    industry: Optional[str] = None
    exchange: Optional[str] = None
    currency: str = "USD"
    asset_type: str = "stock"
    sparkline_7d: Optional[list[float]] = None

    def model_post_init(self, __context) -> None:
        # Ensure id is always set to symbol
        if not self.id:
            object.__setattr__(self, 'id', self.symbol)


class StockFundamentals(BaseModel):
    symbol: str
    name: str
    sector: Optional[str] = None
    industry: Optional[str] = None
    description: Optional[str] = None
    employees: Optional[int] = None
    pe_ratio: Optional[float] = None
    pb_ratio: Optional[float] = None
    ps_ratio: Optional[float] = None
    peg_ratio: Optional[float] = None
    dividend_yield: Optional[float] = None
    beta: Optional[float] = None
    eps: Optional[float] = None
    revenue: Optional[float] = None
    gross_profit: Optional[float] = None
    ebitda: Optional[float] = None
    debt_to_equity: Optional[float] = None
    roe: Optional[float] = None
    roa: Optional[float] = None
    current_ratio: Optional[float] = None
    quick_ratio: Optional[float] = None
    fifty_two_week_high: Optional[float] = None
    fifty_two_week_low: Optional[float] = None
    analyst_target: Optional[float] = None
    recommendation: Optional[str] = None
    website: Optional[str] = None
    country: Optional[str] = None


class GlobalStats(BaseModel):
    total_market_cap_usd: float
    total_volume_24h_usd: float
    btc_dominance: float
    eth_dominance: float
    market_cap_change_24h: float
    active_cryptocurrencies: int
    markets: int


class FearGreedData(BaseModel):
    value: int
    value_classification: str
    timestamp: str
    history: list[dict] = []


class TrendingAsset(BaseModel):
    id: str
    symbol: str
    name: str
    image: Optional[str] = None
    market_cap_rank: Optional[int] = None
    price_btc: Optional[float] = None
    current_price: Optional[float] = None
    price_change_24h: Optional[float] = None
    sparkline: Optional[list[float]] = None
    asset_type: str = "crypto"
    rank: int


class SearchResult(BaseModel):
    id: str
    symbol: str
    name: str
    image: Optional[str] = None
    current_price: Optional[float] = None
    price_change_percentage_24h: Optional[float] = None
    asset_type: str
    market_cap_rank: Optional[int] = None


class MACDResult(BaseModel):
    macd: float
    signal: float
    histogram: float


class BBResult(BaseModel):
    upper: float
    middle: float
    lower: float
    bandwidth: float
    percent_b: float


class TechnicalSignal(BaseModel):
    rsi: float
    macd: MACDResult
    bollinger_bands: BBResult
    ema_20: float
    ema_50: float
    ema_200: Optional[float]
    signal: str
    signal_strength: int
    summary: str
