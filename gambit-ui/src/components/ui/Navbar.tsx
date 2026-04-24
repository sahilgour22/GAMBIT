import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, TrendingUp, Newspaper, SlidersHorizontal,
  Star, Search, Zap, X, Menu,
} from 'lucide-react'
import { useAppStore } from '@/store'
import { useWatchlistPrices } from '@/hooks/useWatchlist'
import { cn, formatPrice, getChangeColor } from '@/lib/utils'

const NAV_ITEMS = [
  { path: '/', label: 'Markets', icon: TrendingUp },
  { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/news', label: 'News', icon: Newspaper },
  { path: '/screener', label: 'Screener', icon: SlidersHorizontal },
]

function WatchlistPanel() {
  const { data: watchlistPrices, isLoading } = useWatchlistPrices()
  const livePrices = useAppStore((s) => s.livePrices)
  const watchlist = useAppStore((s) => s.watchlist)
  const setSelectedAsset = useAppStore((s) => s.setSelectedAsset)

  const items = watchlistPrices || watchlist.map((w) => ({
    symbol: w.symbol, name: w.name, price: 0, change_24h: 0, image: null, asset_type: w.asset_type,
  }))

  return (
    <div className="mt-auto pb-4">
      <div className="px-4 py-2 flex items-center gap-2">
        <Star size={12} className="text-amber-DEFAULT" />
        <span className="section-label text-[10px]">Watchlist</span>
      </div>
      <div className="flex flex-col gap-0.5">
        {isLoading
          ? Array.from({ length: 3 }).map((_, i) => <div key={i} className="mx-3 h-9 skeleton rounded" />)
          : items.map((item) => {
              const live = livePrices[item.symbol]
              const price = live?.price || item.price
              const change = live?.change_24h || item.change_24h
              return (
                <motion.div
                  key={item.symbol}
                  className="flex items-center justify-between px-4 py-1.5 mx-1 rounded cursor-pointer hover:bg-surface-2 group"
                  whileHover={{ x: 2 }}
                  onClick={() => setSelectedAsset(item.symbol, item.asset_type)}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {item.image ? (
                      <img src={item.image} alt={item.symbol} className="w-5 h-5 rounded-full flex-shrink-0" />
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-surface-3 flex items-center justify-center flex-shrink-0">
                        <span className="text-[8px] font-mono text-text-muted">{item.symbol[0]}</span>
                      </div>
                    )}
                    <span className="font-mono text-xs text-text-primary truncate">{item.symbol}</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="font-mono text-xs text-text-primary">{formatPrice(price)}</span>
                    <span className="font-mono text-[10px]" style={{ color: getChangeColor(change) }}>
                      {change >= 0 ? '+' : ''}{change.toFixed(2)}%
                    </span>
                  </div>
                </motion.div>
              )
            })}
        {items.length === 0 && (
          <div className="px-4 py-3 text-xs text-text-muted text-center">
            <Star size={16} className="mx-auto mb-1 opacity-30" />
            Add assets to watchlist
          </div>
        )}
      </div>
    </div>
  )
}

/** Desktop sidebar — visible on md and up */
function DesktopSidebar() {
  const location = useLocation()
  const setSearchOpen = useAppStore((s) => s.setSearchOpen)

  return (
    <aside
      className="fixed left-0 top-0 h-screen flex-col bg-surface border-r border-white/5 z-40 hidden md:flex"
      style={{ width: 'var(--sidebar-width)' }}
    >
      {/* Logo */}
      <div className="flex items-center gap-2 px-5 py-5 border-b border-white/5">
        <Zap size={18} className="text-amber-DEFAULT" fill="#F5A623" />
        <span className="font-display text-lg font-bold text-amber-DEFAULT tracking-tight">GAMBIT</span>
        <span className="ml-auto text-[9px] font-label text-text-muted tracking-widest uppercase border border-white/10 px-1.5 py-0.5 rounded">BETA</span>
      </div>

      {/* Search button */}
      <button
        className="flex items-center gap-2 mx-3 mt-3 px-3 py-2 rounded border border-white/8 text-text-secondary hover:border-amber-DEFAULT/30 hover:text-text-primary transition-colors group"
        onClick={() => setSearchOpen(true)}
      >
        <Search size={13} />
        <span className="text-xs">Search assets...</span>
        <kbd className="ml-auto text-[10px] font-mono border border-white/10 px-1.5 py-0.5 rounded text-text-muted">⌘K</kbd>
      </button>

      {/* Nav items */}
      <nav className="flex flex-col gap-0.5 px-2 mt-4">
        {NAV_ITEMS.map(({ path, label, icon: Icon }) => {
          const active = location.pathname === path
          return (
            <Link key={path} to={path}>
              <motion.div
                className={cn(
                  'relative flex items-center gap-3 px-3 py-2.5 rounded transition-colors group',
                  active ? 'text-text-primary' : 'text-text-secondary hover:text-text-primary hover:bg-surface-2'
                )}
                whileHover={!active ? { x: 3 } : {}}
              >
                {active && (
                  <motion.div
                    className="absolute left-0 top-1 bottom-1 w-0.5 bg-amber-DEFAULT rounded-r"
                    layoutId="sidebar-indicator"
                  />
                )}
                {active && <div className="absolute inset-0 rounded bg-amber-dim" />}
                <Icon size={15} className={cn('relative z-10', active ? 'text-amber-DEFAULT' : '')} />
                <span className={cn('text-sm relative z-10', active ? 'text-text-primary font-medium' : '')}>{label}</span>
              </motion.div>
            </Link>
          )
        })}
      </nav>

      <WatchlistPanel />
    </aside>
  )
}

/** Mobile top bar — visible on <md */
function MobileTopBar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const setSearchOpen = useAppStore((s) => s.setSearchOpen)

  return (
    <>
      {/* Top bar */}
      <header className="fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-4 py-3 bg-surface border-b border-white/5 md:hidden">
        <div className="flex items-center gap-2">
          <Zap size={16} className="text-amber-DEFAULT" fill="#F5A623" />
          <span className="font-display text-base font-bold text-amber-DEFAULT">GAMBIT</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSearchOpen(true)}
            className="p-2 rounded border border-white/8 text-text-secondary hover:text-text-primary transition-colors"
          >
            <Search size={15} />
          </button>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="p-2 rounded border border-white/8 text-text-secondary hover:text-text-primary transition-colors"
          >
            {menuOpen ? <X size={15} /> : <Menu size={15} />}
          </button>
        </div>
      </header>

      {/* Mobile drawer menu */}
      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-30 bg-black/60 md:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuOpen(false)}
            />
            <motion.div
              className="fixed top-0 right-0 h-full w-72 z-40 bg-surface border-l border-white/5 flex flex-col md:hidden"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
                <span className="font-display text-base font-bold text-amber-DEFAULT">GAMBIT</span>
                <button onClick={() => setMenuOpen(false)} className="text-text-muted hover:text-text-primary">
                  <X size={16} />
                </button>
              </div>
              <nav className="flex flex-col gap-0.5 px-2 py-4">
                {NAV_ITEMS.map(({ path, label, icon: Icon }) => {
                  const active = location.pathname === path
                  return (
                    <Link key={path} to={path} onClick={() => setMenuOpen(false)}>
                      <div className={cn(
                        'relative flex items-center gap-3 px-3 py-3 rounded transition-colors',
                        active ? 'bg-amber-dim text-amber-DEFAULT' : 'text-text-secondary hover:text-text-primary hover:bg-surface-2'
                      )}>
                        <Icon size={16} />
                        <span className="text-sm font-medium">{label}</span>
                      </div>
                    </Link>
                  )
                })}
              </nav>
              <WatchlistPanel />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}

