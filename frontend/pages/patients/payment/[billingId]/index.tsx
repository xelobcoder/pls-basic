"use client"
import { BillingInfo } from "@/components/billing/billing-info"
import { Billing, PaymentMode } from "@/components/billing/billing-types-payment"
import { PatientInfo } from "@/components/billing/patient-info"
import { PaymentForm } from "@/components/payments/payment-form"
import { PaymentHistory, PaymentStatus, PaymentHistoryResponse, PaymentItem } from "@/components/payments/payment-types"
import { Alert, Button, Spinner } from "react-bootstrap"
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, CreditCard, Printer } from "lucide-react"
import { useApp } from "@/context/AppContext"
import { customFetch, customPost } from "@/lib/api"
import { currencyFormatter } from "@/lib/utility"
import { useRouter } from "next/router"
import { useState, useEffect } from "react"
import { toast } from "sonner"
import { buildReceiptUrl, getReceiptPreferences } from "@/lib/receipt-preferences"
import { openInAppOrTab } from "@/lib/navigation"
import { dailyRequestUrl } from '@/lib/laboratory-workflow'

export default function PaymentPage() {
  const router = useRouter()
  const employeeid = useApp()?.user?.employeeid
  const { billingId } = router.query
  const [billing, setBilling] = useState<Billing | null>(null)
  const [paymentModes, setPaymentModes] = useState<PaymentMode[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string>('')
  const [payments, setPayments] = useState<PaymentItem[]>([])
  const [paymentHistory, setPaymentHistory] = useState<PaymentHistory[]>([])
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | null>(null)
  const [verifiedRemainingAmount, setVerifiedRemainingAmount] = useState(0)

  const getTotalPaid = () => {
    return payments.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
  }

  const getRemainingAmount = (): number => {
    if (!billing) return 0
    return verifiedRemainingAmount - getTotalPaid()
  }

  const updatePayment = (index: number, field: keyof PaymentItem, value: string | number) => {
    const newPayments = [...payments]
    newPayments[index] = { ...newPayments[index], [field]: value }
    setPayments(newPayments)
  }

  const removePaymentMethod = (index: number) => {
    if (payments.length <= 1) {
      toast.warning('At least one payment method is required')
      return
    }
    setPayments(payments.filter((_, i) => i !== index))
  }

  const addPaymentMethod = () => {
    if (paymentModes.length === 0) {
      toast.warning('No payment modes available')
      return
    }
    setPayments([...payments, {
      paymentMode: paymentModes[0].id.toString(),
      amount: 0
    }])
  }

  const isMobilePayment = (paymentModeId: string) => {
    const paymentMode = paymentModes.find(mode => mode.id.toString() === paymentModeId)
    return paymentMode?.name.toLowerCase().includes('mobile') || false
  }

  const refreshPaymentData = async () => {
    try {
      const response = await customFetch<PaymentHistoryResponse>({
        path: `/payment-history/billing/${billingId}`,
        params: { determine: 'true' }
      })
      setPaymentHistory(response.payments)
      setPaymentStatus(response.paymentStatus)
      setVerifiedRemainingAmount(response.paymentStatus.remainingAmount || 0)
      setPayments([])
    } catch {
      console.error('Failed to refresh payment data')
    }
  }

  useEffect(() => {
    async function loadData() {
      try {
        if (!billingId) return
        const [billingResponse, paymentModesResponse] = await Promise.all([
          customFetch<Billing>({ path: `/billings/billing/${billingId}` }),
          customFetch<PaymentMode[]>({ path: `/payment-modes` })
        ])

        setBilling(billingResponse)
        setPaymentModes(paymentModesResponse || [])
        const { totalPaid, totalPayable } = billingResponse
        if (totalPaid > 0 && totalPayable != 0) {
          const response = await customFetch<PaymentHistoryResponse>({
            path: `/payment-history/billing/${billingId}`,
            params: { determine: 'true' }
          })
          setPaymentHistory(response.payments)
          setPaymentStatus(response.paymentStatus)
          setVerifiedRemainingAmount(response.paymentStatus.remainingAmount || 0)
        } else {
          setVerifiedRemainingAmount(billingResponse.totalPayable || 0)
        }
      } catch {
        setError('Failed to load billing details')
        toast.error('Failed to load data')
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [billingId])

  const handlePayment = async () => {
    if (submitting) return
    if (!billing || !employeeid) {
      toast.error('Missing required information')
      return
    }

    const totalPaid = getTotalPaid()
    const remainingAmount = getRemainingAmount()
    const projectedRemaining = Number(remainingAmount.toFixed(2))

    if (totalPaid > verifiedRemainingAmount) {
      toast.error(`Total payments cannot exceed the verified remaining amount (${currencyFormatter(verifiedRemainingAmount)})`)
      return
    }

    if (totalPaid <= 0) {
      toast.error('Payment amount must be greater than 0')
      return
    }

    const mobileMoneyPayments = payments.filter(p => isMobilePayment(p.paymentMode))
    const missingCodes = mobileMoneyPayments.some(p => !p.transactionCode?.trim())
    if (missingCodes) {
      toast.error('Transaction code required for mobile money payments')
      return
    }

    setSubmitting(true)
    try {
      await customPost({
        path: `/payment-history/bulk`,
        body: {
          billingId,
          payments: payments.filter(p => p.amount > 0),
          billedBy: employeeid,
        }
      })
      toast.success('Payment successful')
      await refreshPaymentData()

      if (projectedRemaining <= 0 && billingId && getReceiptPreferences().autoPrintAfterBilling) {
        openInAppOrTab(buildReceiptUrl(String(billingId), { autoPrint: true }))
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to process payment')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="pls-page-container">
        <div className="pls-card p-5 text-center text-muted">
          <Spinner animation="border" size="sm" className="me-2" />
          Loading billing and payment details...
        </div>
      </div>
    )
  }

  if (error || !billing) {
    return (
      <div className="pls-page-container">
        <Alert variant={error ? "danger" : "secondary"} className="mb-3">
          {error || 'Billing record not found.'}
        </Alert>
        <Button variant="outline-secondary" size="sm" onClick={() => router.push('/patients/transactions')}>
          <ArrowLeft size={14} className="me-1" />
          Back to Transactions
        </Button>
      </div>
    )
  }

  const totalPayable = Number(billing.totalPayable || 0)
  const paidSoFar = Math.max(0, totalPayable - verifiedRemainingAmount)
  const isSettled = verifiedRemainingAmount <= 0 && totalPayable > 0
  const isPartial = paidSoFar > 0 && verifiedRemainingAmount > 0

  const handlePrintReceipt = () => {
    if (!billingId) {
      toast.error('No billing information available for printing')
      return
    }
    openInAppOrTab(buildReceiptUrl(String(billingId)))
  }

  return (
    <div className="pls-page-container">
      {/* Header & Actions */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
            <h1 className="h4 fw-bold mb-0 d-flex align-items-center gap-2">
              <CreditCard size={20} />
              Payment &amp; Settlement
            </h1>
            <span className="badge bg-secondary-subtle text-secondary border border-secondary-subtle">
              {String(billingId)}
            </span>
            {isSettled ? (
              <span className="badge bg-success d-inline-flex align-items-center gap-1">
                <CheckCircle2 size={12} /> Paid
              </span>
            ) : isPartial ? (
              <span className="badge bg-warning text-dark d-inline-flex align-items-center gap-1">
                <Clock size={12} /> Partial
              </span>
            ) : (
              <span className="badge bg-danger d-inline-flex align-items-center gap-1">
                <Clock size={12} /> Pending
              </span>
            )}
          </div>
          <div className="small text-muted">
            Record payments, print receipt, or continue straight to laboratory requests.
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <Button onClick={() => router.push('/patients/transactions')} variant="outline-secondary" size="sm">
            <ArrowLeft size={14} className="me-1" />
            Back
          </Button>
          <Button onClick={handlePrintReceipt} variant="outline-primary" size="sm">
            <Printer size={14} className="me-1" />
            Print Receipt
          </Button>
          <Button onClick={() => router.push(dailyRequestUrl(String(billingId)))} variant="primary" size="sm">
            Continue to Laboratory
            <ArrowRight size={14} className="ms-1" />
          </Button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="row g-3 mb-3">
        <div className="col-12 col-sm-4">
          <div className="pls-card p-3 h-100">
            <div className="small text-muted text-uppercase fw-semibold" style={{ fontSize: '0.72rem' }}>
              Total Payable
            </div>
            <div className="h4 fw-bold mb-0 mt-1" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {currencyFormatter(totalPayable)}
            </div>
          </div>
        </div>
        <div className="col-12 col-sm-4">
          <div className="pls-card p-3 h-100">
            <div className="small text-muted text-uppercase fw-semibold" style={{ fontSize: '0.72rem' }}>
              Paid So Far
            </div>
            <div className="h4 fw-bold mb-0 mt-1 text-success" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {currencyFormatter(paidSoFar)}
            </div>
          </div>
        </div>
        <div className="col-12 col-sm-4">
          <div className="pls-card p-3 h-100">
            <div className="small text-muted text-uppercase fw-semibold" style={{ fontSize: '0.72rem' }}>
              Balance Due
            </div>
            <div
              className={`h4 fw-bold mb-0 mt-1 ${verifiedRemainingAmount > 0 ? 'text-danger' : 'text-success'}`}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {currencyFormatter(verifiedRemainingAmount)}
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="row g-3 align-items-start">
        <div className="col-12 col-lg-4 d-flex flex-column gap-3">
          <PatientInfo patientId={billing.patientId} />
          <BillingInfo billing={billing} />
        </div>
        <div className="col-12 col-lg-8">
          <div className="pls-card p-3">
            <PaymentForm
              paymentModes={paymentModes}
              payments={payments}
              paymentHistory={paymentHistory}
              remainingAmount={getRemainingAmount()}
              totalPaid={getTotalPaid()}
              onAddPayment={addPaymentMethod}
              onRemovePayment={removePaymentMethod}
              onUpdatePayment={updatePayment}
              onConfirmPayment={handlePayment}
              isMobilePayment={isMobilePayment}
              isPaymentDisabled={submitting || verifiedRemainingAmount <= 0}
              employeeid={employeeid}
              isPartialPayment={true}
              verifiedRemainingAmount={verifiedRemainingAmount}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
