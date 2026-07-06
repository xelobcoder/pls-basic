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
  const [statusFilter, setStatusFilter] = useState<'none' | 'pending' | 'completed' | 'validated'>('none')

  useEffect(() => {
    async function loadServices() {
      try {
        const params: Record<string, any> = {
          page: pageIndex + 1,
          size: pageSize,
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
        setServices(response.data)
        setTotalPages(Math.ceil(response.total / pageSize))
        setTotalItems(response.total)
      } catch {
        toast.error('Failed to load services')
      } finally {
        setLoading(false)
      }
    }

    loadServices()
  }, [pageIndex, pageSize, startDate, endDate, statusFilter])

  const router = useRouter()

  return (
    <div className="p-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="fs-4 fw-semibold">Services</h1>
        <div className="d-flex gap-2 align-items-center">
          <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'none' | 'pending' | 'completed' | 'validated')} className="w-auto">
            <option value="none">None</option>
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
      {loading ? (
        <div className="text-center">
          <div className="spinner-border" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      ) : (
        <>
          <div >
            <table className={styles.table}>
              <thead >
                <tr>
                  <th>ID</th>
                  <th>Test ID</th>
                  <th>Panel Name</th>
                  <th>Category</th>
                  <th>Referer Type</th>
                  <th>Created At</th>
                  <th>Billing ID</th>
                  <th>Patient ID</th>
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
                    <td className="text-capitalize">{service.refererType}</td>
                    <td>{new Date(service.createdAt).toLocaleDateString()}</td>
                    <td>{service.billingId}</td>
                    <td>{service.patientId}</td>
                    <td>
                      <Button
                        variant="outline-secondary"
                        size="sm"
                        onClick={() => router.push(`/operations/result/${service.id}`)}
                      >
                        Enter Result
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="d-flex justify-content-between align-items-center mt-3">
            <div>
              Showing {services.length} of {totalItems} services
            </div>
            <div>
              <Button
                variant="outline-secondary"
                size="sm"
                disabled={pageIndex === 0}
                onClick={() => setPagination({ pageIndex: pageIndex - 1, pageSize })}
              >
                Previous
              </Button>
              <span className="mx-2">Page {pageIndex + 1} of {totalPages}</span>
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
