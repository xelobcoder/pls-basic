package models

import (
	"time"

	"gorm.io/datatypes"
)

type TestResultAudit struct {
	ID            uint           `gorm:"primaryKey;autoIncrement"`
	ResultEntryId uint           `gorm:"column:resultentryid;not null"`
	ServiceID     uint           `gorm:"not null"`
	Action        string         `gorm:"type:varchar(10);not null"`
	OldData       datatypes.JSON `gorm:"type:json"`
	NewData       datatypes.JSON `gorm:"type:json"`
	ChangedBy     uint           `gorm:"not null"`
	ChangedAt     time.Time      `gorm:"not null;autoCreateTime"`
}

func (TestResultAudit) TableName() string {
	return "test_results_audit"
}
