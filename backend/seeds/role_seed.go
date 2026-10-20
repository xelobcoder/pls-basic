package seeds

import (
	"fmt"
	"primebasic/models"

	"gorm.io/gorm"
)

func SeedAdminRole(db *gorm.DB) error {
	var count int64
	if err := db.Model(&models.Role{}).Where("role = ?", models.Admin).Count(&count).Error; err != nil {
		return err
	}
	if count == 0 {
		return fmt.Errorf("create the initial administrator through the secure first-run setup screen")
	}
	return nil
}
