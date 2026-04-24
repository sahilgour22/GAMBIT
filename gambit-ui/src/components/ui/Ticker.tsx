import { useAppStore } from '@/store'
import { useTopCrypto } from '@/hooks/useMarketData'
import { formatPrice, getChangeColor } from '@/lib/utils'
import { TrendingUp, TrendingDown } from 'lucide-react'

function TickerItem({ symbol, price, change, image }: {
  symbol: string
  price: number
  change: number
  image?: string | null
}) {
  const isUp = change >= 0
  const color = getChangeColor(change)

  return (
    <span className="inline-flex items-center gap-2 px-4 py-2 text-xs">
      {image && <img src={image} alt={symbol} className="w-4 h-4 rounded-full" />}
      <span className="font-mono text-text-secondary">{symbol}</span>
      <span className="font-mono font-medium text-text-primary">{formatPrice(price)}</span>
      <span className="font-mono flex items-center gap-0.5" style={{ color }}>
        {isUp ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
        {isUp ? '+' : ''}{change.toFixed(2)}%
      </span>
      <span className="text-text-muted mx-2">•</span>
    </span>
  )
}

export default function Ticker() {
  const { data: cryptoList } = useTopCrypto(30)
  const livePrices = useAppStore((s) => s.livePrices)

  const items = (cryptoList || []).slice(0, 25).map((asset) => {
    const live = livePrices[asset.symbol]
    return {
      symbol: asset.symbol,
      price: live?.price || asset.current_price,
      change: live?.change_24h || asset.price_change_percentage_24h,
      image: asset.image,
    }
  })

  if (!items.length) return null

  // Duplicate for seamless loop
  const doubled = [...items, ...items]

  return (
    <div className="relative overflow-hidden border-y border-white/5 bg-surface/80 backdrop-blur-sm">
      <div className="ticker-track whitespace-nowrap">
        {doubled.map((item, i) => (
          <TickerItem key={`${item.symbol}-${i}`} {...item} />
        ))}
      </div>
    </div>
  )
}
