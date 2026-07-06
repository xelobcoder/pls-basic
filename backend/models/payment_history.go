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
	var billing Billing
	if err := tx.Where("billing_id = ?", p.BillingID).First(&billing).Error; err != nil {
		return err
	}

	var amountUpdate float64
	if p.TransactionType == "DEBIT" {
		amountUpdate = -p.Amount
	} else {
		amountUpdate = p.Amount
	}

	updates := map[string]interface{}{
		"total_paid": gorm.Expr("total_paid + ?", amountUpdate),
	}

	if p.TransactionType == "DEBIT" {
		updates["total_refunded"] = gorm.Expr("total_refunded + ?", p.Amount)
	}

	newTotalPaid := billing.TotalPaid + amountUpdate
	outstanding := billing.TotalPayable - newTotalPaid
	if billing.TotalPayable <= 0 || outstanding <= 0 || math.Abs(outstanding) < 0.000001 {
		updates["status"] = BillingStatusCompleted
	} else if outstanding > 0 {
		updates["status"] = BillingStatusInitiated
	}

	return tx.Model(&Billing{}).
		Where("billing_id = ?", p.BillingID).
		Updates(updates).Error
}
