package models

import "time"

type TestPanelDrug struct {
	ID        uint      `json:"id" gorm:"primaryKey;autoIncrement"`
	TestID    string    `json:"testId" gorm:"column:test_id;not null;index;type:varchar(10);uniqueIndex:idx_test_panel_drug"`
	DrugID    string    `json:"drugId" gorm:"column:drug_id;not null;index;type:varchar(10);uniqueIndex:idx_test_panel_drug"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

func (TestPanelDrug) TableName() string {
	return "test_panel_drugs"
}
