package models

import (
	"fmt"
	"time"
)

type Drug struct {
	PrimKey    uint      `json:"primKey" gorm:"column:prim_key;primaryKey;autoIncrement"`
	DrugID     string    `json:"drugId" gorm:"column:drug_id;uniqueIndex;not null;type:varchar(10)"`
	Name       string    `json:"name" gorm:"uniqueIndex;not null;type:varchar(255)"`
	CategoryID uint      `json:"categoryId" gorm:"column:category_id;index;foreignKey:CategoryID;references:ID;constraint:OnUpdate:CASCADE"`
	CreatedAt  time.Time `json:"createdAt" gorm:"column:created_at"`
	UpdatedAt  time.Time `json:"updatedAt" gorm:"column:updated_at"`
}

func (Drug) TableName() string {
	return "drugs"
}

func GenerateDrugID(lastID uint) string {
	nextID := uint(20000) + lastID
	return fmt.Sprintf("%d", nextID)
}
