package models

import (
	"time"

	"gorm.io/datatypes"
	"gorm.io/gorm"
)

type TestResult struct {
	ID                  uint                `json:"id" gorm:"primaryKey;autoIncrement"`
	ServiceID           uint                `json:"serviceId" gorm:"column:serviceid;not null;index:idx_service_test_patient,priority:1;constraint:OnDelete:CASCADE,OnUpdate:CASCADE;foreignKey:ID;references:services"`
	TestID              string              `json:"testId" gorm:"column:testid;not null;index:idx_ascension_test_patient,priority:2;type:varchar(10);foreignKey:TestID;references:test_panels"`
	PatientID           string              `json:"patientId" gorm:"column:patientid;not null;index:idx_ascension_test_patient,priority:3;index:idx_patient_date;type:varchar(255)"`
	Year                int                 `json:"year" gorm:"column:year;not null;index:idx_date_partition"`
	Month               int                 `json:"month" gorm:"column:month;not null;index:idx_date_partition"`
	Day                 int                 `json:"day" gorm:"column:day;not null;index:idx_date_partition"`
	Results             datatypes.JSON      `json:"results" gorm:"type:json"`
	TestCreationRuleIDs datatypes.JSON      `json:"testCreationRuleIds" gorm:"type:json"`
	Status              string              `json:"status" gorm:"type:varchar(20);default:'pending';index:idx_status_date"`
	ResultEntryBy       uint                `json:"resultEntryBy" gorm:"column:resultentryby;not null"`
	ValidatedBy         *uint               `json:"validatedBy" gorm:"column:validatedby;foreignKey:EmployeeID;references:roles"`
	ValidatedAt         *time.Time          `json:"validatedAt" gorm:"column:validatedat"`
	CreatedAt           time.Time           `json:"createdAt" gorm:"autoCreateTime"`
	UpdatedAt           time.Time           `json:"updatedAt" gorm:"autoUpdateTime"`
	Comments            []TestResultComment `json:"comments,omitempty" gorm:"foreignKey:TestResultID;references:ID"`
}

func (TestResult) TableName() string {
	return "test_results"
}

func (TestResult) AfterMigrate(tx *gorm.DB) error {
	// Create indexes for query optimization
	// Note: MySQL 8 partitioning is handled through table creation
	// See backend/migrations/ for partition setup

	if err := tx.Exec(`CREATE INDEX IF NOT EXISTS idx_test_results_composite 
		ON test_results (serviceid, testid, patientid)`).Error; err != nil {
		return err
	}

	if err := tx.Exec(`CREATE INDEX IF NOT EXISTS idx_test_results_date 
		ON test_results (year, month, day)`).Error; err != nil {
		return err
	}

	if err := tx.Exec(`CREATE INDEX IF NOT EXISTS idx_test_results_patient 
		ON test_results (patientid, year DESC, month DESC, day DESC)`).Error; err != nil {
		return err
	}

	return nil
}
