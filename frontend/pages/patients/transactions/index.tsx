"use client"
import { useState, useEffect } from 'react'
import { DataTable } from "@/components/patients/data-table"
import { ColumnDef } from "@tanstack/react-table"
import { Button, Form, Dropdown, Card } from "react-bootstrap"
import { currencyFormatter, formatDate } from "@/lib/utility"
import { customFetch, customPut } from "@/lib/api"
import { toast } from "sonner"
import { ServicesDialog } from '@/components/patients/services-dialog'
import { Eye, CreditCard, Edit, RefreshCw, MoreHorizontal, Receipt, Search, Printer } from "lucide-react"
import { useRouter } from 'next/navigation'
import DateFilterReusable from '@/components/DateFilterReusable'
import { buildReceiptUrl } from '@/lib/receipt-preferences'
import { openInAppOrTab } from '@/lib/navigation'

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
        setData(response.data ?? [])
        setTotalPages(Math.ceil((response.total ?? 0) / pageSize))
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
        const badgeClass = isTerminated ? "badge-inactive" : isCompleted ? "badge-paid" : "badge-partial"
        return (
          <span className={`pls-badge ${badgeClass}`}>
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
              <Dropdown.Item onClick={() => openInAppOrTab(buildReceiptUrl(billing.billingId))}>
                <Printer size={16} className="me-2" />
                Print Receipt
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



  const totalPayableSum = data.reduce((sum, b) => sum + Number(b.totalPayable || 0), 0)
  const totalPaidSum = data.reduce((sum, b) => sum + Number(b.totalPaid || 0), 0)
  const totalOutstandingSum = Math.max(0, totalPayableSum - totalPaidSum)
  const pendingCount = data.filter(b => b.status !== 3 && Number(b.totalPayable || 0) - Number(b.totalPaid || 0) > 0).length

  return (
    <div className="pls-page-container">
      <div className="pls-page-header">
        <div className="pls-page-title-group">
          <span
            className="text-uppercase fw-semibold"
            style={{ fontSize: 11, letterSpacing: '0.08em', color: 'var(--muted-foreground)' }}
          >
            Billing
          </span>
          <h1 className="pls-page-title">
            <Receipt className="pls-page-title-icon" size={24} />
            Billing &amp; Transactions
          </h1>
          <p className="pls-page-subtitle">
            Track patient service bills, receive payments, issue thermal/A4 receipts, and process refunds.
          </p>
        </div>
      </div>

      {/* KPI Row (Current Page Summary) */}
      <div className="row g-3">
        <div className="col-6 col-lg-3">
          <div className="pps-stat-card">
            <div className="pps-stat-label">Total Billed (Page)</div>
            <div className="pps-stat-value" style={{ fontSize: 22 }}>
              {currencyFormatter(totalPayableSum)}
            </div>
            <div className="pps-stat-sub">{data.length} transactions shown</div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="pps-stat-card">
            <div className="pps-stat-label">Amount Collected</div>
            <div className="pps-stat-value" style={{ fontSize: 22, color: '#15803d' }}>
              {currencyFormatter(totalPaidSum)}
            </div>
            <div className="pps-stat-sub">Settled on current page</div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="pps-stat-card">
            <div className="pps-stat-label">Outstanding Balance</div>
            <div className="pps-stat-value" style={{ fontSize: 22, color: totalOutstandingSum > 0 ? '#b45309' : 'var(--foreground)' }}>
              {currencyFormatter(totalOutstandingSum)}
            </div>
            <div className="pps-stat-sub">Awaiting payment</div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="pps-stat-card">
            <div className="pps-stat-label">Pending Bills</div>
            <div className="pps-stat-value" style={{ fontSize: 22, color: 'var(--theme-accent)' }}>
              {pendingCount}
            </div>
            <div className="pps-stat-sub">Open invoices on page</div>
          </div>
        </div>
      </div>

      <div className="pls-card">
        <div className="pls-toolbar">
          <div className="pls-search-box" style={{ maxWidth: 360 }}>
            <Search size={16} className="text-muted flex-shrink-0" />
            <input
              type="search"
              placeholder="Search billing, patient ID, or name..."
              value={searchInput}
              onChange={(e) => {
                setPagination(prev => ({ ...prev, pageIndex: 0 }))
                setSearchInput(e.target.value)
              }}
            />
          </div>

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

        <DataTable
          columns={columns}
          data={data}
          pageCount={totalPages}
          pagination={{ pageIndex, pageSize }}
          onPaginationChange={setPagination}
          isLoading={loading}
        />
      </div>

      <ServicesDialog
        services={selectedServices}
        onOpenChange={(open) => !open && setSelectedServices(null)}
      />
    </div>
  )
}


