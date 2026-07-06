package models

import "time"

type TestStatus string

const (
	Completed   TestStatus = "completed"
	Initiated   TestStatus = "initiated"
	Uninitiated TestStatus = "uninitiated"
)

type TestAscension struct {
	ID                uint       `json:"id" gorm:"primaryKey;autoIncrement"`
	TestID            string     `json:"testId" gorm:"column:testid;not null;index;type:varchar(10);constraint:OnDelete:CASCADE,OnUpdate:CASCADE;foreignKey:TestID;references:TestID"`
	ServiceID         uint       `json:"serviceId" gorm:"column:serviceid;not null;index;constraint:OnDelete:CASCADE,OnUpdate:CASCADE;foreignKey:ServiceID;references:ID"`
	BillingID         uint       `json:"billingId" gorm:"column:billingid;not null"`
	Status            TestStatus `json:"status" gorm:"type:varchar(20);not null;default:'uninitiated'"`
	AscensionDate     time.Time  `json:"ascensionDate" gorm:"column:ascension_date;not null;autoCreateTime"`
	SampleCollectedBy uint       `json:"sampleCollectedBy" gorm:"column:sampleCollectedBy;not null;index;constraint:OnUpdate:CASCADE;foreignKey:SampleCollectedBy;references:EmployeeID"`
	ResultEnteredBy   *uint      `json:"resultEnteredBy" gorm:"column:resultEnteredBy;index;constraint:OnUpdate:CASCADE;foreignKey:ResultEnteredBy;references:EmployeeID"`
	ResultValidatedBy *uint      `json:"resultValidatedBy" gorm:"column:resultValidatedBy;index;constraint:OnUpdate:CASCADE;foreignKey:ResultValidatedBy;references:EmployeeID"`
}

func (TestAscension) TableName() string {
	return "test_ascension"
}
