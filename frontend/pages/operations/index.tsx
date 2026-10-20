"use client"
import { useState, useEffect } from 'react'
import { customFetch } from "@/lib/api"
import { toast } from "sonner"
import { Button, Form } from 'react-bootstrap';
import { useRouter } from "next/router"
import DateFilterReusable from '@/components/DateFilterReusable'
import styles from '../../styles/SmsTemplateList.module.css'

interface Service {
  id: number
  patientId: string
  billingId: string
  testId: string
  price: number
  refererId: number
  refererType: string
  time: string
  year: number
  month: number
  day: number
  billedBy: string
  refunded: boolean
  refundAmount: number
  createdAt: string
  updatedAt: string
  panelName: string
  categoryName: string
  patientName: string
  resultStatus: 'pending' | 'completed' | 'validated'
}



export default function Page() {
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [totalPages, setTotalPages] = useState(0)
  const [totalItems, setTotalItems] = useState(0)
  const [{ pageIndex, pageSize }, setPagination] = useState({
    pageIndex: 0,
    pageSize: 10,
  })
  const [dateFilter, setDateFilter] = useState<string>("")
  const [startDate, setStartDate] = useState<string | undefined>(undefined)
  const [endDate, setEndDate] = useState<string | undefined>(undefined)
  const [statusFilter, setStatusFilter] = useState<'none' | 'pending' | 'completed' | 'validated'>('pending')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    async function loadServices() {
      setLoading(true)
      setError('')
      try {
        const params: Record<string, any> = {
          page: pageIndex + 1,
          limit: pageSize,
          q: query,
          excludeRefunds: "true",
          status: statusFilter,
        }

        if (startDate) params.startDate = startDate
        if (endDate) params.endDate = endDate

        const response = await customFetch<{
          data: Service[]
          total: number
          page: number
          limit: number
        }>({
          path: '/services',
          params
        })
        if (!active) return
        setServices(response.data)
        setTotalPages(Math.ceil(response.total / pageSize))
        setTotalItems(response.total)
      } catch {
        if (!active) return
        setServices([])
        setError('Unable to load daily requests. Please retry.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadServices()
    return () => { active = false }
  }, [pageIndex, pageSize, startDate, endDate, statusFilter, query, reload])

  const router = useRouter()

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <h1 className="fs-4 fw-semibold mb-0">Daily Requests</h1>
        <div className="d-flex flex-wrap gap-2 align-items-center">
          <Form.Control aria-label="Search daily requests" placeholder="Patient, request or test" value={query} onChange={event => { setQuery(event.target.value); setPagination({ pageIndex: 0, pageSize }) }} style={{ width: 220, maxWidth: '100%' }} />
          <Form.Select aria-label="Request status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value as 'none' | 'pending' | 'completed' | 'validated'); setPagination({ pageIndex: 0, pageSize }) }} className="w-auto">
            <option value="none">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="validated">Validated</option>
          </Form.Select>
          <DateFilterReusable
            label="Filter by date"
            value={dateFilter}
            onChange={(newVal) => {
              setDateFilter(newVal)
              setPagination({ pageIndex: 0, pageSize })
            }}
            onDateRangeChange={(start, end) => {
              setStartDate(start)
              setEndDate(end)
              setPagination({ pageIndex: 0, pageSize })
            }}
            className="w-auto"
          />
        </div>
      </div>
      {error && <div role="alert" className="alert alert-danger">{error} <Button size="sm" variant="outline-danger" onClick={() => setReload(value => value + 1)}>Retry</Button></div>}
      {loading ? (
        <div className="text-center">
          <div className="spinner-border" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      ) : (
        <>
          <div className="table-responsive">
            <table className={styles.table}>
              <thead >
                <tr>
                  <th>ID</th>
                  <th>Test ID</th>
                  <th>Panel Name</th>
                  <th>Category</th>
                  <th>Patient</th>
                  <th>Created At</th>
                  <th>Billing ID</th>
                  <th>Patient ID</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {services.map((service) => (
                  <tr key={service.id}>
                    <td>{service.id}</td>
                    <td>{service.testId}</td>
                    <td>{service.panelName}</td>
                    <td>{service.categoryName}</td>
                    <td>{service.patientName}</td>
                    <td>{new Date(service.createdAt).toLocaleDateString()}</td>
                    <td>{service.billingId}</td>
                    <td>{service.patientId}</td>
                    <td className="text-capitalize">{service.resultStatus}</td>
                    <td>
                      <Button
                        variant="outline-secondary"
                        size="sm"
                        onClick={() => router.push(`/operations/result/${service.id}`)}
                      >
                        {service.resultStatus === 'validated' ? 'View Result' : 'Enter Result'}
                      </Button>
                    </td>
                  </tr>
                ))}
                {!services.length && <tr><td colSpan={10} className="text-center py-4">No requests match the selected filters.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="d-flex flex-wrap gap-3 justify-content-between align-items-center mt-3">
            <div>
              Showing {services.length} of {totalItems} requests
            </div>
            <Form.Select aria-label="Requests per page" value={pageSize} className="w-auto" onChange={event => setPagination({ pageIndex: 0, pageSize: Number(event.target.value) })}>{[10, 25, 50, 100].map(size => <option key={size} value={size}>{size} per page</option>)}</Form.Select>
            <div>
              <Button
                variant="outline-secondary"
                size="sm"
                disabled={pageIndex === 0}
                onClick={() => setPagination({ pageIndex: pageIndex - 1, pageSize })}
              >
                Previous
              </Button>
              <span className="mx-2">Page {pageIndex + 1} of {Math.max(1, totalPages)}</span>
              <Button
                variant="outline-secondary"
                size="sm"
                disabled={pageIndex >= totalPages - 1}
                onClick={() => setPagination({ pageIndex: pageIndex + 1, pageSize })}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
