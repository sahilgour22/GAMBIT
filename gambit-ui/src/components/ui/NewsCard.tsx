import { motion } from 'framer-motion'
import { ExternalLink, Clock } from 'lucide-react'
import type { NewsArticle } from '@/types'
import { timeAgo, truncate, cn } from '@/lib/utils'

const SENTIMENT_CONFIG = {
  bullish: { label: 'Bullish', color: '#00B386', bg: 'rgba(0,179,134,0.1)', border: 'rgba(0,179,134,0.2)' },
  bearish: { label: 'Bearish', color: '#FF4560', bg: 'rgba(255,69,96,0.1)', border: 'rgba(255,69,96,0.2)' },
  neutral: { label: 'Neutral', color: '#9B9692', bg: 'rgba(155,150,146,0.1)', border: 'rgba(155,150,146,0.2)' },
}

interface NewsCardProps {
  article: NewsArticle
  compact?: boolean
}

export default function NewsCard({ article, compact = false }: NewsCardProps) {
  const sentiment = SENTIMENT_CONFIG[article.sentiment as keyof typeof SENTIMENT_CONFIG] || SENTIMENT_CONFIG.neutral

  if (compact) {
    return (
      <motion.a
        href={article.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex gap-3 py-3 border-b border-white/5 hover:bg-surface-2 px-3 -mx-3 rounded group"
        whileHover={{ x: 2 }}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {article.source_domain && (
              <img
                src={`https://logo.clearbit.com/${article.source_domain}`}
                alt={article.source}
                className="w-3.5 h-3.5 rounded-sm"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
              />
            )}
            <span className="text-[10px] font-label text-text-muted uppercase tracking-wider">{article.source}</span>
            <span className="text-[10px] text-text-muted flex items-center gap-0.5">
              <Clock size={9} />
              {timeAgo(article.published_at)}
            </span>
          </div>
          <p className="text-xs text-text-primary leading-snug group-hover:text-white transition-colors">
            {truncate(article.title, 90)}
          </p>
          <div className="flex items-center gap-2 mt-1.5">
            <span
              className="badge text-[9px]"
              style={{ color: sentiment.color, background: sentiment.bg, border: `1px solid ${sentiment.border}` }}
            >
              {sentiment.label}
            </span>
            {article.mentioned_assets.slice(0, 3).map((asset) => (
              <span key={asset} className="text-[9px] font-mono text-text-muted border border-white/10 px-1.5 py-0.5 rounded">
                {asset}
              </span>
            ))}
          </div>
        </div>
      </motion.a>
    )
  }

  return (
    <motion.div
      className="card p-4 flex flex-col gap-3"
      whileHover={{ y: -2, borderColor: 'rgba(255,255,255,0.1)' }}
      transition={{ duration: 0.2 }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            {article.source_domain && (
              <img
                src={`https://logo.clearbit.com/${article.source_domain}`}
                alt={article.source}
                className="w-4 h-4 rounded-sm"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
              />
            )}
            <span className="text-[10px] font-label text-text-muted uppercase tracking-wider">{article.source}</span>
            <span className="text-[10px] text-text-muted flex items-center gap-1">
              <Clock size={9} />
              {timeAgo(article.published_at)}
            </span>
            {article.is_trending && (
              <span className="badge badge-bullish text-[9px]">Trending</span>
            )}
          </div>
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-text-primary leading-snug hover:text-white transition-colors"
          >
            {article.title}
          </a>
          {article.description && (
            <p className="text-xs text-text-secondary mt-1.5 leading-relaxed">
              {truncate(article.description, 150)}
            </p>
          )}
        </div>
        {article.image_url && (
          <img
            src={article.image_url}
            alt=""
            className="w-20 h-16 rounded object-cover flex-shrink-0 opacity-80"
            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
          />
        )}
      </div>

      {/* Sentiment bar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 h-0.5 rounded bg-surface-3">
          <div
            className="h-full rounded transition-all"
            style={{
              width: `${article.sentiment_score}%`,
              background: sentiment.color,
            }}
          />
        </div>
        <span
          className="badge text-[9px]"
          style={{ color: sentiment.color, background: sentiment.bg, border: `1px solid ${sentiment.border}` }}
        >
          {sentiment.label}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {article.mentioned_assets.slice(0, 4).map((asset) => (
          <span key={asset} className="text-[10px] font-mono text-text-secondary border border-white/10 px-2 py-0.5 rounded hover:border-amber-DEFAULT/30 cursor-pointer transition-colors">
            {asset}
          </span>
        ))}
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto text-text-muted hover:text-amber-DEFAULT transition-colors"
        >
          <ExternalLink size={12} />
        </a>
      </div>
    </motion.div>
  )
}
