package models

import (
	"math"
	"time"

	"gorm.io/gorm"
)

type PaymentHistory struct {
	ID              uint        `json:"id" gorm:"primaryKey"`
	BillingID       string      `json:"billingId" gorm:"index"`
	TransactionType string      `json:"transactionType" gorm:"type:varchar(10)"`
	PaymentModeID   uint        `json:"paymentModeId"`
	PaymentModeRef  PaymentMode `json:"paymentModeRef" gorm:"foreignKey:PaymentModeID;references:ID"`
	Amount          float64     `json:"amount"`
	TransactionCode string      `json:"transactionCode"`
	CreatedBy       uint        `json:"createdBy"`
	CreatedAt       time.Time   `json:"createdAt"`
}

func (PaymentHistory) TableName() string {
	return "payment_histories"
}

func (p *PaymentHistory) AfterCreate(tx *gorm.DB) error {
	return recomputeBillingPaymentTotals(tx, p.BillingID)
}

func (p *PaymentHistory) AfterDelete(tx *gorm.DB) error {
	return recomputeBillingPaymentTotals(tx, p.BillingID)
}

func recomputeBillingPaymentTotals(tx *gorm.DB, billingID string) error {
	var billing Billing
	if err := tx.Where("billing_id = ?", billingID).First(&billing).Error; err != nil {
		return err
	}

	var totals struct {
		TotalPaid     float64
		TotalRefunded float64
	}
	if err := tx.Model(&PaymentHistory{}).
		Where("billing_id = ?", billingID).
		Select(`COALESCE(SUM(CASE WHEN transaction_type = 'DEBIT' THEN -amount ELSE amount END), 0) as total_paid,
		        COALESCE(SUM(CASE WHEN transaction_type = 'DEBIT' THEN amount ELSE 0 END), 0) as total_refunded`).
		Scan(&totals).Error; err != nil {
		return err
	}

	updates := map[string]interface{}{
		"total_paid":     math.Round(totals.TotalPaid*100) / 100,
		"total_refunded": math.Round(totals.TotalRefunded*100) / 100,
	}

	outstanding := billing.TotalPayable - totals.TotalPaid
	if billing.Status != BillingStatusTerminated {
		if billing.TotalPayable <= 0 || outstanding <= 0 || math.Abs(outstanding) < 0.005 {
			updates["status"] = BillingStatusCompleted
		} else {
			updates["status"] = BillingStatusInitiated
		}
	}

	return tx.Model(&Billing{}).
		Where("billing_id = ?", billingID).
		Updates(updates).Error
}
