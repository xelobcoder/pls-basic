package models

import (
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"
)

const (
	BillingStatusInitiated  uint = 1
	BillingStatusCompleted  uint = 2
	BillingStatusTerminated uint = 3
)

type Billing struct {
	ID             uint          `json:"id" gorm:"primaryKey"`
	BillingID      string        `json:"billingId" gorm:"uniqueIndex;size:50;not null"`
	PatientID      string        `json:"patientId" gorm:"index;not null;type:varchar(255)"`
	TotalPaid      float64       `json:"totalPaid" gorm:"type:decimal(10,2);default:0.00"`
	TotalPayable   float64       `json:"totalPayable" gorm:"type:decimal(10,2);not null"`
	TotalDiscount  float64       `json:"totalDiscount" gorm:"type:decimal(10,2);default:0.00"`
	TotalRefunded  float64       `json:"totalRefunded" gorm:"type:decimal(10,2);default:0.00"`
	RefundComment  string        `json:"refundComment" gorm:"type:text;default:null"`
	BillingDate    time.Time     `json:"billingDate" gorm:"not null"`
	Status         uint          `json:"status" gorm:"type:smallint;default:1"`
	PricingTier    string        `json:"pricingTier" gorm:"type:varchar(50);default:'normal'"`
	CreatedAt      time.Time     `json:"createdAt"`
	UpdatedAt      time.Time     `json:"updatedAt"`
	PaymentModes   string        `json:"paymentModes" gorm:"type:varchar(100);default:'1'"`
	PaymentDetails []PaymentMode `json:"paymentDetails" gorm:"-"`
	UpdatedBy      uint          `json:"updatedBy" gorm:"not null;default:1"`
	Client         Client        `json:"client" gorm:"belongsTo:Client;foreignKey:PatientID;references:PatientID;constraint:OnDelete:CASCADE,OnUpdate:CASCADE"`
	Services       []Service     `json:"services" gorm:"foreignKey:BillingID;references:BillingID"`
}

func (b *Billing) BeforeCreate(tx *gorm.DB) error {
	var lastBilling Billing
	if err := tx.Order("id desc").First(&lastBilling).Error; err != nil && err != gorm.ErrRecordNotFound {
		return err
	}

	billingNumber := 1000
	if lastBilling.ID > 0 {
		billingNumber = int(lastBilling.ID) + 1
	}

	year := time.Now().Year()
	b.BillingID = fmt.Sprintf("PLS-BO-%d-%d", billingNumber, year)
	return nil
}

func (b *Billing) LoadTotals(tx *gorm.DB) error {
	var serviceTotals struct {
		TotalPayable  float64
		TotalRefunded float64
	}

	if err := tx.Model(&Service{}).
		Where("billing_id = ?", b.BillingID).
		Select("COALESCE(SUM(price), 0) as total_payable, COALESCE(SUM(refund_amount), 0) as total_refunded").
		Scan(&serviceTotals).Error; err != nil {
		return err
	}

	var paymentTotal struct {
		TotalPaid float64
	}

	if err := tx.Model(&PaymentHistory{}).
		Where("billing_id = ?", b.BillingID).
		Select("COALESCE(SUM(CASE WHEN transaction_type = 'CREDIT' THEN amount ELSE -amount END), 0) as total_paid").
		Scan(&paymentTotal).Error; err != nil {
		return err
	}

	b.TotalPayable = serviceTotals.TotalPayable - b.TotalDiscount
	b.TotalPaid = paymentTotal.TotalPaid
	b.TotalRefunded = serviceTotals.TotalRefunded
	return nil
}

