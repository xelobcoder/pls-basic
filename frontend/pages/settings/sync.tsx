"use client"

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Alert, Button, Form, Spinner, Tab, Tabs } from 'react-bootstrap'
import { AlertTriangle, CheckCircle2, Cloud, CloudOff, Copy, Database, Eye, EyeOff, RefreshCw, RotateCcw, Save } from 'lucide-react'
import { toast } from 'sonner'
import { customFetch, customPost, customPut } from '@/lib/api'
import { useApp } from '@/context/AppContext'

interface SyncConfig {
  enabled: boolean
  remoteUrl: string
  facilityId: string
  intervalSeconds: number
  lastPulledAt: string
  lastPushedAt?: string | null
  lastSyncAt?: string | null
  lastStatus: string
  lastError: string
}

interface SyncStatusResponse {
  config: SyncConfig
  hasApiKey: boolean
  apiKeyPreview?: string
  pendingCount: number
  failedCount: number
  syncedCount: number
  conflictCount: number
}

interface OutboxItem {
  id: number
  idempotencyKey: string
  entityType: string
  entityId: string
  operation: string
  status: string
  attempts: number
  lastError: string
  createdAt: string
  syncedAt?: string | null
}

interface ConflictItem {
  id: number
  entityType: string
  entityId: string
  localPayload: string
  remotePayload: string
  reason: string
  resolution: string
  createdAt: string
}

