"use client"
import { BillingInfo } from "@/components/billing/billing-info"
import { Billing, PaymentMode } from "@/components/billing/billing-types-payment"
import { PatientInfo } from "@/components/billing/patient-info"
import { PaymentForm } from "@/components/payments/payment-form"
import { PaymentHistory, PaymentStatus, PaymentHistoryResponse, PaymentItem } from "@/components/payments/payment-types"
import { Button } from "react-bootstrap"
import { useApp } from "@/context/AppContext"
import { customFetch, customPost } from "@/lib/api"
import { currencyFormatter } from "@/lib/utility"
import { useRouter } from "next/router"
import { useState, useEffect } from "react"
import { toast } from "sonner"
import { buildReceiptUrl, getReceiptPreferences } from "@/lib/receipt-preferences"
import { dailyRequestUrl } from '@/lib/laboratory-workflow'



export default function PaymentPage() {
  const router = useRouter()
  const employeeid = useApp()?.user?.employeeid
  const { billingId } = router.query
  const [billing, setBilling] = useState<Billing | null>(null)
  const [paymentModes, setPaymentModes] = useState<PaymentMode[]>([])
  const [loading, setLoading] = useState(true)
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
    const currentPayment = getTotalPaid()
    return verifiedRemainingAmount - currentPayment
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
      setVerifiedRemainingAmount(response.paymentStatus.remainingAmount || 0);
    } catch {
      console.error('Failed to refresh payment data:', error)
    }
  }

  useEffect(() => {
    async function loadData() {
      try {
        if (!billingId) return;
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
          setVerifiedRemainingAmount(response.paymentStatus.remainingAmount || 0);
        } else {
          setVerifiedRemainingAmount(billingResponse.totalPayable || 0);
        }
      } catch {
        setError('Failed to load data')
        toast.error('Failed to load data')
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [billingId])

  const handlePayment = async () => {
    if (!billing || !employeeid) {
      toast.error('Missing required information')
      return
    }

    const totalPaid = getTotalPaid()
    const remainingAmount = getRemainingAmount()
    const projectedRemaining = Number((remainingAmount - totalPaid).toFixed(2))

    if (totalPaid > verifiedRemainingAmount) {
      toast.error(`Total payments cannot exceed the verified remaining amount (${currencyFormatter(remainingAmount)})`)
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
      console.log(paymentStatus)
      await refreshPaymentData()

      if (projectedRemaining <= 0 && billingId && getReceiptPreferences().autoPrintAfterBilling) {
        window.open(buildReceiptUrl(String(billingId), { autoPrint: true }), '_blank')
      }
    } catch {
      toast.error('Failed to process payment')
    }
  }



  if (loading) return <div className="p-3"><span className="small text-muted">Loading...</span></div>
  if (error) return <div className="p-3 text-danger small">{error}</div>
  if (!billing) return <div className="p-3 text-muted small">Billing not found</div>

  const handlePrintReceipt = () => {
    if (!billingId) {
      toast.error('No billing information available for printing')
      return
    }
    window.open(buildReceiptUrl(String(billingId)), '_blank')
  }

  const handleBackToTransactions = () => {
    router.push('/patients/transactions')
  }

  return (
    <div className="p-3">
      <div className="d-flex gap-2 mb-3">
        <Button onClick={handlePrintReceipt} variant="outline-secondary" size="sm">
          Print Receipt
        </Button>
        <Button onClick={handleBackToTransactions} variant="outline-secondary" size="sm">
          Back
        </Button>
        <Button onClick={() => router.push(dailyRequestUrl(String(billingId)))} variant="primary" size="sm">Continue to Laboratory</Button>
      </div>
      <div>
        <div className="mb-2">
          <PatientInfo patientId={billing.patientId} />
        </div>
        <div className="mb-3">
          <BillingInfo billing={billing} />
        </div>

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
          isPaymentDisabled={verifiedRemainingAmount > 0 ? false : true}
          employeeid={employeeid}
          isPartialPayment={true}
          verifiedRemainingAmount={verifiedRemainingAmount}
        />
      </div>
    </div>
  )
}