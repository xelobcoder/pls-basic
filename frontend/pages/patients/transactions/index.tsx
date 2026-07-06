"use client"
import { useState, useEffect } from 'react'
import { DataTable } from "@/components/patients/data-table"
import { ColumnDef } from "@tanstack/react-table"
import { Button, Form, Dropdown, Card } from "react-bootstrap"
import { currencyFormatter, formatDate } from "@/lib/utility"
import { customFetch, customPut } from "@/lib/api"
import { toast } from "sonner"
import { ServicesDialog } from '@/components/patients/services-dialog'
import { Eye, CreditCard, Edit, RefreshCw, MoreHorizontal } from "lucide-react"
import { useRouter } from 'next/navigation'
import DateFilterReusable from '@/components/DateFilterReusable'

interface Service {
  id: number
  testId: string
  price: number
  refunded: boolean
  patientId: string
  billingId: string
  refererType: string
  refundAmount: number
  createdAt: string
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
  services: Service[]
  status: number
  pricingTier: string
}

export default function TransactionsPage() {
  const [data, setData] = useState<Billing[]>([])
  const [loading, setLoading] = useState(true)
  const [totalPages, setTotalPages] = useState(0)
  const [{ pageIndex, pageSize }, setPagination] = useState({
    pageIndex: 0,
    pageSize: 10,
  })
  const [selectedServices, setSelectedServices] = useState<Service[] | null>(null)
  const [searchInput, setSearchInput] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [dateFilter, setDateFilter] = useState<string>("")
  const [startDate, setStartDate] = useState<string | undefined>(undefined)
  const [endDate, setEndDate] = useState<string | undefined>(undefined)
  const router = useRouter();

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
    }, 350)

    return () => clearTimeout(timeout)
  }, [searchInput])



  const handleRefundRequest = (billing: Billing) => {
    router.push(`/patients/refund/${billing.billingId}`);
  }


  useEffect(() => {
    async function fetchBillings() {
      try {
        setLoading(true)
        const params: Record<string, any> = {
          page: pageIndex + 1,
          size: pageSize
        }

        if (startDate) {
          params.startDate = startDate
        }
        if (endDate) {
          params.endDate = endDate
        }
        if (debouncedSearch) {
          params.q = debouncedSearch
        }

        const response = await customFetch<{
          data: Billing[]
          total: number
          page: number
          limit: number
        }>({
          path: `/billings`,
          params
        })
        setData(response.data)
        setTotalPages(Math.ceil(response.total / pageSize))
      } catch (error: any) {
        toast.error('Failed to load billings')
        console.error('Error:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchBillings()
  }, [pageIndex, pageSize, startDate, endDate, debouncedSearch])

  const handlePaymentInitiation = (billing: Billing) => {
    // Store billing info in localStorage or state management
    localStorage.setItem('currentBilling', JSON.stringify(billing))
    // Navigate to payment page
    window.location.href = `/patients/payment/${billing.billingId}`
  }

  const handleVoidTransaction = async (billing: Billing) => {
    if (billing.totalPaid > 0) {
      toast.error('Paid transactions cannot be voided. Process refund instead.')
      return
    }

    const confirmed = window.confirm(`Void transaction ${billing.billingId}?`)
    if (!confirmed) return

    try {
      await customPut({
        path: `/billings/billing/${billing.billingId}/void`,
        body: {},
      })
      toast.success('Transaction voided successfully')
      const refreshResponse = await customFetch<{
        data: Billing[]
        total: number
      }>({
        path: `/billings`,
        params: {
          page: pageIndex + 1,
          size: pageSize,
          ...(debouncedSearch ? { q: debouncedSearch } : {}),
        },
      })
      setData(refreshResponse.data)
      setTotalPages(Math.ceil(refreshResponse.total / pageSize))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to void transaction'
      toast.error(message)
    }
  }


  const columns: ColumnDef<Billing>[] = [
    {
      accessorKey: "billingId",
      header: "Bill ID",
      enableSorting: true,
    },
    {
      accessorKey: "billingDate",
      header: "Date",
      enableSorting: true,
      cell: ({ row }) => formatDate(row.getValue("billingDate")),
    },
    {
      accessorKey: "totalPayable",
      header: "Payable",
      enableSorting: true,
      cell: ({ row }) => currencyFormatter(row.getValue("totalPayable")),
    },
    {
      accessorKey: "totalPaid",
      header: "Paid",
      enableSorting: true,
      cell: ({ row }) => currencyFormatter(row.getValue("totalPaid")),
    },
    {
      accessorKey: "totalDiscount",
      header: "Discount",
      enableSorting: true,
      cell: ({ row }) => currencyFormatter(row.getValue("totalDiscount")),
    },
    {
      accessorKey: "pricingTier",
      header: "Pricing Tier",
      enableSorting: true,
      cell: ({ row }) => {
        const tier = row.getValue("pricingTier") as string
        const tierLabels: Record<string, string> = {
          normal: "Normal",
          corporate: "Corporate",
          nhis: "NHIS",
          phis: "PHIS",
          staff: "Staff",
          insurance: "Insurance",
          partner: "Partner",
        }
        return tierLabels[tier] || tier || "Normal"
      },
    },
    {
      accessorKey: "totalRefunded",
      header: "Refunded",
      enableSorting: true,
      cell: ({ row }) => currencyFormatter(row.getValue("totalRefunded")),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => {
        const billing = row.original
        const payable = Number(billing.totalPayable || 0)
        const paid = Number(billing.totalPaid || 0)
        const outstanding = payable - paid
        const isTerminated = billing.status === 3
        const isCompleted = !isTerminated && (payable <= 0 || outstanding <= 0)
        const statusText = isTerminated ? "Terminated" : isCompleted ? "Completed" : "Pending"
        const statusClass = isTerminated ? "text-danger" : isCompleted ? "text-success" : "text-warning"
        return (
          <span className={statusClass}>
            {statusText}
          </span>
        )
      },
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const billing = row.original
        const [showDropdown, setShowDropdown] = useState(false)
        const payable = Number(billing.totalPayable || 0)
        const paid = Number(billing.totalPaid || 0)
        const outstanding = payable - paid
        const canTakePayment = billing.status !== 3 && outstanding > 0
        const canVoid = billing.status !== 3 && Number(billing.totalPaid || 0) <= 0

        return (
          <Dropdown show={showDropdown} onToggle={setShowDropdown}>
            <Dropdown.Toggle variant="light" size="sm" className="btn-sm">
              <MoreHorizontal size={16} />
            </Dropdown.Toggle>
            <Dropdown.Menu>
              <Dropdown.Item onClick={() => setSelectedServices(billing.services)}>
                <Eye size={16} className="me-2" />
                View Services
              </Dropdown.Item>
              <Dropdown.Item onClick={() => router.push(`/patients/${billing.patientId}/billing/new-transaction?billingId=${billing.billingId}`)}>
                <Edit size={16} className="me-2" />
                Edit / Add Tests
              </Dropdown.Item>
              {canVoid && (
                <Dropdown.Item onClick={() => handleVoidTransaction(billing)}>
                  <RefreshCw size={16} className="me-2" />
                  Void Transaction
                </Dropdown.Item>
              )}
              {canTakePayment && (
                <Dropdown.Item onClick={() => handlePaymentInitiation(billing)}>
                  <CreditCard size={16} className="me-2" />
                  Make Payment
                </Dropdown.Item>
              )}
              {!canTakePayment && billing.status === 2 && (
                <Dropdown.Item onClick={() => handlePaymentInitiation(billing)}>
                  <Edit size={16} className="me-2" />
                  Update Payment
                </Dropdown.Item>
              )}
              {(billing.status === 2 || billing.status === 3) && (
                <Dropdown.Item onClick={() => handleRefundRequest(billing)}>
                  <RefreshCw size={16} className="me-2" />
                  Request Refund
                </Dropdown.Item>
              )}
            </Dropdown.Menu>
          </Dropdown>
        )
      }
    }
  ]



  return (
    <div className="container-fluid py-4">
      <Card className="shadow-sm">
        <Card.Body className="p-4">
          <div className="d-flex justify-content-between align-items-center mb-4">
            <h1 className="h4 fw-bold mb-0 text-dark">Transactions</h1>
            <div className="d-flex gap-3 align-items-center">
              <Form.Group style={{ width: '260px' }}>
                <Form.Control
                  type="search"
                  placeholder="Search billing, patient ID, patient name..."
                  value={searchInput}
                  onChange={(e) => {
                    setPagination(prev => ({ ...prev, pageIndex: 0 }))
                    setSearchInput(e.target.value)
                  }}
                />
              </Form.Group>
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

          <DataTable
            columns={columns}
            data={data}
            pageCount={totalPages}
            pagination={{ pageIndex, pageSize }}
            onPaginationChange={setPagination}
            isLoading={loading}
          />
        </Card.Body>
      </Card>

      <ServicesDialog
        services={selectedServices}
        onOpenChange={(open) => !open && setSelectedServices(null)}
      />
    </div>
  )
}


