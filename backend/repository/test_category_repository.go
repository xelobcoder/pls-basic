package repository

import (
	"primebasic/models"
	"gorm.io/gorm"
)

type TestCategoryRepository struct {
	db *gorm.DB
}

func NewTestCategoryRepository(db *gorm.DB) *TestCategoryRepository {
	return &TestCategoryRepository{db: db}
}

func (r *TestCategoryRepository) Create(category *models.TestCategory) error {
	return r.db.Create(category).Error
}

func (r *TestCategoryRepository) GetByID(id uint) (*models.TestCategory, error) {
	var category models.TestCategory
	err := r.db.First(&category, id).Error
	return &category, err
}

func (r *TestCategoryRepository) List() ([]models.TestCategory, error) {
	var categories []models.TestCategory
	err := r.db.Find(&categories).Error
	return categories, err
}

func (r *TestCategoryRepository) Update(category *models.TestCategory) error {
	return r.db.Save(category).Error
}

func (r *TestCategoryRepository) Delete(id uint) error {
	return r.db.Delete(&models.TestCategory{}, id).Error
}

func (r *TestCategoryRepository) GetByName(category string) (*models.TestCategory, error) {
	var testCategory models.TestCategory
	err := r.db.Where("CATEGORY = ?", category).First(&testCategory).Error
	return &testCategory, err
}

func (r *TestCategoryRepository) InitializeDefaultCategories() error {
    // Drop existing table and recreate
    if err := r.db.Migrator().DropTable(&models.TestCategory{}); err != nil {
        return err
    }
    
    // Auto migrate to create table with new schema
    if err := r.db.AutoMigrate(&models.TestCategory{}); err != nil {
        return err
    }

    // Insert default categories
    return r.db.Create(models.GetDefaultCategories()).Error
}