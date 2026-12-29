package repository

import (
	"primebasic/models"
	"strings"
	"time"

	"gorm.io/gorm"
)

type BillingResponse struct {
	ID            uint      `json:"id"`
	BillingID     string    `json:"billingId"`
	PatientID     string    `json:"patientId"`
	TotalPaid     float64   `json:"totalPaid"`
	TotalPayable  float64   `json:"totalPayable"`
	TotalDiscount float64   `json:"totalDiscount"`
	TotalRefunded float64   `json:"totalRefunded"`
	BillingDate   time.Time `json:"billingDate"`
	CreatedAt     time.Time `json:"createdAt"`
	UpdatedAt     time.Time `json:"updatedAt"`
}

type CommissionResponse struct {
	RefererID       uint    `json:"refererId"`
	Referrer        string  `json:"referrer"`
	RefererType     string  `json:"refererType"`
	CommissionRate  float64 `json:"commissionRate"`
	TotalPayable    float64 `json:"totalPayable"`
	TotalPaid       float64 `json:"totalPaid"`
	TotalCommission float64 `json:"totalCommission"`
}

type BillingDetailResponse struct {
	ID            uint              `json:"id"`
	BillingID     string            `json:"billingId"`
	PatientID     string            `json:"patientId"`
	TotalPaid     float64           `json:"totalPaid"`
	TotalPayable  float64           `json:"totalPayable"`
	TotalDiscount float64           `json:"totalDiscount"`
	TotalRefunded float64           `json:"totalRefunded"`
	BillingDate   time.Time         `json:"billingDate"`
	CreatedAt     time.Time         `json:"createdAt"`
	UpdatedAt     time.Time         `json:"updatedAt"`
	Client        *models.Client    `json:"client,omitempty"`
	Services      *[]models.Service `json:"services,omitempty"`
}

type BillingRepository struct {
	db *gorm.DB
}

// Add this method to get the DB instance
func (r *BillingRepository) DB() *gorm.DB {
	return r.db
}

func NewBillingRepository(db *gorm.DB) *BillingRepository {
	return &BillingRepository{
		db: db,
	}
}

func (r *BillingRepository) Create(billing *models.Billing) error {
	return r.db.Create(billing).Error
}

func (r *BillingRepository) GetByID(id uint) (*models.Billing, error) {
	var billing models.Billing
	if err := r.db.Preload("Client").Preload("Services").First(&billing, id).Error; err != nil {
		return nil, err
	}
	if err := billing.LoadTotals(r.db); err != nil {
		return nil, err
	}
	return &billing, nil
}

func (r *BillingRepository) GetByBillingID(billingID string) (*models.Billing, error) {
	var billing models.Billing
	if err := r.db.Preload("Client").Preload("Services").Where("billing_id = ?", billingID).First(&billing).Error; err != nil {
		return nil, err
	}
	if err := billing.LoadTotals(r.db); err != nil {
		return nil, err
	}
	return &billing, nil
}

func (r *BillingRepository) List(page, pageSize int, startDate, endDate time.Time, q, filterType, filterValue string) ([]models.Billing, int64, error) {
	var billings []models.Billing
	var total int64

	query := r.db.Model(&models.Billing{}).
		Joins("LEFT JOIN clients ON clients.patient_id = billings.patient_id")

	if !startDate.IsZero() {
		query = query.Where("billing_date >= ?", startDate)
	}
	if !endDate.IsZero() {
		query = query.Where("billing_date < ?", endDate.AddDate(0, 0, 1))
	}
	if q != "" {
		searchTerm := "%" + strings.ToLower(q) + "%"
		query = query.Where(
			"LOWER(billings.billing_id) LIKE ? OR LOWER(billings.patient_id) LIKE ? OR LOWER(clients.first_name) LIKE ? OR LOWER(clients.last_name) LIKE ? OR LOWER(clients.middle_name) LIKE ? OR LOWER(clients.mobile) LIKE ?",
			searchTerm,
			searchTerm,
			searchTerm,
			searchTerm,
			searchTerm,
			searchTerm,
		)
	}
	if filterType != "" && filterValue != "" {
		searchTerm := "%" + strings.ToLower(filterValue) + "%"
		switch filterType {
		case "billingid":
			query = query.Where("LOWER(billings.billing_id) LIKE ?", searchTerm)
		case "patientid":
			query = query.Where("LOWER(billings.patient_id) LIKE ?", searchTerm)
		case "patientname":
			query = query.Where(
				"LOWER(TRIM(COALESCE(clients.first_name, '') || ' ' || COALESCE(NULLIF(clients.middle_name, '') || ' ', '') || COALESCE(clients.last_name, ''))) LIKE ?",
				searchTerm,
			)
		case "ascensionid", "serviceid":
			// Filter purely by service ID
			query = query.Joins("LEFT JOIN services ON services.billing_id = billings.billing_id").
				Where("services.id = ?", filterValue)
		case "testname":
			// Need to join with services to filter by test name
			query = query.Joins("LEFT JOIN services ON services.billing_id = billings.billing_id").
				Where("LOWER(services.test_id) LIKE ? OR LOWER(services.panel_name) LIKE ?", searchTerm, searchTerm)
		}
	}

	query.Count(&total)

	err := query.Preload("Client").
		Preload("Services").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Order("billings.created_at desc").
		Find(&billings).Error

	if err != nil {
		return nil, 0, err
	}

	for i := range billings {
		if err := billings[i].LoadTotals(r.db); err != nil {
			return nil, 0, err
		}
	}

	return billings, total, nil
}

