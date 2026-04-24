import { useState, useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Toaster } from 'react-hot-toast'
import Navbar from '@/components/ui/Navbar'
import SearchModal from '@/components/ui/SearchModal'
import LoadingScreen from '@/components/layout/LoadingScreen'
import Home from '@/pages/Home'
import Dashboard from '@/pages/Dashboard'
import Asset from '@/pages/Asset'
import News from '@/pages/News'
import Screener from '@/pages/Screener'
import { useWebSocket } from '@/hooks/useWebSocket'
import { useAppStore } from '@/store'
import { cn } from '@/lib/utils'

function DisclaimerBanner() {
  const { disclaimerAcknowledged, acknowledgeDisclaimer } = useAppStore()
  if (disclaimerAcknowledged) return null

  return (
    <motion.div
      className="fixed bottom-0 left-0 right-0 z-50 bg-surface-2 border-t border-amber-DEFAULT/20 px-6 py-3 flex items-center gap-4"
      initial={{ y: 80 }}
      animate={{ y: 0 }}
      exit={{ y: 80 }}
      transition={{ duration: 0.3 }}
    >
      <p className="text-xs text-text-secondary flex-1">
        <strong className="text-amber-DEFAULT">⚠ Educational Tool Only:</strong>{' '}
        GAMBIT provides market analysis for educational purposes only. This is{' '}
        <strong className="text-text-primary">NOT financial advice</strong>.
        Trading involves significant risk of loss. Never invest more than you can afford to lose.
      </p>
      <button
        onClick={acknowledgeDisclaimer}
        className="flex-shrink-0 px-4 py-1.5 bg-amber-DEFAULT text-bg text-xs font-label font-bold uppercase tracking-wider rounded hover:bg-amber-DEFAULT/90 transition-colors"
      >
        Understood
      </button>
    </motion.div>
  )
}

function AppContent() {
  const location = useLocation()
  useWebSocket()

  const isHome = location.pathname === '/'
  const mainStyle = isHome
    ? { marginLeft: 0 }
    : { marginLeft: 'var(--sidebar-width)' }

  return (
    <div className="min-h-screen bg-bg text-text-primary">
      {!isHome && <Navbar />}
      <main
        style={mainStyle}
        className={cn(
          'min-h-screen',
          // On mobile: push content down below top bar, up above bottom nav
          !isHome && 'pt-12 pb-16 md:pt-0 md:pb-0'
        )}
      >
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<Home />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/asset/:symbol" element={<Asset />} />
            <Route path="/news" element={<News />} />
            <Route path="/screener" element={<Screener />} />
          </Routes>
        </AnimatePresence>
      </main>
      <SearchModal />
      {/* <DisclaimerBanner /> */}
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#111417',
            border: '1px solid rgba(255,255,255,0.08)',
            color: '#F0EDE6',
            fontFamily: "'DM Sans', sans-serif",
            fontSize: '13px',
          },
        }}
      />
    </div>
  )
}

export default function App() {
  const [loading, setLoading] = useState(true)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const steps = [20, 45, 70, 90, 100]
    let i = 0
    const interval = setInterval(() => {
      if (i < steps.length) {
        setProgress(steps[i])
        i++
      } else {
        clearInterval(interval)
        setTimeout(() => setLoading(false), 400)
      }
    }, 300)
    return () => clearInterval(interval)
  }, [])

  return (
    <AnimatePresence>
      {loading ? (
        <LoadingScreen progress={progress} key="loading" />
      ) : (
        <AppContent key="app" />
      )}
    </AnimatePresence>
  )
}
