package config

import (
	"errors"
	"path/filepath"
	"primebasic/models"
	"testing"

	"gorm.io/gorm"
)

func TestSQLiteInitializationAndRestart(t *testing.T) {
	path := filepath.Join(t.TempDir(), "data", "test.sqlite")
	db, err := OpenSQLite(path)
	if err != nil {
		t.Fatal(err)
	}
	connection, _ := db.DB()
	t.Cleanup(func() { connection.Close() })
	for attempt := 0; attempt < 2; attempt++ {
		if err := MigrateSQLite(db); err != nil {
			t.Fatal(err)
		}
	}
	patient := models.Client{PatientID: "TEST-001", FirstName: "Synthetic", LastName: "Patient"}
	if err := db.Create(&patient).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&models.Client{PatientID: patient.PatientID}).Error; err == nil {
		t.Fatal("duplicate patient identifier accepted")
	}
	failure := errors.New("interrupted operation")
	err = db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&models.Client{PatientID: "ROLLBACK"}).Error; err != nil {
			return err
		}
		return failure
	})
	if !errors.Is(err, failure) {
		t.Fatalf("rollback error: %v", err)
	}
	if err := CheckIntegrity(db); err != nil {
		t.Fatal(err)
	}
	connection.Close()
	reopened, err := OpenSQLite(path)
	if err != nil {
		t.Fatal(err)
	}
	restarted, _ := reopened.DB()
	defer restarted.Close()
	var count int64
	if err := reopened.Model(&models.Client{}).Count(&count).Error; err != nil || count != 1 {
		t.Fatalf("records did not survive restart/rollback: count=%d error=%v", count, err)
	}
	var foreignKeys int
	if err := reopened.Raw("PRAGMA foreign_keys").Scan(&foreignKeys).Error; err != nil || foreignKeys != 1 {
		t.Fatalf("foreign keys disabled: %d %v", foreignKeys, err)
	}
}
