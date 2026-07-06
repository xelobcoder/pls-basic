"use client"
import { Billing } from "./billing-types-payment"
import { currencyFormatter } from "@/lib/utility"

interface BillingInfoProps {
  billing: Billing
}

export function BillingInfo({ billing }: BillingInfoProps) {
  return (
    <div className="bg-secondary-subtle rounded border px-3 py-2">
      <div className="row row-cols-2 g-2 small fw-semibold">
        <div className="col"><span className="text-muted">Amount Paid:</span> <span className="fw-bold text-success">✓ {currencyFormatter(billing.totalPaid)}</span></div>
        <div className="col"><span className="text-muted">Date:</span> {new Date(billing.billingDate).toLocaleDateString()}</div>
        <div className="col"><span className="text-muted">Discount:</span> <span className="fw-bold text-danger">🔻 {currencyFormatter(billing.totalDiscount)}</span></div>
        <div className="col"><span className="text-muted">Patient ID:</span> {billing.patientId}</div>
        <div className="col"><span className="text-muted">Refunded:</span> <span className="fw-bold text-danger">↩️ {currencyFormatter(billing.totalRefunded)}</span></div>
        <div className="col"><span className="text-muted">Total Payable:</span> <span className="fw-bold text-success">💵 {currencyFormatter(billing.totalPayable)}</span></div>
      </div>
    </div>
  )
}