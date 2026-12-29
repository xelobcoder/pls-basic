package models

import "time"

type UltrasoundTemplate struct {
	ID        uint      `json:"id" gorm:"primaryKey;autoIncrement"`
	TestID    string    `json:"testId" gorm:"column:test_id;type:varchar(20);index"`
	Title     string    `json:"title" gorm:"type:varchar(255);not null"`
	Content   string    `json:"content" gorm:"type:text;not null"`
	CreatedBy uint      `json:"createdBy" gorm:"column:created_by;default:0"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

func (UltrasoundTemplate) TableName() string {
	return "ultrasound_templates"
}
