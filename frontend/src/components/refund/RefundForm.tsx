"use client"
import { Button, Form, Table, Badge } from "react-bootstrap"
import { currencyFormatter } from "@/lib/utility"
import { useRouter } from "next/navigation"

interface PaymentMode {
  id: number
  name: string
}

interface PaymentItem {
  paymentMode?: string
  amount?: number
}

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
  updatedAt: string
  client: Client
  services: Service[]
}

interface RefundFormProps {
  billing: Billing
  paymentModes: PaymentMode[]
  selectedServices: Set<number>
  refundAmounts: Record<number, number>
  payments: Record<number, PaymentItem>
  refundComment: string
  totalRefund: number
  employeeid?: number | undefined
  onServiceSelect: (serviceId: number, checked: boolean) => void
  onRefundAmountChange: (serviceId: number, amount: number) => void
  onPaymentModeChange: (serviceId: number, field: string, value: string) => void
  onCommentChange: (comment: string) => void
  onRefund: () => void
}

export function RefundForm({
  billing,
  paymentModes,
  selectedServices,
  refundAmounts,
  payments,
  refundComment,
  totalRefund,
  employeeid,
  onServiceSelect,
  onRefundAmountChange,
  onPaymentModeChange,
  onCommentChange,
  onRefund
}: RefundFormProps) {
  const router = useRouter();
  return (
    <div className="bg-light p-4 rounded border ">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="h3 fw-bold mb-0">Process Refund</h2>
        <Button
          variant="outline-secondary"
          size="sm"
          onClick={() => router.push('/patients/transactions')}
        >
          Go to Transactions
        </Button>
      </div>
      <div className="bg-secondary-subtle rounded px-3 py-3 text-capitalize mb-2">
        <div className="d-flex flex-row align-items-center small fw-semibold" style={{ gap: '1.5rem' }}>
          <span>
            {billing.client.firstname} {billing.client.lastname} ({billing.client.gender}, {billing.client.age} {billing.client.ageType})
          </span>
          <span className="mx-2">||</span>
          <span>
            {billing.client.mobile}
          </span>
          <span className="mx-2">||</span>
          <span>
            {billing.client.patientId}
          </span>
        </div>
      </div>

      <div className="bg-secondary-subtle rounded px-3 py-2 mb-2">
        <div className="row row-cols-2 g-1 small fw-semibold">
          <div className="col"><span className="text-muted">Billing ID:</span> {billing.billingId}</div>
          <div className="col"><span className="text-muted">Date:</span> {new Date(billing.billingDate).toLocaleDateString()}</div>
          <div className="col"><span className="text-muted">Total Paid:</span> <span className="fw-bold text-success">💰 {currencyFormatter(billing.totalPaid)}</span></div>
          <div className="col"><span className="text-muted">Total Refunded:</span> <span className="fw-bold text-danger">↩️ {currencyFormatter(billing.totalRefunded)}</span></div>
          <div className="col"><span className="text-muted">Total Payable:</span> <span className="fw-bold text-success">💵 {currencyFormatter(billing.totalPayable)}</span></div>
          <div className="col"><span className="text-muted">Discount:</span> <span className="fw-bold text-danger">🔻 {currencyFormatter(billing.totalDiscount)}</span></div>
        </div>
      </div>

      {Array.isArray(billing?.services) && billing.services.length > 0 ? (
        <div className="mb-3">
          <ul className="list-group">
            {billing.services.map(service => (
              <li
                key={service.id}
                className="list-group-item d-flex flex-wrap align-items-center gap-2 py-2 px-2 border"
                style={{ marginBottom: 4 }}
              >
                <div className="me-2">
                  <Form.Check
                    type="checkbox"
                    checked={selectedServices.has(service.id)}
                    onChange={(e) => onServiceSelect(service.id, e.target.checked)}
                    disabled={service.refunded}
                  />
                </div>
                <div className="flex-grow-1">
                  <div className="fw-semibold small">{service.panelName}</div>
                  <div className="fw-medium">{service.name}</div>
                  <div className="text-muted small">ID: {service.testId}</div>
                </div>
                <div className="small fw-bold">{currencyFormatter(service.price)}</div>
                <div style={{ minWidth: 120 }}>
                  {selectedServices.has(service.id) && (
                    <div className="d-flex flex-column gap-1">
                      <Form.Control
                        type="number"
                        value={refundAmounts[service.id] || ''}
                        onChange={(e) => onRefundAmountChange(service.id, parseFloat(e.target.value) || 0)}
                        placeholder="Amount"
                        min="0"
                        max={service.price}
                        size="sm"
                        className="mb-1"
                      />
                      <Form.Select
                        value={payments[service.id]?.paymentMode || ''}
                        onChange={(e) => onPaymentModeChange(service.id, 'paymentMode', e.target.value)}
                        size="sm"
                      >
                        <option value="">Select payment method</option>
                        {paymentModes.map(mode => (
                          <option key={mode.id} value={mode.id}>{mode.name}</option>
                        ))}
                      </Form.Select>
                    </div>
                  )}
                </div>
                <div className="ms-2">
                  {service.refunded ? (
                    <Badge bg="secondary" className="small">
                      Refunded: {currencyFormatter(service.refundAmount)}
                    </Badge>
                  ) : (
                    <Badge bg="success" className="small">Available</Badge>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="text-center py-4 text-muted">
          No services found for this billing
        </div>
      )}

      <div className="mb-4">
        <Form.Label htmlFor="refundComment" className="fw-bold fs-6">Refund Comments</Form.Label>
        <Form.Control
          as="textarea"
          id="refundComment"
          value={refundComment}
          onChange={(e) => onCommentChange(e.target.value)}
          placeholder="Enter reason for refund..."
          rows={3}
        />
      </div>

      <div className="d-flex justify-content-between align-items-center pt-3 border-top">
        <p className="fw-bold mb-0 fs-5">
          Total Refund: {currencyFormatter(totalRefund)}
        </p>
        <Button
          onClick={onRefund}
          variant="outline-secondary"
          size="sm"
          disabled={selectedServices.size === 0 || !employeeid}
        >
          Process Refund
        </Button>
      </div>
    </div>
  )
}