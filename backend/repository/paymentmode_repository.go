package repository

import (
	"fmt"
	"primebasic/models"
	"primebasic/types"
	"strconv"
	"time"

	"gorm.io/gorm"
)

type PaymentModeRepository struct {
	db *gorm.DB
}

func NewPaymentModeRepository(db *gorm.DB) *PaymentModeRepository {
	return &PaymentModeRepository{db: db}
}

func (r *PaymentModeRepository) Create(paymentMode *models.PaymentMode) error {
	return r.db.Create(paymentMode).Error
}

func (r *PaymentModeRepository) GetByID(id uint) (*models.PaymentMode, error) {
	var paymentMode models.PaymentMode
	err := r.db.First(&paymentMode, id).Error
	return &paymentMode, err
}

func (r *PaymentModeRepository) List() ([]models.PaymentMode, error) {
	var paymentModes []models.PaymentMode
	err := r.db.Find(&paymentModes).Error
	return paymentModes, err
}

func (r *PaymentModeRepository) Update(paymentMode *models.PaymentMode) error {
	return r.db.Save(paymentMode).Error
}

func (r *PaymentModeRepository) Delete(id uint) error {
	return r.db.Delete(&models.PaymentMode{}, id).Error
}

func (r *PaymentModeRepository) GetByName(name string) (*models.PaymentMode, error) {
	var paymentMode models.PaymentMode
	err := r.db.Where("name = ?", name).First(&paymentMode).Error
	return &paymentMode, err
}

func (r *PaymentModeRepository) CheckAdminRole(employeeID uint) error {
    var role models.Role
    if err := r.db.Where("employeeid = ? AND LOWER(role) = LOWER(?) AND action_status = ?",
        employeeID, models.Admin, models.Activated).First(&role).Error; err != nil {
        return fmt.Errorf("unauthorized: only active admin users can process refunds")
    }
    return nil
}

func (r *PaymentModeRepository) ProcessRefundTransaction(billingID string, refunds []types.RefundItem, comment string) error {
    return r.db.Transaction(func(tx *gorm.DB) error {
        if billingID == "" {
            return fmt.Errorf("billing ID cannot be empty")
        }
        
        for _, refund := range refunds {
            if err := r.CheckAdminRole(refund.RefundedBy); err != nil {
                return err
            }
        }

        var billing models.Billing

        if err := tx.Where("billing_id = ?", billingID).First(&billing).Error; err != nil {
            if err == gorm.ErrRecordNotFound {
                return fmt.Errorf("billing with ID %s not found", billingID)
            }
            return fmt.Errorf("error fetching billing: %v", err)
        }

        for _, refund := range refunds {
            paymentModeStr, ok := refund.PaymentMode.(string)
            if !ok {
                return fmt.Errorf("invalid payment mode type: %T", refund.PaymentMode)
            }

            paymentModeID, err := strconv.ParseUint(paymentModeStr, 10, 32)

            if err != nil {
                return err
            }

            paymentHistory := models.PaymentHistory{
                BillingID:       billingID,
                TransactionType: "DEBIT",
                PaymentModeID:   uint(paymentModeID),
                Amount:          refund.Amount,
                TransactionCode: fmt.Sprintf("REF-%d", time.Now().Unix()),
                CreatedBy:       refund.RefundedBy,
                CreatedAt:       time.Now(),
            }

            if err := tx.Create(&paymentHistory).Error; err != nil {
                return err
            }

            var service models.Service
            if err := tx.First(&service, refund.ServiceID).Error; err != nil {
                return fmt.Errorf("service not found: %v", err)
            }
            if err := tx.Model(&models.Service{}).
                Where("id = ?", refund.ServiceID).
                Updates(map[string]interface{}{
                    "refund_amount": gorm.Expr("COALESCE(refund_amount, 0) + ?", refund.Amount),
                    "refunded":      true,
                }).Error; err != nil {
                return err
            }
        }

        if err := tx.Model(&models.Billing{}).
            Where("billing_id = ?", billingID).
            Updates(map[string]interface{}{
                "refund_comment": comment,
                "status":         models.BillingStatusTerminated,
            }).Error; err != nil {
            return err
        }

        return nil
    })
}