/** Mobile bottom navigation — visible on <md */
function MobileBottomNav() {
  const location = useLocation()
  const setSearchOpen = useAppStore((s) => s.setSearchOpen)

  const BOTTOM_ITEMS = [
    { path: '/', label: 'Markets', icon: TrendingUp },
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/screener', label: 'Screener', icon: SlidersHorizontal },
    { path: '/news', label: 'News', icon: Newspaper },
  ]

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-surface border-t border-white/8 flex items-center md:hidden"
      style={{ height: 'var(--mobile-nav-height)' }}
    >
      {BOTTOM_ITEMS.map(({ path, label, icon: Icon }) => {
        const active = location.pathname === path
        return (
          <Link key={path} to={path} className="flex-1">
            <div className={cn(
              'flex flex-col items-center gap-0.5 py-2 transition-colors',
              active ? 'text-amber-DEFAULT' : 'text-text-muted'
            )}>
              <Icon size={18} />
              <span className={cn('text-[9px] font-label tracking-wider uppercase', active ? 'text-amber-DEFAULT' : 'text-text-muted')}>
                {label}
              </span>
            </div>
          </Link>
        )
      })}
      <button className="flex-1" onClick={() => setSearchOpen(true)}>
        <div className="flex flex-col items-center gap-0.5 py-2 text-text-muted">
          <Search size={18} />
          <span className="text-[9px] font-label tracking-wider uppercase text-text-muted">Search</span>
        </div>
      </button>
    </nav>
  )
}

export default function Navbar() {
  return (
    <>
      <DesktopSidebar />
      <MobileTopBar />
      <MobileBottomNav />
    </>
  )
}
