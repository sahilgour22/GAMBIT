import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { RefreshCw, TrendingUp, TrendingDown, Minus, Target, ShieldAlert, Info, ChevronRight } from 'lucide-react'
import { useAssetAnalysis, useRefreshAssetAnalysis } from '@/hooks/useAIAnalysis'
import { formatPrice, formatPercent, getSentimentColor, cn } from '@/lib/utils'
import type { TechnicalSignal } from '@/types'

interface AIAnalysisPanelProps {
  symbol: string
  assetType?: string
  currentPrice?: number
  technicals?: TechnicalSignal | null
}

function SentimentIcon({ sentiment }: { sentiment: string }) {
  if (sentiment === 'Bullish') return <TrendingUp size={14} className="text-green-DEFAULT" />
  if (sentiment === 'Bearish') return <TrendingDown size={14} className="text-red-DEFAULT" />
  return <Minus size={14} className="text-text-secondary" />
}

function RSIGauge({ value }: { value: number }) {
  const color = value < 30 ? '#00B386' : value > 70 ? '#FF4560' : '#F5A623'
  const label = value < 30 ? 'Oversold' : value > 70 ? 'Overbought' : 'Neutral'
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-label text-text-muted uppercase tracking-wider">RSI(14)</span>
        <span className="font-mono text-xs" style={{ color }}>{value.toFixed(1)} — {label}</span>
      </div>
      <div className="h-1 bg-surface-3 rounded relative">
        <div
          className="h-full rounded transition-all"
          style={{ width: `${value}%`, background: color }}
        />
        <div className="absolute top-0 bottom-0 w-px bg-red-DEFAULT/40" style={{ left: '70%' }} />
        <div className="absolute top-0 bottom-0 w-px bg-green-DEFAULT/40" style={{ left: '30%' }} />
      </div>
    </div>
  )
}

