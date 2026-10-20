package repository

import (
	"primebasic/models"
	"time"

	"gorm.io/gorm"
)

type ServiceRepository struct {
	db *gorm.DB
}

func NewServiceRepository(db *gorm.DB) *ServiceRepository {
	return &ServiceRepository{db: db}
}

func (r *ServiceRepository) Create(service *models.Service) error {
	return r.db.Create(service).Error
}

func (r *ServiceRepository) GetByID(id uint) (*models.Service, error) {
	var service models.Service
	err := r.db.
		Select("services.*, test_panels.name as panel_name").
		Joins("LEFT JOIN test_panels ON services.test_id = test_panels.test_id").
		First(&service, id).Error
	return &service, err
}

func (r *ServiceRepository) List(page, pageSize int) ([]models.Service, int64, error) {
	var services []models.Service
	var total int64

	query := r.db.Model(&models.Service{})
	query.Count(&total)

	err := query.Offset((page - 1) * pageSize).
		Limit(pageSize).
		Order("created_at desc").
		Find(&services).Error

	return services, total, err
}

func (r *ServiceRepository) Update(service *models.Service) error {
	return r.db.Save(service).Error
}

func (r *ServiceRepository) Delete(id uint) error {
	return r.db.Delete(&models.Service{}, id).Error
}

func (r *ServiceRepository) GetByBillingID(billingID string, page, limit int) ([]models.Service, int64, error) {
	var services []models.Service
	var total int64

	base := r.db.Model(&models.Service{}).Where("services.billing_id = ?", billingID)
	base.Count(&total)

	err := base.
		Select("services.*, test_panels.name as panel_name, test_categories.`CATEGORY` as category_name").
		Joins("LEFT JOIN test_panels ON test_panels.test_id = services.test_id").
		Joins("LEFT JOIN test_categories ON test_categories.id = test_panels.category").
		Offset((page - 1) * limit).
		Limit(limit).
		Order("services.created_at desc").
		Find(&services).Error

	return services, total, err
}

func (r *ServiceRepository) GetByClientID(clientID string) ([]models.Service, error) {
	var services []models.Service
	err := r.db.Where("patient_id = ?", clientID).
		Order("created_at desc").
		Find(&services).Error
	return services, err
}

type ServiceFilter struct {
	ExcludeRefunds   bool
	StartDate        *time.Time
	EndDate          *time.Time
	IncludePanelName bool
	Status           string
	Query            string
}

func (r *ServiceRepository) GetAll(page, limit int, filter ServiceFilter) ([]models.Service, int64, error) {
	var services []models.Service
	var total int64

	query := r.db.Model(&models.Service{}).
		Select("services.*, test_panels.name as panel_name, test_categories.`CATEGORY` as category_name, TRIM(COALESCE(clients.first_name, '') || ' ' || COALESCE(NULLIF(clients.middle_name, '') || ' ', '') || COALESCE(clients.last_name, '')) as patient_name, COALESCE(test_results.status, 'pending') as result_status").
		Joins("LEFT JOIN test_panels ON services.test_id = test_panels.test_id").
		Joins("LEFT JOIN test_categories ON test_panels.category = test_categories.`ID`").
		Joins("LEFT JOIN clients ON clients.patient_id = services.patient_id").
		Joins("LEFT JOIN test_results ON test_results.serviceid = services.id")

	if filter.ExcludeRefunds {
		query = query.Where("services.refunded = ?", false)
	}

	if filter.StartDate != nil {
		query = query.Where("services.created_at >= ?", filter.StartDate)
	}

	if filter.EndDate != nil {
		query = query.Where("services.created_at < ?", filter.EndDate.AddDate(0, 0, 1))
	}

	if filter.Status != "" && (filter.Status == "pending" || filter.Status == "validated" || filter.Status == "completed") {
		query = query.Where("COALESCE(test_results.status, 'pending') = ?", filter.Status)
	}
	if filter.Query != "" {
		term := "%" + filter.Query + "%"
		query = query.Where("services.patient_id LIKE ? OR services.billing_id LIKE ? OR test_panels.name LIKE ? OR clients.first_name LIKE ? OR clients.last_name LIKE ? OR CAST(services.id AS TEXT) = ?", term, term, term, term, term, filter.Query)
	}

	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	if err := query.
		Order("services.created_at DESC").
		Offset((page - 1) * limit).
		Limit(limit).
		Find(&services).Error; err != nil {
		return nil, 0, err
	}

	return services, total, nil
}

func (r *ServiceRepository) GetPatientServices(patientID string, page, pageSize int) ([]models.Service, int64, error) {
	var services []models.Service
	var total int64

	query := r.db.Model(&models.Service{}).Where("patient_id = ?", patientID)
	query.Count(&total)

	err := query.Offset((page - 1) * pageSize).
		Limit(pageSize).
		Order("created_at desc").
		Find(&services).Error

	return services, total, err
}

func (r *ServiceRepository) GetPatientServicesByDateRange(patientID string, startDate, endDate time.Time) ([]models.Service, error) {
	var services []models.Service
	err := r.db.Where("patient_id = ? AND time BETWEEN ? AND ?", patientID, startDate, endDate).
		Find(&services).Error
	return services, err
}

func (r *ServiceRepository) DB() *gorm.DB {
	return r.db
}
