package repository

import (
	"primebasic/models"
	"gorm.io/gorm"
)

type TestRuleRepository struct {
	db *gorm.DB
}

func NewTestRuleRepository(db *gorm.DB) *TestRuleRepository {
	return &TestRuleRepository{db: db}
}

func (r *TestRuleRepository) Create(rule *models.TestCreationRule) error {
	return r.db.Create(rule).Error
}

func (r *TestRuleRepository) GetByID(id uint) (*models.TestCreationRule, error) {
	var rule models.TestCreationRule
	err := r.db.First(&rule, id).Error
	return &rule, err
}

func (r *TestRuleRepository) GetByTestID(testID string) ([]models.TestCreationRule, error) {
	var rules []models.TestCreationRule
	err := r.db.Where("testid = ?", testID).Order("ordering").Find(&rules).Error
	return rules, err
}

func (r *TestRuleRepository) Update(rule *models.TestCreationRule) error {
	return r.db.Save(rule).Error
}

func (r *TestRuleRepository) Delete(id uint) error {
	return r.db.Delete(&models.TestCreationRule{}, id).Error
}

func (r *TestRuleRepository) List() ([]models.TestCreationRule, error) {
	var rules []models.TestCreationRule
	err := r.db.Find(&rules).Error
	return rules, err
}

func (r *TestRuleRepository) BulkUpdate(testID string, rules []models.TestCreationRule) error {
    return r.db.Transaction(func(tx *gorm.DB) error {
        if err := tx.Where("testid = ?", testID).Delete(&models.TestCreationRule{}).Error; err != nil {
            return err
        }
        if err := tx.Create(&rules).Error; err != nil {
            return err
        }
        return nil
    })
}