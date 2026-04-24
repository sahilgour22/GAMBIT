import { useState } from 'react'
import { motion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import { RefreshCw, TrendingUp, Minus, TrendingDown } from 'lucide-react'
import api from '@/lib/api'
import NewsCard from '@/components/ui/NewsCard'
import PageTransition from '@/components/layout/PageTransition'
import type { NewsArticle } from '@/types'
import { cn } from '@/lib/utils'

type FilterType = 'all' | 'bullish' | 'neutral' | 'bearish'
type CategoryType = 'all' | 'crypto' | 'finance' | 'asset'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
}
const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
}

export default function News() {
  const [sentimentFilter, setSentimentFilter] = useState<FilterType>('all')
  const [categoryFilter, setCategoryFilter] = useState<CategoryType>('all')

  const { data: articles, isLoading, refetch, isFetching } = useQuery<NewsArticle[]>({
    queryKey: ['news', 'all'],
    queryFn: async () => {
      const res = await api.get<NewsArticle[]>('/news/', { params: { limit: 40 } })
      return res.data
    },
    refetchInterval: 300_000,
  })

  const filtered = (articles || []).filter((a) => {
    const sentimentMatch = sentimentFilter === 'all' || a.sentiment === sentimentFilter
    const categoryMatch = categoryFilter === 'all' || a.category === categoryFilter
    return sentimentMatch && categoryMatch
  })

  const sentimentCounts = {
    all: articles?.length || 0,
    bullish: articles?.filter((a) => a.sentiment === 'bullish').length || 0,
    neutral: articles?.filter((a) => a.sentiment === 'neutral').length || 0,
    bearish: articles?.filter((a) => a.sentiment === 'bearish').length || 0,
  }

  const SENTIMENT_FILTERS: { key: FilterType; label: string; color: string; icon: React.FC }[] = [
    { key: 'all', label: 'All', color: '#9B9692', icon: Minus },
    { key: 'bullish', label: 'Bullish', color: '#00B386', icon: TrendingUp },
    { key: 'neutral', label: 'Neutral', color: '#F5A623', icon: Minus },
    { key: 'bearish', label: 'Bearish', color: '#FF4560', icon: TrendingDown },
  ]

  const CATEGORY_FILTERS: { key: CategoryType; label: string }[] = [
    { key: 'all', label: 'All Sources' },
    { key: 'crypto', label: 'Crypto' },
    { key: 'finance', label: 'Finance' },
    { key: 'asset', label: 'Asset-Specific' },
  ]

  return (
    <PageTransition>
      <div className="flex flex-col gap-6 p-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-text-primary">Market Intelligence</h1>
            <p className="text-sm text-text-secondary mt-1">Real-time financial news with AI sentiment analysis</p>
          </div>
          <button
            onClick={() => refetch()}
            className={cn(
              'flex items-center gap-2 px-3 py-2 border border-white/10 rounded text-xs font-label text-text-secondary hover:text-text-primary hover:border-white/20 transition-colors',
              isFetching && 'opacity-50'
            )}
          >
            <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {/* Sentiment summary cards */}
        <div className="grid grid-cols-4 gap-3">
          {SENTIMENT_FILTERS.map(({ key, label, color, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setSentimentFilter(key)}
              className={cn(
                'card p-3 flex flex-col gap-1 text-left transition-colors',
                sentimentFilter === key ? 'border-white/20' : 'hover:border-white/12'
              )}
            >
              <div className="flex items-center justify-between">
                <Icon />
                <span className="font-mono text-lg font-medium" style={{ color }}>
                  {sentimentCounts[key]}
                </span>
              </div>
              <span className="text-[10px] font-label uppercase tracking-wider text-text-muted">{label}</span>
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          {CATEGORY_FILTERS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setCategoryFilter(key)}
              className={cn(
                'px-3 py-1.5 text-xs font-label uppercase tracking-wider rounded border transition-colors',
                categoryFilter === key
                  ? 'border-amber-DEFAULT/40 text-amber-DEFAULT bg-amber-dim'
                  : 'border-white/8 text-text-secondary hover:border-white/15 hover:text-text-primary'
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Articles grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="card h-48 skeleton" />
            ))}
          </div>
        ) : (
          <motion.div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            key={`${sentimentFilter}-${categoryFilter}`}
          >
            {filtered.map((article) => (
              <motion.div key={article.id} variants={itemVariants}>
                <NewsCard article={article} />
              </motion.div>
            ))}
            {filtered.length === 0 && (
              <div className="col-span-3 text-center py-16 text-text-muted">
                No articles matching the selected filters.
              </div>
            )}
          </motion.div>
        )}
      </div>
    </PageTransition>
  )
}
