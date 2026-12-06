package handlers

import (
	"encoding/json"
	"net/http/httptest"
	"path/filepath"
	"primebasic/config"
	"primebasic/middleware"
	"primebasic/models"
	"primebasic/utils"
	"testing"
	"time"

	"github.com/gofiber/fiber/v2"
)

func TestLaboratoryOverviewAnalytics(t *testing.T) {
	db, err := config.OpenSQLite(filepath.Join(t.TempDir(), "analytics.sqlite"))
	if err != nil {
		t.Fatal(err)
	}
	connection, _ := db.DB()
	defer connection.Close()
	if err := config.MigrateSQLite(db); err != nil {
		t.Fatal(err)
	}
	if err := utils.InitializeSigningKey(db); err != nil {
		t.Fatal(err)
	}

	admin := models.Role{Username: "analytics-admin", Role: models.Admin, Password: "synthetic-test-hash", Status: models.Activated}
	if err := db.Create(&admin).Error; err != nil {
		t.Fatal(err)
	}
	category := models.TestCategory{Category: "Haematology", Description: "Blood counts"}
	if err := db.Create(&category).Error; err != nil {
		t.Fatal(err)
	}
	panel := models.TestPanel{TestID: "50001", Name: "Full Blood Count", Category: category.ID, Price: 120}
	if err := db.Create(&panel).Error; err != nil {
		t.Fatal(err)
	}
	org := models.Organization{Name: "Korle Bu Clinic", Code: "KB-01", Type: models.Clinic, Phone: "0200000001"}
	if err := db.Create(&org).Error; err != nil {
		t.Fatal(err)
	}
	prac := models.Practitioner{OrganizationID: org.ID, Code: "DR-01", Title: models.Dr, FirstName: "Kwame", LastName: "Mensah"}
	if err := db.Create(&prac).Error; err != nil {
		t.Fatal(err)
	}
	patient := models.Client{PatientID: "PLS-AN-001", FirstName: "Ama", LastName: "Boateng", Gender: "female", Age: 29, AgeType: "Yrs"}
	if err := db.Create(&patient).Error; err != nil {
		t.Fatal(err)
	}
	mode := models.PaymentMode{Name: models.PaymentModeMobileMoney, IsActive: true}
	if err := db.Create(&mode).Error; err != nil {
		t.Fatal(err)
	}

	now := time.Now()
	billing := models.Billing{
		PatientID:     patient.PatientID,
		TotalPayable:  120,
		TotalPaid:     120,
		BillingDate:   now,
		Status:        models.BillingStatusCompleted,
		UpdatedBy:     admin.EmployeeID,
		PaymentModes:  "1",
	}
	if err := db.Create(&billing).Error; err != nil {
		t.Fatal(err)
	}

	service := models.Service{
		PatientID:   patient.PatientID,
		BillingID:   billing.BillingID,
		TestID:      panel.TestID,
		PanelName:   panel.Name,
		CategoryName: category.Category,
		Price:       120,
		RefererID:   prac.ID,
		RefererType: models.HealthcareProvider,
		Time:        now.Add(-2 * time.Hour),
	}
	if err := db.Create(&service).Error; err != nil {
		t.Fatal(err)
	}

	validatedAt := now.Add(-1 * time.Hour)
	result := models.TestResult{
		ServiceID:     service.ID,
		TestID:        panel.TestID,
		PatientID:     patient.PatientID,
		Year:          now.Year(),
		Month:         int(now.Month()),
		Day:           now.Day(),
		Status:        "validated",
		ResultEntryBy: admin.EmployeeID,
		ValidatedBy:   &admin.EmployeeID,
		ValidatedAt:   &validatedAt,
	}
	if err := db.Create(&result).Error; err != nil {
		t.Fatal(err)
	}
	ph := models.PaymentHistory{
		BillingID:       billing.BillingID,
		TransactionType: "CREDIT",
		PaymentModeID:   mode.ID,
		Amount:          120,
		CreatedBy:       admin.EmployeeID,
		CreatedAt:       now,
	}
	if err := db.Create(&ph).Error; err != nil {
		t.Fatal(err)
	}

	app := fiber.New()
	handler := NewBillingAnalyticsHandler(db)
	api := app.Group("/api/v1", middleware.AuthMiddleware(db))
	api.Get("/analytics/overview", handler.GetOverviewAnalytics)
	api.Get("/analytics/billing", handler.GetBillingAnalytics)
	api.Get("/analytics/services", handler.GetServiceAnalytics)

	token, err := utils.GenerateToken(&admin)
	if err != nil {
		t.Fatal(err)
	}
	today := now.Format("2006-01-02")
	req := httptest.NewRequest("GET", "/api/v1/analytics/overview?startDate="+today+"&endDate="+today, nil)
	req.Header.Set("Authorization", "Bearer "+token)
	resp, err := app.Test(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		t.Fatalf("overview status=%d", resp.StatusCode)
	}

	var overview models.LaboratoryOverviewAnalytics
	if err := json.NewDecoder(resp.Body).Decode(&overview); err != nil {
		t.Fatal(err)
	}
	if overview.TotalRevenue != 120 || overview.TotalCollected != 120 || overview.TransactionCount != 1 {
		t.Fatalf("unexpected revenue summary: %+v", overview)
	}
	if overview.LabOperations.TotalTests != 1 || overview.LabOperations.ValidatedTests != 1 {
		t.Fatalf("unexpected lab operations: %+v", overview.LabOperations)
	}
	if len(overview.TopPanels) != 1 || overview.TopPanels[0].PanelName != "Full Blood Count" {
		t.Fatalf("unexpected top panels: %+v", overview.TopPanels)
	}
	if len(overview.PaymentModes) != 1 || overview.PaymentModes[0].ModeName != models.PaymentModeMobileMoney {
		t.Fatalf("unexpected payment modes: %+v", overview.PaymentModes)
	}
	if len(overview.TopPractitioners) != 1 || overview.TopPractitioners[0].Subtitle != "Korle Bu Clinic" {
		t.Fatalf("unexpected practitioners: %+v", overview.TopPractitioners)
	}
}
