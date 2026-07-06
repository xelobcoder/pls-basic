package models

import "time"

type TestResultComment struct {
	ID          uint      `json:"id" gorm:"primaryKey;autoIncrement"`
	TestResultID uint      `json:"testResultId" gorm:"column:testresultid;not null;index;foreignKey:ID;references:test_results"`
	Comment     string    `json:"comment" gorm:"type:text;not null"`
	CommentedBy uint      `json:"commentedBy" gorm:"column:commentedby;not null"`
	CommentedAt time.Time `json:"commentedAt" gorm:"column:commentedat;autoCreateTime"`
	CreatedAt   time.Time `json:"createdAt" gorm:"autoCreateTime"`
	UpdatedAt   time.Time `json:"updatedAt" gorm:"autoUpdateTime"`
}

func (TestResultComment) TableName() string {
	return "test_result_comments"
}