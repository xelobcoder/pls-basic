package repository

import (
	"primebasic/models"
	"gorm.io/gorm"
)

type TestAscensionRepository struct {
	db *gorm.DB
}

func NewTestAscensionRepository(db *gorm.DB) *TestAscensionRepository {
	return &TestAscensionRepository{db: db}
}

func (r *TestAscensionRepository) Create(test *models.TestAscension) error {
	return r.db.Create(test).Error
}

func (r *TestAscensionRepository) GetByID(id uint) (*models.TestAscension, error) {
	var test models.TestAscension
	err := r.db.Preload("SampleCollector").
		Preload("ResultEntered").
		Preload("ResultValidator").
		First(&test, id).Error
	return &test, err
}

func (r *TestAscensionRepository) List() ([]models.TestAscension, error) {
	var tests []models.TestAscension
	err := r.db.Preload("SampleCollector").
		Preload("ResultEntered").
		Preload("ResultValidator").
		Find(&tests).Error
	return tests, err
}

func (r *TestAscensionRepository) GetByTestID(testID string) (*models.TestAscension, error) {
	var test models.TestAscension
	err := r.db.Preload("SampleCollector").
		Preload("ResultEntered").
		Preload("ResultValidator").
		Where("testid = ?", testID).First(&test).Error
	return &test, err
}

func (r *TestAscensionRepository) GetByStatus(status models.TestStatus) ([]models.TestAscension, error) {
	var tests []models.TestAscension
	err := r.db.Preload("SampleCollector").
		Preload("ResultEntered").
		Preload("ResultValidator").
		Where("status = ?", status).Find(&tests).Error
	return tests, err
}

func (r *TestAscensionRepository) GetByMonthYear(month, year int) ([]models.TestAscension, error) {
	var tests []models.TestAscension
	err := r.db.Where("month = ? AND year = ?", month, year).Find(&tests).Error
	return tests, err
}

func (r *TestAscensionRepository) GetByServiceID(serviceID uint) ([]models.TestAscension, error) {
	var tests []models.TestAscension
	err := r.db.Preload("SampleCollector").
		Preload("ResultEntered").
		Preload("ResultValidator").
		Where("serviceid = ?", serviceID).
		Find(&tests).Error
	return tests, err
}

func (r *TestAscensionRepository) GetByBillingID(billingID uint) ([]models.TestAscension, error) {
	var tests []models.TestAscension
	err := r.db.Preload("SampleCollector").
		Preload("ResultEntered").
		Preload("ResultValidator").
		Where("billingid = ?", billingID).
		Find(&tests).Error
	return tests, err
}

func (r *TestAscensionRepository) Update(test *models.TestAscension) error {
	return r.db.Save(test).Error
}

func (r *TestAscensionRepository) Delete(id uint) error {
	return r.db.Delete(&models.TestAscension{}, id).Error
}