export default function CloudSyncSettingsPage() {
  const { user } = useApp()
  const canManage = ['admin', 'manager', 'superadmin', 'developer'].includes((user?.role || '').toLowerCase())

  const [status, setStatus] = useState<SyncStatusResponse | null>(null)
  const [outbox, setOutbox] = useState<OutboxItem[]>([])
  const [outboxFilter, setOutboxFilter] = useState('pending')
  const [conflicts, setConflicts] = useState<ConflictItem[]>([])
  const [loading, setLoading] = useState(true)
  const [savingConfig, setSavingConfig] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [snapshotting, setSnapshotting] = useState(false)
  const [resolvingId, setResolvingId] = useState<number | null>(null)
  const [conflictNotice, setConflictNotice] = useState('')

  const [enabled, setEnabled] = useState(false)
  const [remoteUrl, setRemoteUrl] = useState('')
  const [facilityId, setFacilityId] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [showApiKey, setShowApiKey] = useState(false)
  const [intervalSeconds, setIntervalSeconds] = useState(60)

  const loadAll = useCallback(async () => {
    setLoading(true)
    try {
      const st = await customFetch<SyncStatusResponse>({ path: '/sync/status' })
      setStatus(st)
      setEnabled(Boolean(st.config?.enabled))
      setRemoteUrl(st.config?.remoteUrl || '')
      setFacilityId(st.config?.facilityId || '')
      setIntervalSeconds(st.config?.intervalSeconds || 60)

      if (canManage) {
        const [outRes, confRes] = await Promise.all([
          customFetch<{ data: OutboxItem[] }>({ path: '/sync/outbox', params: { status: outboxFilter, limit: 100 } }),
          customFetch<{ data: ConflictItem[] }>({ path: '/sync/conflicts', params: { resolution: 'pending' } }),
        ])
        setOutbox(outRes?.data || [])
        setConflicts(confRes?.data || [])
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to load sync status')
    } finally {
      setLoading(false)
    }
  }, [canManage, outboxFilter])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const handleCopySavedKey = async () => {
    try {
      const res = await customFetch<{ apiKey: string }>({ path: '/sync/api-key' })
      if (!res.apiKey) {
        toast.warning('No API key is saved yet.')
        return
      }
      await navigator.clipboard.writeText(res.apiKey)
      toast.success('Saved API key copied to clipboard')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to copy API key')
    }
  }

  const handleSaveConfig = async (event: FormEvent) => {
    event.preventDefault()
    setSavingConfig(true)
    try {
      await customPut({
        path: '/sync/config',
        body: {
          enabled,
          remoteUrl: remoteUrl.trim(),
          facilityId: facilityId.trim(),
          apiKey: apiKey.trim(),
          intervalSeconds: Number(intervalSeconds) || 60,
        },
      })
      setApiKey('')
      toast.success('Sync configuration saved')
      await loadAll()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save sync configuration')
    } finally {
      setSavingConfig(false)
    }
  }

  const handleSyncNow = async () => {
    setSyncing(true)
    try {
      const summary = await customPost<{ pushed: number; pulled: number; conflicts: number; failed: number; status: string; error?: string }>({
        path: '/sync/run',
      })
      if (summary.status === 'ok' || summary.status === 'warning') {
        toast.success(`Sync complete: ${summary.pushed} pushed, ${summary.pulled} pulled${summary.conflicts ? `, ${summary.conflicts} conflicts` : ''}`)
      } else {
        toast.warning(summary.error || `Sync status: ${summary.status}`)
      }
      await loadAll()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Sync failed')
    } finally {
      setSyncing(false)
    }
  }

  const handleSnapshot = async () => {
    if (!window.confirm('Queue all existing local records for initial cloud upload?')) return
    setSnapshotting(true)
    try {
      const res = await customPost<{ queued: number }>({ path: '/sync/snapshot' })
      toast.success(`Queued ${res.queued} local records in the outbox`)
      await loadAll()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to queue snapshot')
    } finally {
      setSnapshotting(false)
    }
  }

  const handleRetryFailed = async () => {
    try {
      const res = await customPost<{ retried: number }>({ path: '/sync/outbox/retry' })
      toast.success(`Reset ${res.retried} failed items to pending`)
      await loadAll()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to retry failed items')
    }
  }

  const handleResolveConflict = async (id: number, resolution: 'keep_local' | 'keep_remote') => {
    setResolvingId(id)
    setConflictNotice('')
    try {
      const res = await customPost<{ success?: boolean; message?: string }>({
        path: `/sync/conflicts/${id}/resolve`,
        body: { resolution },
      })
      if (res?.success === false) {
        const msg = res.message || 'Could not resolve this conflict yet.'
        setConflictNotice(msg)
        toast.warning(msg)
        return
      }
      toast.success(resolution === 'keep_local' ? 'Kept local record and queued for push' : 'Applied remote record')
      await loadAll()
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to resolve conflict'
      setConflictNotice(msg)
      toast.warning(msg)
    } finally {
      setResolvingId(null)
    }
  }

  const lastStatus = status?.config?.lastStatus || 'idle'
  const statusBadge =
    lastStatus === 'ok'
      ? 'bg-success'
      : lastStatus === 'offline'
        ? 'bg-warning text-dark'
        : lastStatus === 'warning' || lastStatus === 'partial'
          ? 'bg-info text-dark'
          : 'bg-secondary'

  return (
    <div className="pls-page-container">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h4 mb-1 fw-bold d-flex align-items-center gap-2">
            {lastStatus === 'offline' ? <CloudOff size={20} /> : <Cloud size={20} />}
            Offline &amp; Cloud Sync
          </h1>
          <div className="text-muted small">
            Single-device local-first SQLite with automatic background outbox synchronization when online
          </div>
        </div>
        <div className="d-flex align-items-center gap-2">
          <span className={`badge text-capitalize ${statusBadge}`}>{lastStatus}</span>
          <Button variant="outline-secondary" size="sm" onClick={() => void loadAll()} disabled={loading}>
            <RefreshCw size={14} className="me-1" />
            Refresh
          </Button>
          {canManage ? (
            <Button variant="primary" size="sm" onClick={handleSyncNow} disabled={syncing}>
              {syncing ? <Spinner animation="border" size="sm" className="me-1" /> : <Cloud size={14} className="me-1" />}
              Sync Now
            </Button>
          ) : null}
        </div>
      </div>

      {status?.config?.lastError ? (
        <Alert variant="warning" className="py-2 small">
          <strong>Last sync notice:</strong> {status.config.lastError}
        </Alert>
      ) : null}

      <div className="row g-3 mb-3">
        <div className="col-6 col-md-3">
          <div className="pls-card p-3">
            <div className="small text-muted">Pending Upload</div>
            <div className="h4 fw-bold mb-0">{status?.pendingCount ?? 0}</div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="pls-card p-3">
            <div className="small text-muted">Failed (Retrying)</div>
            <div className="h4 fw-bold mb-0 text-danger">{status?.failedCount ?? 0}</div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="pls-card p-3">
            <div className="small text-muted">Synced Items</div>
            <div className="h4 fw-bold mb-0 text-success">{status?.syncedCount ?? 0}</div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="pls-card p-3">
            <div className="small text-muted">Conflicts</div>
            <div className="h4 fw-bold mb-0 text-warning-emphasis">{status?.conflictCount ?? 0}</div>
          </div>
        </div>
      </div>

      {canManage ? (
        <div className="pls-card p-3 mb-3">
          <h2 className="h6 fw-bold mb-3">Sync Configuration</h2>
          <Form onSubmit={handleSaveConfig}>
            <div className="row g-3">
              <div className="col-12">
                <Form.Check
                  type="switch"
                  id="sync-enabled-switch"
                  label="Enable Hybrid Mode (queue local changes and sync automatically when online). Leave OFF for online-only installations."
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                />
              </div>
              <div className="col-md-4">
                <Form.Label className="small fw-semibold">Remote Sync API URL</Form.Label>
                <Form.Control
                  placeholder="https://pls-basic-sync.primelabsys.com"
                  value={remoteUrl}
                  onChange={(e) => setRemoteUrl(e.target.value)}
                />
              </div>
              <div className="col-md-2">
                <Form.Label className="small fw-semibold">Facility ID</Form.Label>
                <Form.Control
                  placeholder="e.g. FAC-001"
                  value={facilityId}
                  onChange={(e) => setFacilityId(e.target.value)}
                />
              </div>
              <div className="col-md-2">
                <Form.Label className="small fw-semibold">Interval (sec)</Form.Label>
                <Form.Control
                  type="number"
                  min={15}
                  value={intervalSeconds}
                  onChange={(e) => setIntervalSeconds(Number(e.target.value))}
                />
              </div>
              <div className="col-md-4">
                <Form.Label className="small fw-semibold">
                  API Key {status?.hasApiKey ? <span className="text-success">(saved: <code>{status.apiKeyPreview || 'configured'}</code>)</span> : null}
                </Form.Label>
                <div className="input-group">
                  <Form.Control
                    type={showApiKey ? 'text' : 'password'}
                    placeholder={status?.hasApiKey ? 'Paste new key to replace' : 'Paste pls_sync_... key'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline-secondary"
                    onClick={() => setShowApiKey((v) => !v)}
                    title={showApiKey ? 'Hide API key' : 'Show API key'}
                  >
                    {showApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
                  </Button>
                  {status?.hasApiKey ? (
                    <Button
                      type="button"
                      variant="outline-primary"
                      onClick={handleCopySavedKey}
                      title="Copy saved API key"
                    >
                      <Copy size={14} />
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2 mt-3">
              <Button type="submit" variant="primary" size="sm" disabled={savingConfig}>
                {savingConfig ? <Spinner animation="border" size="sm" className="me-1" /> : <Save size={14} className="me-1" />}
                Save Settings
              </Button>
              <Button type="button" variant="outline-primary" size="sm" onClick={handleSnapshot} disabled={snapshotting}>
                {snapshotting ? <Spinner animation="border" size="sm" className="me-1" /> : <Database size={14} className="me-1" />}
                Queue Full Snapshot
              </Button>
              <Button type="button" variant="outline-secondary" size="sm" onClick={handleRetryFailed} disabled={(status?.failedCount ?? 0) === 0}>
                <RotateCcw size={14} className="me-1" />
                Retry Failed
              </Button>
              <span className="small text-muted ms-auto">
                Last synced: {status?.config?.lastSyncAt ? new Date(status.config.lastSyncAt).toLocaleString() : 'Never'}
              </span>
            </div>
          </Form>
        </div>
      ) : null}

      {canManage ? (
        <div className="pls-card p-3">
          <Tabs defaultActiveKey="outbox" className="mb-3">
            <Tab eventKey="outbox" title={`Outbox Queue (${status?.pendingCount ?? 0})`}>
              <div className="d-flex align-items-center gap-2 mb-2">
                <Form.Select
                  size="sm"
                  style={{ maxWidth: 180 }}
                  value={outboxFilter}
                  onChange={(e) => setOutboxFilter(e.target.value)}
                >
                  <option value="pending">Pending</option>
                  <option value="failed">Failed</option>
                  <option value="conflict">Conflict</option>
                  <option value="synced">Synced</option>
                  <option value="all">All</option>
                </Form.Select>
              </div>
              <div className="table-responsive">
                <table className="table table-sm table-hover align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Table</th>
                      <th>Record ID</th>
                      <th>Op</th>
                      <th>Status</th>
                      <th>Attempts</th>
                      <th>Created</th>
                      <th>Last Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {outbox.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center text-muted py-3">
                          No {outboxFilter === 'all' ? '' : outboxFilter} outbox items.
                        </td>
                      </tr>
                    ) : (
                      outbox.map((item) => (
                        <tr key={item.id}>
                          <td className="small fw-semibold">{item.entityType}</td>
                          <td className="small">{item.entityId}</td>
                          <td className="small text-capitalize">{item.operation}</td>
                          <td>
                            <span
                              className={`badge text-capitalize ${
                                item.status === 'synced'
                                  ? 'bg-success'
                                  : item.status === 'failed'
                                    ? 'bg-danger'
                                    : item.status === 'conflict'
                                      ? 'bg-warning text-dark'
                                      : 'bg-secondary'
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>
                          <td className="small">{item.attempts}</td>
                          <td className="small text-nowrap">{new Date(item.createdAt).toLocaleString()}</td>
                          <td className="small text-danger">{item.lastError || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Tab>

            <Tab
              eventKey="conflicts"
              title={
                <span>
                  Conflicts ({conflicts.length})
                  {conflicts.length > 0 ? <AlertTriangle size={13} className="ms-1 text-warning" /> : null}
                </span>
              }
            >
              {conflictNotice ? (
                <Alert variant="warning" dismissible onClose={() => setConflictNotice('')} className="d-flex flex-wrap align-items-center justify-content-between gap-2 py-2 small mb-3">
                  <span><strong>Action needed:</strong> {conflictNotice}</span>
                  <Button size="sm" variant="outline-dark" onClick={handleSyncNow} disabled={syncing}>
                    {syncing ? <Spinner animation="border" size="sm" className="me-1" /> : null}
                    Sync Now
                  </Button>
                </Alert>
              ) : null}
              {conflicts.length === 0 ? (
                <div className="text-muted small py-3 d-flex align-items-center gap-2">
                  <CheckCircle2 size={16} className="text-success" />
                  No pending conflicts to resolve.
                </div>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {conflicts.map((conflict) => (
                    <div key={conflict.id} className="border rounded p-3">
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                        <div>
                          <strong className="small">{conflict.entityType} #{conflict.entityId}</strong>
                          <div className="small text-muted">{conflict.reason}</div>
                        </div>
                        <div className="d-flex gap-2">
                          <Button size="sm" variant="outline-primary" disabled={resolvingId === conflict.id} onClick={() => handleResolveConflict(conflict.id, 'keep_local')}>
                            {resolvingId === conflict.id ? <Spinner animation="border" size="sm" className="me-1" /> : null}
                            Keep Local
                          </Button>
                          <Button size="sm" variant="outline-secondary" disabled={resolvingId === conflict.id} onClick={() => handleResolveConflict(conflict.id, 'keep_remote')}>
                            {resolvingId === conflict.id ? <Spinner animation="border" size="sm" className="me-1" /> : null}
                            Keep Remote
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Tab>
          </Tabs>
        </div>
      ) : null}
    </div>
  )
}
