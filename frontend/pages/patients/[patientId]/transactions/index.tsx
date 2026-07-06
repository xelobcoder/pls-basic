"use client"
import { useState, useEffect } from "react"
import { useRouter } from "next/router"
import { customFetch } from "@/lib/api"
import { DataTable } from "@/components/patients/data-table"
import { ColumnDef, PaginationState } from "@tanstack/react-table"
import { toast } from "sonner"
import { PatientInfo } from "@/components/billing/patient-info"
import { currencyFormatter, formatDate } from "@/lib/utility"
import { ViewServicesModal } from "@/components/patients/view-services-modal"
import { Card } from 'react-bootstrap'
import DateFilterReusable from '@/components/DateFilterReusable'



interface Transaction {
  id: number
  billingId: string
  patientId: string
  totalPaid: number
  totalPayable: number
  totalDiscount: number
  totalRefunded: number
  billingDate: string
  createdAt: string
  updatedAt: string
}

const columns: ColumnDef<Transaction>[] = [
  {
    accessorKey: "billingId",
    header: "Bill ID",
  },
  {
    accessorKey: "totalPayable",
    header: "Total Payable",
    cell: ({ row }) => (
      <span>{currencyFormatter(row.getValue("totalPayable"))}</span>
    ),
  },
  {
    accessorKey: "totalPaid",
    header: "Total Paid",
    cell: ({ row }) => (
      <span>{currencyFormatter(row.getValue("totalPaid"))}</span>
    ),
  },
  {
    accessorKey: "totalDiscount",
    header: "Discount",
    cell: ({ row }) => (
      <span>{currencyFormatter(row.getValue("totalDiscount"))}</span>
    ),
  },
  {
    accessorKey: "totalRefunded",
    header: "Refunded",
    cell: ({ row }) => (
      <span>{currencyFormatter(row.getValue("totalRefunded"))}</span>
    ),
  },
  {
    accessorKey: "billingDate",
    header: "Billing Date",
    cell: ({ row }) => formatDate(row.getValue("billingDate")),
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const transaction = row.original
      return <ViewServicesModal billingId={transaction.billingId} />
    },
  },
]

export default function TransactionsPage() {
  const router = useRouter()
  const [{ pageIndex, pageSize }, setPagination] = useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  })
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [dateFilter, setDateFilter] = useState<string>("")
  const [startDate, setStartDate] = useState<string | undefined>()
  const [endDate, setEndDate] = useState<string | undefined>()
  const [isInitialLoad, setIsInitialLoad] = useState(true)

  async function fetchTransactions() {
    try {
      setLoading(true)
      const params: Record<string, any> = {
        page: pageIndex + 1,
        size: pageSize,
      }
      if (startDate) {
        params.startDate = startDate
      }
      if (endDate) {
        params.endDate = endDate
      }

      const response = await customFetch<{
        data: Transaction[]
        total: number
        page: number
        limit: number
      }>({
        path: `/billings/client/${router.query.patientId}`,
        params
      })

      setTransactions(response.data)
      setTotalPages(Math.ceil(response.total / pageSize))
    } catch (error: any) {
      const errorMessage = error.response?.data?.description ||
        error.response?.data?.error ||
        'Failed to load transactions'
      toast.error(errorMessage)
      console.error('Error fetching transactions:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTransactions()
    if (isInitialLoad) {
      setIsInitialLoad(false)
    }
  }, [router.query.patientId, pageIndex, pageSize, startDate, endDate])

  return (
    <div className="container-fluid py-4">
      <div className="d-flex flex-column gap-4">
        <Card className="border shadow-sm">
          <Card.Body className="p-3">
            <div className="d-flex flex-column flex-md-row justify-content-md-between align-items-md-center gap-4">
              <h1 className="h4 fw-bold mb-0 text-dark">Transaction History</h1>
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
          </Card.Body>
        </Card>
      </div>

      <div className="d-flex flex-column gap-4">
        <div>
          <PatientInfo patientId={router.query.patientId as string} />
        </div>

        <Card className="shadow-sm">
          <Card.Body className="p-4">
            <DataTable
              columns={columns}
              data={transactions}
              pageCount={totalPages}
              pagination={{ pageIndex, pageSize }}
              onPaginationChange={setPagination}
              isLoading={loading}
            />
          </Card.Body>
        </Card>
      </div>
    </div>
  )
}