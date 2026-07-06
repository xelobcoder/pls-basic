package models

import (
    "time"
)

type BillingDailySummary struct {
    Date             time.Time `gorm:"primaryKey;type:date"`
    TotalRevenue     float64   `gorm:"type:decimal(10,2)"`
    TotalRefunds     float64   `gorm:"type:decimal(10,2)"`
    TotalDiscounts   float64   `gorm:"type:decimal(10,2)"`
    TransactionCount int       `gorm:"type:int"`
}

func (BillingDailySummary) TableName() string {
    return "billing_daily_summary"
}