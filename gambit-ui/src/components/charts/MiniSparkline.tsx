import { useMemo } from 'react'

interface MiniSparklineProps {
  data: number[]
  width?: number
  height?: number
  positive?: boolean
}

export default function MiniSparkline({ data, width = 80, height = 32, positive }: MiniSparklineProps) {
  const path = useMemo(() => {
    if (!data || data.length < 2) return ''
    const validData = data.filter((v) => isFinite(v) && !isNaN(v))
    if (validData.length < 2) return ''

    const min = Math.min(...validData)
    const max = Math.max(...validData)
    const range = max - min || 1

    const points = validData.map((v, i) => {
      const x = (i / (validData.length - 1)) * width
      const y = height - ((v - min) / range) * (height - 4) - 2
      return `${x},${y}`
    })

    return `M ${points.join(' L ')}`
  }, [data, width, height])

  const isPositive = positive ?? (data.length > 1 ? data[data.length - 1] >= data[0] : true)
  const color = isPositive ? '#00B386' : '#FF4560'
  const fillColor = isPositive ? 'rgba(0,179,134,0.1)' : 'rgba(255,69,96,0.1)'

  const fillPath = path ? `${path} L ${width},${height} L 0,${height} Z` : ''

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      {fillPath && <path d={fillPath} fill={fillColor} />}
      {path && <path d={path} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  )
}
