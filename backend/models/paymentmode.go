package models

import (
	"time"
)

type PaymentMode struct {
	ID          uint      `json:"id" gorm:"primaryKey"`
	Name        string    `json:"name" gorm:"type:varchar(50);not null;unique"`
	Description string    `json:"description" gorm:"type:text"`
	IsActive    bool      `json:"isActive" gorm:"default:true"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}


const (
	PaymentModeCash         = "Cash"
	PaymentModeMobileMoney  = "Mobile Money"
	PaymentModeCard         = "Card"
	PaymentModeBankTransfer = "Bank Transfer"
	PaymentModeInsurance    = "Insurance"
	PaymentModeCheque       = "Cheque"
)

func (PaymentMode) TableName() string {
	return "paymentmodes"
}