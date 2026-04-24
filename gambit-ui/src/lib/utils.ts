export function formatPrice(value: number, currency = 'USD', decimals?: number): string {
  if (value === null || value === undefined || isNaN(value)) return '—'
  const opts: Intl.NumberFormatOptions = {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals ?? (value >= 1000 ? 2 : value >= 1 ? 4 : 6),
    maximumFractionDigits: decimals ?? (value >= 1000 ? 2 : value >= 1 ? 4 : 6),
  }
  return new Intl.NumberFormat('en-US', opts).format(value)
}

export function formatNumber(value: number, compact = true): string {
  if (value === null || value === undefined || isNaN(value)) return '—'
  if (compact) {
    if (Math.abs(value) >= 1e12) return `$${(value / 1e12).toFixed(2)}T`
    if (Math.abs(value) >= 1e9) return `$${(value / 1e9).toFixed(2)}B`
    if (Math.abs(value) >= 1e6) return `$${(value / 1e6).toFixed(2)}M`
    if (Math.abs(value) >= 1e3) return `$${(value / 1e3).toFixed(2)}K`
  }
  return new Intl.NumberFormat('en-US').format(value)
}

export function formatPercent(value: number, decimals = 2): string {
  if (value === null || value === undefined || isNaN(value)) return '—'
  const sign = value >= 0 ? '+' : ''
  return `${sign}${value.toFixed(decimals)}%`
}

export function formatVolume(value: number): string {
  if (!value) return '—'
  if (value >= 1e9) return `${(value / 1e9).toFixed(2)}B`
  if (value >= 1e6) return `${(value / 1e6).toFixed(2)}M`
  if (value >= 1e3) return `${(value / 1e3).toFixed(2)}K`
  return value.toFixed(2)
}

export function timeAgo(dateStr: string): string {
  try {
    const date = new Date(dateStr)
    const diff = (Date.now() - date.getTime()) / 1000
    if (diff < 60) return `${Math.floor(diff)}s ago`
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
    return `${Math.floor(diff / 86400)}d ago`
  } catch {
    return dateStr
  }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function getSentimentColor(sentiment: string): string {
  switch (sentiment?.toLowerCase()) {
    case 'bullish': return '#00B386'
    case 'bearish': return '#FF4560'
    default: return '#9B9692'
  }
}

export function getRSIColor(rsi: number): string {
  if (rsi <= 30) return '#00B386'
  if (rsi >= 70) return '#FF4560'
  return '#F5A623'
}

export function getChangeColor(change: number): string {
  if (change > 0) return '#00B386'
  if (change < 0) return '#FF4560'
  return '#9B9692'
}

export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ')
}

export function truncate(str: string, maxLen: number): string {
  if (!str) return ''
  return str.length > maxLen ? str.slice(0, maxLen) + '…' : str
}

export function debounce<T extends (...args: unknown[]) => unknown>(fn: T, delay: number): T {
  let timer: ReturnType<typeof setTimeout>
  return ((...args: unknown[]) => {
    clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delay)
  }) as T
}
