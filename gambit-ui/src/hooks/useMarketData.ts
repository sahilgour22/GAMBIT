import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  CryptoAsset,
  StockAsset,
  GlobalStats,
  FearGreedData,
  TrendingAsset,
  HeatmapItem,
} from '@/types'

interface MarketOverview {
  global_stats: GlobalStats | null
  fear_greed: FearGreedData | null
  trending: TrendingAsset[]
  top_crypto: CryptoAsset[]
  top_stocks: StockAsset[]
}

/** Full overview — used on Home page. Stocks may arrive after crypto. */
export function useMarketOverview() {
  return useQuery<MarketOverview>({
    queryKey: ['market', 'overview'],
    queryFn: async () => {
      const res = await api.get<MarketOverview>('/market/overview')
      return res.data
    },
    refetchInterval: 60_000,
    staleTime: 30_000,
    // Don't throw on 5xx — return partial data
    retry: 1,
  })
}

/** Crypto only — fast, independent of yfinance */
export function useTopCrypto(limit = 100) {
  return useQuery<CryptoAsset[]>({
    queryKey: ['market', 'crypto', limit],
    queryFn: async () => {
      const res = await api.get<CryptoAsset[]>('/market/crypto', { params: { limit } })
      return res.data
    },
    refetchInterval: 30_000,
    staleTime: 15_000,
    retry: 2,
  })
}

/** Stocks only — slower (yfinance), loaded separately so it doesn't block crypto */
export function useTopStocks(category = 'active') {
  return useQuery<StockAsset[]>({
    queryKey: ['market', 'stocks', category],
    queryFn: async () => {
      const res = await api.get<StockAsset[]>('/market/stocks', { params: { category } })
      return res.data
    },
    refetchInterval: 120_000,
    staleTime: 60_000,
    retry: 1,
  })
}

export function useGlobalStats() {
  return useQuery<GlobalStats>({
    queryKey: ['market', 'global'],
    queryFn: async () => {
      const res = await api.get<GlobalStats>('/market/global')
      return res.data
    },
    refetchInterval: 120_000,
    staleTime: 60_000,
    retry: 2,
  })
}

export function useFearGreed() {
  return useQuery<FearGreedData>({
    queryKey: ['market', 'fear-greed'],
    queryFn: async () => {
      const res = await api.get<FearGreedData>('/market/fear-greed')
      return res.data
    },
    refetchInterval: 3600_000,
    staleTime: 1800_000,
    retry: 2,
  })
}

export function useTrending() {
  return useQuery<TrendingAsset[]>({
    queryKey: ['market', 'trending'],
    queryFn: async () => {
      const res = await api.get<TrendingAsset[]>('/market/trending')
      return res.data
    },
    refetchInterval: 180_000,
    staleTime: 90_000,
    retry: 2,
  })
}

export function useHeatmap() {
  return useQuery<{ crypto: HeatmapItem[]; stocks: HeatmapItem[] }>({
    queryKey: ['market', 'heatmap'],
    queryFn: async () => {
      const res = await api.get('/market/heatmap')
      return res.data
    },
    refetchInterval: 120_000,
    staleTime: 60_000,
    retry: 1,
  })
}
