package repository

import (
	"primebasic/models"

	"gorm.io/gorm"
)

type DrugCategoryRepository struct {
	db *gorm.DB
}

func NewDrugCategoryRepository(db *gorm.DB) *DrugCategoryRepository {
	return &DrugCategoryRepository{db: db}
}

func (r *DrugCategoryRepository) Create(category *models.DrugCategory) error {
	var lastCategory models.DrugCategory
	if err := r.db.Order("id desc").First(&lastCategory).Error; err != nil && err != gorm.ErrRecordNotFound {
		return err
	}

	category.CategoryID = models.GenerateCategoryID(lastCategory.ID)
	return r.db.Create(category).Error
}

func (r *DrugCategoryRepository) Update(category *models.DrugCategory) error {
	return r.db.Save(category).Error
}

func (r *DrugCategoryRepository) Delete(id uint) error {
	return r.db.Delete(&models.DrugCategory{}, id).Error
}

func (r *DrugCategoryRepository) FindByID(id uint) (*models.DrugCategory, error) {
	var category models.DrugCategory
	err := r.db.First(&category, id).Error
	return &category, err
}

func (r *DrugCategoryRepository) FindAll() ([]models.DrugCategory, error) {
	var categories []models.DrugCategory
	err := r.db.Find(&categories).Error
	return categories, err
}
