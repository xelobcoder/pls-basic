import { Button, Form, Table } from "react-bootstrap"
import { currencyFormatter } from "@/lib/utility"
import { PaymentMode } from '@/components/billing/billing-types-payment'
import { PaymentHistory, PaymentItem } from "./payment-types"

interface PaymentFormProps {
  paymentModes: PaymentMode[]
  payments: PaymentItem[]
  verifiedRemainingAmount: number
  paymentHistory: PaymentHistory[]
  remainingAmount: number
  totalPaid: number
  onAddPayment: () => void
  onRemovePayment: (index: number) => void
  onUpdatePayment: (index: number, field: keyof PaymentItem, value: string | number) => void
  onConfirmPayment: () => void
  isMobilePayment: (paymentModeId: string) => boolean
  isPaymentDisabled: boolean
  employeeid?: number
  isPartialPayment?: boolean
}

export function PaymentForm({
  paymentModes,
  payments,
  paymentHistory,
  remainingAmount,
  verifiedRemainingAmount,
  totalPaid,
  onAddPayment,
  onRemovePayment,
  onUpdatePayment,
  onConfirmPayment,
  isMobilePayment,
  employeeid,
  isPartialPayment
}: PaymentFormProps) {
  return (
    <div className="d-flex flex-column gap-4">
      {paymentHistory.length > 0 && (
        <div className="border rounded p-4">
          <h3 className="h6 fw-medium mb-3">Payment History</h3>
          <div className="table-responsive">
            <Table striped hover size="sm">
              <thead className="table-light">
                <tr>
                  <th>Payment Mode</th>
                  <th>Amount</th>
                  <th>Transaction Code</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {paymentHistory.map((payment, index) => (
                  <tr key={index}>
                    <td>{payment.paymentModeRef.name}</td>
                    <td>{currencyFormatter(payment.amount)}</td>
                    <td className="text-muted">
                      {payment.transactionCode ? `Code: ${payment.transactionCode}` : '-'}
                    </td>
                    <td className="text-muted">
                      {new Date(payment.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </div>
      )}

      {verifiedRemainingAmount > 0 && (
        <>
          <div className="border rounded p-3 bg-light">
            Verified Remaining Amount: {currencyFormatter(parseFloat(verifiedRemainingAmount.toString()))}
          </div>
          <div className="d-flex justify-content-between align-items-center">
            <h3 className="h6 fw-medium mb-0">Payment Methods</h3>
            <div className="d-flex align-items-center gap-4">
              <p className={`small mb-0 ${totalPaid > verifiedRemainingAmount ? 'text-danger fw-medium' : ''}`}>
                Remaining: {currencyFormatter(remainingAmount)}
                {totalPaid > verifiedRemainingAmount && ' (Exceeding remaining amount)'}
              </p>
              <Button
                onClick={onAddPayment}
                size="sm"
                variant="outline-secondary"
                disabled={paymentModes.length === 0}
              >
                Add Payment Method
              </Button>
            </div>
          </div>

          {Array.isArray(payments) && payments.length > 0 && payments.map((payment, index) => (
            <div key={index} className="row g-3 align-items-center">
              <div className="col-md-4">
                <Form.Select
                  value={payment.paymentMode}
                  onChange={(e) => onUpdatePayment(index, 'paymentMode', e.target.value)}
                  size="sm"
                >
                  {paymentModes.map(mode => (
                    <option key={mode.id} value={mode.id.toString()}>
                      {mode.name}
                    </option>
                  ))}
                </Form.Select>
              </div>
              <div className="col-md-3">
                <Form.Control
                  type="number"
                  value={payment.amount || ''}
                  onChange={(e) => onUpdatePayment(index, 'amount', parseFloat(e.target.value) || 0)}
                  size="sm"
                  placeholder="Amount"
                  min="0"
                />
              </div>
              {isMobilePayment(payment.paymentMode) && (
                <div className="col-md-3">
                  <Form.Control
                    type="text"
                    value={payment.transactionCode || ''}
                    onChange={(e) => onUpdatePayment(index, 'transactionCode', e.target.value)}
                    size="sm"
                    placeholder="Transaction Code"
                    required
                  />
                </div>
              )}
              <div className="col-md-2">
                {payments.length > 1 && (
                  <Button
                    onClick={() => onRemovePayment(index)}
                    variant="outline-danger"
                    size="sm"
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>
          ))}

          <Button
            onClick={onConfirmPayment}
            variant="outline-primary"
            size="sm"
            className="w-100"
            disabled={
              !employeeid ||
              totalPaid <= 0 ||
              (isPartialPayment ? false : totalPaid > verifiedRemainingAmount)
            }
          >
            {isPartialPayment ? 'Confirm Partial Payment' : 'Confirm Full Payment'} ({currencyFormatter(totalPaid)})
          </Button>
        </>
      )}
    </div>
  )
}