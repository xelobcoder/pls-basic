package models

import "time"

type ActivityLog struct {
	ID         uint      `json:"id" gorm:"primaryKey;autoIncrement"`
	EmployeeID uint      `json:"employeeId" gorm:"index;not null"`
	Username   string    `json:"username" gorm:"size:120;not null"`
	Role       string    `json:"role" gorm:"size:32;not null"`
	Method     string    `json:"method" gorm:"size:12;not null"`
	Path       string    `json:"path" gorm:"size:255;not null"`
	Action     string    `json:"action" gorm:"size:160;not null"`
	Status     int       `json:"status" gorm:"not null"`
	IP         string    `json:"ip" gorm:"size:64"`
	DurationMs int64     `json:"durationMs"`
	CreatedAt  time.Time `json:"createdAt" gorm:"index;autoCreateTime"`
}

func (ActivityLog) TableName() string {
	return "activity_logs"
}
