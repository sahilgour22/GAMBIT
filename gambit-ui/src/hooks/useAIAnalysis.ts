import { useQuery, useMutation } from '@tanstack/react-query'
import api from '@/lib/api'
import type { AssetAnalysis, MarketAnalysis } from '@/types'

export function useMarketAnalysis() {
  return useQuery<MarketAnalysis>({
    queryKey: ['analysis', 'market'],
    queryFn: async () => {
      const res = await api.post<MarketAnalysis>('/analysis/market')
      return res.data
    },
    refetchInterval: 600_000,
    staleTime: 300_000,
    retry: 1,
  })
}

export function useAssetAnalysis(symbol: string, assetType = 'auto', enabled = true) {
  return useQuery<AssetAnalysis>({
    queryKey: ['analysis', 'asset', symbol, assetType],
    queryFn: async () => {
      const res = await api.post<AssetAnalysis>(`/analysis/asset/${symbol}`, null, {
        params: { asset_type: assetType },
      })
      return res.data
    },
    enabled: !!symbol && enabled,
    refetchInterval: 600_000,
    staleTime: 300_000,
    retry: 1,
  })
}

export function useRefreshAssetAnalysis() {
  return useMutation({
    mutationFn: async ({ symbol, assetType }: { symbol: string; assetType: string }) => {
      const res = await api.post<AssetAnalysis>(`/analysis/asset/${symbol}`, null, {
        params: { asset_type: assetType },
      })
      return res.data
    },
  })
}
