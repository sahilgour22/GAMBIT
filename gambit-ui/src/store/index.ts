import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { WatchlistItem, PriceUpdate } from '@/types'

interface PriceMap {
  [symbol: string]: {
    price: number
    change_24h: number
    direction: 'up' | 'down' | 'neutral'
    updatedAt: number
  }
}

interface AppState {
  // Watchlist
  watchlist: WatchlistItem[]
  addToWatchlist: (item: WatchlistItem) => void
  removeFromWatchlist: (symbol: string) => void
  isInWatchlist: (symbol: string) => boolean

  // Live prices
  livePrices: PriceMap
  updatePrice: (update: PriceUpdate) => void

  // Selected asset on dashboard
  selectedAsset: string
  selectedAssetType: string
  setSelectedAsset: (symbol: string, type: string) => void

  // Search modal
  searchOpen: boolean
  setSearchOpen: (open: boolean) => void

  // Disclaimer
  disclaimerAcknowledged: boolean
  acknowledgeDisclaimer: () => void

  // Recent searches
  recentSearches: string[]
  addRecentSearch: (symbol: string) => void
  clearRecentSearches: () => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      watchlist: [
        { symbol: 'BTC', name: 'Bitcoin', asset_type: 'crypto', addedAt: Date.now() },
        { symbol: 'ETH', name: 'Ethereum', asset_type: 'crypto', addedAt: Date.now() },
        { symbol: 'AAPL', name: 'Apple Inc.', asset_type: 'stock', addedAt: Date.now() },
      ],
      addToWatchlist: (item) =>
        set((s) => ({
          watchlist: s.watchlist.find((w) => w.symbol === item.symbol)
            ? s.watchlist
            : [...s.watchlist, item],
        })),
      removeFromWatchlist: (symbol) =>
        set((s) => ({ watchlist: s.watchlist.filter((w) => w.symbol !== symbol) })),
      isInWatchlist: (symbol) => get().watchlist.some((w) => w.symbol === symbol),

      livePrices: {},
      updatePrice: (update) =>
        set((s) => ({
          livePrices: {
            ...s.livePrices,
            [update.symbol]: {
              price: update.price,
              change_24h: update.change_24h,
              direction:
                (s.livePrices[update.symbol]?.price ?? update.price) < update.price
                  ? 'up'
                  : (s.livePrices[update.symbol]?.price ?? update.price) > update.price
                  ? 'down'
                  : 'neutral',
              updatedAt: Date.now(),
            },
          },
        })),

      selectedAsset: 'bitcoin',
      selectedAssetType: 'crypto',
      setSelectedAsset: (symbol, type) => set({ selectedAsset: symbol, selectedAssetType: type }),

      searchOpen: false,
      setSearchOpen: (open) => set({ searchOpen: open }),

      disclaimerAcknowledged: false,
      acknowledgeDisclaimer: () => set({ disclaimerAcknowledged: true }),

      recentSearches: [],
      addRecentSearch: (symbol) =>
        set((s) => ({
          recentSearches: [symbol, ...s.recentSearches.filter((r) => r !== symbol)].slice(0, 8),
        })),
      clearRecentSearches: () => set({ recentSearches: [] }),
    }),
    {
      name: 'gambit-store',
      partialize: (s) => ({
        watchlist: s.watchlist,
        recentSearches: s.recentSearches,
        disclaimerAcknowledged: s.disclaimerAcknowledged,
        selectedAsset: s.selectedAsset,
        selectedAssetType: s.selectedAssetType,
      }),
    }
  )
)
