package repository

import (
	"primebasic/models"
	"strings"

	"gorm.io/gorm"
)

type PractitionerRepository struct {
	db *gorm.DB
}

func NewPractitionerRepository(db *gorm.DB) *PractitionerRepository {
	return &PractitionerRepository{db: db}
}

func (r *PractitionerRepository) Create(practitioner *models.Practitioner) error {
	return r.db.Create(practitioner).Error
}

func (r *PractitionerRepository) GetByID(id uint) (*models.Practitioner, error) {
	var practitioner models.Practitioner
	err := r.db.First(&practitioner, id).Error
	return &practitioner, err
}

// Add this type at the top of the file
type PractitionerWithOrg struct {
	models.Practitioner
	OrganizationName string `json:"organizationName"`
}

func (r *PractitionerRepository) List(page, pageSize int, q string) ([]models.Practitioner, int64, error) {
	var practitioners []models.Practitioner
	var practitionersWithOrg []PractitionerWithOrg
	var total int64

	query := r.db.Model(&models.Practitioner{}).
		Select("practitioners.*, organizations.name as organization_name").
		Joins("LEFT JOIN organizations ON practitioners.organizationid = organizations.id")

	if q != "" {
		searchTerm := "%" + strings.ToLower(q) + "%"
		query = query.Where(
			"LOWER(practitioners.code) LIKE ? OR LOWER(practitioners.first_name) LIKE ? OR LOWER(practitioners.last_name) LIKE ? OR LOWER(practitioners.title) LIKE ? OR LOWER(practitioners.occupation) LIKE ? OR LOWER(practitioners.phone) LIKE ? OR LOWER(practitioners.email) LIKE ? OR LOWER(practitioners.status) LIKE ? OR LOWER(organizations.name) LIKE ?",
			searchTerm,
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

	err := query.
		Order("practitioners.id DESC").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Find(&practitionersWithOrg).Error

	for _, p := range practitionersWithOrg {
		p.Practitioner.OrganizationName = p.OrganizationName
		practitioners = append(practitioners, p.Practitioner)
	}

	return practitioners, total, err
}

func (r *PractitionerRepository) Update(practitioner *models.Practitioner) error {
	return r.db.Save(practitioner).Error
}

func (r *PractitionerRepository) Delete(id uint) error {
	return r.db.Delete(&models.Practitioner{}, id).Error
}

func (r *PractitionerRepository) GetByOrganization(orgID uint) ([]models.Practitioner, error) {
	var practitioners []models.Practitioner
	err := r.db.Where("organizationid = ?", orgID).Find(&practitioners).Error
	return practitioners, err
}

func (r *PractitionerRepository) GetByOccupation(occupation string) ([]models.Practitioner, error) {
	var practitioners []models.Practitioner
	err := r.db.Where("occupation = ?", occupation).Find(&practitioners).Error
	return practitioners, err
}

func (r *PractitionerRepository) SearchByName(name string) ([]models.Practitioner, error) {
	var practitioners []models.Practitioner
	err := r.db.Where("firstname LIKE ? OR lastname LIKE ?", "%"+name+"%", "%"+name+"%").
		Find(&practitioners).Error
	return practitioners, err
}
