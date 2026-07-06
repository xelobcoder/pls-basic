package repository

import (
	"primebasic/models"
	"strings"

	"gorm.io/gorm"
)

type OrganizationRepository struct {
	db *gorm.DB
}

func NewOrganizationRepository(db *gorm.DB) *OrganizationRepository {
	return &OrganizationRepository{db: db}
}

func (r *OrganizationRepository) Create(org *models.Organization) error {
	return r.db.Create(org).Error
}

func (r *OrganizationRepository) GetByID(id uint) (*models.Organization, error) {
	var org models.Organization
	err := r.db.First(&org, id).Error
	return &org, err
}

func (r *OrganizationRepository) GetByCode(code string) (*models.Organization, error) {
	var org models.Organization
	err := r.db.Where("code = ?", code).First(&org).Error
	return &org, err
}

func (r *OrganizationRepository) GetByName(name string) (*models.Organization, error) {
	var org models.Organization
	err := r.db.Where("name = ?", name).First(&org).Error
	return &org, err
}

func (r *OrganizationRepository) List(page, pageSize int, q string) ([]models.Organization, int64, error) {
	var orgs []models.Organization
	var total int64

	query := r.db.Model(&models.Organization{})
	if q != "" {
		searchTerm := "%" + strings.ToLower(q) + "%"
		query = query.Where(
			"LOWER(name) LIKE ? OR LOWER(code) LIKE ? OR LOWER(type) LIKE ? OR LOWER(contact_person) LIKE ? OR LOWER(phone) LIKE ? OR LOWER(email) LIKE ? OR LOWER(address) LIKE ? OR LOWER(status) LIKE ?",
			searchTerm,
			searchTerm,
			searchTerm,
			searchTerm,
			searchTerm,
			searchTerm,
			searchTerm,
			searchTerm,
		)
	}
	query.Count(&total)

	err := query.Order("name ASC").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Find(&orgs).Error

	return orgs, total, err
}

func (r *OrganizationRepository) Update(org *models.Organization) error {
	return r.db.Save(org).Error
}

func (r *OrganizationRepository) Delete(id uint) error {
	return r.db.Delete(&models.Organization{}, id).Error
}

func (r *OrganizationRepository) GetByType(orgType string) ([]models.Organization, error) {
	var orgs []models.Organization
	err := r.db.Where("type = ?", orgType).Find(&orgs).Error
	return orgs, err
}
