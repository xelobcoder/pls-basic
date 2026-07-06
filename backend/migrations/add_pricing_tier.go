package migrations

import (
	"log"
	"primebasic/models"

	"gorm.io/gorm"
)

// AddPricingTierToBilling adds the pricing_tier column to the billings table
// to track which pricing tier was used for each transaction.
// Supported tiers: normal, corporate, nhis, phis, staff, insurance, partner
func AddPricingTierToBilling(db *gorm.DB) error {
	// Check if column already exists
	if db.Migrator().HasColumn(&models.Billing{}, "pricing_tier") {
		return nil
	}

	log.Println("[migration] Adding pricing_tier column to billings table...")

	// Add the column
	if err := db.Migrator().AddColumn(&models.Billing{}, "pricing_tier"); err != nil {
		return err
	}

	return nil
}
