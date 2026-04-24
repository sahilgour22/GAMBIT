import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import { useAppStore } from '@/store'

export function useWatchlistPrices() {
  const watchlist = useAppStore((s) => s.watchlist)
  const symbols = watchlist.map((w) => w.symbol)

  return useQuery({
    queryKey: ['watchlist', 'prices', symbols.join(',')],
    queryFn: async () => {
      if (!symbols.length) return []
      const res = await api.post('/watchlist/prices', symbols)
      return res.data as Array<{
        symbol: string
        name: string
        price: number
        change_24h: number
        image: string | null
        asset_type: string
      }>
    },
    enabled: symbols.length > 0,
    refetchInterval: 15_000,
    staleTime: 10_000,
  })
}
