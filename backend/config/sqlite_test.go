package config

import (
	"errors"
	"os"
	"path/filepath"
	"primebasic/models"
	"primebasic/seeds"
	"sync"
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
	if err := db.Exec("DELETE FROM schema_migrations WHERE version >= 2").Error; err != nil {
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

func TestReportSettingsMigrationFromV4(t *testing.T) {
	db, err := OpenSQLite(filepath.Join(t.TempDir(), "report-settings.sqlite"))
	if err != nil {
		t.Fatal(err)
	}
	connection, _ := db.DB()
	defer connection.Close()
	if err := MigrateSQLite(db); err != nil {
		t.Fatal(err)
	}
	for _, statement := range []string{
		"DROP TABLE report_settings",
		"ALTER TABLE test_panels DROP COLUMN report_title",
		"ALTER TABLE test_panels DROP COLUMN literature",
		"ALTER TABLE facillity DROP COLUMN street",
		"DELETE FROM schema_migrations WHERE version >= 5",
	} {
		if err := db.Exec(statement).Error; err != nil {
			t.Fatalf("prepare v4 fixture: %v", err)
		}
	}
	if err := MigrateSQLite(db); err != nil {
		t.Fatal(err)
	}
	var version int
	if err := db.Raw("SELECT MAX(version) FROM schema_migrations").Scan(&version).Error; err != nil || version != 13 {
		t.Fatalf("schema version=%d error=%v", version, err)
	}
	if !db.Migrator().HasTable("ultrasound_templates") {
		t.Fatal("ultrasound_templates table was not created")
	}
	if !db.Migrator().HasTable("sync_outbox") {
		t.Fatal("sync_outbox table was not created")
	}
	if !db.Migrator().HasTable("report_settings") {
		t.Fatal("report settings table was not created")
	}
	if !db.Migrator().HasTable("activity_logs") {
		t.Fatal("activity_logs table was not created")
	}
	for _, check := range []struct{ table, column string }{
		{"test_panels", "report_title"},
		{"test_panels", "method"},
		{"test_panels", "instrumentation"},
		{"test_panels", "use_literature"},
		{"test_panels", "literature"},
		{"facillity", "street"},
		{"facillity", "additional_info"},
		{"facillity", "alternative_number"},
	} {
		var count int64
		query := "SELECT COUNT(*) FROM pragma_table_info('" + check.table + "') WHERE name = ?"
		if err := db.Raw(query, check.column).Scan(&count).Error; err != nil || count != 1 {
			t.Fatalf("missing column %s.%s: %d %v", check.table, check.column, count, err)
		}
	}
	if err := MigrateSQLite(db); err != nil {
		t.Fatalf("repeated migration: %v", err)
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

func TestStartupRepairsSeedRecordsWithoutResettingCustomizations(t *testing.T) {
	t.Setenv("PLS_DATABASE_PATH", filepath.Join(t.TempDir(), "startup.sqlite"))
	t.Setenv("DB_HOST", "")
	t.Setenv("DB_NAME", "")
	db, err := InitDB()
	if err != nil {
		t.Fatal(err)
	}
	connection, _ := db.DB()
	defer connection.Close()
	counts := make(map[string]int64)
	for _, table := range []string{"paymentmodes", "test_categories"} {
		var count int64
		if err := db.Table(table).Count(&count).Error; err != nil {
			t.Fatal(err)
		}
		counts[table] = count
		if counts[table] == 0 {
			t.Fatalf("missing initial seed group %s", table)
		}
	}
	var initialPanels int64
	if err := db.Table("test_panels").Count(&initialPanels).Error; err != nil || initialPanels != 0 {
		t.Fatalf("expected empty test_panels on fresh startup, got %d (%v)", initialPanels, err)
	}
	if err := db.Transaction(func(tx *gorm.DB) error { return seeds.SeedMasterCatalogue(tx) }); err != nil {
		t.Fatal(err)
	}
	for _, table := range []string{"test_categories", "test_panels", "testcreationrules"} {
		var count int64
		if err := db.Table(table).Count(&count).Error; err != nil {
			t.Fatal(err)
		}
		counts[table] = count
		if counts[table] == 0 {
			t.Fatalf("missing master catalogue group %s", table)
		}
	}
	var users int64
	if err := db.Model(&models.Role{}).Count(&users).Error; err != nil || users != 0 {
		t.Fatalf("seeder created universal administrator: %v", err)
	}
	var panel models.TestPanel
	if err := db.First(&panel).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Model(&panel).Updates(map[string]interface{}{"name": "Locally Customized Panel", "price": 73.25}).Error; err != nil {
		t.Fatal(err)
	}
	var customizedRule models.TestCreationRule
	if err := db.First(&customizedRule).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Model(&customizedRule).Updates(map[string]interface{}{"name": "Synthetic locally edited rule", "units": "synthetic-unit"}).Error; err != nil {
		t.Fatal(err)
	}
	var savedRule models.TestCreationRule
	if err := db.First(&savedRule, customizedRule.ID).Error; err != nil || savedRule.Name != "Synthetic locally edited rule" || savedRule.Units != "synthetic-unit" {
		t.Fatalf("clinical rule customization reset: %v", err)
	}
	var missingRule models.TestCreationRule
	if err := db.Where("id != ?", customizedRule.ID).First(&missingRule).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Delete(&missingRule).Error; err != nil {
		t.Fatal(err)
	}
	if err := seeds.RunAllSeeds(db); err != nil {
		t.Fatal(err)
	}
	if err := db.Transaction(func(tx *gorm.DB) error { return seeds.SeedMasterCatalogue(tx) }); err != nil {
		t.Fatal(err)
	}
	if err := db.First(&models.TestCreationRule{}, missingRule.ID).Error; err != nil {
		t.Fatal("missing catalogue rule was not restored", err)
	}
	var mode models.PaymentMode
	if err := db.Where("name = ?", "Cash").First(&mode).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Model(&mode).Updates(map[string]interface{}{"name": "Local Cash Label", "description": "Customized", "is_active": false}).Error; err != nil {
		t.Fatal(err)
	}
	admin := models.Role{Username: "synthetic-custom-admin", Password: "synthetic-hash-not-a-default", Role: models.Manager}
	if err := db.Create(&admin).Error; err != nil {
		t.Fatal(err)
	}
	patient := models.Client{PatientID: "SYNTHETIC-PRESERVE", FirstName: "Synthetic"}
	if err := db.Create(&patient).Error; err != nil {
		t.Fatal(err)
	}
	for attempt := 0; attempt < 2; attempt++ {
		if err := seeds.RunAllSeeds(db); err != nil {
			t.Fatal(err)
		}
	}
	for table, expected := range counts {
		var count int64
		if err := db.Table(table).Count(&count).Error; err != nil || count != expected {
			t.Fatalf("seed duplicates in %s: %d != %d, %v", table, count, expected, err)
		}
	}
	var updated models.TestPanel
	if err := db.First(&updated, panel.PrimKey).Error; err != nil || updated.Price != 73.25 || updated.Name != "Locally Customized Panel" {
		t.Fatalf("panel customization reset: %+v %v", updated, err)
	}
	var savedMode models.PaymentMode
	if err := db.First(&savedMode, mode.ID).Error; err != nil || savedMode.Name != "Local Cash Label" || savedMode.IsActive {
		t.Fatalf("payment customization reset: %+v %v", savedMode, err)
	}
	var savedAdmin models.Role
	if err := db.First(&savedAdmin, admin.EmployeeID).Error; err != nil || savedAdmin.Password != admin.Password || savedAdmin.Role != models.Manager {
		t.Fatalf("administrator reset: %v", err)
	}
	if err := db.First(&models.Client{}, patient.ID).Error; err != nil {
		t.Fatal("patient removed", err)
	}
	if err := db.Exec("DELETE FROM paymentmodes WHERE name = ?", "Card").Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Exec("UPDATE seed_versions SET version = 999").Error; err != nil {
		t.Fatal(err)
	}
	if err := seeds.RunAllSeeds(db); err != nil {
		t.Fatal(err)
	}
	if err := db.Transaction(func(tx *gorm.DB) error { return seeds.SeedMasterCatalogue(tx) }); err != nil {
		t.Fatal(err)
	}
	var repaired int64
	if err := db.Model(&models.PaymentMode{}).Where("name = ?", "Card").Count(&repaired).Error; err != nil || repaired != 1 {
		t.Fatalf("marker prevented seed repair: %d %v", repaired, err)
	}
	if err := db.Exec("DELETE FROM paymentmodes").Error; err != nil {
		t.Fatal(err)
	}
	connection.Close()
	restarted, err := InitDB()
	if err != nil {
		t.Fatal(err)
	}
	restartedConnection, _ := restarted.DB()
	defer restartedConnection.Close()
	if err := restarted.Model(&models.PaymentMode{}).Count(&repaired).Error; err != nil || repaired != counts["paymentmodes"] {
		t.Fatalf("startup did not repair missing group: %d %v", repaired, err)
	}
}

func TestInterruptedAndConcurrentSeedInitialization(t *testing.T) {
	path := filepath.Join(t.TempDir(), "retry.sqlite")
	db, err := OpenSQLite(path)
	if err != nil {
		t.Fatal(err)
	}
	connection, _ := db.DB()
	defer connection.Close()
	if err := MigrateSQLite(db); err != nil {
		t.Fatal(err)
	}
	if err := db.Exec("CREATE TRIGGER synthetic_seed_failure BEFORE INSERT ON paymentmodes WHEN NEW.name = 'Card' BEGIN SELECT RAISE(ABORT, 'synthetic interruption'); END").Error; err != nil {
		t.Fatal(err)
	}
	if err := seeds.RunAllSeeds(db); err == nil {
		t.Fatal("interrupted seeding reported success")
	}
	var count int64
	if err := db.Model(&models.PaymentMode{}).Count(&count).Error; err != nil || count != 0 {
		t.Fatalf("partial seed transaction committed: %d %v", count, err)
	}
	if err := db.Exec("DROP TRIGGER synthetic_seed_failure").Error; err != nil {
		t.Fatal(err)
	}
	other, err := OpenSQLite(path)
	if err != nil {
		t.Fatal(err)
	}
	otherConnection, _ := other.DB()
	defer otherConnection.Close()
	var group sync.WaitGroup
	failures := make(chan error, 4)
	for _, database := range []*gorm.DB{db, other, db, other} {
		group.Add(1)
		go func(database *gorm.DB) { defer group.Done(); failures <- seeds.RunAllSeeds(database) }(database)
	}
	group.Wait()
	close(failures)
	for err := range failures {
		if err != nil {
			t.Fatal(err)
		}
	}
	if err := db.Model(&models.PaymentMode{}).Count(&count).Error; err != nil || count != int64(len(seeds.GetDefaultPaymentModes())) {
		t.Fatalf("concurrent seeds duplicated: %d %v", count, err)
	}
}

func TestCorruptDatabaseFailsWithoutReplacingFile(t *testing.T) {
	path := filepath.Join(t.TempDir(), "corrupt.sqlite")
	data := []byte("synthetic invalid database fixture")
	if err := os.WriteFile(path, data, 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := OpenSQLite(path); err == nil {
		t.Fatal("corrupt database accepted")
	}
	retained, err := os.ReadFile(path)
	if err != nil || string(retained) != string(data) {
		t.Fatalf("corrupt source was replaced: %v", err)
	}
}

func TestConcurrentFullStartupInitializesOnce(t *testing.T) {
	t.Setenv("PLS_DATABASE_PATH", filepath.Join(t.TempDir(), "concurrent-startup.sqlite"))
	t.Setenv("DB_HOST", "")
	t.Setenv("DB_NAME", "")
	var group sync.WaitGroup
	failures := make(chan error, 4)
	for attempt := 0; attempt < 4; attempt++ {
		group.Add(1)
		go func() {
			defer group.Done()
			db, err := InitDB()
			if err == nil {
				connection, _ := db.DB()
				connection.Close()
			}
			failures <- err
		}()
	}
	group.Wait()
	close(failures)
	for err := range failures {
		if err != nil {
			t.Fatal(err)
		}
	}
	db, err := InitDB()
	if err != nil {
		t.Fatal(err)
	}
	connection, _ := db.DB()
	defer connection.Close()
	var count int64
	if err := db.Model(&models.PaymentMode{}).Count(&count).Error; err != nil || count != int64(len(seeds.GetDefaultPaymentModes())) {
		t.Fatalf("concurrent startup duplicated defaults: %d %v", count, err)
	}
}
