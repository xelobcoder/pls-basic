"use client"
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { Button, Form } from 'react-bootstrap'
import { ArrowUpRight, FileText, Printer, RotateCcw, Scan, Search } from 'lucide-react'
import dayjs from 'dayjs'
import { customFetch } from '@/lib/api'
import DateFilterReusable from '@/components/DateFilterReusable'

interface Service {
  id: number
  testId: string
  panelName: string
  categoryName: string
  price: number
  createdAt: string
  resultStatus: 'pending' | 'completed' | 'validated'
}

interface ImagingRequest {
  billingId: string
  patientId: string
  patientName: string
  billingDate: string
  paymentStatus: 'pending' | 'partial' | 'paid' | 'cancelled'
  totalPaid: number
  totalPayable: number
  services: Service[]
}

const statusBadges: Record<Service['resultStatus'], string> = {
  pending: 'bg-warning text-dark',
  completed: 'bg-info text-dark',
  validated: 'bg-success',
}

const paymentStatusTextClasses: Record<ImagingRequest['paymentStatus'], string> = {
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
  resultStatus: 'pending',
  sort: 'newest',
})

export default function ImagingQueuePage() {
  const [requests, setRequests] = useState<ImagingRequest[]>([])
  const [filters, setFilters] = useState(initialFilters)
  const [applied, setApplied] = useState(initialFilters)
  const [dateFilter, setDateFilter] = useState('Today')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    customFetch<{ data: ImagingRequest[]; total: number }>({
      path: '/billings/daily-requests',
      params: { ...applied, page: 1, count: 1000, department: 'imaging' },
    })
      .then((response) => {
        if (!active) return
        setRequests(response.data || [])
      })
      .catch((cause) => {
        if (!active) return
        setRequests([])
        setError(cause instanceof Error ? cause.message : 'Could not load imaging requests.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [applied, reload])

  useEffect(() => {
    const refresh = () => setReload((value) => value + 1)
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [])

  function load(event: FormEvent) {
    event.preventDefault()
    setApplied({ ...filters })
  }

  function setQueueTab(status: 'pending' | 'completed' | 'validated' | 'all') {
    setFilters((current) => ({ ...current, resultStatus: status }))
    setApplied((current) => ({ ...current, resultStatus: status }))
  }

  const rows = useMemo(() => {
    return requests.flatMap((req) =>
      (req.services || [])
        .filter((svc) => applied.resultStatus === 'all' || svc.resultStatus === applied.resultStatus)
        .map((svc) => ({ req, svc }))
    )
  }, [requests, applied.resultStatus])

  return (
    <div className="pls-page-container">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h4 mb-1 fw-bold d-flex align-items-center gap-2">
            <Scan size={20} />
            Imaging Queue
          </h1>
          <div className="text-muted small">Ultrasound requests separated from laboratory operations</div>
        </div>
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <span className="badge bg-primary">Scans: {rows.length}</span>
          <Link href="/imaging/templates" className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1">
            <FileText size={14} />
            Ultrasound Templates
          </Link>
        </div>
      </div>

      <div className="btn-group mb-3" role="tablist" aria-label="Imaging queue stage">
        <button
          type="button"
          className={`btn btn-sm ${applied.resultStatus === 'pending' ? 'btn-primary' : 'btn-outline-primary'}`}
          onClick={() => setQueueTab('pending')}
        >
          Waiting List
        </button>
        <button
          type="button"
          className={`btn btn-sm ${applied.resultStatus === 'completed' ? 'btn-primary' : 'btn-outline-primary'}`}
          onClick={() => setQueueTab('completed')}
        >
          Processed List
        </button>
        <button
          type="button"
          className={`btn btn-sm ${applied.resultStatus === 'validated' ? 'btn-primary' : 'btn-outline-primary'}`}
          onClick={() => setQueueTab('validated')}
        >
          Validated
        </button>
        <button
          type="button"
          className={`btn btn-sm ${applied.resultStatus === 'all' ? 'btn-primary' : 'btn-outline-primary'}`}
          onClick={() => setQueueTab('all')}
        >
          All
        </button>
      </div>

      <Form onSubmit={load} className="pls-table-controls mb-3" aria-label="Imaging request filters">
        <Form.Select
          aria-label="Filter by"
          value={filters.filterType}
          onChange={(event) => setFilters((current) => ({ ...current, filterType: event.target.value }))}
        >
          <option value="patientname">Patient Name</option>
          <option value="patientid">Patient ID</option>
          <option value="billingid">Billing ID</option>
          <option value="testname">Scan Name</option>
        </Form.Select>
        <Form.Control
          aria-label="Search imaging requests"
          placeholder="Enter value"
          value={filters.q}
          onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))}
        />
        <DateFilterReusable
          label="Date Range"
          value={dateFilter}
          onChange={setDateFilter}
          onDateRangeChange={(startDate, endDate) => {
            setFilters((current) => ({ ...current, startDate, endDate }))
            setApplied((current) => ({ ...current, startDate, endDate }))
          }}
        />
        <Form.Select
          aria-label="Payment status"
          value={filters.paymentStatus}
          onChange={(event) => setFilters((current) => ({ ...current, paymentStatus: event.target.value }))}
        >
          <option value="all">All Payments</option>
          <option value="pending">Pending</option>
          <option value="partial">Partial</option>
          <option value="paid">Paid</option>
          <option value="cancelled">Cancelled</option>
        </Form.Select>
        <Button type="submit" variant="primary" size="sm" disabled={loading}>
          <Search size={14} className="me-1" />
          Search
        </Button>
        <Button
          type="button"
          variant="outline-secondary"
          size="sm"
          onClick={() => {
            const next = initialFilters()
            setFilters(next)
            setApplied(next)
            setDateFilter('Today')
          }}
        >
          <RotateCcw size={14} className="me-1" />
          Reset
        </Button>
      </Form>

      {error ? <div className="alert alert-danger py-2">{error}</div> : null}

      <div className="pls-card overflow-hidden">
        <div className="table-responsive">
          <table className="table table-hover table-sm align-middle mb-0">
            <thead>
              <tr>
                <th>Date</th>
                <th>Billing ID</th>
                <th>Patient</th>
                <th>Scan / Examination</th>
                <th>Payment</th>
                <th>Status</th>
                <th className="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-4">Loading imaging requests...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-4">
                    No ultrasound requests found for the selected filters.
                  </td>
                </tr>
              ) : (
                rows.map(({ req, svc }) => (
                  <tr key={`${req.billingId}-${svc.id}`}>
                    <td className="small text-nowrap">{dayjs(svc.createdAt || req.billingDate).format('YYYY-MM-DD HH:mm')}</td>
                    <td className="small text-nowrap fw-semibold">{req.billingId}</td>
                    <td>
                      <div className="fw-semibold">{req.patientName || 'Unknown'}</div>
                      <div className="small text-muted">{req.patientId}</div>
                    </td>
                    <td>
                      <div className="fw-semibold">{svc.panelName || svc.testId}</div>
                      <div className="small text-muted">{svc.categoryName}</div>
                    </td>
                    <td>
                      <span className={`small fw-semibold text-capitalize ${paymentStatusTextClasses[req.paymentStatus]}`}>
                        {req.paymentStatus}
                      </span>
                    </td>
                    <td>
                      <span className={`badge text-capitalize ${statusBadges[svc.resultStatus] || 'bg-secondary'}`}>
                        {svc.resultStatus}
                      </span>
                    </td>
                    <td className="text-end text-nowrap">
                      <div className="d-inline-flex gap-1">
                        <Link
                          href={`/imaging/result/${svc.id}`}
                          className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                        >
                          <ArrowUpRight size={14} />
                          {svc.resultStatus === 'pending' ? 'Enter Report' : 'Open Report'}
                        </Link>
                        {svc.resultStatus === 'validated' || svc.resultStatus === 'completed' ? (
                          <Link
                            href={`/reports/service/${svc.id}`}
                            className="btn btn-sm btn-outline-success d-inline-flex align-items-center gap-1"
                          >
                            <Printer size={14} />
                            Print
                          </Link>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
