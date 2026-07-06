package seeds

import (
	"gorm.io/gorm"
	"primebasic/models"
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
	paymentModes := GetDefaultPaymentModes()
	
	for _, mode := range paymentModes {
		var existing models.PaymentMode
		err := db.Where("name = ?", mode.Name).First(&existing).Error
		if err == gorm.ErrRecordNotFound {
			if err := db.Create(&mode).Error; err != nil {
				return err
			}
		}
	}
	
	return nil
}