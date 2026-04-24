import { useParams, useSearchParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { Star, Globe, Twitter, Github, ExternalLink } from 'lucide-react'
import api from '@/lib/api'
import PriceChart from '@/components/charts/PriceChart'
import AIAnalysisPanel from '@/components/ui/AIAnalysisPanel'
import NewsCard from '@/components/ui/NewsCard'
import PriceParticles from '@/components/three/PriceParticles'
import { useAppStore } from '@/store'
import { formatPrice, formatNumber, formatPercent, getChangeColor, cn } from '@/lib/utils'
import PageTransition from '@/components/layout/PageTransition'
import type { NewsArticle, TechnicalSignal } from '@/types'

export default function Asset() {
  const { symbol = '' } = useParams()
  const [searchParams] = useSearchParams()
  const assetType = searchParams.get('type') || 'auto'

  const { data, isLoading, error } = useQuery({
    queryKey: ['asset', symbol, assetType],
    queryFn: async () => {
      const res = await api.get(`/asset/${symbol}`, { params: { asset_type: assetType } })
      return res.data
    },
    enabled: !!symbol,
    refetchInterval: 60_000,
  })

  const { data: news } = useQuery<NewsArticle[]>({
    queryKey: ['asset-news', symbol],
    queryFn: async () => {
      const res = await api.get<NewsArticle[]>(`/news/asset/${symbol.toUpperCase()}`, { params: { limit: 8 } })
      return res.data
    },
    enabled: !!symbol,
    refetchInterval: 300_000,
  })

  const livePrices = useAppStore((s) => s.livePrices)
  const isInWatchlist = useAppStore((s) => s.isInWatchlist)
  const addToWatchlist = useAppStore((s) => s.addToWatchlist)
  const removeFromWatchlist = useAppStore((s) => s.removeFromWatchlist)

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6 p-6">
        {[300, 500, 400].map((h, i) => (
          <div key={i} className="card skeleton rounded" style={{ height: h }} />
        ))}
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <p className="text-text-secondary">Asset not found or error loading data.</p>
        <Link to="/" className="text-amber-DEFAULT text-sm hover:underline">← Back to Markets</Link>
      </div>
    )
  }

  const asset = data.asset
  const technicals: TechnicalSignal | null = data.technicals || null
  const fundamentals = data.fundamentals || null

  const live = livePrices[asset.symbol]
  const price = live?.price || asset.current_price
  const change24h = live?.change_24h || asset.price_change_percentage_24h
  const changeColor = getChangeColor(change24h)

  const inWatchlist = isInWatchlist(asset.symbol)
  const toggleWatchlist = () => {
    if (inWatchlist) removeFromWatchlist(asset.symbol)
    else addToWatchlist({ symbol: asset.symbol, name: asset.name, asset_type: data.asset_type, addedAt: Date.now() })
  }

  const isCrypto = data.asset_type === 'crypto'

  return (
    <PageTransition>
      {/* Hero banner */}
      <div className="relative bg-surface border-b border-white/5 overflow-hidden">
        <PriceParticles changePercent={change24h} height={160} />
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center gap-4 px-4 md:px-6 py-5 md:py-8">
          {asset.image && <img src={asset.image} alt={asset.name} className="w-10 h-10 md:w-14 md:h-14 rounded-full flex-shrink-0" />}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 md:gap-3 mb-1 flex-wrap">
              <h1 className="font-display text-xl md:text-2xl font-bold text-text-primary">{asset.name}</h1>
              <span className="font-mono text-xs md:text-sm text-text-muted">{asset.symbol}</span>
              {asset.market_cap_rank && (
                <span className="badge badge-neutral text-[9px]">#{asset.market_cap_rank}</span>
              )}
            </div>
            <div className="flex items-center gap-3 md:gap-4 flex-wrap">
              <span className="font-mono text-2xl md:text-3xl font-medium text-text-primary">{formatPrice(price)}</span>
              <span className="font-mono text-base md:text-lg" style={{ color: changeColor }}>
                {formatPercent(change24h)} (24h)
              </span>
            </div>
          </div>
          <button
            onClick={toggleWatchlist}
            className={cn(
              'flex items-center gap-2 px-3 md:px-4 py-2 border rounded text-sm font-label uppercase tracking-wider transition-colors flex-shrink-0',
              inWatchlist
                ? 'border-amber-DEFAULT bg-amber-dim text-amber-DEFAULT'
                : 'border-white/10 text-text-secondary hover:border-amber-DEFAULT/40 hover:text-amber-DEFAULT'
            )}
          >
            <Star size={13} className={inWatchlist ? 'fill-amber-DEFAULT' : ''} />
            <span className="hidden sm:inline">{inWatchlist ? 'Watching' : 'Add to Watchlist'}</span>
          </button>
        </div>

        {/* Quick stats */}
        <div className="flex flex-wrap gap-4 md:gap-6 px-4 md:px-6 pb-5 md:pb-6">
          {[
            { label: '24h High', value: formatPrice(asset.high_24h) },
            { label: '24h Low', value: formatPrice(asset.low_24h) },
            { label: 'Market Cap', value: asset.market_cap ? formatNumber(asset.market_cap) : '—' },
            { label: '24h Volume', value: asset.total_volume ? formatNumber(asset.total_volume) : (asset.volume ? formatNumber(asset.volume) : '—') },
          ].map(({ label, value }) => (
            <div key={label}>
              <div className="text-[10px] font-label text-text-muted uppercase tracking-widest mb-0.5">{label}</div>
              <div className="font-mono text-sm text-text-primary">{value}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4 md:gap-6 p-3 md:p-6">
        {/* Chart + AI Analysis */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 card overflow-hidden">
            <PriceChart symbol={symbol} assetType={assetType} height={420} />
          </div>
          <div className="xl:col-span-5">
            <AIAnalysisPanel
              symbol={isCrypto ? symbol : asset.symbol}
              assetType={assetType}
              currentPrice={price}
              technicals={technicals}
            />
          </div>
        </div>

        {/* About + Fundamentals */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* About */}
          {(asset.description || fundamentals?.description) && (
            <div className="card p-6">
              <div className="section-label mb-4">About</div>
              <p className="text-sm text-text-secondary leading-relaxed line-clamp-6">
                {(asset.description || fundamentals?.description || '').replace(/<[^>]*>/g, '')}
              </p>
              <div className="flex items-center gap-3 mt-4">
                {(asset.homepage || fundamentals?.website) && (
                  <a href={asset.homepage || fundamentals?.website} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs text-text-muted hover:text-amber-DEFAULT transition-colors">
                    <Globe size={12} /> Website
                  </a>
                )}
                {asset.twitter && (
                  <a href={`https://twitter.com/${asset.twitter}`} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs text-text-muted hover:text-teal-DEFAULT transition-colors">
                    <Twitter size={12} /> Twitter
                  </a>
                )}
                {asset.github && (
                  <a href={asset.github} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs text-text-muted hover:text-text-primary transition-colors">
                    <Github size={12} /> GitHub
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Fundamentals for stocks */}
          {fundamentals && (
            <div className="card p-6">
              <div className="section-label mb-4">Fundamentals</div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'P/E Ratio', value: fundamentals.pe_ratio?.toFixed(2) },
                  { label: 'P/B Ratio', value: fundamentals.pb_ratio?.toFixed(2) },
                  { label: 'Dividend Yield', value: fundamentals.dividend_yield ? `${(fundamentals.dividend_yield * 100).toFixed(2)}%` : null },
                  { label: 'Beta', value: fundamentals.beta?.toFixed(2) },
                  { label: 'Revenue', value: fundamentals.revenue ? formatNumber(fundamentals.revenue) : null },
                  { label: 'EPS', value: fundamentals.eps?.toFixed(2) },
                  { label: '52W High', value: fundamentals.fifty_two_week_high ? formatPrice(fundamentals.fifty_two_week_high) : null },
                  { label: '52W Low', value: fundamentals.fifty_two_week_low ? formatPrice(fundamentals.fifty_two_week_low) : null },
                ].filter(({ value }) => value).map(({ label, value }) => (
                  <div key={label}>
                    <div className="text-[10px] font-label text-text-muted uppercase tracking-widest mb-0.5">{label}</div>
                    <div className="font-mono text-sm text-text-primary">{value}</div>
                  </div>
                ))}
              </div>
              {fundamentals.recommendation && (
                <div className="mt-4 pt-4 border-t border-white/5 flex items-center gap-2">
                  <span className="text-[10px] font-label text-text-muted uppercase tracking-wider">Analyst Rec.</span>
                  <span className="font-label text-sm font-bold uppercase tracking-wider" style={{
                    color: fundamentals.recommendation.includes('buy') ? '#00B386' :
                           fundamentals.recommendation.includes('sell') ? '#FF4560' : '#F5A623'
                  }}>
                    {fundamentals.recommendation.toUpperCase()}
                  </span>
                  {fundamentals.analyst_target && (
                    <span className="font-mono text-xs text-text-secondary ml-auto">
                      Target: {formatPrice(fundamentals.analyst_target)}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Crypto: tokenomics */}
          {isCrypto && asset.circulating_supply && (
            <div className="card p-6">
              <div className="section-label mb-4">Supply & Market Data</div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Circulating Supply', value: asset.circulating_supply?.toLocaleString() },
                  { label: 'Total Supply', value: asset.total_supply?.toLocaleString() ?? '∞' },
                  { label: 'ATH', value: asset.ath ? formatPrice(asset.ath) : null },
                  { label: 'ATH Change', value: asset.ath_change_percentage ? formatPercent(asset.ath_change_percentage) : null },
                  { label: 'Dev Score', value: asset.developer_score?.toFixed(0) },
                  { label: 'Community', value: asset.community_score?.toFixed(0) },
                ].filter(({ value }) => value).map(({ label, value }) => (
                  <div key={label}>
                    <div className="text-[10px] font-label text-text-muted uppercase tracking-widest mb-0.5">{label}</div>
                    <div className="font-mono text-sm text-text-primary">{value}</div>
                  </div>
                ))}
              </div>
              {asset.categories?.length > 0 && (
                <div className="mt-4 pt-4 border-t border-white/5">
                  <div className="text-[10px] font-label text-text-muted uppercase tracking-widest mb-2">Categories</div>
                  <div className="flex flex-wrap gap-2">
                    {asset.categories.slice(0, 5).map((cat: string) => (
                      <span key={cat} className="text-[10px] font-label border border-white/10 px-2 py-0.5 rounded text-text-secondary">
                        {cat}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* News Timeline */}
        {news && news.length > 0 && (
          <div className="card p-6">
            <div className="section-label mb-4">Latest News</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {news.map((article) => <NewsCard key={article.id} article={article} />)}
            </div>
          </div>
        )}

        {/* Disclaimer */}
        <p className="text-[10px] text-text-muted text-center">
          GAMBIT provides educational analysis only. Not financial advice. Trading involves significant risk of loss.
        </p>
      </div>
    </PageTransition>
  )
}
