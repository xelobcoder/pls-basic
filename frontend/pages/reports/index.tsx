"use client"
import { useState, useEffect } from 'react'
import { customFetch } from "@/lib/api"
import { toast } from "sonner"
import { Button } from "react-bootstrap"
import { useRouter } from "next/router"
import DateFilterReusable from '@/components/DateFilterReusable'
import { ChevronRight, FileText } from "lucide-react"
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
    <div className="pls-page-container">
      <div className="pls-page-header">
        <div className="pls-page-title-group">
          <h1 className="pls-page-title">
            <FileText className="pls-page-title-icon" size={24} />
            Laboratory & Billing Reports
          </h1>
          <p className="pls-page-subtitle">
            Search service invoices, view test requisition logs, and audit financial billing statements.
          </p>
        </div>
      </div>

      <div className="pls-card">
        <div className="pls-toolbar">
          <div className="d-flex flex-wrap gap-2 align-items-center flex-grow-1">
            <select
              className="form-select form-select-sm"
              style={{ width: 180 }}
              value={filterType}
              onChange={(e) => {
                setPage(1)
                setFilterType(e.target.value)
                setFilterValue('')
              }}
            >
              <option value="none">All Records</option>
              <option value="serviceid">Service ID</option>
              <option value="patientname">Patient Name</option>
              <option value="patientid">Patient ID</option>
              <option value="billingid">Billing ID</option>
              <option value="testname">Laboratory Test</option>
            </select>

            {filterType !== "none" && (
              <div className="pls-search-box" style={{ maxWidth: 220 }}>
                <input
                  value={filterValue}
                  onChange={(ev) => {
                    setPage(1)
                    setFilterValue(ev.target.value)
                  }}
                  placeholder="Enter filter value..."
                />
              </div>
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
          </div>

          <Button variant="primary" size="sm" onClick={loadData} disabled={loading} className="px-3">
            {loading ? "Loading..." : "Load Records"}
          </Button>
        </div>

        {/* Billing table */}
        <div className="table-responsive p-3">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Billing ID</th>
                <th>Patient</th>
                <th>Patient ID</th>
                <th>Date</th>
                <th>Total (GHS)</th>
                <th>Paid (GHS)</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="text-center py-5 text-muted">
                    <span className="spinner-border spinner-border-sm me-2" />Loading report records...
                  </td>
                </tr>
              )}
              {!loading && billings.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-5 text-muted">
                    <FileText size={32} className="opacity-50 mb-2" />
                    <div>No report records found for the selected filter.</div>
                  </td>
                </tr>
              )}
              {!loading && billings.map((b) => (
                <tr key={b.billingId} style={{ cursor: 'pointer' }}
                  onClick={() => router.push(`/reports/billing/${encodeURIComponent(b.billingId)}`)}
                >
                  <td><code>{b.billingId}</code></td>
                  <td className="fw-semibold">{patientName(b)}</td>
                  <td className="text-muted small">{b.patientId}</td>
                  <td>{dayjs(b.billingDate).format('DD MMM YYYY')}</td>
                  <td className="fw-medium">{Number(b.totalPayable).toFixed(2)}</td>
                  <td className="fw-semibold text-success">{Number(b.totalPaid).toFixed(2)}</td>
                  <td className="text-end">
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
          <div className="d-flex justify-content-between align-items-center px-3 py-2 border-top bg-light">
            <Button variant="outline-secondary" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Prev</Button>
            <span className="small text-muted">Page {page} of {totalPages}</span>
            <Button variant="outline-secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Next</Button>
          </div>
        )}
      </div>
    </div>
  )
}
