package migrations

import (
	"log"
	"primebasic/models"

	"gorm.io/gorm"
)

// MakePractitionerEmailAndPhoneNullable makes the email and phone columns
// nullable in the practitioners table to allow multiple practitioners
// without email or phone numbers.
func MakePractitionerEmailAndPhoneNullable(db *gorm.DB) error {
	log.Println("[migration] Making email and phone columns nullable in practitioners table...")

	// Migrate the Practitioner model - GORM will auto-detect the *string pointers
	// and update the schema accordingly
	if err := db.AutoMigrate(&models.Practitioner{}); err != nil {
		return err
	}

	return nil
}
