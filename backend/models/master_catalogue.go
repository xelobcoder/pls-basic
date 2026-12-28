package models

import "time"

type MasterTestCategory struct {
	ID          uint   `json:"id" gorm:"column:ID;primaryKey;autoIncrement"`
	Category    string `json:"category" gorm:"column:CATEGORY;not null;unique;index"`
	Description string `json:"description" gorm:"column:DESCRIPTION;not null"`
}

func (MasterTestCategory) TableName() string {
	return "master_test_categories"
}

type MasterTestPanel struct {
	PrimKey         uint    `json:"primKey" gorm:"column:prim_key;primaryKey;autoIncrement"`
	TestID          string  `json:"testId" gorm:"column:test_id;uniqueIndex;not null;type:varchar(10)"`
	Name            string  `json:"name" gorm:"not null"`
	Category        uint    `json:"category" gorm:"index"`
	HasDrugs        bool    `json:"hasDrugs" gorm:"column:has_drugs;not null;default:false"`
	IsService       bool    `json:"isService" gorm:"column:is_service;not null;default:false"`
	Price           float64 `json:"price" gorm:"column:price;not null;default:0;type:decimal(10,2)"`
	CorporatePrice  float64 `json:"corporatePrice" gorm:"column:corporate_price;not null;default:0;type:decimal(10,2)"`
	NhisPrice       float64 `json:"nhisPrice" gorm:"column:nhis_price;not null;default:0;type:decimal(10,2)"`
	PhisPrice       float64 `json:"phisPrice" gorm:"column:phis_price;not null;default:0;type:decimal(10,2)"`
	StaffPrice      float64 `json:"staffPrice" gorm:"column:staff_price;not null;default:0;type:decimal(10,2)"`
	InsurancePrice  float64 `json:"insurancePrice" gorm:"column:insurance_price;not null;default:0;type:decimal(10,2)"`
	PartnerPrice    float64 `json:"partnerPrice" gorm:"column:partner_price;not null;default:0;type:decimal(10,2)"`
	ReportTitle     string  `json:"reportTitle" gorm:"column:report_title;type:varchar(300);not null;default:''"`
	Method          string  `json:"method" gorm:"type:varchar(300);not null;default:''"`
	Instrumentation string  `json:"instrumentation" gorm:"type:varchar(300);not null;default:''"`
	UseLiterature   bool    `json:"useLiterature" gorm:"column:use_literature;not null;default:false"`
	Literature      string  `json:"literature" gorm:"type:text"`
}

func (MasterTestPanel) TableName() string {
	return "master_test_panels"
}

type MasterTestCreationRuleCategory struct {
	ID        uint      `json:"id" gorm:"primaryKey;autoIncrement"`
	TestID    string    `json:"testId" gorm:"column:testid;not null;index;type:varchar(10)"`
	Name      string    `json:"name" gorm:"not null"`
	CreatedBy uint      `json:"createdBy" gorm:"column:createdby;not null"`
	CreatedAt time.Time `json:"createdAt" gorm:"autoCreateTime"`
	UpdatedAt time.Time `json:"updatedAt" gorm:"autoUpdateTime"`
}

func (MasterTestCreationRuleCategory) TableName() string {
	return "master_test_creation_rule_categories"
}

type MasterTestCreationRule struct {
	ID                 uint   `json:"id" gorm:"primaryKey;autoIncrement"`
	TestID             string `json:"testId" gorm:"column:testid;not null;index;type:varchar(10);uniqueIndex:idx_master_testid_name"`
	Name               string `json:"name" gorm:"not null;type:varchar(255);uniqueIndex:idx_master_testid_name"`
	Value              string `json:"value" gorm:"type:text"`
	HasUnits           bool   `json:"hasUnits" gorm:"column:hasunits;default:0"`
	Units              string `json:"units" gorm:"size:50"`
	Plan               Plan   `json:"plan" gorm:"type:varchar(50);not null"`
	Plain              string `json:"plain" gorm:"type:text"`
	Ordering           int    `json:"ordering"`
	TextReference      string `json:"textReference" gorm:"type:text"`
	UpperLimit         string `json:"upperLimit" gorm:"column:upperlimit;size:50"`
	LowerLimit         string `json:"lowerLimit" gorm:"column:lowerlimit;size:50"`
	UpperLimitMale     string `json:"upperLimitMale" gorm:"column:upperlimitmale;size:50"`
	LowerLimitMale     string `json:"lowerLimitMale" gorm:"column:lowerlimitmale;size:50"`
	UpperLimitFemale   string `json:"upperLimitFemale" gorm:"column:upperlimitfemale;size:50"`
	LowerLimitFemale   string `json:"lowerLimitFemale" gorm:"column:lowerlimitfemale;size:50"`
	UpperLimitChildren string `json:"upperLimitChildren" gorm:"column:upperlimitchildren;size:50"`
	LowerLimitChildren string `json:"lowerLimitChildren" gorm:"column:lowerlimitchildren;size:50"`
	UpperLimitNeonates string `json:"upperLimitNeonates" gorm:"column:upperlimitneonates;size:50"`
	LowerLimitNeonates string `json:"lowerLimitNeonates" gorm:"column:lowerlimitneonates;size:50"`
	UnderCategory      bool   `json:"underCategory" gorm:"column:undercategory;default:0"`
	CategoryID         *uint  `json:"categoryId" gorm:"column:categoryid"`
	Options            string `json:"options" gorm:"type:text;not null"`
}

func (MasterTestCreationRule) TableName() string {
	return "master_test_creation_rules"
}
