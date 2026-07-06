package models

import "time"

type TestCreationRuleCategory struct {
	ID          uint      `json:"id" gorm:"primaryKey;autoIncrement"`
	TestID      string    `json:"testId" gorm:"column:testid;not null;index;type:varchar(10);foreignKey:TestID;references:test_panels"`
	Name        string    `json:"name" gorm:"not null"`
	CreatedBy   uint      `json:"createdBy" gorm:"column:createdby;not null;foreignKey:EmployeeID;references:roles"`
	CreatedAt   time.Time `json:"createdAt" gorm:"autoCreateTime"`
	UpdatedAt   time.Time `json:"updatedAt" gorm:"autoUpdateTime"`
}

func (TestCreationRuleCategory) TableName() string {
	return "testcreationrulecategories"
}