"use client"

import { Button, Form, Spinner } from "react-bootstrap"
import { ArrowLeft, Calendar, CheckCircle2, Phone, RotateCcw, User, Wallet } from "lucide-react"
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
  submitting?: boolean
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
  submitting = false,
  onServiceSelect,
  onRefundAmountChange,
  onPaymentModeChange,
  onCommentChange,
  onRefund,
}: RefundFormProps) {
  const router = useRouter()
  const client = billing.client
  const fullName = [client?.firstname, client?.middlename, client?.lastname].filter(Boolean).join(" ") || billing.patientId
  const refundableCount = (billing.services || []).filter(s => !s.refunded).length

  return (
    <div className="pls-page-container">
      {/* Page Header */}
      <div className="pls-page-header">
        <div className="pls-page-title-group">
          <div className="d-flex align-items-center gap-2 mb-1">
            <span
              className="text-uppercase fw-semibold"
              style={{ fontSize: 11, letterSpacing: "0.08em", color: "var(--muted-foreground)" }}
            >
              Billing / Refund
            </span>
            <span className="pls-badge badge-muted">{billing.billingId}</span>
          </div>
          <h1 className="pls-page-title">
            <RotateCcw className="pls-page-title-icon" size={24} />
            Process Refund
          </h1>
          <p className="pls-page-subtitle">
            Select billed services to refund, specify amounts and payout methods, and record an audit note.
          </p>
        </div>
        <div className="pls-page-actions">
          <Button
            variant="outline-secondary"
            size="sm"
            onClick={() => router.push("/patients/transactions")}
            className="d-inline-flex align-items-center gap-1"
          >
            <ArrowLeft size={14} />
            Back to Transactions
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="row g-3">
        <div className="col-6 col-lg-3">
          <div className="pps-stat-card">
            <div className="d-flex align-items-center justify-content-between mb-1">
              <span className="pps-stat-label mb-0">Total Payable</span>
              <Wallet size={16} className="text-muted" />
            </div>
            <div className="pps-stat-value" style={{ fontSize: 22 }}>
              {currencyFormatter(billing.totalPayable || 0)}
            </div>
            <div className="pps-stat-sub">
              {Number(billing.totalDiscount || 0) > 0
                ? `Discount: ${currencyFormatter(billing.totalDiscount)}`
                : "Invoice total"}
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="pps-stat-card">
            <div className="d-flex align-items-center justify-content-between mb-1">
              <span className="pps-stat-label mb-0">Total Paid</span>
              <CheckCircle2 size={16} style={{ color: "#15803d" }} />
            </div>
            <div className="pps-stat-value" style={{ fontSize: 22, color: "#15803d" }}>
              {currencyFormatter(billing.totalPaid || 0)}
            </div>
            <div className="pps-stat-sub">Collected to date</div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="pps-stat-card">
            <div className="d-flex align-items-center justify-content-between mb-1">
              <span className="pps-stat-label mb-0">Already Refunded</span>
              <RotateCcw size={16} className="text-muted" />
            </div>
            <div className="pps-stat-value" style={{ fontSize: 22, color: Number(billing.totalRefunded || 0) > 0 ? "#b91c1c" : "var(--foreground)" }}>
              {currencyFormatter(billing.totalRefunded || 0)}
            </div>
            <div className="pps-stat-sub">{refundableCount} service(s) eligible</div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="pps-stat-card">
            <div className="d-flex align-items-center justify-content-between mb-1">
              <span className="pps-stat-label mb-0">Selected Refund</span>
              <RotateCcw size={16} style={{ color: "var(--theme-accent)" }} />
            </div>
            <div className="pps-stat-value" style={{ fontSize: 22, color: "var(--theme-accent)" }}>
              {currencyFormatter(totalRefund)}
            </div>
            <div className="pps-stat-sub">{selectedServices.size} item(s) selected</div>
          </div>
        </div>
      </div>

      {/* Patient Information Card */}
      <div className="pls-card">
        <div className="px-4 py-3 border-bottom d-flex align-items-center gap-2">
          <User size={16} style={{ color: "var(--theme-accent)" }} />
          <h2 className="mb-0" style={{ fontSize: 15, fontWeight: 700 }}>
            Patient Information
          </h2>
        </div>
        <div className="p-4">
          <div className="row g-3">
            <div className="col-6 col-md-4 col-lg-3">
              <div className="text-uppercase fw-bold" style={{ fontSize: 11, letterSpacing: "0.05em", color: "var(--muted-foreground)" }}>
                Full Name
              </div>
              <div className="fw-semibold mt-1" style={{ fontSize: 14 }}>{fullName}</div>
            </div>
            <div className="col-6 col-md-4 col-lg-2">
              <div className="text-uppercase fw-bold" style={{ fontSize: 11, letterSpacing: "0.05em", color: "var(--muted-foreground)" }}>
                Patient ID
              </div>
              <div className="fw-semibold mt-1" style={{ fontSize: 13, fontVariantNumeric: "tabular-nums" }}>
                {client?.patientId || billing.patientId}
              </div>
            </div>
            <div className="col-6 col-md-4 col-lg-2">
              <div className="text-uppercase fw-bold" style={{ fontSize: 11, letterSpacing: "0.05em", color: "var(--muted-foreground)" }}>
                Age / Gender
              </div>
              <div className="fw-semibold mt-1 text-capitalize" style={{ fontSize: 13 }}>
                {client?.age !== undefined ? `${client.age} ${client.ageType || "Yrs"}` : "—"}
                {client?.gender ? ` · ${client.gender}` : ""}
              </div>
            </div>
            <div className="col-6 col-md-6 col-lg-3">
              <div className="text-uppercase fw-bold d-flex align-items-center gap-1" style={{ fontSize: 11, letterSpacing: "0.05em", color: "var(--muted-foreground)" }}>
                <Phone size={11} /> Contact
              </div>
              <div className="fw-semibold mt-1" style={{ fontSize: 13 }}>{client?.mobile || "—"}</div>
            </div>
            <div className="col-6 col-md-6 col-lg-2">
              <div className="text-uppercase fw-bold d-flex align-items-center gap-1" style={{ fontSize: 11, letterSpacing: "0.05em", color: "var(--muted-foreground)" }}>
                <Calendar size={11} /> Billing Date
              </div>
              <div className="fw-semibold mt-1" style={{ fontSize: 13 }}>
                {new Date(billing.billingDate).toLocaleDateString()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Refundable Services Table */}
      <div className="pls-card">
        <div className="px-4 py-3 border-bottom d-flex justify-content-between align-items-center flex-wrap gap-2">
          <h2 className="mb-0" style={{ fontSize: 15, fontWeight: 700 }}>
            Billed Services
          </h2>
          <span className="small text-muted">
            Check the services you want to refund and choose the payout method
          </span>
        </div>

        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th style={{ width: 44, paddingLeft: 18 }}>Select</th>
                <th>Service / Panel</th>
                <th className="text-end">Billed Price</th>
                <th>Status</th>
                <th style={{ minWidth: 150 }}>Refund Amount</th>
                <th style={{ minWidth: 190, paddingRight: 18 }}>Payout Method</th>
              </tr>
            </thead>
            <tbody>
              {!Array.isArray(billing.services) || billing.services.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-muted py-5">
                    No services found for this billing.
                  </td>
                </tr>
              ) : (
                billing.services.map(service => {
                  const isChecked = selectedServices.has(service.id)
                  return (
                    <tr
                      key={service.id}
                      style={{
                        background: isChecked ? "rgba(15, 82, 214, 0.04)" : undefined,
                        opacity: service.refunded ? 0.7 : 1,
                      }}
                    >
                      <td style={{ paddingLeft: 18 }}>
                        <Form.Check
                          type="checkbox"
                          checked={isChecked}
                          onChange={e => onServiceSelect(service.id, e.target.checked)}
                          disabled={service.refunded}
                          aria-label={`Select ${service.panelName || service.name}`}
                        />
                      </td>
                      <td>
                        <div className="fw-semibold">{service.panelName || service.name}</div>
                        <div className="small text-muted" style={{ fontVariantNumeric: "tabular-nums" }}>
                          {service.testId}
                        </div>
                      </td>
                      <td className="text-end fw-medium" style={{ fontVariantNumeric: "tabular-nums" }}>
                        {currencyFormatter(service.price)}
                      </td>
                      <td>
                        {service.refunded ? (
                          <span className="pls-badge badge-inactive">
                            Refunded ({currencyFormatter(service.refundAmount)})
                          </span>
                        ) : (
                          <span className="pls-badge badge-active">Available</span>
                        )}
                      </td>
                      <td>
                        {isChecked ? (
                          <Form.Control
                            type="number"
                            size="sm"
                            min="0"
                            step="0.01"
                            max={service.price}
                            style={{ fontVariantNumeric: "tabular-nums" }}
                            value={refundAmounts[service.id] ?? ""}
                            onChange={e => onRefundAmountChange(service.id, parseFloat(e.target.value) || 0)}
                            placeholder="Amount"
                          />
                        ) : (
                          <span className="small text-muted">—</span>
                        )}
                      </td>
                      <td style={{ paddingRight: 18 }}>
                        {isChecked ? (
                          <Form.Select
                            size="sm"
                            value={payments[service.id]?.paymentMode || ""}
                            onChange={e => onPaymentModeChange(service.id, "paymentMode", e.target.value)}
                          >
                            <option value="">Select payment method</option>
                            {paymentModes.map(mode => (
                              <option key={mode.id} value={mode.id}>{mode.name}</option>
                            ))}
                          </Form.Select>
                        ) : (
                          <span className="small text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Refund Comment & Submit Card */}
      <div className="pls-card">
        <div className="p-4">
          <Form.Group controlId="refundComment" className="mb-3">
            <Form.Label>Refund Reason / Comments</Form.Label>
            <Form.Control
              as="textarea"
              value={refundComment}
              onChange={e => onCommentChange(e.target.value)}
              placeholder="Enter reason for refund..."
              rows={3}
            />
          </Form.Group>

          <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 pt-3 border-top">
            <div>
              <div className="small text-muted">Total Refund Amount</div>
              <div className="fw-bold" style={{ fontSize: 22, fontVariantNumeric: "tabular-nums" }}>
                {currencyFormatter(totalRefund)}
              </div>
            </div>
            <Button
              onClick={onRefund}
              variant="danger"
              size="sm"
              disabled={selectedServices.size === 0 || !employeeid || submitting}
              className="d-inline-flex align-items-center gap-2 px-4 py-2 fw-semibold"
            >
              {submitting ? <Spinner animation="border" size="sm" /> : <RotateCcw size={15} />}
              {submitting ? "Processing Refund..." : "Process Refund"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
