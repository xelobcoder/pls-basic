'use client'

import { useCallback, useEffect, useState } from 'react'
import { Button } from 'react-bootstrap'
import { Activity, RefreshCw, Search, ShieldAlert } from 'lucide-react'
import dayjs from 'dayjs'
import { customFetch } from '@/lib/api'
import { useApp } from '@/context/AppContext'
import { toast } from 'sonner'
import { SettingsPageShell } from '@/components/settings/SettingsPageShell'

interface ActivityLogItem {
  id: number
  employeeId: number
  username: string
  role: string
  method: string
  path: string
  action: string
  status: number
  ip: string
  durationMs: number
  createdAt: string
}

interface ActivityLogResponse {
  data: ActivityLogItem[]
  meta: {
    page: number
    pageSize: number
    total: number
    lastPage: number
  }
}

function methodBadgeClass(method: string) {
  switch (method.toUpperCase()) {
    case 'POST':
      return 'badge-active'
    case 'PUT':
    case 'PATCH':
      return 'badge-partial'
    case 'DELETE':
      return 'badge-inactive'
    default:
      return 'badge-muted'
  }
}

export default function ActivityLogsPage() {
  const { user } = useApp()
  const canViewLogs = ['admin', 'manager', 'superadmin', 'developer'].includes(user?.role || '')
  const [logs, setLogs] = useState<ActivityLogItem[]>([])
  const [loading, setLoading] = useState(true)
  const [searchInput, setSearchInput] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [method, setMethod] = useState('ALL')
  const [page, setPage] = useState(1)
  const [meta, setMeta] = useState({ page: 1, pageSize: 20, total: 0, lastPage: 1 })

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1)
      setDebouncedQ(searchInput.trim())
    }, 300)
    return () => clearTimeout(t)
  }, [searchInput])

  const loadLogs = useCallback(async () => {
    if (!canViewLogs) {
      setLoading(false)
      return
    }
    try {
      setLoading(true)
      const params: Record<string, string | number> = { page, pageSize: 20 }
      if (debouncedQ) params.q = debouncedQ
      if (method !== 'ALL') params.method = method
      const res = await customFetch<ActivityLogResponse>({
        path: '/activity-logs',
        params,
      })
      setLogs(res.data ?? [])
      if (res.meta) setMeta(res.meta)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load activity logs')
      setLogs([])
    } finally {
      setLoading(false)
    }
  }, [page, debouncedQ, method, canViewLogs])

  useEffect(() => {
    void loadLogs()
  }, [loadLogs])

  if (!canViewLogs) {
    return (
      <SettingsPageShell
        title="User Activity Logs"
        subtitle="Audit trail of staff actions, record changes, API requests, and response statuses."
        icon={Activity}
      >
        <div className="pls-card p-5 text-center">
          <ShieldAlert size={36} className="text-muted mb-2 opacity-75" />
          <h2 className="h6 fw-bold mb-1">Access Restricted</h2>
          <p className="small text-muted mb-0">
            Only administrators and managers can view system activity logs.
          </p>
        </div>
      </SettingsPageShell>
    )
  }

  return (
    <SettingsPageShell
      title="User Activity Logs"
      subtitle="Audit trail of staff actions, record changes, API requests, and response statuses."
      icon={Activity}
      actions={
        <Button variant="outline-secondary" size="sm" onClick={() => void loadLogs()} disabled={loading} className="d-flex align-items-center gap-2">
          <RefreshCw size={14} />
          Refresh
        </Button>
      }
    >
      <div className="pls-card">
        <div className="pls-toolbar">
          <div className="d-flex flex-wrap align-items-center gap-2 flex-grow-1">
            <div className="pls-search-box" style={{ maxWidth: 340 }}>
              <Search size={15} className="text-muted flex-shrink-0" />
              <input
                type="search"
                placeholder="Search user, action, or endpoint..."
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
              />
            </div>
            <select
              className="form-select form-select-sm"
              style={{ width: 150 }}
              value={method}
              onChange={e => {
                setPage(1)
                setMethod(e.target.value)
              }}
            >
              <option value="ALL">All Actions</option>
              <option value="POST">Creates (POST)</option>
              <option value="PUT">Updates (PUT)</option>
              <option value="DELETE">Deletes (DELETE)</option>
            </select>
          </div>
          <span className="small text-muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {meta.total} total events
          </span>
        </div>

        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th style={{ paddingLeft: 18 }}>Time</th>
                <th>User</th>
                <th>Action</th>
                <th>Method</th>
                <th>Endpoint</th>
                <th className="text-end">Status</th>
                <th className="text-end" style={{ paddingRight: 18 }}>Duration</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-5">
                    <span className="spinner-border spinner-border-sm text-primary me-2" role="status" />
                    Loading activity logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-5">
                    <Activity size={32} className="opacity-50 mb-2 d-block mx-auto" />
                    <div className="fw-semibold mb-1">No activity recorded yet</div>
                    <div className="small">Changes made by authenticated staff will appear here automatically.</div>
                  </td>
                </tr>
              ) : (
                logs.map(item => (
                  <tr key={item.id}>
                    <td style={{ paddingLeft: 18, fontSize: 12.5, fontVariantNumeric: 'tabular-nums' }}>
                      {dayjs(item.createdAt).format('DD MMM YYYY HH:mm:ss')}
                    </td>
                    <td>
                      <div className="fw-semibold">{item.username}</div>
                      <div className="small text-muted text-capitalize">{item.role}</div>
                    </td>
                    <td className="fw-medium">{item.action}</td>
                    <td>
                      <span className={`pls-badge ${methodBadgeClass(item.method)}`}>{item.method}</span>
                    </td>
                    <td className="text-muted" style={{ fontSize: 12, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                      {item.path}
                    </td>
                    <td className="text-end" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      <span className={`pls-badge ${item.status >= 400 ? 'badge-inactive' : 'badge-active'}`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="text-end text-muted" style={{ paddingRight: 18, fontVariantNumeric: 'tabular-nums', fontSize: 12.5 }}>
                      {item.durationMs}ms
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pls-pagination-bar">
          <span className="small text-muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
            Page <strong>{meta.page}</strong> of <strong>{meta.lastPage}</strong> ({meta.total} events)
          </span>
          <div className="d-flex gap-2">
            <Button variant="outline-secondary" size="sm" disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}>
              Previous
            </Button>
            <Button variant="outline-secondary" size="sm" disabled={page >= meta.lastPage || loading} onClick={() => setPage(p => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      </div>
    </SettingsPageShell>
  )
}
