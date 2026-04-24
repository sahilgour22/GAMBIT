import { useEffect, useRef, useCallback } from 'react'
import { useAppStore } from '@/store'
import type { PriceUpdate } from '@/types'

const WS_URL = 'ws://localhost:8000/ws/prices'
const RECONNECT_DELAY = 3000
const MAX_RECONNECT = 10

export function useWebSocket() {
  const ws = useRef<WebSocket | null>(null)
  const reconnectCount = useRef(0)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>()
  const updatePrice = useAppStore((s) => s.updatePrice)
  const isConnected = useRef(false)

  const connect = useCallback(() => {
    if (ws.current?.readyState === WebSocket.OPEN) return

    try {
      ws.current = new WebSocket(WS_URL)

      ws.current.onopen = () => {
        isConnected.current = true
        reconnectCount.current = 0
        // Keep alive ping
        const pingInterval = setInterval(() => {
          if (ws.current?.readyState === WebSocket.OPEN) {
            ws.current.send(JSON.stringify({ type: 'ping' }))
          } else {
            clearInterval(pingInterval)
          }
        }, 25000)
      }

      ws.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as PriceUpdate
          if (data.type === 'price_update') {
            updatePrice(data)
          }
        } catch {
          // ignore parse errors
        }
      }

      ws.current.onclose = () => {
        isConnected.current = false
        if (reconnectCount.current < MAX_RECONNECT) {
          reconnectCount.current++
          reconnectTimer.current = setTimeout(connect, RECONNECT_DELAY)
        }
      }

      ws.current.onerror = () => {
        ws.current?.close()
      }
    } catch {
      // WebSocket not available, fall back to polling
    }
  }, [updatePrice])

  useEffect(() => {
    connect()
    return () => {
      clearTimeout(reconnectTimer.current)
      ws.current?.close()
    }
  }, [connect])

  return { isConnected: isConnected.current }
}
