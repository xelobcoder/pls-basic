package models

import (
	"time"

	"gorm.io/gorm"
)

type RefererType string

const (
	Self                RefererType = "self"
	OrganizationReferer RefererType = "organization"
	HealthcareProvider  RefererType = "practitioner"
)

type Service struct {
	ID           uint        `json:"id" gorm:"primaryKey"`
	PatientID    string      `json:"patientId" gorm:"index;type:varchar(255)"`
	BillingID    string      `json:"billingId" gorm:"index;not null;type:varchar(50)"`
	TestID       string      `json:"testId" gorm:"not null"`
	Price        float64     `json:"price" gorm:"not null"`
	RefererID    uint        `json:"refererId"`
	RefererType  RefererType `json:"refererType" gorm:"type:varchar(20)"`
	Time         time.Time   `json:"time"`
	Year         int         `json:"year"`
	Month        int         `json:"month"`
	Day          int         `json:"day"`
	BilledBy     string      `json:"billedBy"`
	Refunded     bool        `json:"refunded" gorm:"default:false"`
	RefundAmount float64     `json:"refundAmount" gorm:"default:0.00"`
	CreatedAt    time.Time   `json:"createdAt"`
	UpdatedAt    time.Time   `json:"updatedAt"`
	Client       Client      `json:"-" gorm:"belongsTo:Client;foreignKey:PatientID;references:PatientID"`
	PanelName    string      `json:"panelName,omitempty" gorm:"column:panel_name"`
	CategoryName string      `json:"categoryName,omitempty" gorm:"column:category_name"`
	PatientName  string      `json:"patientName" gorm:"->;-:migration"`
	ResultStatus string      `json:"resultStatus" gorm:"->;-:migration"`
}

func (Service) TableName() string {
	return "services"
}

func (s *Service) BeforeCreate(tx *gorm.DB) error {
	if s.Time.IsZero() {
		now := time.Now()
		s.Time = now
		if s.Year == 0 {
			s.Year = now.Year()
		}
		if s.Month == 0 {
			s.Month = int(now.Month())
		}
		if s.Day == 0 {
			s.Day = now.Day()
		}
	}

	return nil
}

func (s *Service) AfterSave(tx *gorm.DB) error {
	if s.BillingID == "" {
		return nil
	}

	var billing Billing
	if err := tx.Where("billing_id = ?", s.BillingID).First(&billing).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil
		}
		return err
	}

	var totals struct {
		TotalPayable  float64
		TotalRefunded float64
	}

	if err := tx.Model(&Service{}).
		Where("billing_id = ?", s.BillingID).
		Select("SUM(price) as total_payable, SUM(refund_amount) as total_refunded").
		Scan(&totals).Error; err != nil {
		return err
	}

	status := billing.Status
	if billing.Status != BillingStatusTerminated {
		outstanding := totals.TotalPayable - billing.TotalPaid
		if totals.TotalPayable <= 0 || outstanding <= 0 {
			status = BillingStatusCompleted
		} else {
			status = BillingStatusInitiated
		}
	}

	return tx.Model(&billing).Updates(map[string]interface{}{
		"total_payable":  totals.TotalPayable,
		"total_refunded": totals.TotalRefunded,
		"status":         status,
	}).Error
}
