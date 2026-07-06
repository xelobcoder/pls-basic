package models

import (
	"time"
)

type BillingAudit struct {
	ID          uint      `json:"id" gorm:"primaryKey"`
	BillingID   string    `json:"billingId" gorm:"index;size:50;not null"`
	Action      string    `json:"action" gorm:"type:varchar(20);not null"` // CREATE, UPDATE, DELETE
	OldValue    string    `json:"oldValue" gorm:"type:text"`
	NewValue    string    `json:"newValue" gorm:"type:text"`
	ChangedAt   time.Time `json:"changedAt" gorm:"not null"`
	ChangedBy   uint      `json:"changedBy" gorm:"not null"`
	Description string    `json:"description" gorm:"type:text"`
}

func (BillingAudit) TableName() string {
	return "billing_audits"
}