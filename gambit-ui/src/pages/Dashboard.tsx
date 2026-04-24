import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { RefreshCw, Activity, TrendingUp, TrendingDown, BarChart2 } from 'lucide-react'
import PriceChart from '@/components/charts/PriceChart'
import AIAnalysisPanel from '@/components/ui/AIAnalysisPanel'
import AssetCard from '@/components/ui/AssetCard'
import NewsCard from '@/components/ui/NewsCard'
import SentimentGauge from '@/components/charts/SentimentGauge'
import { useAppStore } from '@/store'
import { useMarketOverview, useFearGreed, useTopCrypto, useTopStocks } from '@/hooks/useMarketData'
import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import type { NewsArticle, TechnicalSignal } from '@/types'
import { formatPrice, formatNumber, formatPercent, getChangeColor, cn } from '@/lib/utils'
import PageTransition from '@/components/layout/PageTransition'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.06 } },
}
const itemVariants = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35 } },
}

function StatCard({ label, value, change, prefix = '' }: {
  label: string; value: string; change?: number; prefix?: string
}) {
  return (
    <motion.div variants={itemVariants} className="card p-4">
      <div className="text-[10px] font-label text-text-muted uppercase tracking-widest mb-2">{label}</div>
      <div className="font-mono text-xl font-medium text-text-primary">{prefix}{value}</div>
      {change != null && (
        <div className="font-mono text-xs mt-1" style={{ color: getChangeColor(change) }}>
          {change >= 0 ? '▲' : '▼'} {Math.abs(change).toFixed(2)}% (24h)
        </div>
      )}
    </motion.div>
  )
}

type TabType = 'technicals' | 'movers' | 'news'