// ReconcileBillingTotals repairs cached billing totals from authoritative services & payment_histories rows.
func ReconcileBillingTotals(db *gorm.DB) error {
	var billings []Billing
	if err := db.Find(&billings).Error; err != nil {
		return err
	}
	for i := range billings {
		b := &billings[i]
		if err := b.LoadTotals(db); err != nil {
			continue
		}
		if b.TotalPayable < 0 {
			b.TotalPayable = 0
		}
		updates := map[string]interface{}{
			"total_payable":  b.TotalPayable,
			"total_paid":     b.TotalPaid,
			"total_refunded": b.TotalRefunded,
		}
		if b.Status != BillingStatusTerminated {
			if b.TotalPayable <= 0 || b.TotalPaid >= b.TotalPayable-0.005 {
				updates["status"] = BillingStatusCompleted
			} else {
				updates["status"] = BillingStatusInitiated
			}
		}
		_ = db.Model(&Billing{}).Where("id = ?", b.ID).Updates(updates).Error
	}
	InvalidateAnalyticsCache()
	return nil
}

func (b *Billing) LoadPaymentModes(tx *gorm.DB) error {
	if b.PaymentModes == "" {
		return nil
	}
	var paymentModes []PaymentMode
	if err := tx.Where("id IN (?)", strings.Split(b.PaymentModes, ",")).
		Find(&paymentModes).Error; err != nil {
		return err
	}
	b.PaymentDetails = paymentModes
	return nil
}

func (Billing) TableName() string {
	return "billings"
}

func (b *Billing) AfterUpdate(tx *gorm.DB) error {
	var original Billing
	if err := tx.Model(b).First(&original).Error; err != nil {
		return err
	}

	oldValue, _ := json.Marshal(original)
	newValue, _ := json.Marshal(b)

	audit := BillingAudit{
		BillingID:   b.BillingID,
		Action:      "UPDATE",
		OldValue:    string(oldValue),
		NewValue:    string(newValue),
		ChangedAt:   time.Now(),
		ChangedBy:   b.UpdatedBy,
		Description: "Billing record updated",
	}

	return tx.Create(&audit).Error
}

func (b *Billing) AfterSave(tx *gorm.DB) error {
	return tx.Transaction(func(tx *gorm.DB) error {
		if err := b.AfterUpdate(tx); err != nil {
			return err
		}
		return updateBillingSummary(tx, b.BillingDate)
	})
}

func (b *Billing) existingAfterDelete(tx *gorm.DB) error {
	deletedValue, _ := json.Marshal(b)
	audit := BillingAudit{
		BillingID:   b.BillingID,
		Action:      "DELETE",
		OldValue:    string(deletedValue),
		NewValue:    "",
		ChangedAt:   time.Now(),
		ChangedBy:   b.UpdatedBy,
		Description: "Billing record deleted",
	}
	if err := tx.Create(&audit).Error; err != nil {
		return err
	}

	if err := tx.Where("billing_id = ?", b.BillingID).Delete(&TestResult{}).Error; err != nil {
		return err
	}
	if err := tx.Where("billing_id = ?", b.BillingID).Delete(&Service{}).Error; err != nil {
		return err
	}
	if err := tx.Where("billing_id = ?", b.BillingID).Delete(&TestAscension{}).Error; err != nil {
		return err
	}
	return nil
}

func (b *Billing) AfterDelete(tx *gorm.DB) error {
	return tx.Transaction(func(tx *gorm.DB) error {
		if err := b.existingAfterDelete(tx); err != nil {
			return err
		}
		return updateBillingSummary(tx, b.BillingDate)
	})
}

func updateBillingSummary(tx *gorm.DB, date time.Time) error {
	err := tx.Exec(`
        INSERT INTO billing_daily_summary (date, total_revenue, total_refunds, total_discounts, transaction_count)
        SELECT 
            DATE(?),
            COALESCE(SUM(total_payable), 0),
            COALESCE(SUM(total_refunded), 0),
            COALESCE(SUM(total_discount), 0),
            COUNT(*)
        FROM billings 
        WHERE DATE(billing_date) = DATE(?)
		ON CONFLICT(date) DO UPDATE SET
			total_revenue = excluded.total_revenue,
			total_refunds = excluded.total_refunds,
			total_discounts = excluded.total_discounts,
			transaction_count = excluded.transaction_count
    `, date, date).Error
	if err == nil {
		InvalidateAnalyticsCache()
	}
	return err
}
