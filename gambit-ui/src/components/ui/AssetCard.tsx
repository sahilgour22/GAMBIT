import { motion } from 'framer-motion'
import { Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import MiniSparkline from '@/components/charts/MiniSparkline'
import { useAppStore } from '@/store'
import { formatPrice, formatNumber, formatPercent, getChangeColor, cn } from '@/lib/utils'
import type { CryptoAsset, StockAsset } from '@/types'

type AssetCardProps = {
  asset: CryptoAsset | StockAsset
  rank?: number
  compact?: boolean
}

export default function AssetCard({ asset, rank, compact = false }: AssetCardProps) {
  const livePrices = useAppStore((s) => s.livePrices)
  const isInWatchlist = useAppStore((s) => s.isInWatchlist)
  const addToWatchlist = useAppStore((s) => s.addToWatchlist)
  const removeFromWatchlist = useAppStore((s) => s.removeFromWatchlist)

  const live = livePrices[asset.symbol]
  const price = live?.price || asset.current_price
  const change = live?.change_24h || asset.price_change_percentage_24h
  const inWatchlist = isInWatchlist(asset.symbol)

  const isCrypto = asset.asset_type === 'crypto'
  const cryptoAsset = isCrypto ? (asset as CryptoAsset) : null
  const changeColor = getChangeColor(change)

  // Both CryptoAsset and StockAsset now have `id` field
  const assetId = asset.id || asset.symbol
  const linkPath = `/asset/${assetId}?type=${asset.asset_type}`

  const toggleWatchlist = (e: React.MouseEvent) => {
    e.preventDefault()
    if (inWatchlist) {
      removeFromWatchlist(asset.symbol)
    } else {
      addToWatchlist({
        symbol: asset.symbol,
        name: asset.name,
        asset_type: asset.asset_type,
        addedAt: Date.now(),
      })
    }
  }

  if (compact) {
    return (
      <motion.div
        className="flex items-center gap-3 px-3 py-2.5 border-b border-white/5 hover:bg-surface-2 cursor-pointer group"
        whileHover={{ x: 2 }}
      >
        <Link to={linkPath} className="flex items-center gap-3 flex-1 min-w-0">
          {rank && <span className="text-xs font-mono text-text-muted w-5 flex-shrink-0">{rank}</span>}
          {cryptoAsset?.image ? (
            <img src={cryptoAsset.image} alt={asset.name} className="w-7 h-7 rounded-full flex-shrink-0" />
          ) : (
            <div className="w-7 h-7 rounded-full bg-surface-3 flex items-center justify-center flex-shrink-0">
              <span className="text-[10px] font-mono text-text-muted">{asset.symbol[0]}</span>
            </div>
          )}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-medium text-text-primary">{asset.symbol}</span>
              <span className="text-[10px] text-text-muted truncate">{asset.name}</span>
            </div>
          </div>
          <div className="flex items-center gap-4 flex-shrink-0">
            {asset.sparkline_7d && asset.sparkline_7d.length > 1 && (
              <MiniSparkline data={asset.sparkline_7d} width={52} height={24} positive={change >= 0} />
            )}
            <div className="text-right w-20">
              <div className="font-mono text-xs text-text-primary">{formatPrice(price)}</div>
              <div className="font-mono text-[10px]" style={{ color: changeColor }}>
                {formatPercent(change)}
              </div>
            </div>
          </div>
        </Link>
        <button onClick={toggleWatchlist} className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
          <Star
            size={12}
            className={cn(inWatchlist ? 'text-amber-DEFAULT fill-amber-DEFAULT' : 'text-text-muted')}
          />
        </button>
      </motion.div>
    )
  }

  return (
    <motion.div
      className="card p-4 flex flex-col gap-3"
      whileHover={{ y: -3, borderColor: 'rgba(245,166,35,0.3)' }}
      transition={{ duration: 0.2 }}
    >
      <Link to={linkPath}>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            {cryptoAsset?.image ? (
              <img src={cryptoAsset.image} alt={asset.name} className="w-9 h-9 rounded-full" />
            ) : (
              <div className="w-9 h-9 rounded-full bg-surface-3 flex items-center justify-center">
                <span className="text-xs font-mono text-text-muted">{asset.symbol.slice(0, 2)}</span>
              </div>
            )}
            <div>
              <div className="font-mono text-sm font-medium text-text-primary">{asset.symbol}</div>
              <div className="text-xs text-text-muted">{asset.name}</div>
            </div>
          </div>
          <button onClick={toggleWatchlist}>
            <Star
              size={14}
              className={cn(inWatchlist ? 'text-amber-DEFAULT fill-amber-DEFAULT' : 'text-text-muted hover:text-text-secondary')}
            />
          </button>
        </div>

        <div className="flex items-end justify-between">
          <div>
            <div className="font-mono text-lg font-medium text-text-primary">{formatPrice(price)}</div>
            <div className="font-mono text-xs mt-0.5" style={{ color: changeColor }}>
              {formatPercent(change)} (24h)
            </div>
          </div>
          {asset.sparkline_7d && asset.sparkline_7d.length > 1 && (
            <MiniSparkline data={asset.sparkline_7d} width={72} height={32} positive={change >= 0} />
          )}
        </div>

        {!isCrypto ? null : cryptoAsset?.market_cap ? (
          <div className="flex items-center justify-between pt-2 border-t border-white/5">
            <span className="text-[10px] font-label text-text-muted uppercase tracking-wider">Market Cap</span>
            <span className="font-mono text-xs text-text-secondary">{formatNumber(cryptoAsset.market_cap)}</span>
          </div>
        ) : null}
      </Link>
    </motion.div>
  )
}
