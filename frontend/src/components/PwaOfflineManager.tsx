'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { CloudOff, WifiOff } from 'lucide-react'
import { toast } from 'sonner'
import { customFetch } from '@/lib/api'

interface SyncBadgeState {
  enabled: boolean
  pendingCount: number
  failedCount: number
  conflictCount: number
  lastStatus: string
}

export function PwaOfflineManager() {
  const [isOffline, setIsOffline] = useState(false)
  const [syncState, setSyncState] = useState<SyncBadgeState | null>(null)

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
      toast.warning('You are offline — changes will be saved locally and synced when connection returns.')
    }

    const handleOnline = () => {
      setIsOffline(false)
      toast.success('Connection restored — pending changes will sync automatically.')
    }

    window.addEventListener('offline', handleOffline)
    window.addEventListener('online', handleOnline)
    return () => {
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('online', handleOnline)
    }
  }, [])

  useEffect(() => {
    let active = true
    const pollSync = () => {
      customFetch<{
        config?: { enabled?: boolean; lastStatus?: string }
        pendingCount?: number
        failedCount?: number
        conflictCount?: number
      }>({ path: '/sync/status' })
        .then((res) => {
          if (!active) return
          setSyncState({
            enabled: Boolean(res.config?.enabled),
            pendingCount: res.pendingCount || 0,
            failedCount: res.failedCount || 0,
            conflictCount: res.conflictCount || 0,
            lastStatus: res.config?.lastStatus || 'idle',
          })
        })
        .catch(() => {
          // Ignore when unauthenticated or local API is temporarily unavailable
        })
    }

    pollSync()
    const timer = window.setInterval(pollSync, 30000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [isOffline])

  const hasSyncAttention =
    syncState?.enabled &&
    (syncState.pendingCount > 0 || syncState.failedCount > 0 || syncState.conflictCount > 0)

  if (!isOffline && !hasSyncAttention) return null

  return (
    <Link
      href="/settings/sync"
      role="status"
      className="d-print-none d-flex align-items-center justify-content-center gap-2 py-2 px-3 small fw-semibold text-decoration-none"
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
      {isOffline ? <WifiOff size={14} /> : <CloudOff size={14} />}
      <span>
        {isOffline
          ? syncState?.pendingCount
            ? `Offline — ${syncState.pendingCount} change${syncState.pendingCount === 1 ? '' : 's'} queued locally`
            : 'Offline Mode — working from local database'
          : syncState?.conflictCount
            ? `${syncState.conflictCount} sync conflict${syncState.conflictCount === 1 ? '' : 's'} need review`
            : `${(syncState?.pendingCount || 0) + (syncState?.failedCount || 0)} change${
                (syncState?.pendingCount || 0) + (syncState?.failedCount || 0) === 1 ? '' : 's'
              } pending sync`}
      </span>
    </Link>
  )
}
