"use client"
import { useState, useEffect } from 'react'
import { useRouter } from 'next/router'
import { customFetch, customPost } from "@/lib/api"
import { toast } from "sonner"
import { useApp } from '@/context/AppContext'
import { RefundForm } from '@/components/refund/RefundForm'
import { Billing, PaymentMode } from '@/components/billing/billing-types-payment'

// Define local interfaces for refund functionality
interface Service {
  id: number
  testId: string
  name: string
  price: number
  refunded: boolean
  panelName: string
  refundAmount: number
  billedBy: string
  createdAt: string
  updatedAt: string
}

interface Client {
  id: number
  patientId: string
  firstname: string
  lastname: string
  middlename: string
  dateOfBirth: string
  age: number
  ageType: string
  gender: string
  mobile: string
  whatAppcontact: string
}

interface RefundBilling extends Billing {
  client: Client
  services: Service[]
}

interface PaymentItem {
  paymentMode?: string
  amount?: number
}

export default function RefundPage() {
  const router = useRouter()
  const billingId = router.query.billingId
  const employeeid = useApp()?.user?.employeeid
  const [billing, setBilling] = useState<RefundBilling | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [selectedServices, setSelectedServices] = useState<Set<number>>(new Set())
  const [refundAmounts, setRefundAmounts] = useState<Record<number, number>>({})
  const [refundComment, setRefundComment] = useState('')
  const [paymentModes, setPaymentModes] = useState<PaymentMode[]>([])
  const [payments, setPayments] = useState<Record<number, PaymentItem>>({})

  useEffect(() => {
    async function loadBilling() {
      try {
        if (!billingId) return
        const [billingResponse, paymentModesResponse] = await Promise.all([
          customFetch<Billing>({ path: `/billings/billing/${billingId}?status=full` }),
          customFetch<PaymentMode[]>({ path: `/payment-modes` })
        ])

        setBilling(billingResponse as RefundBilling)
        setPaymentModes(paymentModesResponse || [])

        const initialAmounts: Record<number, number> = {};
        (billingResponse as RefundBilling).services.forEach(service => {
          initialAmounts[service.id] = service.price
        })
        setRefundAmounts(initialAmounts)
      } catch {
        toast.error('Failed to load data')
      } finally {
        setLoading(false)
      }
    }
    loadBilling()
  }, [billingId])

  const handleServiceSelect = (serviceId: number, checked: boolean) => {
    const newSelected = new Set(selectedServices)
    if (checked) {
      newSelected.add(serviceId)
    } else {
      newSelected.delete(serviceId)
    }
    setSelectedServices(newSelected)
  }

  const handleRefundAmountChange = (serviceId: number, amount: number) => {
    const service = billing?.services.find(s => s.id === serviceId)
    if (!service) return

    if (amount > service.price) {
      toast.error('Refund amount cannot exceed service price')
      return
    }

    setRefundAmounts(prev => ({
      ...prev,
      [serviceId]: amount
    }))
  }

  const getTotalRefund = () => {
    return Array.from(selectedServices).reduce((total, serviceId) => {
      return total + (refundAmounts[serviceId] || 0)
    }, 0)
  }

  const handleRefund = async () => {
    if (!billing || !employeeid || selectedServices.size === 0 || submitting) return

    try {
      setSubmitting(true)
      const refundData = Array.from(selectedServices).map(serviceId => {
        const paymentMode = payments[serviceId]?.paymentMode
        if (!paymentMode) {
          throw new Error(`Please select a refund payment method for every selected service`)
        }
        return {
          serviceId,
          amount: refundAmounts[serviceId],
          refundedBy: employeeid,
          paymentMode: parseInt(paymentMode, 10),
        }
      })

      const result = await customPost<{ error?: string }>({
        path: `/payment-modes/refund`,
        body: {
          billingId,
          refunds: refundData,
          comment: refundComment,
          refundedBy: employeeid,
        }
      })

      if (result?.error) {
        toast.error(result.error)
        return
      }

      toast.success('Refund processed successfully')
      setTimeout(() => {
        window.location.reload()
      }, 1200)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to process refund')
    } finally {
      setSubmitting(false)
    }
  }

  const updatePayment = (serviceId: number, field: string, value: string) => {
    setPayments(prev => ({
      ...prev,
      [serviceId]: {
        ...prev[serviceId],
        [field]: value
      }
    }))
  }

  if (loading) {
    return (
      <div className="pls-page-container">
        <div className="pls-card p-5 text-center text-muted">
          <span className="spinner-border spinner-border-sm text-primary me-2" /> Loading refund details...
        </div>
      </div>
    )
  }
  if (!billing) {
    return (
      <div className="pls-page-container">
        <div className="pls-card p-5 text-center text-danger fw-semibold">Billing record not found.</div>
      </div>
    )
  }

  return (
    <RefundForm
      billing={billing}
      paymentModes={paymentModes}
      selectedServices={selectedServices}
      refundAmounts={refundAmounts}
      payments={payments}
      refundComment={refundComment}
      totalRefund={getTotalRefund()}
      employeeid={employeeid}
      submitting={submitting}
      onServiceSelect={handleServiceSelect}
      onRefundAmountChange={handleRefundAmountChange}
      onPaymentModeChange={updatePayment}
      onCommentChange={setRefundComment}
      onRefund={handleRefund}
    />
  )
}


