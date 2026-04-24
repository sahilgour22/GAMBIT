import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useInView } from 'framer-motion'
import { ArrowRight, ChevronDown, Zap, AlertCircle } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import HeroScene from '@/components/three/HeroScene'
import Ticker from '@/components/ui/Ticker'
import AssetCard from '@/components/ui/AssetCard'
import NewsCard from '@/components/ui/NewsCard'
import SentimentGauge from '@/components/charts/SentimentGauge'
import HeatmapGrid from '@/components/charts/HeatmapGrid'
import {
  useTopCrypto,
  useTopStocks,
  useGlobalStats,
  useFearGreed,
  useTrending,
} from '@/hooks/useMarketData'
import { useMarketAnalysis } from '@/hooks/useAIAnalysis'
import { formatNumber, formatPercent, getChangeColor } from '@/lib/utils'
import PageTransition from '@/components/layout/PageTransition'
import api from '@/lib/api'
import type { NewsArticle } from '@/types'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.07 } },
}
const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] } },
}

function StatNumber({ value, label }: { value: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true })
  return (
    <motion.div
      ref={ref}
      className="flex flex-col items-center gap-1 px-6 py-4 border-r border-white/5 last:border-0"
      initial={{ opacity: 0, y: 8 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5 }}
    >
      <span className="font-mono text-xl font-medium text-text-primary">{value}</span>
      <span className="text-[10px] font-label text-text-muted uppercase tracking-widest">{label}</span>
    </motion.div>
  )
}

function SkeletonRows({ count = 10 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3 border-b border-white/5">
          <div className="skeleton w-5 h-3 rounded" />
          <div className="skeleton w-7 h-7 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <div className="skeleton h-2.5 rounded w-16" />
            <div className="skeleton h-2 rounded w-24" />
          </div>
          <div className="skeleton h-2.5 rounded w-14" />
        </div>
      ))}
    </>
  )
}

function ErrorRow({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-text-muted text-xs">
      <AlertCircle size={14} />
      <span>Failed to load {label}. Backend may be starting up — refresh in a moment.</span>
    </div>
  )
}

