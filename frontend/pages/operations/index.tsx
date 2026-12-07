"use client"
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Button, Form } from 'react-bootstrap'
import { ArrowUpRight, ChevronLeft, ChevronRight, RotateCcw, Search, Printer } from 'lucide-react'
import { useRouter } from 'next/router'
import dayjs from 'dayjs'
import { customFetch } from '@/lib/api'
import DateFilterReusable from '@/components/DateFilterReusable'

interface Service {
  id: number
  testId: string
  panelName: string
  categoryName: string
  refererType: string
  price: number
  createdAt: string
  resultStatus: 'pending' | 'completed' | 'validated'
}

interface DailyRequest {
  billingId: string
  patientId: string
  patientName: string
  billingDate: string
  paymentStatus: 'pending' | 'partial' | 'paid' | 'cancelled'
  totalPaid: number
  totalPayable: number
  services: Service[]
}

const resultColors = { pending: '#b45309', completed: '#0369a1', validated: '#15803d' }
const paymentStatusTextClasses: Record<DailyRequest['paymentStatus'], string> = {
  pending: 'text-danger',
  partial: 'text-warning-emphasis',
  paid: 'text-success',
  cancelled: 'text-secondary',
}
const initialFilters = () => ({
  filterType: 'patientname',
  q: '',
  startDate: dayjs().format('YYYY-MM-DD'),
  endDate: dayjs().format('YYYY-MM-DD'),
  paymentStatus: 'all',
  resultStatus: 'all',
  sort: 'newest',
})
const filterStorageKey = 'primebasic-daily-request-filters'

