'use client'

import { Button } from 'react-bootstrap'
import { RefreshCw, WifiOff } from 'lucide-react'

export default function OfflinePage() {
  return (
    <div
      className="min-vh-100 d-flex align-items-center justify-content-center p-4"
      style={{ background: 'var(--background, #f4f7fb)' }}
    >
      <div className="pls-card p-5 text-center" style={{ maxWidth: 440, width: '100%' }}>
        <div
          className="mx-auto mb-3 d-grid place-items-center rounded-circle"
          style={{ width: 56, height: 56, background: '#fef3c7', color: '#b45309' }}
        >
          <WifiOff size={26} />
        </div>
        <h1 className="h5 fw-bold mb-2">You Are Currently Offline</h1>
        <p className="small text-muted mb-4">
          Prime Basic cannot reach the laboratory server right now. Previously viewed pages and cached lookups remain available until your connection returns.
        </p>
        <Button
          variant="primary"
          size="sm"
          onClick={() => window.location.reload()}
          className="d-inline-flex align-items-center gap-2 px-4"
        >
          <RefreshCw size={14} />
          Retry Connection
        </Button>
      </div>
    </div>
  )
}
