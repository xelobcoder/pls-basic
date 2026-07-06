package seeds

import (
	"time"
	"primebasic/models"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

const (
	DefaultAdminUsername = "admin"
	DefaultAdminPassword = "admin123"
	DefaultAdminMobile   = "0000000000"
)

func SeedAdminRole(db *gorm.DB) error {
	var existing models.Role
	err := db.Where("username = ?", DefaultAdminUsername).First(&existing).Error
	if err == nil {
		return nil
	}
	if err != gorm.ErrRecordNotFound {
		return err
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(DefaultAdminPassword), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	adminRole := models.Role{
		Username:    DefaultAdminUsername,
		Role:        models.Admin,
		Password:    string(hashedPassword),
		DateCreated: time.Now(),
		Mobile:      DefaultAdminMobile,
		Status:      models.Activated,
	}

	return db.Create(&adminRole).Error
}
