package repository

import (
    "primebasic/models"
    "time"
    "fmt"
    "gorm.io/gorm"
    "strconv"
)

type PaymentRequest struct {
    PaymentMode     string  `json:"paymentMode"`     
    PaymentModeID   uint    `json:"-"`              
    Amount          float64 `json:"amount"`
    TransactionCode string  `json:"transactionCode,omitempty"`
    TransactionType string  `json:"transactionType"`
}

type PaymentUpdateRequest struct {
    BillingID string          `json:"billingId"`
    Payments  []PaymentRequest `json:"payments"`
    BilledBy  uint            `json:"billedBy"`
}

type PaymentHistoryRepository struct {
    db *gorm.DB
}

func NewPaymentHistoryRepository(db *gorm.DB) *PaymentHistoryRepository {
    return &PaymentHistoryRepository{db: db}
}

func (r *PaymentHistoryRepository) CreateBulkPayments(req *PaymentUpdateRequest) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		var billing models.Billing
		if err := tx.Where("billing_id = ?", req.BillingID).First(&billing).Error; err != nil {
			return fmt.Errorf("billing not found: %s", req.BillingID)
		}
		if billing.Status == models.BillingStatusTerminated {
			return fmt.Errorf("cannot record payment on a cancelled/terminated billing")
		}

		// Compute verified totals inside the transaction to prevent double-payment / overpayment.
		if err := billing.LoadTotals(tx); err != nil {
			return err
		}
		var creditTotal float64
		for _, payment := range req.Payments {
			if payment.Amount <= 0 {
				return fmt.Errorf("payment amount must be greater than 0")
			}
			txType := payment.TransactionType
			if txType == "" {
				txType = "CREDIT"
			}
			if txType == "CREDIT" {
				creditTotal += payment.Amount
			}
		}
		remaining := billing.TotalPayable - billing.TotalPaid
		if creditTotal > 0 && creditTotal > remaining+0.005 {
			return fmt.Errorf("payment total (%.2f) exceeds remaining balance (%.2f)", creditTotal, remaining)
		}

		for i, payment := range req.Payments {
			// Convert PaymentMode string to uint
			if payment.PaymentModeID == 0 {
				if modeID, err := strconv.ParseUint(payment.PaymentMode, 10, 32); err == nil {
					req.Payments[i].PaymentModeID = uint(modeID)
				} else {
					return fmt.Errorf("invalid payment mode: %s", payment.PaymentMode)
				}
			}

			transactionCode := payment.TransactionCode
			if transactionCode == "" {
				transactionCode = fmt.Sprintf("PAY-%s", time.Now().Format("20060102150405"))
			}

			transactionType := payment.TransactionType
			if transactionType == "" {
				transactionType = "CREDIT"
			}

			paymentHistory := models.PaymentHistory{
				BillingID:       req.BillingID,
				TransactionType: transactionType,
				PaymentModeID:   req.Payments[i].PaymentModeID,
				Amount:          payment.Amount,
				TransactionCode: transactionCode,
				CreatedBy:       req.BilledBy,
				CreatedAt:       time.Now(),
			}

			if err := tx.Create(&paymentHistory).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

func (r *PaymentHistoryRepository) UpdateBulkPayments(billingID string, req *PaymentUpdateRequest) error {
    return r.db.Transaction(func(tx *gorm.DB) error {
        // Delete existing payments
        if err := tx.Where("billing_id = ?", billingID).Delete(&models.PaymentHistory{}).Error; err != nil {
            return err
        }

        // Create new payments
        for _, payment := range req.Payments {
            transactionCode := payment.TransactionCode
            if transactionCode == "" {
                transactionCode = fmt.Sprintf("PAY-%s", time.Now().Format("20060102150405"))
            }

            paymentHistory := models.PaymentHistory{
                BillingID:       req.BillingID,
                TransactionType: payment.TransactionType,
                PaymentModeID:   payment.PaymentModeID,
                Amount:          payment.Amount,
                TransactionCode: transactionCode,
                CreatedBy:       req.BilledBy,
                CreatedAt:       time.Now(),
            }

            if err := tx.Create(&paymentHistory).Error; err != nil {
                return err
            }
        }

        return nil
    })
}

func (r *PaymentHistoryRepository) GetByBillingID(billingID string) ([]models.PaymentHistory, error) {
    var payments []models.PaymentHistory
    err := r.db.Preload("PaymentModeRef").
        Where("billing_id = ?", billingID).
        Order("created_at desc").
        Find(&payments).Error
    return payments, err
}

func (r *PaymentHistoryRepository) GetBillingByID(billingID string) (*models.Billing, error) {
    var billing models.Billing
    err := r.db.Where("billing_id = ?", billingID).First(&billing).Error
    if err != nil {
        return nil, err
    }
    return &billing, nil
}