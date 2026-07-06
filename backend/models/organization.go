package models

import (
	"fmt"
	"time"

	"gorm.io/gorm"
)

type OrganizationType string

const (
	Hospital          OrganizationType = "hospital"
	LaboratoryReferer OrganizationType = "laboratory"
	Clinic            OrganizationType = "clinic"
	Pharmacy          OrganizationType = "pharmacy"
	InsuranceCo       OrganizationType = "insurance"
)

type Organization struct {
	ID             uint             `json:"id" gorm:"primaryKey;autoIncrement"`
	Name           string           `json:"name" gorm:"type:varchar(100);not null"`
	Code           string           `json:"code" gorm:"type:varchar(20);uniqueIndex;not null"`
	Type           OrganizationType `json:"type" gorm:"type:varchar(50);not null"`
	Address        string           `json:"address" gorm:"type:varchar(255)"`
	Phone          string           `json:"phone" gorm:"type:varchar(20);uniqueIndex"`
	Email          string           `json:"email" gorm:"type:varchar(100);uniqueIndex;default:null"`
	ContactPerson  string           `json:"contactPerson" gorm:"type:varchar(100)"`
	Status         string           `json:"status" gorm:"type:varchar(20);default:'active'"`
	CommissionRate float64          `json:"commission_rate" gorm:"type:decimal(10,2);default:0"`
	CreatedAt      time.Time        `json:"createdAt" gorm:"autoCreateTime"`
	UpdatedAt      time.Time        `json:"updatedAt" gorm:"autoUpdateTime"`
}

func (Organization) TableName() string {
	return "organizations"
}

func (o *Organization) BeforeCreate(tx *gorm.DB) error {
	if !isValidOrgType(o.Type) {
		o.Type = Hospital
	}

	var lastOrg Organization
	if err := tx.Order("id desc").First(&lastOrg).Error; err != nil && err != gorm.ErrRecordNotFound {
		return err
	}

	nextID := lastOrg.ID + 1
	year := time.Now().Format("2006")
	o.Code = fmt.Sprintf("PLS-%d-%s", nextID, year)

	return nil
}

func isValidOrgType(orgType OrganizationType) bool {
	switch orgType {
	case Hospital, LaboratoryReferer, Clinic, Pharmacy, InsuranceCo:
		return true
	}
	return false
}
