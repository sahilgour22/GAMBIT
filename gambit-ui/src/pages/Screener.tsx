import { useState, useMemo, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronUp, ChevronDown, SlidersHorizontal, LayoutGrid, List, TrendingUp, Building2, RefreshCw } from 'lucide-react'
import { useTopCrypto, useTopStocks } from '@/hooks/useMarketData'
import AssetCard from '@/components/ui/AssetCard'
import MiniSparkline from '@/components/charts/MiniSparkline'
import PageTransition from '@/components/layout/PageTransition'
import { formatPrice, formatNumber, formatPercent, getChangeColor, cn } from '@/lib/utils'
import type { CryptoAsset, StockAsset } from '@/types'

type AssetTab = 'crypto' | 'stocks'
type SortKey = 'rank' | 'current_price' | 'price_change_percentage_24h' | 'market_cap' | 'volume'
type ViewMode = 'table' | 'grid'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.03 } },
}
const rowVariants = {
  hidden: { opacity: 0, x: -8 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.25 } },
}

function SkeletonRows({ cols }: { cols: number }) {
  return (
    <>
      {Array.from({ length: 12 }).map((_, i) => (
        <tr key={i} className="border-b border-white/5">
          {Array.from({ length: cols }).map((_, j) => (
            <td key={j} className="px-4 py-3">
              <div className="skeleton h-4 rounded" style={{ width: `${48 + (j * 13) % 40}px` }} />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

export default function Screener() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTab = (searchParams.get('type') === 'stocks' ? 'stocks' : 'crypto') as AssetTab

  const [activeTab, setActiveTab] = useState<AssetTab>(initialTab)
  const [sortKey, setSortKey] = useState<SortKey>('rank')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [viewMode, setViewMode] = useState<ViewMode>('table')
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [minChange, setMinChange] = useState(-100)
  const [maxChange, setMaxChange] = useState(100)

  const { data: cryptoList, isLoading: cryptoLoading, refetch: refetchCrypto } = useTopCrypto(250)
  const { data: stockList, isLoading: stocksLoading, refetch: refetchStocks } = useTopStocks('active')

  const isLoading = activeTab === 'crypto' ? cryptoLoading : stocksLoading

  // Sync tab with URL param
  useEffect(() => {
    setSearchParams({ type: activeTab }, { replace: true })
    setPage(0)
    setSortKey('rank')
    setSortDir('asc')
  }, [activeTab])

  const PAGE_SIZE = 50

  const filtered = useMemo(() => {
    const rawList = activeTab === 'crypto'
      ? (cryptoList || []) as (CryptoAsset | StockAsset)[]
      : (stockList || []) as (CryptoAsset | StockAsset)[]

    let items = rawList

    if (search) {
      const q = search.toLowerCase()
      items = items.filter((a) => a.symbol.toLowerCase().includes(q) || a.name.toLowerCase().includes(q))
    }

    items = items.filter((a) =>
      a.price_change_percentage_24h >= minChange &&
      a.price_change_percentage_24h <= maxChange
    )

    const sorted = [...items].sort((a, b) => {
      let av = 0, bv = 0
      if (sortKey === 'rank') {
        av = activeTab === 'crypto' ? ((a as CryptoAsset).market_cap_rank ?? 9999) : 0
        bv = activeTab === 'crypto' ? ((b as CryptoAsset).market_cap_rank ?? 9999) : 0
      } else if (sortKey === 'current_price') {
        av = a.current_price; bv = b.current_price
      } else if (sortKey === 'price_change_percentage_24h') {
        av = a.price_change_percentage_24h; bv = b.price_change_percentage_24h
      } else if (sortKey === 'market_cap') {
        av = activeTab === 'crypto' ? ((a as CryptoAsset).market_cap ?? 0) : ((a as StockAsset).market_cap ?? 0)
        bv = activeTab === 'crypto' ? ((b as CryptoAsset).market_cap ?? 0) : ((b as StockAsset).market_cap ?? 0)
      } else if (sortKey === 'volume') {
        av = activeTab === 'crypto' ? ((a as CryptoAsset).total_volume ?? 0) : ((a as StockAsset).volume ?? 0)
        bv = activeTab === 'crypto' ? ((b as CryptoAsset).total_volume ?? 0) : ((b as StockAsset).volume ?? 0)
      }
      return sortDir === 'asc' ? av - bv : bv - av
    })

    return sorted
  }, [cryptoList, stockList, activeTab, search, minChange, maxChange, sortKey, sortDir])

  const pages = Math.ceil(filtered.length / PAGE_SIZE)
  const pageItems = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(sortDir === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('asc') }
    setPage(0)
  }

  const SortIcon = ({ col }: { col: SortKey }) =>
    sortKey === col ? (
      sortDir === 'asc' ? <ChevronUp size={10} className="text-amber-DEFAULT" /> : <ChevronDown size={10} className="text-amber-DEFAULT" />
    ) : <ChevronDown size={10} className="text-text-muted" />

  const ColHeader = ({ col, label, className }: { col: SortKey; label: string; className?: string }) => (
    <th
      onClick={() => handleSort(col)}
      className={cn(
        'px-4 py-3 text-left text-[10px] font-label text-text-muted uppercase tracking-wider cursor-pointer hover:text-text-primary select-none whitespace-nowrap',
        className
      )}
    >
      <div className="flex items-center gap-1">
        {label}
        <SortIcon col={col} />
      </div>
    </th>
  )

  const handleRefresh = () => {
    if (activeTab === 'crypto') refetchCrypto()
    else refetchStocks()
  }

  return (
    <PageTransition>
      <div className="flex flex-col gap-4 p-3 md:p-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl md:text-2xl font-bold text-text-primary">Asset Screener</h1>
            <p className="text-xs text-text-secondary mt-0.5">
              {filtered.length.toLocaleString()} assets
              {pages > 1 && ` • Page ${page + 1} of ${pages}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleRefresh}
              className="p-2 rounded border border-white/8 text-text-muted hover:text-amber-DEFAULT hover:border-amber-DEFAULT/30 transition-colors"
              title="Refresh"
            >
              <RefreshCw size={14} />
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={cn('p-2 rounded transition-colors', viewMode === 'table' ? 'text-amber-DEFAULT bg-amber-dim' : 'text-text-muted hover:text-text-primary')}
            >
              <List size={16} />
            </button>
            <button
              onClick={() => setViewMode('grid')}
              className={cn('p-2 rounded transition-colors', viewMode === 'grid' ? 'text-amber-DEFAULT bg-amber-dim' : 'text-text-muted hover:text-text-primary')}
            >
              <LayoutGrid size={16} />
            </button>
          </div>
        </div>

        {/* Asset Type Tabs */}
        <div className="flex items-center gap-1 p-1 bg-surface-2 rounded-lg w-fit border border-white/5">
          <button
            onClick={() => setActiveTab('crypto')}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-md text-xs font-label uppercase tracking-wider transition-all duration-200',
              activeTab === 'crypto'
                ? 'bg-amber-DEFAULT text-bg font-bold shadow-sm'
                : 'text-text-secondary hover:text-text-primary'
            )}
          >
            <TrendingUp size={12} />
            Crypto
          </button>
          <button
            onClick={() => setActiveTab('stocks')}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-md text-xs font-label uppercase tracking-wider transition-all duration-200',
              activeTab === 'stocks'
                ? 'bg-amber-DEFAULT text-bg font-bold shadow-sm'
                : 'text-text-secondary hover:text-text-primary'
            )}
          >
            <Building2 size={12} />
            Stocks
          </button>
        </div>

        {/* Filters */}
        <div className="card p-3 md:p-4 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={13} className="text-amber-DEFAULT" />
            <span className="section-label text-[10px]">Filters</span>
          </div>
          <input
            type="text"
            placeholder="Search symbol or name..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0) }}
            className="bg-surface-2 border border-white/8 rounded px-3 py-1.5 text-xs text-text-primary placeholder:text-text-muted outline-none focus:border-amber-DEFAULT/40 w-40 md:w-48"
          />
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-label text-text-muted whitespace-nowrap">24h %:</span>
            <input
              type="number"
              placeholder="-100"
              value={minChange}
              onChange={(e) => { setMinChange(+e.target.value); setPage(0) }}
              className="bg-surface-2 border border-white/8 rounded px-2 py-1 text-xs text-text-primary outline-none w-14 md:w-16 focus:border-amber-DEFAULT/40"
            />
            <span className="text-text-muted text-xs">to</span>
            <input
              type="number"
              placeholder="100"
              value={maxChange}
              onChange={(e) => { setMaxChange(+e.target.value); setPage(0) }}
              className="bg-surface-2 border border-white/8 rounded px-2 py-1 text-xs text-text-primary outline-none w-14 md:w-16 focus:border-amber-DEFAULT/40"
            />
            <span className="text-[10px] font-label text-text-muted">%</span>
          </div>
          <button
            onClick={() => { setSearch(''); setMinChange(-100); setMaxChange(100); setPage(0) }}
            className="text-xs text-text-muted hover:text-amber-DEFAULT transition-colors ml-auto"
          >
            Reset
          </button>
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={activeTab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            {/* Table view */}
            {viewMode === 'table' && (
              <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px]">
                    <thead>
                      <tr className="border-b border-white/5">
                        <ColHeader col="rank" label="#" />
                        <ColHeader col="current_price" label="Price" />
                        <ColHeader col="price_change_percentage_24h" label="24h %" />
                        <ColHeader col="market_cap" label="Mkt Cap" className="hidden sm:table-cell" />
                        <ColHeader col="volume" label="Volume" className="hidden lg:table-cell" />
                        {activeTab === 'stocks' && (
                          <th className="px-4 py-3 text-left text-[10px] font-label text-text-muted uppercase tracking-wider hidden md:table-cell">Exchange</th>
                        )}
                        {activeTab === 'crypto' && (
                          <th className="px-4 py-3 text-left text-[10px] font-label text-text-muted uppercase tracking-wider hidden md:table-cell">7D Chart</th>
                        )}
                        <th className="px-4 py-3 w-8" />
                      </tr>
                    </thead>
                    <motion.tbody variants={containerVariants} initial="hidden" animate="visible">
                      {isLoading ? (
                        <SkeletonRows cols={activeTab === 'crypto' ? 7 : 7} />
                      ) : pageItems.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="text-center py-12 text-text-muted text-sm">
                            No {activeTab} assets found matching filters
                          </td>
                        </tr>
                      ) : (
                        pageItems.map((asset, idx) => {
                          const isCrypto = asset.asset_type === 'crypto'
                          const crypto = isCrypto ? (asset as CryptoAsset) : null
                          const stock = !isCrypto ? (asset as StockAsset) : null
                          const assetId = asset.id || asset.symbol
                          const href = `/asset/${assetId}?type=${asset.asset_type}`
                          const rank = isCrypto ? (crypto?.market_cap_rank ?? (page * PAGE_SIZE + idx + 1)) : (page * PAGE_SIZE + idx + 1)
                          const mktCap = isCrypto ? crypto?.market_cap : stock?.market_cap
                          const vol = isCrypto ? crypto?.total_volume : stock?.volume

                          return (
                            <motion.tr
                              key={assetId}
                              variants={rowVariants}
                              className="border-b border-white/5 hover:bg-surface-2 cursor-pointer group"
                            >
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2 md:gap-3">
                                  <span className="font-mono text-xs text-text-muted w-5 flex-shrink-0">{rank}</span>
                                  {crypto?.image ? (
                                    <img src={crypto.image} alt={asset.name} className="w-7 h-7 rounded-full flex-shrink-0 hidden xs:block" />
                                  ) : (
                                    <div className="w-7 h-7 rounded-full bg-surface-3 flex items-center justify-center flex-shrink-0 hidden xs:block">
                                      <span className="text-[10px] font-mono text-text-muted">{asset.symbol[0]}</span>
                                    </div>
                                  )}
                                  <div>
                                    <Link
                                      to={href}
                                      className="font-mono text-xs font-medium text-text-primary hover:text-amber-DEFAULT transition-colors"
                                    >
                                      {asset.symbol}
                                    </Link>
                                    <div className="text-[10px] text-text-muted truncate max-w-[80px] md:max-w-[140px]">{asset.name}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono text-sm text-text-primary">{formatPrice(asset.current_price)}</td>
                              <td className="px-4 py-3">
                                <span className="font-mono text-sm" style={{ color: getChangeColor(asset.price_change_percentage_24h) }}>
                                  {formatPercent(asset.price_change_percentage_24h)}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-mono text-xs text-text-secondary hidden sm:table-cell">
                                {mktCap ? formatNumber(mktCap) : '—'}
                              </td>
                              <td className="px-4 py-3 font-mono text-xs text-text-secondary hidden lg:table-cell">
                                {vol ? formatNumber(vol) : '—'}
                              </td>
                              {!isCrypto && (
                                <td className="px-4 py-3 hidden md:table-cell">
                                  <span className="text-[10px] font-label text-text-muted border border-white/10 px-1.5 py-0.5 rounded">
                                    {stock?.exchange || 'US'}
                                  </span>
                                </td>
                              )}
                              {isCrypto && (
                                <td className="px-4 py-3 hidden md:table-cell">
                                  {crypto?.sparkline_7d && crypto.sparkline_7d.length > 1 && (
                                    <MiniSparkline
                                      data={crypto.sparkline_7d}
                                      width={72}
                                      height={28}
                                      positive={asset.price_change_percentage_24h >= 0}
                                    />
                                  )}
                                </td>
                              )}
                              <td className="px-4 py-3">
                                <Link
                                  to={href}
                                  className="text-[10px] font-label text-text-muted hover:text-amber-DEFAULT transition-colors opacity-0 group-hover:opacity-100"
                                >
                                  View →
                                </Link>
                              </td>
                            </motion.tr>
                          )
                        })
                      )}
                    </motion.tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Grid view */}
            {viewMode === 'grid' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                {isLoading
                  ? Array.from({ length: 12 }).map((_, i) => (
                      <div key={i} className="card skeleton rounded" style={{ height: 120 }} />
                    ))
                  : pageItems.map((asset) => <AssetCard key={asset.id || asset.symbol} asset={asset} />)
                }
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Pagination */}
        {pages > 1 && (
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <button
              onClick={() => setPage(Math.max(0, page - 1))}
              disabled={page === 0}
              className="px-3 py-1.5 text-xs font-label border border-white/10 rounded text-text-secondary hover:border-white/20 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              ← Prev
            </button>
            {Array.from({ length: Math.min(7, pages) }).map((_, i) => {
              const p = page < 4 ? i : page - 3 + i
              if (p >= pages) return null
              return (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={cn(
                    'w-8 h-8 text-xs font-mono rounded transition-colors',
                    p === page ? 'bg-amber-dim text-amber-DEFAULT border border-amber-DEFAULT/30' : 'text-text-secondary hover:text-text-primary border border-white/8'
                  )}
                >
                  {p + 1}
                </button>
              )
            })}
            <button
              onClick={() => setPage(Math.min(pages - 1, page + 1))}
              disabled={page >= pages - 1}
              className="px-3 py-1.5 text-xs font-label border border-white/10 rounded text-text-secondary hover:border-white/20 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              Next →
            </button>
          </div>
        )}
      </div>
    </PageTransition>
  )
}
