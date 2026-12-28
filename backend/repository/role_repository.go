package repository

import (
	"fmt"
	"primebasic/models"

	"golang.org/x/crypto/bcrypt"

	"gorm.io/gorm"
)

type RoleRepository struct {
	db *gorm.DB
}

func (r *RoleRepository) DB() *gorm.DB { return r.db }

func NewRoleRepository(db *gorm.DB) *RoleRepository {
	return &RoleRepository{db: db}
}

func (r *RoleRepository) FindByUsername(username string) (*models.Role, error) {
	var role models.Role
	err := r.db.Where("username = ?", username).First(&role).Error
	return &role, err
}

func (r *RoleRepository) FindByID(id uint) (*models.Role, error) {
	var role models.Role
	err := r.db.First(&role, id).Error
	return &role, err
}

func (r *RoleRepository) Create(role *models.Role) error {
	if len(role.Password) < 12 || len(role.Password) > 72 {
		return fmt.Errorf("password must contain 12-72 bytes")
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(role.Password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	role.Password = string(hash)
	return r.db.Create(role).Error
}

func (r *RoleRepository) GetByID(id uint) (*models.Role, error) {
	var role models.Role
	err := r.db.First(&role, id).Error
	return &role, err
}

func (r *RoleRepository) GetByUsername(username string) (*models.Role, error) {
	var role models.Role
	err := r.db.Where("username = ?", username).First(&role).Error
	return &role, err
}

func (r *RoleRepository) Update(role *models.Role) error {
	existing, err := r.FindByID(role.EmployeeID)
	if err != nil {
		return err
	}
	if role.Password == "" {
		role.Password = existing.Password
	} else {
		if len(role.Password) < 12 || len(role.Password) > 72 {
			return fmt.Errorf("password must contain 12-72 bytes")
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(role.Password), bcrypt.DefaultCost)
		if err != nil {
			return err
		}
		role.Password = string(hash)
	}
	existing.Username = role.Username
	existing.Role = role.Role
	existing.Password = role.Password
	existing.Mobile = role.Mobile
	if role.Email != nil {
		existing.Email = role.Email
	}
	if err := r.db.Save(existing).Error; err != nil {
		return err
	}
	*role = *existing
	return nil
}

func (r *RoleRepository) DeactivateUser(employeeID uint) error {
	return r.db.Model(&models.Role{}).
		Where("employeeid = ?", employeeID).
		Update("action_status", models.Deactivated).Error
}

func (r *RoleRepository) ActivateUser(employeeID uint) error {
	return r.db.Model(&models.Role{}).
		Where("employeeid = ?", employeeID).
		Update("action_status", models.Activated).Error
}

func (r *RoleRepository) GetActiveUsers() ([]models.Role, error) {
	var roles []models.Role
	err := r.db.Where("action_status = ?", models.Activated).Find(&roles).Error
	return roles, err
}

func (r *RoleRepository) GetUserByID(employeeID uint) (*models.Role, error) {
	var role models.Role
	err := r.db.Where("employeeid = ? AND action_status = ?", employeeID, models.Activated).First(&role).Error
	return &role, err
}

func (r *RoleRepository) List() ([]models.Role, error) {
	var roles []models.Role
	err := r.db.Find(&roles).Error
	return roles, err
}
