import { useState } from 'react'
import { motion } from 'framer-motion'
import { useHeatmap } from '@/hooks/useMarketData'
import type { HeatmapItem } from '@/types'
import { cn, truncate } from '@/lib/utils'

function getHeatColor(change: number): string {
  if (change >= 5) return 'rgba(0,179,134,0.85)'
  if (change >= 3) return 'rgba(0,179,134,0.65)'
  if (change >= 1) return 'rgba(0,179,134,0.4)'
  if (change >= 0) return 'rgba(0,179,134,0.2)'
  if (change >= -1) return 'rgba(255,69,96,0.2)'
  if (change >= -3) return 'rgba(255,69,96,0.4)'
  if (change >= -5) return 'rgba(255,69,96,0.65)'
  return 'rgba(255,69,96,0.85)'
}

function getTextColor(change: number): string {
  if (Math.abs(change) >= 1) return '#F0EDE6'
  return '#9B9692'
}

interface HeatmapCellProps {
  item: HeatmapItem
  size: number
  onClick?: (item: HeatmapItem) => void
}

function HeatmapCell({ item, size, onClick }: HeatmapCellProps) {
  const [hovered, setHovered] = useState(false)
  const change = item.price_change_percentage_24h
  const bg = getHeatColor(change)
  const textColor = getTextColor(change)
  const showPercent = size > 50
  const showName = size > 70

  return (
    <motion.div
      className="relative flex flex-col items-center justify-center cursor-pointer overflow-hidden border border-white/5 select-none"
      style={{ width: size, height: size, background: bg }}
      whileHover={{ scale: 1.04, zIndex: 10 }}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      onClick={() => onClick?.(item)}
      title={`${item.name}: ${change > 0 ? '+' : ''}${change.toFixed(2)}%`}
    >
      {showName && (
        <span className="text-xs font-mono font-medium" style={{ color: textColor, fontSize: Math.max(9, size * 0.12) }}>
          {truncate(item.symbol, 5)}
        </span>
      )}
      {showPercent && (
        <span style={{ color: textColor, fontSize: Math.max(8, size * 0.1) }} className="font-mono">
          {change > 0 ? '+' : ''}{change.toFixed(1)}%
        </span>
      )}

      {/* Tooltip on hover */}
      {hovered && (
        <motion.div
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 px-2 py-1 rounded bg-surface-3 border border-white/10 z-50 pointer-events-none whitespace-nowrap"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="text-xs font-mono text-text-primary">{item.symbol}</div>
          <div className="text-xs font-label" style={{ color: change >= 0 ? '#00B386' : '#FF4560' }}>
            {change > 0 ? '+' : ''}{change.toFixed(2)}%
          </div>
        </motion.div>
      )}
    </motion.div>
  )
}

type TabType = 'all' | 'crypto' | 'stocks'

interface HeatmapGridProps {
  onAssetClick?: (symbol: string, type: string) => void
}

export default function HeatmapGrid({ onAssetClick }: HeatmapGridProps) {
  const [tab, setTab] = useState<TabType>('all')
  const { data, isLoading } = useHeatmap()

  const items: HeatmapItem[] = (() => {
    if (!data) return []
    if (tab === 'crypto') return data.crypto.slice(0, 60)
    if (tab === 'stocks') return data.stocks.slice(0, 40)
    return [...data.crypto.slice(0, 50), ...data.stocks.slice(0, 25)]
  })()

  // Treemap-like sizing based on market cap
  const maxCap = Math.max(...items.map((i) => i.market_cap), 1)
  const getSizeClass = (item: HeatmapItem) => {
    const ratio = item.market_cap / maxCap
    if (ratio > 0.3) return 100
    if (ratio > 0.1) return 80
    if (ratio > 0.05) return 65
    if (ratio > 0.02) return 52
    return 40
  }

  const TABS: { key: TabType; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'crypto', label: 'Crypto' },
    { key: 'stocks', label: 'Stocks' },
  ]

  return (
    <div className="flex flex-col gap-3">
      {/* Tabs */}
      <div className="flex items-center gap-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'px-3 py-1 text-xs font-label tracking-wider uppercase rounded transition-colors',
              tab === t.key ? 'text-amber-DEFAULT border-b border-amber-DEFAULT' : 'text-text-secondary hover:text-text-primary'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="flex flex-wrap gap-1">
          {Array.from({ length: 30 }).map((_, i) => (
            <div key={i} className="skeleton rounded" style={{ width: 55, height: 55 }} />
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap gap-[2px]">
          {items.map((item) => {
            const size = getSizeClass(item)
            return (
              <HeatmapCell
                key={item.id}
                item={item}
                size={size}
                onClick={(i) => onAssetClick?.(i.symbol, tab === 'stocks' ? 'stock' : 'crypto')}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
