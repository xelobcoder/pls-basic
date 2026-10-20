package repository

import (
	"errors"
	"path/filepath"
	"primebasic/config"
	"primebasic/models"
	"primebasic/seeds"
	"sync"
	"testing"
	"time"

	"gorm.io/datatypes"
	"gorm.io/gorm"
)

func TestSQLiteLaboratoryWorkflow(t *testing.T) {
	directory := t.TempDir()
	db, err := config.OpenSQLite(filepath.Join(directory, "live.sqlite"))
	if err != nil {
		t.Fatal(err)
	}
	connection, _ := db.DB()
	defer connection.Close()
	if err := config.MigrateSQLite(db); err != nil {
		t.Fatal(err)
	}
	patient := models.Client{FirstName: "Synthetic", LastName: "Patient", Gender: "female"}
	if err := NewPatientRepository(db).Create(&patient); err != nil {
		t.Fatal(err)
	}
	billing := models.Billing{PatientID: patient.PatientID, BillingDate: time.Now().UTC(), TotalPayable: 12.50}
	if err := NewBillingRepository(db).Create(&billing); err != nil {
		t.Fatal(err)
	}
	service := models.Service{PatientID: patient.PatientID, BillingID: billing.BillingID, TestID: "SYNTH", Price: 12.50}
	if err := db.Create(&service).Error; err != nil {
		t.Fatal(err)
	}
	grouped, requestCount, err := NewBillingRepository(db).DailyRequests(1, 25, DailyRequestFilter{PaymentStatus: "pending", FilterType: "patientname", Query: "Synthetic Patient"})
	if err != nil || requestCount != 1 || len(grouped) != 1 || len(grouped[0].Services) != 1 || grouped[0].Services[0].ResultStatus != "pending" {
		t.Fatalf("grouped daily request without result missing: count=%d error=%v", requestCount, err)
	}
	requests, total, err := NewServiceRepository(db).GetAll(1, 25, ServiceFilter{Status: "pending", Query: "Synthetic"})
	if err != nil || total != 1 || len(requests) != 1 || requests[0].PatientName != "Synthetic Patient" {
		t.Fatalf("pending daily request without result: total=%d error=%v", total, err)
	}
	results := NewTestResultRepository(db)
	if err := db.Create(&models.TestCreationRule{TestID: "SYNTH", Name: "Synthetic field", Plan: models.Input, Options: ""}).Error; err != nil {
		t.Fatal(err)
	}
	rules, err := results.GetTestCreationRules("SYNTH")
	if err != nil || len(rules.([]models.TestCreationRule)) != 1 {
		t.Fatalf("result rules missing: %v", err)
	}
	result := models.TestResult{ServiceID: service.ID, PatientID: patient.PatientID, TestID: service.TestID, Year: 2026, Month: 10, Day: 20, Results: datatypes.JSON(`{"synthetic":"not a clinical value"}`)}
	if err := results.Upsert(&result); err != nil {
		t.Fatal(err)
	}
	result.Status = "completed"
	if err := results.Update(&result); err != nil {
		t.Fatal(err)
	}
	stale := result
	if err := results.Update(&result); err != nil {
		t.Fatal(err)
	}
	if err := results.Update(&stale); !errors.Is(err, ErrResultConflict) {
		t.Fatalf("stale edit accepted: %v", err)
	}
	if err := results.Upsert(&result); !errors.Is(err, ErrResultConflict) {
		t.Fatalf("duplicate submission accepted: %v", err)
	}
	if err := results.Validate(service.ID, 1, result.UpdatedAt); err != nil {
		t.Fatal(err)
	}
	if _, err := results.GetByID(result.ID); err != nil {
		t.Fatal(err)
	}
	if err := seeds.RunAllSeeds(db); err != nil {
		t.Fatal(err)
	}
	savedClinicalResult, err := results.GetByID(result.ID)
	if err != nil || savedClinicalResult.Status != "validated" || string(savedClinicalResult.Results) != string(result.Results) {
		t.Fatalf("seed repair changed a clinical result: %v", err)
	}
	if _, err := NewBillingRepository(db).GetByBillingID(billing.BillingID); err != nil {
		t.Fatal("seed repair changed billing", err)
	}
	if _, total, err := NewBillingRepository(db).List(1, 10, time.Time{}, time.Time{}, "", "patientname", "Synthetic Patient"); err != nil || total != 1 {
		t.Fatalf("billing name search: count=%d error=%v", total, err)
	}
	if _, err := NewBillingRepository(db).GetCommissions(time.Time{}, time.Time{}); err != nil {
		t.Fatal(err)
	}
	if err := models.UpdateDailyAnalytics(db, billing.BillingDate); err != nil {
		t.Fatal(err)
	}
	if _, err := models.GetBillingAnalytics(db, billing.BillingDate.Add(-24*time.Hour), billing.BillingDate.Add(24*time.Hour)); err != nil {
		t.Fatal(err)
	}
	backup := filepath.Join(directory, "backup.sqlite")
	if err := config.BackupSQLite(db, backup); err != nil {
		t.Fatal(err)
	}
	if err := config.BackupSQLite(db, backup); err == nil {
		t.Fatal("backup overwrote existing file")
	}
	restoredPath := filepath.Join(directory, "restored.sqlite")
	if err := config.RestoreSQLite(backup, restoredPath); err != nil {
		t.Fatal(err)
	}
	if err := config.RestoreSQLite(backup, restoredPath); err == nil {
		t.Fatal("restore overwrote existing file")
	}
	restored, err := config.OpenSQLite(restoredPath)
	if err != nil {
		t.Fatal(err)
	}
	restoredConnection, _ := restored.DB()
	defer restoredConnection.Close()
	var saved models.TestResult
	if err := restored.First(&saved, result.ID).Error; err != nil || saved.Status != "validated" {
		t.Fatalf("result missing from restored database: status=%s error=%v", saved.Status, err)
	}
}

