'use client'

import { useEffect, useState } from 'react'
import { WifiOff } from 'lucide-react'
import { toast } from 'sonner'

export function PwaOfflineManager() {
  const [isOffline, setIsOffline] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return

    setIsOffline(!navigator.onLine)

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Service worker registration is best-effort in dev/desktop shells
      })
    }

    const handleOffline = () => {
      setIsOffline(true)
      toast.warning('You are offline — showing cached data where available.')
    }

    const handleOnline = () => {
      setIsOffline(false)
      toast.success('Connection restored.')
    }

    window.addEventListener('offline', handleOffline)
    window.addEventListener('online', handleOnline)
    return () => {
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('online', handleOnline)
    }
  }, [])

  if (!isOffline) return null

  return (
    <div
      role="status"
      className="d-print-none d-flex align-items-center justify-content-center gap-2 py-2 px-3 small fw-semibold"
      style={{
        position: 'fixed',
        bottom: 12,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1200,
        background: '#0b1628',
        color: '#ffffff',
        borderRadius: 999,
        boxShadow: '0 8px 24px rgba(15, 23, 42, 0.25)',
      }}
    >
      <WifiOff size={14} />
      <span>Offline Mode — cached views active</span>
    </div>
  )
}
