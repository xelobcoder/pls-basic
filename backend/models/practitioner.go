package models

import (
	"fmt"
	"time"

	"gorm.io/gorm"
)

type Occupation string

const (
	Doctor        Occupation = "doctor"
	Nurse         Occupation = "nurse"
	Technician    Occupation = "technician"
	Pharmacist    Occupation = "pharmacist"
	Therapist     Occupation = "therapist"
	LabTech       Occupation = "lab-technician"
	Radiologist   Occupation = "radiologist"
	Administrator Occupation = "administrator"
	Others        Occupation = "others"
)

type Title string

const (
	Dr   Title = "Dr."
	Prof Title = "Prof."
	Mr   Title = "Mr."
	Mrs  Title = "Mrs."
	Ms   Title = "Ms."
	Sir  Title = "Sir"
)

type Practitioner struct {
	ID               uint       `json:"id" gorm:"primaryKey;autoIncrement"`
	OrganizationID   uint       `json:"organizationId" gorm:"column:organizationid;not null;index;constraint:OnDelete:CASCADE,OnUpdate:CASCADE;foreignKey:ID;references:organizations"`
	Code             string     `json:"code" gorm:"type:varchar(20);uniqueIndex;not null"`
	Title            Title      `json:"title" gorm:"column:title;type:varchar(20)"`
	FirstName        string     `json:"firstName" gorm:"column:firstname;type:varchar(50);not null"`
	LastName         string     `json:"lastName" gorm:"column:lastname;type:varchar(50);not null"`
	Occupation       Occupation `json:"occupation" gorm:"column:occupation;type:varchar(50);not null"`
	Phone            *string    `json:"phone" gorm:"column:phone;type:varchar(20);uniqueIndex"`
	Email            *string    `json:"email" gorm:"column:email;type:varchar(100);uniqueIndex"`
	Status           string     `json:"status" gorm:"column:status;type:varchar(20);default:'active'"`
	CreatedAt        time.Time  `json:"createdAt" gorm:"column:createdat;autoCreateTime"`
	UpdatedAt        time.Time  `json:"updatedAt" gorm:"column:updatedat;autoUpdateTime"`
	OrganizationName string     `json:"organizationName" gorm:"-"`
	CommissionRate   float64    `json:"commission_rate" gorm:"column:commission_rate;type:decimal(10,2);default:0"`
}

func isValidOccupation(occ Occupation) bool {
	switch occ {
	case Doctor, Nurse, Technician, Pharmacist, Therapist, LabTech, Radiologist, Administrator, Others:
		return true
	}
	return false
}

func isValidTitle(t Title) bool {
	switch t {
	case Dr, Prof, Mr, Mrs, Ms, Sir:
		return true
	}
	return false
}

func (p *Practitioner) BeforeCreate(tx *gorm.DB) error {
	if p.Title == "" || !isValidTitle(p.Title) {
		p.Title = Dr
	}
	if !isValidOccupation(p.Occupation) {
		p.Occupation = Doctor
	}

	var lastPractitioner Practitioner
	if err := tx.Order("id desc").First(&lastPractitioner).Error; err != nil && err != gorm.ErrRecordNotFound {
		return err
	}

	nextID := lastPractitioner.ID + 1
	year := time.Now().Format("2006")
	p.Code = fmt.Sprintf("PLS-P-%d-%s", nextID, year)

	return nil
}

func (Practitioner) TableName() string {
	return "practitioners"
}