func TestSQLiteConcurrentRegistration(t *testing.T) {
	db, err := config.OpenSQLite(filepath.Join(t.TempDir(), "concurrent.sqlite"))
	if err != nil {
		t.Fatal(err)
	}
	connection, _ := db.DB()
	defer connection.Close()
	if err := config.MigrateSQLite(db); err != nil {
		t.Fatal(err)
	}
	var group sync.WaitGroup
	failures := make(chan error, 20)
	for index := 0; index < 20; index++ {
		group.Add(1)
		go func() {
			defer group.Done()
			failures <- NewPatientRepository(db).Create(&models.Client{FirstName: "Synthetic", LastName: "Concurrent"})
		}()
	}
	group.Wait()
	close(failures)
	for err := range failures {
		if err != nil {
			t.Fatal(err)
		}
	}
	var count int64
	if err := db.Model(&models.Client{}).Count(&count).Error; err != nil || count != 20 {
		t.Fatalf("lost registrations: count=%d error=%v", count, err)
	}
}

func TestDailyRequestGroupingPaginationAndStages(t *testing.T) {
	db, err := config.OpenSQLite(filepath.Join(t.TempDir(), "requests.sqlite"))
	if err != nil {
		t.Fatal(err)
	}
	connection, _ := db.DB()
	defer connection.Close()
	if err := config.MigrateSQLite(db); err != nil {
		t.Fatal(err)
	}
	patient := models.Client{PatientID: "SYNTHETIC-REQUESTS", FirstName: "Synthetic", LastName: "Grouping"}
	if err := db.Create(&patient).Error; err != nil {
		t.Fatal(err)
	}
	repository := NewBillingRepository(db)
	for index := 0; index < 3; index++ {
		bill := models.Billing{PatientID: patient.PatientID, BillingDate: time.Now().UTC()}
		if err := repository.Create(&bill); err != nil {
			t.Fatal(err)
		}
		for serviceIndex := 0; serviceIndex < 2; serviceIndex++ {
			service := models.Service{PatientID: patient.PatientID, BillingID: bill.BillingID, TestID: "SYNTHETIC", Price: 10}
			if err := db.Create(&service).Error; err != nil {
				t.Fatal(err)
			}
			if index == 1 {
				result := models.TestResult{ServiceID: service.ID, PatientID: patient.PatientID, TestID: service.TestID, Status: "completed", Year: 2026, Month: 10, Day: 20, Results: datatypes.JSON(`[]`)}
				if err := NewTestResultRepository(db).Create(&result); err != nil {
					t.Fatal(err)
				}
			}
		}
	}
	filter := DailyRequestFilter{PaymentStatus: "pending", FilterType: "patientname", Query: "Synthetic Grouping"}
	first, total, err := repository.DailyRequests(1, 2, filter)
	if err != nil || total != 3 || len(first) != 2 || len(first[0].Services) != 2 {
		t.Fatalf("request-level pagination failed: total=%d rows=%d error=%v", total, len(first), err)
	}
	second, total, err := repository.DailyRequests(2, 2, filter)
	if err != nil || total != 3 || len(second) != 1 || first[0].BillingID == second[0].BillingID {
		t.Fatalf("second request page failed: total=%d error=%v", total, err)
	}
	filter.ResultStatus = "completed"
	completed, total, err := repository.DailyRequests(1, 10, filter)
	if err != nil || total != 1 || len(completed) != 1 {
		t.Fatalf("completed stage filter failed: %d %v", total, err)
	}
	filter.ResultStatus = "validated"
	_, total, err = repository.DailyRequests(1, 10, filter)
	if err != nil || total != 0 {
		t.Fatalf("unvalidated tests were reported validated: %d %v", total, err)
	}
	day := time.Now().UTC()
	day = time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, time.UTC)
	if err := db.Session(&gorm.Session{SkipHooks: true}).Model(&models.Billing{}).Where("patient_id = ?", patient.PatientID).Updates(map[string]interface{}{"total_paid": 20, "total_payable": 20, "billing_date": day.Add(23*time.Hour + 59*time.Minute)}).Error; err != nil {
		t.Fatal(err)
	}
	allPayments, total, err := repository.DailyRequests(1, 10, DailyRequestFilter{StartDate: day, EndDate: day, ResultStatus: "completed"})
	if err != nil || total != 1 || len(allPayments) != 1 || allPayments[0].PaymentStatus != "paid" {
		t.Fatalf("paid completed request disappeared from selected date: total=%d error=%v", total, err)
	}
}
