package seeds

import "gorm.io/gorm"

func RunAllSeeds(db *gorm.DB) error {
	if err := SeedPaymentModes(db); err != nil {
		return err
	}

	if err := SeedAdminRole(db); err != nil {
		return err
	}

	return nil
}
