import { useEffect, useRef, useState } from 'react'
import { createChart, ColorType, CrosshairMode, type IChartApi, type ISeriesApi, type CandlestickData, type HistogramData } from 'lightweight-charts'
import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import type { OHLCV } from '@/types'
import { cn } from '@/lib/utils'

const TIMEFRAMES = [
  { label: '1D', period: '1d', days: 1 },
  { label: '1W', period: '5d', days: 7 },
  { label: '1M', period: '1mo', days: 30 },
  { label: '3M', period: '3mo', days: 90 },
  { label: '6M', period: '6mo', days: 180 },
  { label: '1Y', period: '1y', days: 365 },
]

interface PriceChartProps {
  symbol: string
  assetType?: string
  height?: number
}

export default function PriceChart({ symbol, assetType = 'auto', height = 420 }: PriceChartProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null)
  const [timeframe, setTimeframe] = useState(TIMEFRAMES[2])
  const [showEMA, setShowEMA] = useState(true)

  const { data: history, isLoading } = useQuery<OHLCV[]>({
    queryKey: ['chart', symbol, assetType, timeframe.label],
    queryFn: async () => {
      const res = await api.get<OHLCV[]>(`/asset/${symbol}/history`, {
        params: { period: timeframe.period, asset_type: assetType, days: timeframe.days },
      })
      return res.data
    },
    enabled: !!symbol,
    refetchInterval: 60_000,
  })

  // Initialize chart
  useEffect(() => {
    if (!containerRef.current) return

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#0A0C0E' },
        textColor: '#9B9692',
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: 'rgba(255,255,255,0.04)' },
        horzLines: { color: 'rgba(255,255,255,0.04)' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: 'rgba(245,166,35,0.4)', labelBackgroundColor: '#F5A623' },
        horzLine: { color: 'rgba(245,166,35,0.4)', labelBackgroundColor: '#F5A623' },
      },
      rightPriceScale: {
        borderColor: 'rgba(255,255,255,0.06)',
        textColor: '#9B9692',
      },
      timeScale: {
        borderColor: 'rgba(255,255,255,0.06)',
        timeVisible: true,
        secondsVisible: false,
      },
      width: containerRef.current.clientWidth,
      height,
    })

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#00B386',
      downColor: '#FF4560',
      borderUpColor: '#00B386',
      borderDownColor: '#FF4560',
      wickUpColor: '#00B386',
      wickDownColor: '#FF4560',
    })

    const volumeSeries = chart.addHistogramSeries({
      color: 'rgba(245,166,35,0.2)',
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
    })
    chart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.85, bottom: 0 } })

    chartRef.current = chart
    candleSeriesRef.current = candleSeries
    volumeSeriesRef.current = volumeSeries

    const handleResize = () => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth })
      }
    }
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      chart.remove()
      chartRef.current = null
      candleSeriesRef.current = null
      volumeSeriesRef.current = null
    }
  }, [height])

  // Update data
  useEffect(() => {
    if (!history || !candleSeriesRef.current || !volumeSeriesRef.current) return

    const sorted = [...history].sort((a, b) => a.time - b.time)

    const candleData: CandlestickData[] = sorted.map((d) => ({
      time: d.time as unknown as CandlestickData['time'],
      open: d.open,
      high: d.high,
      low: d.low,
      close: d.close,
    }))

    const volumeData: HistogramData[] = sorted.map((d) => ({
      time: d.time as unknown as HistogramData['time'],
      value: d.volume,
      color: d.close >= d.open ? 'rgba(0,179,134,0.25)' : 'rgba(255,69,96,0.25)',
    }))

    candleSeriesRef.current.setData(candleData)
    volumeSeriesRef.current.setData(volumeData)
    chartRef.current?.timeScale().fitContent()
  }, [history])

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/5">
        <div className="flex items-center gap-1">
          {TIMEFRAMES.map((tf) => (
            <button
              key={tf.label}
              onClick={() => setTimeframe(tf)}
              className={cn(
                'px-3 py-1 rounded text-xs font-mono font-medium transition-colors',
                timeframe.label === tf.label
                  ? 'bg-amber/20 text-amber-DEFAULT border border-amber-DEFAULT/30'
                  : 'text-text-secondary hover:text-text-primary'
              )}
            >
              {tf.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowEMA(!showEMA)}
            className={cn(
              'text-xs font-label tracking-wider transition-colors',
              showEMA ? 'text-amber-DEFAULT' : 'text-text-muted'
            )}
          >
            EMA
          </button>
        </div>
      </div>

      {/* Chart */}
      <div className="relative flex-1">
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center z-10 bg-surface/50">
            <div className="flex gap-1">
              <div className="loading-dot w-1.5 h-1.5 rounded-full bg-amber-DEFAULT" />
              <div className="loading-dot w-1.5 h-1.5 rounded-full bg-amber-DEFAULT" />
              <div className="loading-dot w-1.5 h-1.5 rounded-full bg-amber-DEFAULT" />
            </div>
          </div>
        )}
        <div ref={containerRef} style={{ height }} />
      </div>
    </div>
  )
}
