import { Button, Form } from "react-bootstrap"
import { ShoppingCart, Trash2 } from "lucide-react"
import type { CartItem } from "./types"

interface CartProps {
  items: CartItem[]
  categoryMap?: Record<number, string>
  onRemove: (primKey: number) => void
  onClear?: () => void
  discount: number
  onDiscountChange: (value: number) => void
  onComplete?: () => void
  pricingTier?: string
  showDiscount?: boolean
}

export function Cart({
  items,
  categoryMap = {},
  onRemove,
  onClear,
  discount,
  onDiscountChange,
  pricingTier,
  showDiscount = false,
}: CartProps) {
  const subtotal = items.reduce((sum, item) => sum + Number(item.price || 0), 0)
  const discountAmount = Math.min(Math.max(0, Number(discount || 0)), subtotal)
  const total = Math.max(0, subtotal - discountAmount)

  const getTierDisplayName = (tier?: string) => {
    switch (tier) {
      case "nhis":
        return "NHIS"
      case "corporate":
        return "Corporate"
      case "phis":
        return "PHIS"
      case "staff":
        return "Staff"
      case "insurance":
        return "Insurance"
      case "partner":
        return "Partner"
      default:
        return "Normal"
    }
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center pb-2 mb-3 border-bottom">
        <div className="d-flex align-items-center gap-2">
          <ShoppingCart size={17} style={{ color: "var(--theme-accent, #004f71)" }} />
          <h2 className="h6 fw-bold mb-0">Order Summary</h2>
          <span
            className="px-2 py-0 rounded-pill small fw-bold"
            style={{
              background: items.length > 0 ? "var(--pps-gold-soft, #fef9c3)" : "var(--bs-tertiary-bg, #f1f5f9)",
              color: items.length > 0 ? "#854d0e" : "var(--bs-secondary-color, #475569)",
              border: `1px solid ${items.length > 0 ? "var(--pps-gold-border, #fde047)" : "var(--bs-border-color, #d5d9de)"}`,
              fontSize: "0.75rem",
            }}
          >
            {items.length} {items.length === 1 ? "test" : "tests"}
          </span>
        </div>

        <div className="d-flex align-items-center gap-2">
          {pricingTier && (
            <span
              className="px-2 py-0 rounded small fw-semibold"
              style={{
                background: "var(--bs-tertiary-bg, #f4f6f8)",
                color: "var(--theme-accent, #004f71)",
                border: "1px solid var(--bs-border-color, #d5d9de)",
                fontSize: "0.75rem",
              }}
            >
              {getTierDisplayName(pricingTier)}
            </span>
          )}
          {onClear && items.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="btn btn-link btn-sm p-0 text-danger text-decoration-none fw-semibold"
              style={{ fontSize: "0.78rem" }}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div
          className="text-center py-4 px-3 rounded text-muted"
          style={{
            border: "1px dashed var(--bs-border-color, #cbd5e1)",
            background: "var(--theme-card-bg, #ffffff)",
            fontSize: "0.86rem",
          }}
        >
          Your cart is empty. Search and click test panels on the left to add them here.
        </div>
      ) : (
        <div className="d-flex flex-column">
          <div style={{ maxHeight: "320px", overflowY: "auto" }}>
            {items.map((item) => {
              const catName = categoryMap[item.category]
              return (
                <div
                  key={item.primKey}
                  className="d-flex align-items-center justify-content-between py-2 border-bottom gap-2"
                >
                  <div className="flex-fill" style={{ minWidth: 0 }}>
                    <div className="fw-semibold text-truncate" style={{ fontSize: "0.88rem" }}>
                      {item.name}
                    </div>
                    <div className="text-muted text-truncate" style={{ fontSize: "0.74rem" }}>
                      {item.testId}
                      {catName ? ` · ${catName}` : ""}
                    </div>
                  </div>
                  <div className="d-flex align-items-center gap-2 flex-shrink-0">
                    <span
                      className="fw-bold text-end"
                      style={{
                        minWidth: "82px",
                        fontSize: "0.86rem",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      GHS {Number(item.price || 0).toFixed(2)}
                    </span>
                    <Button
                      variant="outline-danger"
                      size="sm"
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => onRemove(item.primKey)}
                      className="d-inline-flex align-items-center justify-content-center"
                      style={{ width: 28, height: 28, padding: 0 }}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="d-flex flex-column gap-2 pt-3">
            <div className="d-flex justify-content-between small">
              <span className="text-muted">Subtotal</span>
              <span className="fw-semibold" style={{ fontVariantNumeric: "tabular-nums" }}>
                GHS {subtotal.toFixed(2)}
              </span>
            </div>

            {discountAmount > 0 && !showDiscount && (
              <div className="d-flex justify-content-between small text-danger">
                <span>Discount</span>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>-GHS {discountAmount.toFixed(2)}</span>
              </div>
            )}

            {showDiscount && (
              <div className="d-flex gap-3 align-items-end">
                <div className="flex-fill">
                  <Form.Label className="text-muted small mb-1">Discount (GHS)</Form.Label>
                  <Form.Control
                    type="number"
                    value={discount}
                    onChange={(e) => onDiscountChange(Number(e.target.value))}
                    min={0}
                    max={subtotal}
                    step="0.01"
                    size="sm"
                  />
                </div>
                <div style={{ width: "90px" }} className="text-end">
                  <Form.Label className="text-muted small mb-1">Deduction</Form.Label>
                  <div className="small text-danger fw-semibold">-GHS {discountAmount.toFixed(2)}</div>
                </div>
              </div>
            )}

            <div
              className="d-flex justify-content-between align-items-center pt-2 mt-1 border-top"
              style={{ fontSize: "1rem" }}
            >
              <span className="fw-bold">Net Payable</span>
              <span
                className="fw-bold"
                style={{
                  color: "var(--theme-accent, #004f71)",
                  fontSize: "1.12rem",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                GHS {total.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
