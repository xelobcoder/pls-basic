package repository

import (
	"primebasic/models"
	"gorm.io/gorm"
)

type TestRuleCategoryRepository struct {
	db *gorm.DB
}

func NewTestRuleCategoryRepository(db *gorm.DB) *TestRuleCategoryRepository {
	return &TestRuleCategoryRepository{db: db}
}

func (r *TestRuleCategoryRepository) Create(category *models.TestCreationRuleCategory) error {
	return r.db.Create(category).Error
}

func (r *TestRuleCategoryRepository) GetByID(id uint) (*models.TestCreationRuleCategory, error) {
	var category models.TestCreationRuleCategory
	err := r.db.First(&category, id).Error
	return &category, err
}

func (r *TestRuleCategoryRepository) GetByTestID(testID string) ([]models.TestCreationRuleCategory, error) {
	var categories []models.TestCreationRuleCategory
	err := r.db.Where("testid = ?", testID).Find(&categories).Error
	return categories, err
}

func (r *TestRuleCategoryRepository) Update(category *models.TestCreationRuleCategory) error {
	return r.db.Save(category).Error
}

func (r *TestRuleCategoryRepository) Delete(id uint) error {
	return r.db.Delete(&models.TestCreationRuleCategory{}, id).Error
}

func (r *TestRuleCategoryRepository) List() ([]models.TestCreationRuleCategory, error) {
	var categories []models.TestCreationRuleCategory
	err := r.db.Find(&categories).Error
	return categories, err
}