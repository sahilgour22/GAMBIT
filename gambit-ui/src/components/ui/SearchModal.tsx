import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, X, Clock, TrendingUp, ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import { useAppStore } from '@/store'
import type { SearchResult } from '@/types'
import { formatPrice, formatPercent, getChangeColor, debounce } from '@/lib/utils'

export default function SearchModal() {
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const { searchOpen, setSearchOpen, recentSearches, addRecentSearch, clearRecentSearches } = useAppStore()

  useEffect(() => {
    const handler = debounce((q: unknown) => setDebouncedQuery(q as string), 300)
    handler(query)
  }, [query])

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 50)
    } else {
      setQuery('')
      setDebouncedQuery('')
    }
  }, [searchOpen])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setSearchOpen(!searchOpen)
      }
      if (e.key === 'Escape') setSearchOpen(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [searchOpen, setSearchOpen])

  const { data: results, isLoading } = useQuery<SearchResult[]>({
    queryKey: ['search', debouncedQuery],
    queryFn: async () => {
      const res = await api.get<SearchResult[]>('/search', { params: { q: debouncedQuery } })
      return res.data
    },
    enabled: debouncedQuery.length >= 1,
    staleTime: 30_000,
  })

  const handleSelect = (result: SearchResult) => {
    addRecentSearch(`${result.symbol}:${result.asset_type}`)
    setSearchOpen(false)
    navigate(`/asset/${result.id}?type=${result.asset_type}`)
  }

  const showResults = debouncedQuery.length >= 1
  const showRecents = !showResults && recentSearches.length > 0

  return (
    <AnimatePresence>
      {searchOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 z-50 glass"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSearchOpen(false)}
          />

          {/* Modal */}
          <motion.div
            className="fixed top-1/4 left-1/2 -translate-x-1/2 z-50 w-full max-w-xl px-4 md:px-0"
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -10 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
          >
            <div className="bg-surface-2 border border-white/10 rounded-lg shadow-2xl overflow-hidden">
              {/* Input */}
              <div className="flex items-center gap-3 px-4 py-3 border-b border-white/8">
                <Search size={16} className="text-text-muted flex-shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="Search 50,000+ stocks and 10,000+ crypto..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-muted outline-none"
                />
                {query && (
                  <button onClick={() => setQuery('')} className="text-text-muted hover:text-text-secondary">
                    <X size={14} />
                  </button>
                )}
                <kbd className="text-[10px] font-mono border border-white/10 px-1.5 py-0.5 rounded text-text-muted">ESC</kbd>
              </div>

              {/* Results */}
              <div className="max-h-80 overflow-y-auto">
                {isLoading && (
                  <div className="flex items-center justify-center py-8">
                    <div className="flex gap-1">
                      <div className="loading-dot w-1.5 h-1.5 rounded-full bg-amber-DEFAULT" />
                      <div className="loading-dot w-1.5 h-1.5 rounded-full bg-amber-DEFAULT" />
                      <div className="loading-dot w-1.5 h-1.5 rounded-full bg-amber-DEFAULT" />
                    </div>
                  </div>
                )}

                {showResults && !isLoading && results && results.length === 0 && (
                  <div className="text-center py-8 text-text-muted text-sm">No results for "{query}"</div>
                )}

                {showResults && results && results.length > 0 && (
                  <motion.div
                    initial="hidden"
                    animate="visible"
                    variants={{ visible: { transition: { staggerChildren: 0.04 } }, hidden: {} }}
                  >
                    {results.map((result) => (
                      <motion.button
                        key={`${result.id}-${result.asset_type}`}
                        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-surface-3 transition-colors text-left group"
                        variants={{ hidden: { opacity: 0, y: 4 }, visible: { opacity: 1, y: 0 } }}
                        onClick={() => handleSelect(result)}
                      >
                        {result.image ? (
                          <img src={result.image} alt={result.name} className="w-8 h-8 rounded-full flex-shrink-0" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-surface-3 flex items-center justify-center flex-shrink-0">
                            <span className="text-xs font-mono text-text-muted">{result.symbol[0]}</span>
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-medium text-text-primary">{result.symbol}</span>
                            <span className="text-xs text-text-muted truncate">{result.name}</span>
                            <span className={`text-[9px] font-label border px-1.5 py-0.5 rounded uppercase tracking-wider ${
                              result.asset_type === 'crypto' ? 'border-amber-DEFAULT/20 text-amber-DEFAULT' : 'border-teal-DEFAULT/20 text-teal-DEFAULT'
                            }`}>
                              {result.asset_type}
                            </span>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          {result.current_price != null && (
                            <div className="font-mono text-xs text-text-primary">{formatPrice(result.current_price)}</div>
                          )}
                          {result.price_change_percentage_24h != null && (
                            <div className="font-mono text-[10px]" style={{ color: getChangeColor(result.price_change_percentage_24h) }}>
                              {formatPercent(result.price_change_percentage_24h)}
                            </div>
                          )}
                        </div>
                        <ArrowRight size={12} className="text-text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
                      </motion.button>
                    ))}
                  </motion.div>
                )}

                {showRecents && (
                  <div>
                    <div className="flex items-center justify-between px-4 py-2">
                      <span className="text-[10px] font-label text-text-muted uppercase tracking-wider">Recent Searches</span>
                      <button onClick={clearRecentSearches} className="text-[10px] text-text-muted hover:text-text-secondary">
                        Clear
                      </button>
                    </div>
                    {recentSearches.map((entry) => {
                      const [sym] = entry.split(':')
                      return (
                        <button
                          key={entry}
                          className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-surface-3 transition-colors text-left"
                          onClick={() => setQuery(sym)}
                        >
                          <Clock size={12} className="text-text-muted" />
                          <span className="font-mono text-sm text-text-secondary">{sym}</span>
                        </button>
                      )
                    })}
                  </div>
                )}

                {!showResults && !showRecents && (
                  <div className="px-4 py-6 text-center text-xs text-text-muted">
                    <TrendingUp size={20} className="mx-auto mb-2 opacity-30" />
                    Type to search any stock or crypto asset
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-4 py-2 border-t border-white/5 flex items-center gap-4 text-[10px] text-text-muted">
                <span className="flex items-center gap-1"><kbd className="border border-white/10 px-1 rounded">↑↓</kbd> navigate</span>
                <span className="flex items-center gap-1"><kbd className="border border-white/10 px-1 rounded">↵</kbd> select</span>
                <span className="flex items-center gap-1"><kbd className="border border-white/10 px-1 rounded">esc</kbd> close</span>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
