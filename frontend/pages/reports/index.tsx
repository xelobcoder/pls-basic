"use client"
import { useState, useEffect } from 'react'
import { customFetch } from "@/lib/api"
import { toast } from "sonner"
import { Button } from "react-bootstrap"
import { useRouter } from "next/router"
import DateFilterReusable from '@/components/DateFilterReusable'
import { ChevronRight } from "lucide-react"
import dayjs from 'dayjs'

interface Client {
  patientId: string
  firstname: string
  lastname: string
  middlename?: string
  mobile?: string
}

interface Billing {
  id: number
  billingId: string
  patientId: string
  totalPaid: number
  totalPayable: number
  totalDiscount: number
  totalRefunded: number
  billingDate: string
  createdAt: string
  client: Client
}

export default function Page() {
  const router = useRouter()
  const [billings, setBillings] = useState<Billing[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const pageSize = 10
  const [filterType, setFilterType] = useState<string>("none")
  const [filterValue, setFilterValue] = useState<string>("")
  const [dateFilter, setDateFilter] = useState<string>("")
  const [startDate, setStartDate] = useState<string | undefined>(undefined)
  const [endDate, setEndDate] = useState<string | undefined>(undefined)

  // Initial load when component mounts
  useEffect(() => {
    loadData()
  }, [])

  // Load data function
  async function loadData() {
    setLoading(true)
    try {
      const params: Record<string, any> = { page, pageSize }
      if (startDate) params.startDate = startDate
      if (endDate) params.endDate = endDate
      if (filterType !== 'none' && filterValue) {
        params.filterType = filterType
        params.filterValue = filterValue
      }

      const res = await customFetch<{ data: Billing[]; total: number }>({
        path: '/billings',
        params,
      })
      setBillings(res.data ?? [])
      setTotalPages(Math.ceil((res.total ?? 0) / pageSize))
    } catch (err) {
      setBillings([])
      toast.error(err instanceof Error ? err.message : 'Failed to load billings')
    } finally {
      setLoading(false)
    }
  }

  // Load when pagination changes
  useEffect(() => {
    loadData()
  }, [page])

  function patientName(b: Billing) {
    const c = b.client
    if (!c) return b.patientId
    return [c.firstname, c.middlename, c.lastname].filter(Boolean).join(' ')
  }

  return (
    <div className="container-fluid p-4">
      {/* Toolbar */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h4 mb-0">Reports</h1>
        <div className="d-flex gap-2 align-items-center">
          <select
            className="form-select form-select-sm"
            style={{ width: 200 }}
            value={filterType}
            onChange={(e) => {
              setPage(1)
              setFilterType(e.target.value)
              setFilterValue('')
            }}
          >
            <option value="none">Filter By</option>
            <option value="serviceid">Service ID</option>
            <option value="patientname">Patient Name</option>
            <option value="patientid">Patient ID</option>
            <option value="billingid">Billing ID</option>
            <option value="testname">Laboratory Test</option>
          </select>
          {filterType !== "none" && (
            <input
              className="form-control form-control-sm"
              style={{ width: 260 }}
              value={filterValue}
              onChange={(ev) => {
                setPage(1)
                setFilterValue(ev.target.value)
              }}
              placeholder="Enter Value to Filter"
            />
          )}
          <DateFilterReusable
            label="Filter by date"
            value={dateFilter}
            onChange={(newVal) => {
              setDateFilter(newVal)
            }}
            onDateRangeChange={(start, end) => {
              setStartDate(start)
              setEndDate(end)
            }}
            className="w-auto"
          />
          <Button variant="primary" size="sm" onClick={loadData} disabled={loading}>
            {loading ? "Loading..." : "Load"}
          </Button>
        </div>
      </div>

      {/* Billing table */}
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>Billing ID</th>
              <th>Patient</th>
              <th>Patient ID</th>
              <th>Date</th>
              <th>Total (GHS)</th>
              <th>Paid (GHS)</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7} className="text-center py-4 text-muted">
                  <span className="spinner-border spinner-border-sm me-2" />Loading...
                </td>
              </tr>
            )}
            {!loading && billings.length === 0 && (
              <tr><td colSpan={7} className="text-center py-4 text-muted">No records found.</td></tr>
            )}
            {!loading && billings.map((b) => (
              <tr key={b.billingId} style={{ cursor: 'pointer' }}
                onClick={() => router.push(`/reports/billing/${encodeURIComponent(b.billingId)}`)}
              >
                <td><code>{b.billingId}</code></td>
                <td className="fw-semibold">{patientName(b)}</td>
                <td className="text-muted small">{b.patientId}</td>
                <td>{dayjs(b.billingDate).format('DD MMM YYYY')}</td>
                <td>{Number(b.totalPayable).toFixed(2)}</td>
                <td>{Number(b.totalPaid).toFixed(2)}</td>
                <td>
                  <Button variant="outline-primary" size="sm"
                    onClick={(e) => { e.stopPropagation(); router.push(`/reports/billing/${encodeURIComponent(b.billingId)}`) }}
                  >
                    View Tests <ChevronRight size={14} />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="d-flex justify-content-end align-items-center gap-2 mt-3">
          <Button variant="outline-secondary" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</Button>
          <span className="small text-muted">Page {page} of {totalPages}</span>
          <Button variant="outline-secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
        </div>
      )}
    </div>
  )
}
