import { motion } from 'framer-motion'

interface LoadingScreenProps {
  progress?: number
}

export default function LoadingScreen({ progress = 0 }: LoadingScreenProps) {
  return (
    <motion.div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-bg"
      exit={{ opacity: 0, scale: 1.05, transition: { duration: 0.4 } }}
    >
      {/* Logo SVG with stroke draw animation */}
      <motion.div
        className="mb-8"
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
      >
        <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
          {/* Chess knight / gambit symbol */}
          <motion.path
            d="M20 60 L20 40 L30 25 L50 20 L60 30 L55 45 L40 55 L20 60Z"
            stroke="#F5A623"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.5, ease: 'easeInOut' }}
          />
          <motion.path
            d="M30 45 L45 30"
            stroke="#F5A623"
            strokeWidth="1.5"
            strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.5, delay: 1.2 }}
          />
          <motion.circle
            cx="40"
            cy="40"
            r="38"
            stroke="rgba(245,166,35,0.15)"
            strokeWidth="1"
            fill="none"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.5, ease: 'easeInOut' }}
          />
        </svg>
      </motion.div>

      <motion.h1
        className="font-display text-4xl font-bold text-amber-DEFAULT mb-2 tracking-tight"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        GAMBIT
      </motion.h1>

      <motion.p
        className="text-text-secondary text-sm mb-12 font-body"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
      >
        A calculated move. Always two steps ahead.
      </motion.p>

      {/* Loading message */}
      <motion.div
        className="flex items-center gap-2 mb-6 text-text-muted text-xs"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
      >
        <span>Fetching global markets</span>
        <div className="flex gap-1">
          <div className="loading-dot w-1 h-1 rounded-full bg-amber-DEFAULT" />
          <div className="loading-dot w-1 h-1 rounded-full bg-amber-DEFAULT" />
          <div className="loading-dot w-1 h-1 rounded-full bg-amber-DEFAULT" />
        </div>
      </motion.div>

      {/* Progress bar */}
      <motion.div
        className="w-48 h-0.5 bg-surface-2 rounded overflow-hidden"
        initial={{ opacity: 0, scaleX: 0 }}
        animate={{ opacity: 1, scaleX: 1 }}
        transition={{ delay: 0.9 }}
      >
        <motion.div
          className="h-full bg-amber-DEFAULT rounded"
          initial={{ width: '0%' }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.3 }}
        />
      </motion.div>
    </motion.div>
  )
}
