package repository

import (
	"errors"
	"fmt"
	"primebasic/models"
	"strings"
	"time"

	"gorm.io/gorm"
)

type PatientRepository struct {
	db *gorm.DB
}

func NewPatientRepository(db *gorm.DB) *PatientRepository {
	return &PatientRepository{db: db}
}

func (r *PatientRepository) Create(patient *models.Client) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		var lastPatient models.Client
		if err := tx.Order("id desc").First(&lastPatient).Error; err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		patient.PatientID = models.GeneratePatientID(lastPatient.ID)
		return tx.Create(patient).Error
	})
}

func (r *PatientRepository) GetByID(id uint) (*models.Client, error) {
	var patient models.Client
	if err := r.db.First(&patient, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, errors.New("patient not found")
		}
		return nil, err
	}
	return &patient, nil
}

func (r *PatientRepository) GetByPatientID(patientID string) (*models.Client, error) {
	var patient models.Client
	if err := r.db.Where("patient_id = ?", patientID).First(&patient).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, errors.New("patient not found")
		}
		return nil, err
	}
	return &patient, nil
}

func (r *PatientRepository) GetAll(page, limit int, filter string) ([]models.Client, int64, error) {
	var clients []models.Client
	var total int64

	query := r.db.Model(&models.Client{})

	if filter != "" {
		query = query.Where(
			"LOWER(first_name) LIKE ? OR LOWER(last_name) LIKE ? OR LOWER(middle_name) LIKE ? OR LOWER(patient_id) LIKE ? OR mobile LIKE ?",
			"%"+strings.ToLower(filter)+"%",
			"%"+strings.ToLower(filter)+"%",
			"%"+strings.ToLower(filter)+"%",
			"%"+strings.ToLower(filter)+"%",
			"%"+filter+"%",
		)
	}

	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * limit
	if err := query.Select("id, patient_id, first_name, last_name, middle_name, gender, mobile").
		Offset(offset).
		Limit(limit).
		Order("id DESC").
		Find(&clients).Error; err != nil {
		return nil, 0, err
	}

	return clients, total, nil
}

func (r *PatientRepository) Search(criteria map[string]interface{}) ([]models.Client, error) {
	var patients []models.Client
	query := r.db.Model(&models.Client{})

	for field, value := range criteria {
		if str, ok := value.(string); ok && str != "" {
			query = query.Where(field+" LIKE ?", "%"+str+"%")
		} else if value != nil {
			query = query.Where(field+" = ?", value)
		}
	}

	if err := query.Find(&patients).Error; err != nil {
		return nil, err
	}
	return patients, nil
}

func (r *PatientRepository) Update(patient *models.Client) error {
	if err := r.db.Save(patient).Error; err != nil {
		return fmt.Errorf("failed to update patient: %v", err)
	}
	return nil
}

func (r *PatientRepository) CountRegisteredToday() (int64, error) {
	var count int64
	now := time.Now().UTC()
	startOfDay := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	if err := r.db.Model(&models.Client{}).Where("created_at >= ?", startOfDay).Count(&count).Error; err != nil {
		return 0, err
	}
	return count, nil
}

func (r *PatientRepository) Delete(id uint) error {
	if err := r.db.Delete(&models.Client{}, id).Error; err != nil {
		return fmt.Errorf("failed to delete patient: %v", err)
	}
	return nil
}

func (r *PatientRepository) GetByMobile(mobile string) (*models.Client, error) {
	var patient models.Client
	if err := r.db.Where("mobile = ?", mobile).First(&patient).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, errors.New("patient not found")
		}
		return nil, err
	}
	return &patient, nil
}

func (r *PatientRepository) GetByEmail(email string) (*models.Client, error) {
	var client models.Client
	result := r.db.Where("email = ?", email).First(&client)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, result.Error
	}
	return &client, nil
}
