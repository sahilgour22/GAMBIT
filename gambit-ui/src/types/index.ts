export interface OHLCV {
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface CryptoAsset {
  id: string
  symbol: string
  name: string
  image: string | null
  current_price: number
  market_cap: number
  market_cap_rank: number | null
  price_change_24h: number
  price_change_percentage_24h: number
  price_change_percentage_7d: number | null
  total_volume: number
  high_24h: number
  low_24h: number
  circulating_supply: number | null
  total_supply: number | null
  sparkline_7d: number[] | null
  asset_type: 'crypto'
}

export interface StockAsset {
  id: string
  symbol: string
  name: string
  current_price: number
  price_change_24h: number
  price_change_percentage_24h: number
  high_24h: number | null
  low_24h: number | null
  volume: number
  market_cap: number | null
  sector: string | null
  industry: string | null
  exchange: string | null
  currency: string
  asset_type: 'stock'
  sparkline_7d: number[] | null
}

export type Asset = CryptoAsset | StockAsset

export interface StockFundamentals {
  symbol: string
  name: string
  sector: string | null
  industry: string | null
  description: string | null
  employees: number | null
  pe_ratio: number | null
  pb_ratio: number | null
  ps_ratio: number | null
  peg_ratio: number | null
  dividend_yield: number | null
  beta: number | null
  eps: number | null
  revenue: number | null
  gross_profit: number | null
  ebitda: number | null
  debt_to_equity: number | null
  roe: number | null
  roa: number | null
  current_ratio: number | null
  quick_ratio: number | null
  fifty_two_week_high: number | null
  fifty_two_week_low: number | null
  analyst_target: number | null
  recommendation: string | null
  website: string | null
  country: string | null
}

export interface GlobalStats {
  total_market_cap_usd: number
  total_volume_24h_usd: number
  btc_dominance: number
  eth_dominance: number
  market_cap_change_24h: number
  active_cryptocurrencies: number
  markets: number
}

export interface FearGreedData {
  value: number
  value_classification: string
  timestamp: string
  history: Array<{ value: number; classification: string; timestamp: string }>
}

export interface TrendingAsset {
  id: string
  symbol: string
  name: string
  image: string | null
  market_cap_rank: number | null
  price_btc: number | null
  current_price: number | null
  price_change_24h: number | null
  sparkline: number[] | null
  asset_type: string
  rank: number
}

export interface NewsArticle {
  id: string
  title: string
  description: string | null
  url: string
  source: string
  source_domain: string | null
  published_at: string
  image_url: string | null
  sentiment: 'bullish' | 'bearish' | 'neutral'
  sentiment_score: number
  mentioned_assets: string[]
  category: string
  is_trending: boolean
}

export interface MACDResult {
  macd: number
  signal: number
  histogram: number
}

export interface BBResult {
  upper: number
  middle: number
  lower: number
  bandwidth: number
  percent_b: number
}

export interface TechnicalSignal {
  rsi: number
  macd: MACDResult
  bollinger_bands: BBResult
  ema_20: number
  ema_50: number
  ema_200: number | null
  signal: string
  signal_strength: number
  summary: string
}

export interface AssetAnalysis {
  symbol: string
  name: string
  current_price: number
  sentiment: 'Bullish' | 'Bearish' | 'Neutral'
  sentiment_score: number
  trend: string
  trade_setup: string
  entry_zone_low: number
  entry_zone_high: number
  target_price: number
  stop_loss: number
  risk_reward: string
  key_support: number
  key_resistance: number
  reasoning: string[]
  risk_assessment: string
  position_sizing: Record<string, string>
  timeframe: string
  confidence: string
  disclaimer: string
  generated_at: string
}

export interface MarketAnalysis {
  headline: string
  sentiment: 'Bullish' | 'Bearish' | 'Neutral'
  sentiment_score: number
  market_brief: string
  top_opportunity: {
    asset: string
    asset_type: string
    setup: string
    reasoning: string
    key_levels: { support: number; resistance: number }
    risk_reward: string
  }
  sector_rotation: string
  macro_factors: string[]
  watchouts: string[]
  disclaimer: string
  generated_at: string
}

export interface SearchResult {
  id: string
  symbol: string
  name: string
  image: string | null
  current_price: number | null
  price_change_percentage_24h: number | null
  asset_type: string
  market_cap_rank: number | null
}

export interface PriceUpdate {
  type: 'price_update'
  symbol: string
  price: number
  change_24h: number
  volume: number
  high_24h: number
  low_24h: number
}

export interface WatchlistItem {
  symbol: string
  name: string
  asset_type: string
  addedAt: number
}

export interface HeatmapItem {
  id: string
  symbol: string
  name: string
  image?: string
  market_cap: number
  price_change_percentage_24h: number
}
