package repository

import (
	"primebasic/models"
	"strings"
	"time"

	"gorm.io/gorm"
)

type DailyRequestFilter struct {
	StartDate     time.Time
	EndDate       time.Time
	PaymentStatus string
	ResultStatus  string
	FilterType    string
	Query         string
	Sort          string
	Department    string
}

type DailyRequest struct {
	BillingID     string           `json:"billingId"`
	PatientID     string           `json:"patientId"`
	PatientName   string           `json:"patientName"`
	BillingDate   time.Time        `json:"billingDate"`
	TotalPaid     float64          `json:"totalPaid"`
	TotalPayable  float64          `json:"totalPayable"`
	PaymentStatus string           `json:"paymentStatus"`
	Services      []models.Service `json:"services"`
}

func (r *BillingRepository) DailyRequests(page, count int, filter DailyRequestFilter) ([]DailyRequest, int64, error) {
	dept := strings.ToLower(strings.TrimSpace(filter.Department))
	serviceExistsClause := "EXISTS (SELECT 1 FROM services LEFT JOIN test_panels ON test_panels.test_id = services.test_id LEFT JOIN test_categories ON test_categories.ID = test_panels.category WHERE services.billing_id = billings.billing_id AND services.refunded = ? AND COALESCE(test_panels.is_service, 0) = 0"
	switch dept {
	case "lab":
		serviceExistsClause += " AND LOWER(COALESCE(test_categories.CATEGORY, '')) NOT LIKE '%ultrasound%'"
	case "imaging":
		serviceExistsClause += " AND LOWER(COALESCE(test_categories.CATEGORY, '')) LIKE '%ultrasound%'"
	}
	serviceExistsClause += ")"

	query := r.db.Model(&models.Billing{}).
		Joins("LEFT JOIN clients ON clients.patient_id = billings.patient_id").
		Where(serviceExistsClause, false)
	if !filter.StartDate.IsZero() {
		query = query.Where("billings.billing_date >= ?", filter.StartDate)
	}
	if !filter.EndDate.IsZero() {
		query = query.Where("billings.billing_date < ?", filter.EndDate.AddDate(0, 0, 1))
	}
	switch filter.PaymentStatus {
	case "pending":
		query = query.Where("billings.total_paid <= 0 AND billings.total_payable > 0 AND billings.status != ?", models.BillingStatusTerminated)
	case "partial":
		query = query.Where("billings.total_paid > 0 AND billings.total_paid < billings.total_payable AND billings.status != ?", models.BillingStatusTerminated)
	case "paid":
		query = query.Where("billings.total_paid >= billings.total_payable AND billings.status != ?", models.BillingStatusTerminated)
	case "cancelled":
		query = query.Where("billings.status = ?", models.BillingStatusTerminated)
	}
	if filter.ResultStatus != "" && filter.ResultStatus != "all" {
		statusClause := "EXISTS (SELECT 1 FROM services LEFT JOIN test_panels ON test_panels.test_id = services.test_id LEFT JOIN test_categories ON test_categories.ID = test_panels.category LEFT JOIN test_results ON test_results.serviceid = services.id WHERE services.billing_id = billings.billing_id AND services.refunded = ? AND COALESCE(test_panels.is_service, 0) = 0 AND COALESCE(test_results.status, 'pending') = ?"
		switch dept {
		case "lab":
			statusClause += " AND LOWER(COALESCE(test_categories.CATEGORY, '')) NOT LIKE '%ultrasound%'"
		case "imaging":
			statusClause += " AND LOWER(COALESCE(test_categories.CATEGORY, '')) LIKE '%ultrasound%'"
		}
		statusClause += ")"
		query = query.Where(statusClause, false, filter.ResultStatus)
	}
	if filter.Query != "" {
		term := "%" + strings.ToLower(filter.Query) + "%"
		switch filter.FilterType {
		case "patientid":
			query = query.Where("LOWER(billings.patient_id) LIKE ?", term)
		case "billingid":
			query = query.Where("LOWER(billings.billing_id) LIKE ?", term)
		case "testname":
			query = query.Where("EXISTS (SELECT 1 FROM services LEFT JOIN test_panels ON test_panels.test_id = services.test_id WHERE services.billing_id = billings.billing_id AND (LOWER(test_panels.name) LIKE ? OR LOWER(services.test_id) LIKE ?))", term, term)
		case "patientname":
			query = query.Where("LOWER(TRIM(COALESCE(clients.first_name, '') || ' ' || COALESCE(NULLIF(clients.middle_name, '') || ' ', '') || COALESCE(clients.last_name, ''))) LIKE ?", term)
		default:
			query = query.Where("LOWER(billings.patient_id) LIKE ? OR LOWER(billings.billing_id) LIKE ? OR LOWER(clients.first_name || ' ' || clients.last_name) LIKE ?", term, term, term)
		}
	}
	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	order := "billings.billing_date DESC, billings.id DESC"
	if filter.Sort == "oldest" {
		order = "billings.billing_date ASC, billings.id ASC"
	}
	if filter.Sort == "patient" {
		order = "clients.first_name ASC, clients.last_name ASC, billings.id DESC"
	}
	var bills []models.Billing
	err := query.Select("billings.*").Preload("Client").Preload("Services", func(tx *gorm.DB) *gorm.DB {
		q := tx.Select("services.*, test_panels.name as panel_name, test_categories.CATEGORY as category_name, COALESCE(test_results.status, 'pending') as result_status").
			Joins("LEFT JOIN test_panels ON test_panels.test_id = services.test_id").
			Joins("LEFT JOIN test_categories ON test_categories.ID = test_panels.category").
			Joins("LEFT JOIN test_results ON test_results.serviceid = services.id").
			Where("services.refunded = ?", false)
		switch dept {
		case "lab":
			q = q.Where("LOWER(COALESCE(test_categories.CATEGORY, '')) NOT LIKE '%ultrasound%'")
		case "imaging":
			q = q.Where("LOWER(COALESCE(test_categories.CATEGORY, '')) LIKE '%ultrasound%'")
		}
		return q.Order("services.id ASC")
	}).Order(order).Offset((page - 1) * count).Limit(count).Find(&bills).Error
	if err != nil {
		return nil, 0, err
	}
	requests := make([]DailyRequest, 0, len(bills))
	for _, bill := range bills {
		status := "pending"
		if bill.TotalPaid >= bill.TotalPayable {
			status = "paid"
		} else if bill.TotalPaid > 0 {
			status = "partial"
		}
		if bill.Status == models.BillingStatusTerminated {
			status = "cancelled"
		}
		requests = append(requests, DailyRequest{
			BillingID: bill.BillingID, PatientID: bill.PatientID,
			PatientName: strings.Join(strings.Fields(bill.Client.FirstName+" "+bill.Client.MiddleName+" "+bill.Client.LastName), " "),
			BillingDate: bill.BillingDate, TotalPaid: bill.TotalPaid, TotalPayable: bill.TotalPayable,
			PaymentStatus: status, Services: bill.Services,
		})
	}
	return requests, total, nil
}