export default function Dashboard() {
  const { selectedAsset, selectedAssetType, setSelectedAsset } = useAppStore()
  const livePrices = useAppStore((s) => s.livePrices)
  const [activeTab, setActiveTab] = useState<TabType>('movers')

  const { data: overview } = useMarketOverview()
  const { data: fearGreed } = useFearGreed()
  const { data: topCrypto } = useTopCrypto(50)
  const { data: topStocks } = useTopStocks('active')
  const { data: topStocksGainers } = useTopStocks('gainers')
  const { data: topStocksLosers } = useTopStocks('losers')

  const { data: assetData } = useQuery({
    queryKey: ['asset', selectedAsset, selectedAssetType],
    queryFn: async () => {
      const res = await api.get(`/asset/${selectedAsset}`, { params: { asset_type: selectedAssetType } })
      return res.data
    },
    enabled: !!selectedAsset,
    refetchInterval: 60_000,
  })

  const { data: news } = useQuery<NewsArticle[]>({
    queryKey: ['news', 'dashboard'],
    queryFn: async () => {
      const res = await api.get<NewsArticle[]>('/news/', { params: { limit: 10 } })
      return res.data
    },
    refetchInterval: 300_000,
  })

  const stats = overview?.global_stats
  const fg = fearGreed || overview?.fear_greed
  const asset = assetData?.asset
  const technicals: TechnicalSignal | null = assetData?.technicals || null

  const live = asset ? livePrices[asset.symbol] : null
  const currentPrice = live?.price || asset?.current_price || 0
  const change24h = live?.change_24h || asset?.price_change_percentage_24h || 0

  const gainers = (topCrypto || []).sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h).slice(0, 5)
  const losers = (topCrypto || []).sort((a, b) => a.price_change_percentage_24h - b.price_change_percentage_24h).slice(0, 5)
  const stockGainers = (topStocksGainers || []).slice(0, 5)
  const stockLosers = (topStocksLosers || []).slice(0, 5)

  const TABS: { key: TabType; label: string; icon: React.FC<{ size?: number }> }[] = [
    { key: 'movers', label: 'Market Movers', icon: Activity as React.FC<{ size?: number }> },
    { key: 'technicals', label: 'Technicals', icon: BarChart2 as React.FC<{ size?: number }> },
    { key: 'news', label: 'News', icon: () => <span>📰</span> },
  ]

  return (
    <PageTransition>
      <div className="flex flex-col gap-4 p-3 md:p-6">
        {/* Top stat cards */}
        <motion.div
          className="grid grid-cols-2 md:grid-cols-4 gap-4"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          <StatCard
            label="Global Market Cap"
            value={stats ? formatNumber(stats.total_market_cap_usd) : '—'}
            change={stats?.market_cap_change_24h}
          />
          <StatCard
            label="24h Volume"
            value={stats ? formatNumber(stats.total_volume_24h_usd) : '—'}
          />
          <StatCard
            label="BTC Dominance"
            value={stats ? `${stats.btc_dominance.toFixed(1)}%` : '—'}
          />
          {fg && (
            <motion.div variants={itemVariants} className="card p-4 flex flex-col items-center justify-center">
              <div className="text-[10px] font-label text-text-muted uppercase tracking-widest mb-1">Fear & Greed</div>
              <SentimentGauge value={fg.value} size={120} />
            </motion.div>
          )}
        </motion.div>

        {/* Main content: Chart + AI Panel */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Chart area */}
          <motion.div
            className="xl:col-span-7 card overflow-hidden"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
          >
            {/* Asset selector */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
              <div className="flex items-center gap-3">
                {asset?.image && <img src={asset.image} alt={asset.name} className="w-7 h-7 rounded-full" />}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-medium text-text-primary">{asset?.symbol || selectedAsset.toUpperCase()}</span>
                    <span
                      className="font-mono text-lg font-medium"
                      style={{ color: getChangeColor(change24h) }}
                    >
                      {formatPrice(currentPrice)}
                    </span>
                  </div>
                  <span className="font-mono text-xs" style={{ color: getChangeColor(change24h) }}>
                    {formatPercent(change24h)} (24h)
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={`${selectedAsset}:${selectedAssetType}`}
                  onChange={(e) => {
                    const [sym, type] = e.target.value.split(':')
                    setSelectedAsset(sym, type)
                  }}
                  className="bg-surface-2 text-xs font-mono text-text-secondary border border-white/8 rounded px-2 py-1 outline-none"
                >
                  <optgroup label="Crypto">
                    {['bitcoin', 'ethereum', 'solana', 'binancecoin', 'ripple'].map((id) => (
                      <option key={id} value={`${id}:crypto`}>{id.toUpperCase()}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Stocks">
                    {['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'TSLA', 'AMZN'].map((sym) => (
                      <option key={sym} value={`${sym}:stock`}>{sym}</option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>

            <PriceChart symbol={selectedAsset} assetType={selectedAssetType} height={380} />
          </motion.div>

          {/* AI Analysis */}
          <motion.div
            className="xl:col-span-5"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
          >
            <AIAnalysisPanel
              symbol={selectedAsset.toUpperCase()}
              assetType={selectedAssetType}
              currentPrice={currentPrice}
              technicals={technicals}
            />
          </motion.div>
        </div>

        {/* Bottom tabbed section */}
        <motion.div
          className="card overflow-hidden"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <div className="flex items-center border-b border-white/5">
            {TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={cn(
                  'flex items-center gap-2 px-5 py-3 text-xs font-label uppercase tracking-wider transition-colors',
                  activeTab === key
                    ? 'text-amber-DEFAULT border-b border-amber-DEFAULT'
                    : 'text-text-secondary hover:text-text-primary'
                )}
              >
                <Icon size={12} />
                {label}
              </button>
            ))}
          </div>

          <div className="p-4">
            {activeTab === 'movers' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
                {/* Crypto Gainers */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <TrendingUp size={12} className="text-green-DEFAULT" />
                    <span className="section-label text-[10px]">Crypto Gainers</span>
                  </div>
                  {gainers.map((asset) => <AssetCard key={asset.id} asset={asset} compact />)}
                </div>
                {/* Crypto Losers */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <TrendingDown size={12} className="text-red-DEFAULT" />
                    <span className="section-label text-[10px]">Crypto Losers</span>
                  </div>
                  {losers.map((asset) => <AssetCard key={asset.id} asset={asset} compact />)}
                </div>
                {/* Stock Gainers */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <TrendingUp size={12} className="text-teal-DEFAULT" />
                    <span className="section-label text-[10px]">Stock Gainers</span>
                  </div>
                  {stockGainers.length > 0
                    ? stockGainers.map((asset) => <AssetCard key={asset.id || asset.symbol} asset={asset} compact />)
                    : <div className="text-xs text-text-muted py-4">Loading stock data...</div>
                  }
                </div>
                {/* Stock Losers */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <TrendingDown size={12} className="text-red-DEFAULT/70" />
                    <span className="section-label text-[10px]">Stock Losers</span>
                  </div>
                  {stockLosers.length > 0
                    ? stockLosers.map((asset) => <AssetCard key={asset.id || asset.symbol} asset={asset} compact />)
                    : <div className="text-xs text-text-muted py-4">Loading stock data...</div>
                  }
                </div>
              </div>
            )}

            {activeTab === 'technicals' && technicals && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="card p-4">
                  <div className="text-[10px] font-label text-text-muted uppercase mb-2">RSI (14)</div>
                  <div className="font-mono text-2xl font-medium" style={{
                    color: technicals.rsi < 30 ? '#00B386' : technicals.rsi > 70 ? '#FF4560' : '#F5A623'
                  }}>
                    {technicals.rsi.toFixed(1)}
                  </div>
                  <div className="text-xs text-text-muted mt-1">
                    {technicals.rsi < 30 ? 'Oversold' : technicals.rsi > 70 ? 'Overbought' : 'Neutral'}
                  </div>
                  <div className="mt-2 h-1 bg-surface-3 rounded">
                    <div className="h-full rounded" style={{
                      width: `${technicals.rsi}%`,
                      background: technicals.rsi < 30 ? '#00B386' : technicals.rsi > 70 ? '#FF4560' : '#F5A623'
                    }} />
                  </div>
                </div>
                <div className="card p-4">
                  <div className="text-[10px] font-label text-text-muted uppercase mb-2">MACD</div>
                  <div className={cn('font-mono text-2xl font-medium', technicals.macd.histogram >= 0 ? 'text-green-DEFAULT' : 'text-red-DEFAULT')}>
                    {technicals.macd.histogram >= 0 ? '▲' : '▼'}
                  </div>
                  <div className="font-mono text-xs text-text-secondary mt-1">{technicals.macd.histogram.toFixed(4)}</div>
                </div>
                <div className="card p-4">
                  <div className="text-[10px] font-label text-text-muted uppercase mb-2">Signal</div>
                  <div className="font-label text-sm font-bold uppercase tracking-wider" style={{
                    color: technicals.signal.includes('BUY') ? '#00B386' : technicals.signal.includes('SELL') ? '#FF4560' : '#F5A623'
                  }}>
                    {technicals.signal.replace('_', ' ')}
                  </div>
                  <div className="mt-2 h-1.5 bg-surface-3 rounded">
                    <div className="h-full rounded bg-amber-DEFAULT" style={{ width: `${technicals.signal_strength}%` }} />
                  </div>
                </div>
                <div className="card p-4">
                  <div className="text-[10px] font-label text-text-muted uppercase mb-2">Bollinger %B</div>
                  <div className="font-mono text-2xl font-medium text-text-primary">
                    {(technicals.bollinger_bands.percent_b * 100).toFixed(0)}%
                  </div>
                  <div className="text-xs text-text-muted mt-1">
                    {technicals.bollinger_bands.percent_b < 0.2 ? 'Near Lower Band' :
                     technicals.bollinger_bands.percent_b > 0.8 ? 'Near Upper Band' : 'Mid Range'}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'news' && (
              <div className="flex flex-col divide-y divide-white/5">
                {news?.slice(0, 10).map((article) => (
                  <NewsCard key={article.id} article={article} compact />
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </PageTransition>
  )
}
