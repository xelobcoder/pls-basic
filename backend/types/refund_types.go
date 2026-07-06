package types

type RefundItem struct {
    ServiceID   uint        `json:"serviceId"`
    Amount      float64     `json:"amount"`
    RefundedBy  uint        `json:"refundedBy"`
    PaymentMode interface{} `json:"paymentMode"`
}