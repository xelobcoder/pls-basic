package models

import (
	"fmt"
	"time"
)

type DrugCategory struct {
	ID          uint      `json:"id" gorm:"primaryKey;autoIncrement"`
	CategoryID  string    `json:"categoryId" gorm:"column:category_id;uniqueIndex;not null;type:varchar(10)"`
	Name        string    `json:"name" gorm:"uniqueIndex;not null;type:varchar(255)"`
	Description string    `json:"description"`
	CreatedAt   time.Time `json:"createdAt" gorm:"column:created_at"`
	UpdatedAt   time.Time `json:"updatedAt" gorm:"column:updated_at"`
}

func (DrugCategory) TableName() string {
	return "drug_categories"
}

func GenerateCategoryID(lastID uint) string {
	nextID := uint(30000) + lastID
	return fmt.Sprintf("%d", nextID)
}
