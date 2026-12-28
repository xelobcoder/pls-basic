package models

import "fmt"

type TestPanel struct {
	PrimKey        uint    `json:"primKey" gorm:"column:prim_key;primaryKey;autoIncrement"`
	TestID         string  `json:"testId" gorm:"column:test_id;uniqueIndex;not null;type:varchar(10)"`
	Name           string  `json:"name" gorm:"not null"`
	Category       uint    `json:"category" gorm:"index;foreignKey:Category;references:ID;constraint:OnUpdate:CASCADE"`
	HasDrugs        bool    `json:"hasDrugs" gorm:"column:has_drugs;not null;default:false"`
	IsService       bool    `json:"isService" gorm:"column:is_service;not null;default:false"`
	Price          float64 `json:"price" gorm:"column:price;not null;default:0;type:decimal(10,2)"`
	CorporatePrice float64 `json:"corporatePrice" gorm:"column:corporate_price;not null;default:0;type:decimal(10,2)"`
	NhisPrice      float64 `json:"nhisPrice" gorm:"column:nhis_price;not null;default:0;type:decimal(10,2)"`
	PhisPrice      float64 `json:"phisPrice" gorm:"column:phis_price;not null;default:0;type:decimal(10,2)"`
	StaffPrice     float64 `json:"staffPrice" gorm:"column:staff_price;not null;default:0;type:decimal(10,2)"`
	InsurancePrice  float64 `json:"insurancePrice" gorm:"column:insurance_price;not null;default:0;type:decimal(10,2)"`
	PartnerPrice    float64 `json:"partnerPrice" gorm:"column:partner_price;not null;default:0;type:decimal(10,2)"`
	ReportTitle     string  `json:"reportTitle" gorm:"column:report_title;type:varchar(300);not null;default:''"`
	Method          string  `json:"method" gorm:"type:varchar(300);not null;default:''"`
	Instrumentation string  `json:"instrumentation" gorm:"type:varchar(300);not null;default:''"`
	UseLiterature   bool    `json:"useLiterature" gorm:"column:use_literature;not null;default:false"`
	Literature      string  `json:"literature" gorm:"type:text"`
}

func (TestPanel) TableName() string {
	return "test_panels"
}

func GenerateTestID(lastID uint) string {
	nextID := uint(10000) + lastID
	return fmt.Sprintf("%d", nextID)
}
