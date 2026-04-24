import { motion } from 'framer-motion'

interface SentimentGaugeProps {
  value: number
  label?: string
  size?: number
}

const ZONES = [
  { label: 'Extreme Fear', range: [0, 24], color: '#FF4560' },
  { label: 'Fear', range: [25, 44], color: '#FF7B42' },
  { label: 'Neutral', range: [45, 55], color: '#F5A623' },
  { label: 'Greed', range: [56, 74], color: '#8BC34A' },
  { label: 'Extreme Greed', range: [75, 100], color: '#00B386' },
]

function getZone(value: number) {
  return ZONES.find((z) => value >= z.range[0] && value <= z.range[1]) || ZONES[2]
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle)
  const end = polarToCartesian(cx, cy, r, startAngle)
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1'
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`
}

function polarToCartesian(cx: number, cy: number, r: number, angle: number) {
  const rad = ((angle - 90) * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

export default function SentimentGauge({ value, label, size = 180 }: SentimentGaugeProps) {
  const zone = getZone(value)
  const cx = size / 2
  const cy = size * 0.6
  const r = size * 0.38
  const strokeWidth = size * 0.06

  // Gauge goes from -150° to +150° (300° sweep)
  const sweepStart = 210
  const sweepEnd = 510
  const totalSweep = sweepEnd - sweepStart

  // Needle angle
  const needleAngle = sweepStart + (value / 100) * totalSweep

  const needleEnd = polarToCartesian(cx, cy, r * 0.85, needleAngle)

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size * 0.7} viewBox={`0 0 ${size} ${size * 0.7}`}>
        {/* Background arc */}
        <path
          d={describeArc(cx, cy, r, sweepStart, sweepEnd)}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />

        {/* Zone arcs */}
        {ZONES.map((zone) => {
          const zoneStart = sweepStart + (zone.range[0] / 100) * totalSweep
          const zoneEnd = sweepStart + (zone.range[1] / 100) * totalSweep
          return (
            <path
              key={zone.label}
              d={describeArc(cx, cy, r, zoneStart, zoneEnd)}
              fill="none"
              stroke={zone.color}
              strokeWidth={strokeWidth}
              strokeLinecap="butt"
              opacity={0.25}
            />
          )
        })}

        {/* Filled arc up to value */}
        <path
          d={describeArc(cx, cy, r, sweepStart, sweepStart + (value / 100) * totalSweep)}
          fill="none"
          stroke={zone.color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          opacity={0.9}
        />

        {/* Needle */}
        <motion.line
          x1={cx}
          y1={cy}
          x2={needleEnd.x}
          y2={needleEnd.y}
          stroke={zone.color}
          strokeWidth={2}
          strokeLinecap="round"
          initial={{ rotate: 0 }}
          animate={{ rotate: 0 }}
          style={{ transformOrigin: `${cx}px ${cy}px` }}
        />
        <circle cx={cx} cy={cy} r={strokeWidth * 0.4} fill={zone.color} />

        {/* Value text */}
        <text
          x={cx}
          y={cy - r * 0.15}
          textAnchor="middle"
          fill="#F0EDE6"
          fontSize={size * 0.13}
          fontFamily="'JetBrains Mono', monospace"
          fontWeight="500"
        >
          {value}
        </text>
        <text
          x={cx}
          y={cy + r * 0.1}
          textAnchor="middle"
          fill={zone.color}
          fontSize={size * 0.065}
          fontFamily="'Syne', sans-serif"
          fontWeight="600"
          letterSpacing="0.05em"
        >
          {zone.label.toUpperCase()}
        </text>
      </svg>
      {label && <p className="text-xs font-label text-text-muted uppercase tracking-wider">{label}</p>}
    </div>
  )
}