export default function Page() {
  const router = useRouter()
  const [requests, setRequests] = useState<DailyRequest[]>([])
  const [filters, setFilters] = useState(initialFilters)
  const [applied, setApplied] = useState(initialFilters)
  const [dateFilter, setDateFilter] = useState('Today')
  const [pagination, setPagination] = useState({ page: 1, count: 10 })
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [filtersHydrated, setFiltersHydrated] = useState(false)

  useEffect(() => {
    if (!router.isReady) return
    const billingId = typeof router.query.billingId === 'string' ? router.query.billingId : ''
    const date = typeof router.query.requestDate === 'string' ? router.query.requestDate : ''
    if (billingId) {
      let next = { ...initialFilters(), filterType: 'billingid', q: billingId, startDate: date, endDate: date }
      let selectedDate = date ? 'Custom Range' : 'All'
      try {
        const saved = JSON.parse(sessionStorage.getItem(filterStorageKey) || 'null')
        if (!date && saved?.filters?.filterType === 'billingid' && saved.filters.q === billingId) {
          next = { ...next, ...saved.filters, filterType: 'billingid', q: billingId }
          selectedDate = saved.dateFilter || 'All'
        }
      } catch { sessionStorage.removeItem(filterStorageKey) }
      setFilters(next); setApplied(next); setDateFilter(selectedDate)
      setFiltersHydrated(true)
      return
    }
    try {
      const stored = sessionStorage.getItem(filterStorageKey)
      if (stored) {
        const saved = JSON.parse(stored)
        const next = { ...initialFilters(), ...saved.filters }
        setFilters(next); setApplied(next); setDateFilter(saved.dateFilter || 'Today')
      }
    } catch { sessionStorage.removeItem(filterStorageKey) }
    setFiltersHydrated(true)
  }, [router.isReady, router.query.billingId, router.query.requestDate])

  useEffect(() => {
    if (!filtersHydrated) return
    try { sessionStorage.setItem(filterStorageKey, JSON.stringify({ filters: applied, dateFilter })) } catch { }
  }, [applied, dateFilter, filtersHydrated])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    customFetch<{ data: DailyRequest[]; total: number }>({ path: '/billings/daily-requests', params: { ...applied, ...pagination } })
      .then(response => {
        if (!active) return
        setRequests(response.data)
        setTotal(response.total)
        setSelected(new Set())
      }).catch(cause => {
        if (!active) return
        setRequests([])
        setTotal(0)
        setError(cause instanceof Error ? cause.message : 'Could not load requests. Please try again.')
      }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [applied, pagination, reload])

  useEffect(() => {
    const refresh = () => setReload(value => value + 1)
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [])

  function load(event: FormEvent) {
    event.preventDefault()
    setPagination(current => ({ ...current, page: 1 }))
    setApplied({ ...filters })
  }

  function toggle(billingId: string) {
    setSelected(current => {
      const updated = new Set(current)
      if (updated.has(billingId)) updated.delete(billingId)
      else updated.add(billingId)
      return updated
    })
  }

  function openVisit(billingIds: string[]) {
    if (billingIds.length === 0) return
    const visitUrl = billingIds.length === 1
      ? `/operations/visit?billingId=${encodeURIComponent(billingIds[0])}`
      : `/operations/visit?billingIds=${billingIds.map(id => encodeURIComponent(id)).join(',')}`
    window.open(visitUrl, '_blank', 'noopener,noreferrer')
  }

  const stats = useMemo(() => {
    const pendingPayment = requests.filter(r => r.paymentStatus === 'pending').length
    const totalTests = requests.reduce((sum, r) => sum + r.services.length, 0)
    return { pendingPayment, totalTests }
  }, [requests])

  const allSelected = requests.length > 0 && requests.every(request => selected.has(request.billingId))
  const pages = Math.max(1, Math.ceil(total / pagination.count))

  return (
    <div className="dailyRequestPage">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h4 mb-1 fw-bold">Daily Requests</h1>
          <div className="text-muted small">Today: {dayjs().format('D MMMM YYYY [ ]ddd')}</div>
        </div>
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <span className="badge bg-primary">Requests: {total}</span>
          <span className="badge bg-secondary">Tests: {stats.totalTests}</span>
          {stats.pendingPayment > 0 ? (
            <span className="badge bg-danger">Payment Pending: {stats.pendingPayment}</span>
          ) : null}
        </div>
      </div>

      <Form onSubmit={load} className="pls-table-controls mb-3" aria-label="Daily request filters">
        <Form.Select aria-label="Filter by" value={filters.filterType} onChange={event => setFilters(current => ({ ...current, filterType: event.target.value }))}>
          <option value="patientname">Patient Name</option>
          <option value="patientid">Patient ID</option>
          <option value="billingid">Billing ID</option>
          <option value="testname">Laboratory Test</option>
        </Form.Select>
        <Form.Control aria-label="Search daily requests" placeholder="Enter value" value={filters.q} onChange={event => setFilters(current => ({ ...current, q: event.target.value }))} />
        <DateFilterReusable label="Date Range" value={dateFilter} onChange={setDateFilter} onDateRangeChange={(startDate, endDate) => { setFilters(current => ({ ...current, startDate, endDate })); setApplied(current => ({ ...current, startDate, endDate })); setPagination(current => ({ ...current, page: 1 })); }} />
        <Form.Select aria-label="Payment status" value={filters.paymentStatus} onChange={event => setFilters(current => ({ ...current, paymentStatus: event.target.value }))}>
          <option value="all">All Payments</option>
          <option value="pending">Pending</option>
          <option value="partial">Partial</option>
          <option value="paid">Paid</option>
          <option value="cancelled">Cancelled</option>
        </Form.Select>
        <Form.Select aria-label="Result status" value={filters.resultStatus} onChange={event => setFilters(current => ({ ...current, resultStatus: event.target.value }))}>
          <option value="all">All Result Stages</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
          <option value="validated">Validated</option>
        </Form.Select>
        <Form.Select aria-label="Request order" value={filters.sort} onChange={event => setFilters(current => ({ ...current, sort: event.target.value }))}>
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="patient">Patient Name</option>
        </Form.Select>
        <Button variant="outline-primary" disabled={!selected.size || loading} onClick={() => openVisit(Array.from(selected))}>
          <ArrowUpRight size={16} className="me-1" />Open ({selected.size})
        </Button>
        <Button type="submit" disabled={loading}>
          <Search size={16} className="me-1" />{loading ? 'Loading...' : 'Load'}
        </Button>
        <Button variant="outline-secondary" title="Reset filters" aria-label="Reset filters" onClick={() => { const reset = initialFilters(); setFilters(reset); setApplied(reset); setDateFilter('Today'); setPagination(current => ({ ...current, page: 1 })); }}>
          <RotateCcw size={16} />
        </Button>
      </Form>

      {error && <div className="alert alert-danger" role="alert">{error} <Button size="sm" variant="outline-danger" onClick={() => setReload(value => value + 1)}>Retry</Button></div>}

      <div className="dailyRequestTableWrapper mt-0">
        <div className="table-responsive">
          <table className="table table-bordered table-striped align-middle" data-daily-request-table="true" aria-label="Daily requests" aria-busy={loading}>
            <thead>
              <tr>
                <th style={{ width: 48 }}>
                  <Form.Check
                    aria-label="Select all visible requests"
                    checked={allSelected}
                    disabled={loading || !requests.length}
                    onChange={() => setSelected(allSelected ? new Set() : new Set(requests.map(request => request.billingId)))}
                  />
                </th>
                <th style={{ minWidth: 260 }}>Patient</th>
                <th style={{ minWidth: 160 }}>Request</th>
                <th style={{ minWidth: 260 }}>Progress</th>
                <th style={{ width: 140 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="text-center py-4" role="status">Loading requests...</td></tr>
              ) : requests.map(request => (
                <tr
                  key={request.billingId}
                  className={request.paymentStatus === 'pending' ? 'bg-danger-subtle border-start border-4 border-danger' : ''}
                >
                  <td>
                    <Form.Check
                      aria-label={`Select request ${request.billingId}`}
                      checked={selected.has(request.billingId)}
                      onChange={() => toggle(request.billingId)}
                    />
                  </td>
                  <td>
                    <div className="fw-semibold">{request.patientName || request.patientId}</div>
                    <div className="small text-muted">ID: {request.patientId} • Billing: {request.billingId}</div>
                    <div className="small text-muted">Billed: {dayjs(request.billingDate).format('DD MMM YYYY HH:mm')}</div>
                  </td>
                  <td>
                    <div>{dayjs(request.billingDate).format('DD MMM YYYY HH:mm')}</div>
                    <div className={`text-capitalize mt-1 fw-semibold ${paymentStatusTextClasses[request.paymentStatus]}`}>
                      {request.paymentStatus}
                    </div>
                    <div className="small mt-1">Paid: {request.totalPaid.toFixed(2)} / {request.totalPayable.toFixed(2)}</div>
                  </td>
                  <td>
                    <div className="fw-semibold mb-1">Total: {request.services.length}</div>
                    <div className="small mb-2">
                      Pending: {request.services.filter(service => service.resultStatus === 'pending').length} |{' '}
                      Completed: {request.services.filter(service => service.resultStatus === 'completed').length} |{' '}
                      Validated: {request.services.filter(service => service.resultStatus === 'validated').length}
                    </div>
                    {request.services.map(service => (
                      <div key={service.id} className="d-flex justify-content-between align-items-center gap-3 py-1 border-bottom">
                        {service.resultStatus === 'validated' ? (
                          <button
                            type="button"
                            className="btn btn-link btn-sm p-0 text-start fw-semibold text-success text-decoration-none"
                            title={`View / print ${service.panelName || service.testId}`}
                            onClick={() => router.push(`/reports/service/${service.id}`)}
                          >
                            {service.panelName || service.testId}
                          </button>
                        ) : (
                          <span>{service.panelName || service.testId}</span>
                        )}
                        <span className="text-capitalize fw-semibold" style={{ color: resultColors[service.resultStatus] }}>
                          {service.resultStatus}
                        </span>
                      </div>
                    ))}
                  </td>
                  <td>
                    <div className="d-grid gap-2">
                      {(() => {
                        const ready = request.services.filter(service => service.resultStatus === 'validated')
                        return ready.length > 0 ? (
                          <Button
                            size="sm"
                            variant="outline-success"
                            title="Print ready results"
                            onClick={() =>
                              router.push(
                                ready.length === 1
                                  ? `/reports/service/${ready[0].id}`
                                  : `/reports/service/multi?services=${ready.map(s => s.id).join(',')}`
                              )
                            }
                          >
                            <Printer size={14} className="me-1" />
                            Print Ready ({ready.length})
                          </Button>
                        ) : null
                      })()}
                      <Button size="sm" variant="primary" onClick={() => openVisit([request.billingId])}>
                        Open
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && !requests.length && (
                <tr><td colSpan={5} className="text-center py-4">No records found for selected date and status.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="pls-pagination-bar">
          <span className="small text-muted">Showing {requests.length} of {total} requests</span>
          <Form.Select aria-label="Requests per page" size="sm" className="w-auto" value={pagination.count} onChange={event => setPagination({ page: 1, count: Number(event.target.value) })}>
            {[10, 25, 50, 100].map(count => <option key={count} value={count}>{count} per page</option>)}
          </Form.Select>
          <div className="d-flex align-items-center gap-2">
            <Button size="sm" variant="outline-secondary" title="Previous page" aria-label="Previous page" disabled={loading || pagination.page <= 1} onClick={() => setPagination(current => ({ ...current, page: current.page - 1 }))}>
              <ChevronLeft size={16} />
            </Button>
            <span className="small">Page {pagination.page} of {pages}</span>
            <Button size="sm" variant="outline-secondary" title="Next page" aria-label="Next page" disabled={loading || pagination.page >= pages} onClick={() => setPagination(current => ({ ...current, page: current.page + 1 }))}>
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