export default function AIAnalysisPanel({ symbol, assetType = 'auto', currentPrice, technicals }: AIAnalysisPanelProps) {
  const [expanded, setExpanded] = useState(true)
  const { data: analysis, isLoading, error } = useAssetAnalysis(symbol, assetType)
  const refreshMutation = useRefreshAssetAnalysis()

  const handleRefresh = () => {
    refreshMutation.mutate({ symbol, assetType })
  }

  const price = currentPrice || analysis?.current_price || 0
  const sentimentColor = analysis ? getSentimentColor(analysis.sentiment) : '#9B9692'

  if (isLoading) {
    return (
      <div className="card p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="section-label">AI Analysis</span>
          <div className="loading-dot-group flex gap-1">
            <div className="loading-dot w-1.5 h-1.5 rounded-full bg-amber-DEFAULT" />
            <div className="loading-dot w-1.5 h-1.5 rounded-full bg-amber-DEFAULT" />
            <div className="loading-dot w-1.5 h-1.5 rounded-full bg-amber-DEFAULT" />
          </div>
        </div>
        {[120, 80, 100].map((w, i) => (
          <div key={i} className="skeleton h-3 rounded" style={{ width: `${w}%` }} />
        ))}
      </div>
    )
  }

  if (error && !analysis) {
    return (
      <div className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="section-label">AI Analysis</span>
          <button onClick={handleRefresh} className="text-text-muted hover:text-amber-DEFAULT transition-colors">
            <RefreshCw size={12} />
          </button>
        </div>
        <p className="text-xs text-text-secondary">Analysis unavailable. Check your API key configuration.</p>
      </div>
    )
  }

  return (
    <div className="card flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <span className="section-label">AI Analysis</span>
          {analysis && (
            <motion.span
              key={analysis.sentiment}
              className="badge"
              style={{ color: sentimentColor, background: `${sentimentColor}18`, border: `1px solid ${sentimentColor}33` }}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 300 }}
            >
              <SentimentIcon sentiment={analysis.sentiment} />
              <span className="ml-1">{analysis.sentiment}</span>
            </motion.span>
          )}
        </div>
        <button
          onClick={handleRefresh}
          className={cn('text-text-muted hover:text-amber-DEFAULT transition-colors', refreshMutation.isPending && 'animate-spin')}
        >
          <RefreshCw size={12} />
        </button>
      </div>

      {analysis && (
        <div className="flex flex-col gap-0 overflow-y-auto" style={{ maxHeight: 480 }}>
          {/* Sentiment score */}
          <div className="px-4 py-3 border-b border-white/5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-label text-text-muted uppercase tracking-wider">Confidence</span>
              <span className="text-xs font-mono text-text-secondary">{analysis.confidence} • {analysis.timeframe}</span>
            </div>
            <div className="h-1.5 bg-surface-3 rounded">
              <motion.div
                className="h-full rounded"
                style={{ background: sentimentColor }}
                initial={{ width: 0 }}
                animate={{ width: `${analysis.sentiment_score}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
              />
            </div>
          </div>

          {/* Trade setup */}
          <div className="px-4 py-3 border-b border-white/5">
            <div className="flex items-center gap-1.5 mb-2">
              <Target size={11} className="text-amber-DEFAULT" />
              <span className="section-label text-[10px]">Trade Setup</span>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">{analysis.trade_setup}</p>
          </div>

          {/* Key levels */}
          <div className="px-4 py-3 border-b border-white/5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[10px] font-label text-text-muted uppercase tracking-wider block mb-1">Entry Zone</span>
                <span className="font-mono text-xs text-text-primary">
                  {formatPrice(analysis.entry_zone_low)} – {formatPrice(analysis.entry_zone_high)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-label text-text-muted uppercase tracking-wider block mb-1">Target</span>
                <span className="font-mono text-xs text-green-DEFAULT">{formatPrice(analysis.target_price)}</span>
              </div>
              <div>
                <span className="text-[10px] font-label text-text-muted uppercase tracking-wider block mb-1">Stop Loss</span>
                <span className="font-mono text-xs text-red-DEFAULT">{formatPrice(analysis.stop_loss)}</span>
              </div>
              <div>
                <span className="text-[10px] font-label text-text-muted uppercase tracking-wider block mb-1">Risk/Reward</span>
                <span className="font-mono text-xs text-amber-DEFAULT">{analysis.risk_reward}</span>
              </div>
            </div>
          </div>

          {/* Key levels */}
          <div className="px-4 py-3 border-b border-white/5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[10px] font-label text-text-muted uppercase tracking-wider block mb-1">Support</span>
                <span className="font-mono text-xs text-text-primary">{formatPrice(analysis.key_support)}</span>
              </div>
              <div>
                <span className="text-[10px] font-label text-text-muted uppercase tracking-wider block mb-1">Resistance</span>
                <span className="font-mono text-xs text-text-primary">{formatPrice(analysis.key_resistance)}</span>
              </div>
            </div>
          </div>

          {/* Technical indicators */}
          {technicals && (
            <div className="px-4 py-3 border-b border-white/5">
              <span className="section-label text-[10px] block mb-2">Technical Signals</span>
              <RSIGauge value={technicals.rsi} />
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[10px] font-label text-text-muted uppercase tracking-wider">MACD</span>
                <span className={cn('font-mono text-xs', technicals.macd.histogram >= 0 ? 'text-green-DEFAULT' : 'text-red-DEFAULT')}>
                  {technicals.macd.histogram >= 0 ? '▲' : '▼'} {technicals.macd.histogram.toFixed(4)}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-[10px] font-label text-text-muted uppercase tracking-wider">Signal</span>
                <span className="font-label text-xs font-bold uppercase tracking-wider" style={{
                  color: technicals.signal.includes('BUY') ? '#00B386' : technicals.signal.includes('SELL') ? '#FF4560' : '#F5A623'
                }}>
                  {technicals.signal.replace('_', ' ')}
                </span>
              </div>
            </div>
          )}

          {/* Reasoning */}
          <div className="px-4 py-3 border-b border-white/5">
            <div className="flex items-center gap-1.5 mb-2">
              <Info size={11} className="text-teal-DEFAULT" />
              <span className="section-label text-[10px]">Why</span>
            </div>
            <ul className="flex flex-col gap-1.5">
              {analysis.reasoning.map((point, i) => (
                <li key={i} className="flex gap-2 text-xs text-text-secondary leading-snug">
                  <ChevronRight size={10} className="text-amber-DEFAULT mt-0.5 flex-shrink-0" />
                  {point}
                </li>
              ))}
            </ul>
          </div>

          {/* Risk */}
          <div className="px-4 py-3 border-b border-white/5">
            <div className="flex items-center gap-1.5 mb-2">
              <ShieldAlert size={11} className="text-red-DEFAULT" />
              <span className="section-label text-[10px]">Risk Assessment</span>
            </div>
            <p className="text-xs text-text-secondary">{analysis.risk_assessment}</p>
          </div>

          {/* Position sizing */}
          {Object.keys(analysis.position_sizing).length > 0 && (
            <div className="px-4 py-3 border-b border-white/5">
              <span className="section-label text-[10px] block mb-2">Position Sizing</span>
              <div className="flex flex-col gap-1">
                {Object.entries(analysis.position_sizing).map(([size, desc]) => (
                  <div key={size} className="flex items-center justify-between">
                    <span className="font-mono text-xs text-amber-DEFAULT">{size}</span>
                    <span className="text-[10px] text-text-muted">{desc}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Disclaimer */}
          <div className="px-4 py-3">
            <p className="text-[10px] text-text-muted leading-relaxed">{analysis.disclaimer}</p>
          </div>
        </div>
      )}
    </div>
  )
}
