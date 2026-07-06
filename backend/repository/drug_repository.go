package repository

import (
	"primebasic/models"

	"gorm.io/gorm"
)

type DrugRepository struct {
	db *gorm.DB
}

func NewDrugRepository(db *gorm.DB) *DrugRepository {
	return &DrugRepository{db: db}
}

func (r *DrugRepository) Create(drug *models.Drug) error {
	var lastDrug models.Drug
	if err := r.db.Order("prim_key desc").First(&lastDrug).Error; err != nil && err != gorm.ErrRecordNotFound {
		return err
	}

	drug.DrugID = models.GenerateDrugID(lastDrug.PrimKey)
	return r.db.Create(drug).Error
}

func (r *DrugRepository) Update(drug *models.Drug) error {
	return r.db.Save(drug).Error
}

func (r *DrugRepository) Delete(id uint) error {
	return r.db.Delete(&models.Drug{}, id).Error
}

func (r *DrugRepository) FindByID(id uint) (*models.Drug, error) {
	var drug models.Drug
	err := r.db.First(&drug, id).Error
	return &drug, err
}

func (r *DrugRepository) FindAll() ([]models.Drug, error) {
	var drugs []models.Drug
	err := r.db.Find(&drugs).Error
	return drugs, err
}

func (r *DrugRepository) FindByCategory(categoryID uint) ([]models.Drug, error) {
	var drugs []models.Drug
	err := r.db.Where("category_id = ?", categoryID).Find(&drugs).Error
	return drugs, err
}
