import { Button, Form } from "react-bootstrap"
import { CartItem } from "./types"

interface CartProps {
  items: CartItem[]
  onRemove: (primKey: number) => void
  discount: number
  onDiscountChange: (value: number) => void
  onComplete?: () => void
  pricingTier?: string
  showDiscount?: boolean
}

export function Cart({ items, onRemove, discount, onDiscountChange, onComplete, pricingTier, showDiscount = false }: CartProps) {
  const subtotal = items.reduce((sum, item) => sum + item.price, 0)
  const discountAmount = discount
  const total = Math.max(0, subtotal - discountAmount)

  const getTierDisplayName = (tier?: string) => {
    switch (tier) {
      case 'nhis': return 'NHIS'
      case 'corporate': return 'Corporate'
      case 'phis': return 'PHIS'
      case 'staff': return 'Staff'
      case 'insurance': return 'Insurance'
      case 'partner': return 'Partner'
      default: return 'Normal'
    }
  }

  return (
    <div className="position-sticky top-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="h6 fw-semibold mb-0">Order Summary</h2>
        {items.length > 0 && (
          <span className="text-muted small">
            {items.length} {items.length === 1 ? 'item' : 'items'}
          </span>
        )}
      </div>

      {pricingTier && (
        <div className="mb-3 p-2 bg-light rounded small">
          <div className="d-flex align-items-center gap-2">
            <span className="fw-medium">Pricing Tier:</span>
            <span className={`badge ${pricingTier === 'normal' ? 'bg-secondary' : 'bg-primary'}`}>
              {getTierDisplayName(pricingTier)}
            </span>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="text-center py-5 text-muted small">
          Your cart is empty
        </div>
      ) : (
        <div className="d-flex flex-column gap-2">
          {items.map(item => (
            <div key={item.primKey} className="d-flex align-items-center justify-content-between py-2 border-bottom">
              <div className="flex-fill" style={{ minWidth: 0 }}>
                <p className="small fw-medium mb-0 text-truncate">{item.name}</p>
              </div>
              <div className="d-flex align-items-center gap-3">
                <span className="text-end small" style={{ width: '80px' }}>₵{item.price.toFixed(2)}</span>
                <Button
                  variant="outline-danger"
                  size="sm"
                  className="p-1"
                  onClick={() => onRemove(item.primKey)}
                >
                  ×
                </Button>
              </div>
            </div>
          ))}

          <div className="d-flex flex-column gap-2 pt-3">
            <div className="d-flex justify-content-between small">
              <span className="text-muted">Subtotal</span>
              <span>₵{subtotal.toFixed(2)}</span>
            </div>

            {showDiscount && (
              <div className="d-flex gap-3 align-items-end">
                <div className="flex-fill">
                  <Form.Label className="text-muted small mb-1">Discount (₵)</Form.Label>
                  <div className="d-flex align-items-center gap-2">
                    <span className="text-muted small">₵</span>
                    <Form.Control
                      type="number"
                      value={discount}
                      onChange={(e) => onDiscountChange(Number(e.target.value))}
                      min={0}
                      max={subtotal}
                      step="0.01"
                      size="sm"
                      className="form-control-sm"
                    />
                  </div>
                </div>
                <div style={{ width: '80px' }} className="text-end">
                  <Form.Label className="text-muted small mb-1">Amount</Form.Label>
                  <div className="small">-₵{discountAmount.toFixed(2)}</div>
                </div>
              </div>
            )}

            <div className="d-flex justify-content-between fw-semibold pt-2 border-top">
              <span>Total</span>
              <span className="text-primary">₵{total.toFixed(2)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}