func (r *BillingRepository) Update(billing *models.Billing) error {
	return r.db.Save(billing).Error
}

func (r *BillingRepository) Delete(billingID string) error {
	var billing models.Billing
	if err := r.db.Where("billing_id = ?", billingID).First(&billing).Error; err != nil {
		return err
	}
	return r.db.Delete(&billing).Error
}

func (r *BillingRepository) GetBillingDetailByID(billingID string, status string) (*BillingDetailResponse, error) {
	var billing models.Billing
	query := r.db.Where("billing_id = ?", billingID)

	if status == "full" {
		query = query.Preload("Client").
			Preload("Services", func(db *gorm.DB) *gorm.DB {
				return db.Joins("LEFT JOIN test_panels ON test_panels.test_id = services.test_id").
					Select("services.*, test_panels.name as panel_name")
			})
	}

	if err := query.First(&billing).Error; err != nil {
		return nil, err
	}

	if err := billing.LoadTotals(r.db); err != nil {
		return nil, err
	}

	response := &BillingDetailResponse{
		ID:            billing.ID,
		BillingID:     billing.BillingID,
		PatientID:     billing.PatientID,
		TotalPaid:     billing.TotalPaid,
		TotalPayable:  billing.TotalPayable,
		TotalDiscount: billing.TotalDiscount,
		TotalRefunded: billing.TotalRefunded,
		BillingDate:   billing.BillingDate,
		CreatedAt:     billing.CreatedAt,
		UpdatedAt:     billing.UpdatedAt,
	}

	if status == "full" {
		response.Client = &billing.Client
		response.Services = &billing.Services
	}

	return response, nil
}

func (r *BillingRepository) GetByClientID(clientID string, page, pageSize int, startDate, endDate time.Time) ([]BillingResponse, int64, error) {
	var billings []BillingResponse
	var total int64

	query := r.db.Model(&models.Billing{}).
		Select("id, billing_id, patient_id, total_paid, total_payable, total_discount, total_refunded, billing_date, created_at, updated_at").
		Where("patient_id = ?", clientID)

	if !startDate.IsZero() {
		query = query.Where("billing_date >= ?", startDate)
	}
	if !endDate.IsZero() {
		query = query.Where("billing_date < ?", endDate.AddDate(0, 0, 1))
	}

	query.Count(&total)

	err := query.
		Order("created_at desc").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Find(&billings).Error

	return billings, total, err
}

func (r *BillingRepository) GetCommissions(startDate, endDate time.Time) ([]CommissionResponse, error) {
	var commissions []CommissionResponse

	query := r.db.Table("services").
		Select("services.referer_id, CASE WHEN services.referer_type = 'practitioner' THEN practitioners.firstname || ' ' || practitioners.lastname ELSE organizations.name END as referrer, services.referer_type, CASE WHEN services.referer_type = 'practitioner' THEN practitioners.commission_rate ELSE organizations.commission_rate END as commission_rate, SUM(services.price) as total_payable, 0 as total_paid, SUM(services.price * (CASE WHEN services.referer_type = 'practitioner' THEN practitioners.commission_rate ELSE organizations.commission_rate END) / 100) as total_commission").
		Joins("LEFT JOIN practitioners ON services.referer_type = 'practitioner' AND services.referer_id = practitioners.id").
		Joins("LEFT JOIN organizations ON services.referer_type = 'organization' AND services.referer_id = organizations.id").
		Where("services.referer_type != 'self'")

	if !startDate.IsZero() {
		query = query.Where("services.created_at >= ?", startDate)
	}
	if !endDate.IsZero() {
		query = query.Where("services.created_at <= ?", endDate)
	}

	err := query.Group("services.referer_id, services.referer_type, CASE WHEN services.referer_type = 'practitioner' THEN practitioners.firstname || ' ' || practitioners.lastname ELSE organizations.name END, CASE WHEN services.referer_type = 'practitioner' THEN practitioners.commission_rate ELSE organizations.commission_rate END").
		Having("SUM(services.price * (CASE WHEN services.referer_type = 'practitioner' THEN practitioners.commission_rate ELSE organizations.commission_rate END) / 100) > 0").
		Order("total_commission desc").
		Find(&commissions).Error

	return commissions, err
}
