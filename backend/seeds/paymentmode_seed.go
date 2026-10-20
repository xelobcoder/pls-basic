package seeds

import (
	"primebasic/models"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	PaymentModeCash         = "Cash"
	PaymentModeMobileMoney  = "Mobile Money"
	PaymentModeCard         = "Card"
	PaymentModeBankTransfer = "Bank Transfer"
	PaymentModeInsurance    = "Insurance"
	PaymentModeCheque       = "Cheque"
)

func GetDefaultPaymentModes() []models.PaymentMode {
	return []models.PaymentMode{
		{Name: PaymentModeCash, Description: "Cash payment at point of service", IsActive: true},
		{Name: PaymentModeMobileMoney, Description: "Mobile money transfer payment", IsActive: true},
		{Name: PaymentModeCard, Description: "Debit/Credit card payment", IsActive: true},
		{Name: PaymentModeBankTransfer, Description: "Bank transfer payment", IsActive: true},
		{Name: PaymentModeInsurance, Description: "Insurance coverage payment", IsActive: true},
		{Name: PaymentModeCheque, Description: "Cheque payment", IsActive: true},
	}
}

func SeedPaymentModes(db *gorm.DB) error {
	return db.Transaction(func(tx *gorm.DB) error {
		for _, mode := range GetDefaultPaymentModes() {
			if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&mode).Error; err != nil {
				return err
			}
		}
		return nil
	})
}