export default function Home() {
  // Separate hooks — crypto loads fast, stocks load independently
  const { data: topCrypto, isLoading: cryptoLoading, error: cryptoError } = useTopCrypto(50)
  const { data: topStocks, isLoading: stocksLoading, error: stocksError } = useTopStocks('active')
  const { data: stats } = useGlobalStats()
  const { data: fearGreed } = useFearGreed()
  const { data: trending } = useTrending()
  const { data: aiAnalysis } = useMarketAnalysis()

  const { data: news } = useQuery<NewsArticle[]>({
    queryKey: ['news', 'home'],
    queryFn: async () => {
      const res = await api.get<NewsArticle[]>('/news/', { params: { limit: 8 } })
      return res.data
    },
    refetchInterval: 300_000,
    staleTime: 120_000,
    retry: 1,
  })

  return (
    <PageTransition>
      {/* ─── Hero ──────────────────────────────────────────────────────── */}
      <section className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden">
        <HeroScene />

        <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-3xl mx-auto">
          <motion.div
            className="flex items-center gap-2 mb-6 px-3 py-1.5 border border-amber-DEFAULT/20 rounded-full bg-amber-dim"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Zap size={12} className="text-amber-DEFAULT" fill="#F5A623" />
            <span className="text-[11px] font-label text-amber-DEFAULT uppercase tracking-widest">
              Live Global Markets
            </span>
          </motion.div>

          <motion.h1
            className="font-display text-7xl md:text-8xl font-bold text-amber-DEFAULT mb-4 tracking-tight leading-none"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.6 }}
          >
            GAMBIT
          </motion.h1>

          <motion.div
            className="w-24 h-px bg-amber-DEFAULT mx-auto mb-6 opacity-60"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.5, duration: 0.4 }}
          />

          <motion.p
            className="text-xl text-text-secondary font-body font-light mb-10 tracking-wide"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
          >
            A calculated move. Always two steps ahead.
          </motion.p>

          <motion.div
            className="flex items-center gap-4"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
          >
            <Link to="/dashboard">
              <motion.button
                className="flex items-center gap-2 px-6 py-3 bg-amber-DEFAULT text-bg font-label font-bold uppercase tracking-wider rounded text-sm"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                Open Dashboard <ArrowRight size={14} />
              </motion.button>
            </Link>
            <Link to="/screener">
              <motion.button
                className="flex items-center gap-2 px-6 py-3 border border-amber-DEFAULT/40 text-amber-DEFAULT font-label uppercase tracking-wider rounded text-sm hover:border-amber-DEFAULT transition-colors"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                View Markets
              </motion.button>
            </Link>
          </motion.div>
        </div>

        <motion.div
          className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2"
          animate={{ y: [0, 6, 0] }}
          transition={{ repeat: Infinity, duration: 2 }}
        >
          <span className="text-[10px] font-label text-text-muted uppercase tracking-widest">Scroll</span>
          <ChevronDown size={16} className="text-amber-DEFAULT pulse-dot" />
        </motion.div>
      </section>

      {/* ─── Ticker ────────────────────────────────────────────────────── */}
      <Ticker />

      {/* ─── Global Stats Bar ──────────────────────────────────────────── */}
      {stats && (
        <section className="bg-surface border-b border-white/5">
          <div className="flex flex-wrap items-center justify-center divide-x divide-white/5">
            <StatNumber value={formatNumber(stats.total_market_cap_usd)} label="Global Market Cap" />
            <StatNumber value={formatNumber(stats.total_volume_24h_usd)} label="24h Volume" />
            <StatNumber value={`${stats.btc_dominance.toFixed(1)}%`} label="BTC Dominance" />
            <StatNumber value={stats.active_cryptocurrencies.toLocaleString()} label="Active Cryptos" />
            {fearGreed && (
              <motion.div
                className="flex flex-col items-center gap-1 px-6 py-4"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <span
                  className="font-mono text-xl font-medium"
                  style={{
                    color: fearGreed.value > 55 ? '#00B386' : fearGreed.value < 45 ? '#FF4560' : '#F5A623',
                  }}
                >
                  {fearGreed.value}
                </span>
                <span className="text-[10px] font-label text-text-muted uppercase tracking-widest">
                  Fear & Greed
                </span>
              </motion.div>
            )}
          </div>
        </section>
      )}

      <div className="max-w-screen mx-auto px-4 md:px-6 py-10 md:py-12 flex flex-col gap-12 md:gap-16">

        {/* ─── Trending ────────────────────────────────────────────────── */}
        {trending && trending.length > 0 && (
          <motion.section
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.div variants={itemVariants} className="flex items-center gap-3 mb-6">
              <span className="section-label">Trending Right Now</span>
              <div className="flex-1 h-px bg-white/5" />
            </motion.div>
            <div className="flex gap-4 overflow-x-auto pb-4 scroll-x">
              {trending.map((asset, i) => (
                <motion.div key={asset.id} variants={itemVariants} className="flex-shrink-0">
                  <Link to={`/asset/${asset.id}?type=crypto`}>
                    <div className="card p-4 w-44 hover:border-amber-DEFAULT/20 transition-colors cursor-pointer">
                      <div className="flex items-center gap-2 mb-3">
                        {asset.image
                          ? <img src={asset.image} alt={asset.name} className="w-8 h-8 rounded-full" />
                          : <div className="w-8 h-8 rounded-full bg-surface-3 flex items-center justify-center">
                              <span className="text-xs font-mono text-text-muted">{asset.symbol[0]}</span>
                            </div>
                        }
                        <div>
                          <div className="font-mono text-xs font-medium text-text-primary">{asset.symbol}</div>
                          <div className="text-[10px] text-text-muted">#{i + 1} Trending</div>
                        </div>
                      </div>
                      {asset.current_price != null && (
                        <div className="font-mono text-sm text-text-primary">
                          ${Number(asset.current_price).toLocaleString(undefined, { maximumFractionDigits: 6 })}
                        </div>
                      )}
                      {asset.price_change_24h != null && (
                        <div className="font-mono text-xs" style={{ color: getChangeColor(asset.price_change_24h) }}>
                          {formatPercent(asset.price_change_24h)}
                        </div>
                      )}
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </motion.section>
        )}

        {/* ─── Market Overview Grid ────────────────────────────────────── */}
        <motion.section
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
        >
          <motion.div variants={itemVariants} className="flex items-center gap-3 mb-6">
            <span className="section-label">Market Overview</span>
            <div className="flex-1 h-px bg-white/5" />
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
            {/* Crypto list — loads independently */}
            <motion.div variants={itemVariants} className="lg:col-span-1 card overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
                <span className="text-xs font-label text-text-secondary uppercase tracking-wider">
                  Top Crypto
                  {cryptoLoading && (
                    <span className="ml-2 inline-flex gap-0.5">
                      {[0,1,2].map(i => <span key={i} className="loading-dot w-1 h-1 rounded-full bg-amber-DEFAULT inline-block" />)}
                    </span>
                  )}
                </span>
                <Link to="/screener?type=crypto" className="text-[10px] text-amber-DEFAULT hover:text-amber-DEFAULT/80">
                  View All →
                </Link>
              </div>
              {cryptoLoading
                ? <SkeletonRows count={12} />
                : cryptoError
                  ? <ErrorRow label="crypto" />
                  : (topCrypto || []).slice(0, 15).map((asset, i) => (
                      <AssetCard key={asset.id} asset={asset} rank={i + 1} compact />
                    ))
              }
            </motion.div>

            {/* Stocks list — loads independently (slower) */}
            <motion.div variants={itemVariants} className="lg:col-span-1 card overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
                <span className="text-xs font-label text-text-secondary uppercase tracking-wider">
                  Top Stocks
                  {stocksLoading && (
                    <span className="ml-2 inline-flex gap-0.5">
                      {[0,1,2].map(i => <span key={i} className="loading-dot w-1 h-1 rounded-full bg-amber-DEFAULT inline-block" />)}
                    </span>
                  )}
                </span>
                <Link to="/screener?type=stocks" className="text-[10px] text-amber-DEFAULT hover:text-amber-DEFAULT/80">
                  View All →
                </Link>
              </div>
              {stocksLoading
                ? <SkeletonRows count={8} />
                : stocksError
                  ? <ErrorRow label="stocks" />
                  : (topStocks || []).slice(0, 12).map((asset, i) => (
                      <AssetCard key={asset.symbol} asset={asset} rank={i + 1} compact />
                    ))
              }
            </motion.div>

            {/* Breaking news */}
            <motion.div variants={itemVariants} className="lg:col-span-1 card overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
                <span className="text-xs font-label text-text-secondary uppercase tracking-wider">Breaking News</span>
                <Link to="/news" className="text-[10px] text-amber-DEFAULT hover:text-amber-DEFAULT/80">
                  View All →
                </Link>
              </div>
              <div className="px-4 py-2">
                {!news
                  ? Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="py-3 border-b border-white/5 space-y-1.5">
                        <div className="skeleton h-2.5 rounded w-full" />
                        <div className="skeleton h-2 rounded w-3/4" />
                      </div>
                    ))
                  : news.slice(0, 8).map((article) => (
                      <NewsCard key={article.id} article={article} compact />
                    ))
                }
              </div>
            </motion.div>
          </div>
        </motion.section>

        {/* ─── AI Market Brief ─────────────────────────────────────────── */}
        {aiAnalysis && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="flex items-center gap-3 mb-6">
              <span className="section-label">AI Market Briefing</span>
              <div className="flex-1 h-px bg-white/5" />
              <span className="text-[10px] font-label text-text-muted uppercase tracking-wider">claude-powered</span>
            </div>
            <div className="card p-6 amber-glow-sm border-amber-DEFAULT/20">
              <div className="flex flex-col md:flex-row md:items-start gap-6">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <span
                      className="badge"
                      style={{
                        color: aiAnalysis.sentiment === 'Bullish' ? '#00B386' : aiAnalysis.sentiment === 'Bearish' ? '#FF4560' : '#F5A623',
                        background: aiAnalysis.sentiment === 'Bullish' ? 'rgba(0,179,134,0.1)' : aiAnalysis.sentiment === 'Bearish' ? 'rgba(255,69,96,0.1)' : 'rgba(245,166,35,0.1)',
                        border: `1px solid ${aiAnalysis.sentiment === 'Bullish' ? 'rgba(0,179,134,0.3)' : aiAnalysis.sentiment === 'Bearish' ? 'rgba(255,69,96,0.3)' : 'rgba(245,166,35,0.3)'}`,
                      }}
                    >
                      {aiAnalysis.sentiment}
                    </span>
                    <span className="font-mono text-xs text-text-muted">{aiAnalysis.sentiment_score}/100</span>
                  </div>
                  <h3 className="font-display text-xl text-text-primary mb-3">{aiAnalysis.headline}</h3>
                  <p className="text-sm text-text-secondary leading-relaxed mb-4">{aiAnalysis.market_brief}</p>
                  <div className="flex flex-col gap-2">
                    {aiAnalysis.macro_factors.map((factor, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-text-secondary">
                        <span className="text-amber-DEFAULT mt-0.5">▸</span>
                        {factor}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="md:w-64 card p-4 border-amber-DEFAULT/15">
                  <div className="section-label text-[10px] mb-3">Top Opportunity</div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="font-mono text-sm font-medium text-amber-DEFAULT">
                      {aiAnalysis.top_opportunity.asset}
                    </span>
                    <span className="badge badge-neutral text-[9px]">{aiAnalysis.top_opportunity.setup}</span>
                  </div>
                  <p className="text-xs text-text-secondary mb-3">{aiAnalysis.top_opportunity.reasoning}</p>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-label text-text-muted uppercase tracking-wider text-[9px]">R/R</span>
                    <span className="font-mono text-green-DEFAULT">{aiAnalysis.top_opportunity.risk_reward}</span>
                  </div>
                </div>
              </div>
              <p className="text-[10px] text-text-muted mt-4 pt-4 border-t border-white/5">{aiAnalysis.disclaimer}</p>
            </div>
          </motion.section>
        )}

        {/* ─── Heatmap ─────────────────────────────────────────────────── */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
        >
          <div className="flex items-center gap-3 mb-6">
            <span className="section-label">Market Heatmap</span>
            <div className="flex-1 h-px bg-white/5" />
          </div>
          <div className="card p-4">
            <HeatmapGrid />
          </div>
        </motion.section>

        {/* ─── Fear & Greed ────────────────────────────────────────────── */}
        {fearGreed && fearGreed.history && fearGreed.history.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <div className="flex items-center gap-3 mb-6">
              <span className="section-label">Market Sentiment</span>
              <div className="flex-1 h-px bg-white/5" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="card p-6 flex flex-col items-center">
                <SentimentGauge value={fearGreed.value} label="Crypto Fear & Greed" size={200} />
              </div>
              <div className="md:col-span-2 card p-6">
                <div className="section-label text-[10px] mb-4">30-Day Sentiment History</div>
                <div className="flex items-end gap-1 h-20">
                  {fearGreed.history.slice(0, 30).reverse().map((d, i) => {
                    const h = Math.max(8, (d.value / 100) * 80)
                    const color = d.value > 55 ? '#00B386' : d.value < 45 ? '#FF4560' : '#F5A623'
                    return (
                      <div
                        key={i}
                        title={`${d.value} — ${d.classification}`}
                        className="flex-1 rounded-sm cursor-pointer hover:opacity-80"
                        style={{ height: h, background: color, opacity: 0.6 }}
                      />
                    )
                  })}
                </div>
                <div className="flex items-center justify-between mt-2 text-[10px] text-text-muted font-label">
                  <span>30 DAYS AGO</span>
                  <span>TODAY</span>
                </div>
              </div>
            </div>
          </motion.section>
        )}
      </div>

      {/* ─── Footer Disclaimer ───────────────────────────────────────── */}
      <footer className="border-t border-white/5 py-8 px-6 text-center">
        <p className="text-xs text-text-muted max-w-2xl mx-auto leading-relaxed">
          GAMBIT provides educational market analysis only. This is{' '}
          <strong className="text-text-secondary">NOT financial advice</strong>.
          Trading involves significant risk of loss. Never invest more than you can afford to lose.
        </p>
      </footer>
    </PageTransition>
  )
}
