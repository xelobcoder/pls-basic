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

func TestSQLiteUpgradeCreatesVerifiedBackup(t *testing.T) {
	directory := t.TempDir()
	db, err := OpenSQLite(filepath.Join(directory, "upgrade.sqlite"))
	if err != nil {
		t.Fatal(err)
	}
	connection, _ := db.DB()
	defer connection.Close()
	if err := MigrateSQLite(db); err != nil {
		t.Fatal(err)
	}
	if err := db.Exec("DELETE FROM schema_migrations WHERE version = 2").Error; err != nil {
		t.Fatal(err)
	}
	if err := MigrateSQLite(db); err != nil {
		t.Fatal(err)
	}
	backups, err := filepath.Glob(filepath.Join(directory, "backups", "before-v2-*.sqlite"))
	if err != nil || len(backups) != 1 {
		t.Fatalf("upgrade backup missing: %v %v", backups, err)
	}
	backup, err := OpenSQLite(backups[0])
	if err != nil {
		t.Fatal(err)
	}
	backupConnection, _ := backup.DB()
	defer backupConnection.Close()
	var version int
	if err := backup.Raw("SELECT MAX(version) FROM schema_migrations").Scan(&version).Error; err != nil || version != 1 {
		t.Fatalf("backup version=%d error=%v", version, err)
	}
}

func TestSnapshotImportPreservesIdentifiersAndRejectsUnknownSchema(t *testing.T) {
	text := func(value string) *string { return &value }
	snapshot := DatabaseSnapshot{
		Format: 1,
		Tables: []SnapshotTable{{
			Name:    "clients",
			Columns: []string{"id", "patient_id", "first_name", "last_name"},
			Rows:    [][]*string{{text("73"), text("LEGACY-73"), text("Synthetic"), text("Legacy")}},
		}},
	}
	destination := filepath.Join(t.TempDir(), "imported.sqlite")
	report, err := ImportSnapshot(snapshot, destination)
	if err != nil || report.Counts["clients"] != 1 {
		t.Fatalf("import failed: %v", err)
	}
	db, err := OpenSQLite(destination)
	if err != nil {
		t.Fatal(err)
	}
	connection, _ := db.DB()
	defer connection.Close()
	var patient models.Client
	if err := db.First(&patient, 73).Error; err != nil || patient.PatientID != "LEGACY-73" {
		t.Fatalf("identifier not preserved: %v", err)
	}
	if _, err := ImportSnapshot(snapshot, destination); err == nil {
		t.Fatal("import overwrote an existing database")
	}
	snapshot.Tables = append(snapshot.Tables, SnapshotTable{Name: "unknown_enterprise_table"})
	if _, err := ImportSnapshot(snapshot, filepath.Join(t.TempDir(), "rejected.sqlite")); err == nil {
		t.Fatal("unknown schema silently discarded")
	}
}
