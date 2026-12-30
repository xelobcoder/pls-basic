package config

import (
	"database/sql"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"primebasic/models"
	"strings"
	"time"

	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	moderncsqlite "modernc.org/sqlite"
)

func DatabasePath() (string, error) {
	if configured := strings.TrimSpace(os.Getenv("PLS_DATABASE_PATH")); configured != "" {
		if !filepath.IsAbs(configured) || strings.HasPrefix(configured, `\\`) {
			return "", fmt.Errorf("PLS_DATABASE_PATH must be an absolute path on a local disk")
		}
		return filepath.Clean(configured), nil
	}
	root, err := os.UserCacheDir()
	if err != nil {
		return "", fmt.Errorf("locate local application data: %w", err)
	}
	return filepath.Join(root, "PrimeLaboratoryBasic", "data", "primebasic.sqlite"), nil
}

func OpenSQLite(path string) (*gorm.DB, error) {
	if !filepath.IsAbs(path) {
		return nil, fmt.Errorf("database path must be absolute")
	}
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return nil, fmt.Errorf("create database directory: %w", err)
	}
	uriPath := filepath.ToSlash(path)
	if filepath.VolumeName(path) != "" {
		uriPath = "/" + uriPath
	}
	fileURL := url.URL{Scheme: "file", Path: uriPath}
	query := url.Values{}
	query.Set("_txlock", "immediate")
	query.Add("_pragma", "foreign_keys(1)")
	query.Add("_pragma", "busy_timeout(10000)")
	query.Add("_pragma", "synchronous(FULL)")
	fileURL.RawQuery = query.Encode()
	connection, err := sql.Open("sqlite", fileURL.String())
	if err != nil {
		return nil, fmt.Errorf("open SQLite: %w", err)
	}
	connection.SetMaxOpenConns(1)
	connection.SetMaxIdleConns(1)
	db, err := gorm.Open(sqlite.Dialector{DriverName: "sqlite", Conn: connection}, &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		connection.Close()
		return nil, fmt.Errorf("initialize SQLite: %w", err)
	}
	if err := enableWAL(db); err != nil {
		connection.Close()
		return nil, fmt.Errorf("enable SQLite WAL: %w", err)
	}
	if err := CheckIntegrity(db); err != nil {
		connection.Close()
		return nil, err
	}
	return db, nil
}

func enableWAL(db *gorm.DB) error {
	deadline := time.Now().Add(10 * time.Second)
	for {
		err := db.Exec("PRAGMA journal_mode=WAL").Error
		if err == nil {
			return nil
		}
		var driverError *moderncsqlite.Error
		if !errors.As(err, &driverError) || (driverError.Code()&0xff) != 5 || time.Now().After(deadline) {
			return err
		}
		time.Sleep(25 * time.Millisecond)
	}
}

func CheckIntegrity(db *gorm.DB) error {
	var status string
	if err := db.Raw("PRAGMA quick_check").Scan(&status).Error; err != nil {
		return fmt.Errorf("database integrity check failed; retain the file and restore a verified backup: %w", err)
	}
	if status != "ok" {
		return fmt.Errorf("database integrity check failed; retain the file and restore a verified backup")
	}
	var violations []struct {
		Table string
		Rowid int64
	}
	if err := db.Raw("PRAGMA foreign_key_check").Scan(&violations).Error; err != nil {
		return fmt.Errorf("check database relationships: %w", err)
	}
	if len(violations) != 0 {
		return fmt.Errorf("database contains invalid relationships; restore a verified backup")
	}
	return nil
}

func MigrateSQLite(db *gorm.DB) error {
	if db.Migrator().HasTable("schema_migrations") {
		var version int
		if err := db.Raw("SELECT COALESCE(MAX(version), 0) FROM schema_migrations").Scan(&version).Error; err != nil {
			return err
		}
		if version > 0 && version < 2 {
			var databases []struct {
				Name string
				File string
			}
			if err := db.Raw("PRAGMA database_list").Scan(&databases).Error; err != nil {
				return err
			}
			for _, database := range databases {
				if database.Name == "main" && database.File != "" {
					destination := filepath.Join(filepath.Dir(database.File), "backups", "before-v2-"+time.Now().UTC().Format("20060102T150405.000000000")+".sqlite")
					if err := BackupSQLite(db, destination); err != nil {
						return fmt.Errorf("schema upgrade aborted: %w", err)
					}
				}
			}
		}
	}
	return db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)").Error; err != nil {
			return err
		}
		if err := tx.Exec("INSERT OR IGNORE INTO schema_migrations (version) VALUES (0)").Error; err != nil {
			return err
		}
		var version int
		if err := tx.Raw("SELECT MAX(version) FROM schema_migrations").Scan(&version).Error; err != nil {
			return err
		}
		if version > 13 {
			return fmt.Errorf("database schema is newer than this application; install the newer application")
		}
		if version == 13 {
			return nil
		}
		if version == 0 {
			if err := tx.AutoMigrate(
				&models.Client{}, &models.Organization{}, &models.Practitioner{}, &models.Role{},
				&models.DrugCategory{}, &models.Drug{}, &models.TestCategory{}, &models.TestPanel{},
				&models.TestPanelDrug{}, &models.TestCreationRuleCategory{}, &models.TestCreationRule{},
				&models.MasterTestCategory{}, &models.MasterTestPanel{},
				&models.MasterTestCreationRuleCategory{}, &models.MasterTestCreationRule{},
				&models.Billing{}, &models.Service{}, &models.TestAscension{}, &models.TestResult{},
				&models.TestResultComment{}, &models.TestResultAudit{}, &models.PaymentMode{},
				&models.PaymentHistory{}, &models.BillingAudit{}, &models.BillingDailySummary{}, &models.Facility{},
			); err != nil {
				return fmt.Errorf("initialize database schema: %w", err)
			}
			if err := tx.Exec("INSERT INTO schema_migrations (version) VALUES (1)").Error; err != nil {
				return err
			}
		}
		statements := []string{
			"CREATE UNIQUE INDEX IF NOT EXISTS idx_result_service_unique ON test_results(serviceid)",
			"CREATE UNIQUE INDEX IF NOT EXISTS idx_role_username_unique ON roles(username COLLATE NOCASE)",
			`CREATE TRIGGER IF NOT EXISTS result_service_identity_insert BEFORE INSERT ON test_results
			WHEN NOT EXISTS (SELECT 1 FROM services WHERE id = NEW.serviceid AND patient_id = NEW.patientid AND test_id = NEW.testid)
			BEGIN SELECT RAISE(ABORT, 'result does not match its ordered patient and test'); END`,
			`CREATE TRIGGER IF NOT EXISTS result_service_identity_update BEFORE UPDATE OF serviceid, patientid, testid ON test_results
			WHEN NOT EXISTS (SELECT 1 FROM services WHERE id = NEW.serviceid AND patient_id = NEW.patientid AND test_id = NEW.testid)
			BEGIN SELECT RAISE(ABORT, 'result does not match its ordered patient and test'); END`,
		}
		for _, statement := range statements {
			if err := tx.Exec(statement).Error; err != nil {
				return fmt.Errorf("schema upgrade aborted; retain original database and review duplicate or inconsistent records: %w", err)
			}
		}
		if version < 2 {
			if err := tx.Exec("INSERT INTO schema_migrations (version) VALUES (2)").Error; err != nil {
				return err
			}
		}
		if err := tx.Exec("CREATE TABLE IF NOT EXISTS seed_records (seed_key TEXT PRIMARY KEY, record_id INTEGER NOT NULL)").Error; err != nil {
			return err
		}
		if err := tx.Exec("CREATE TABLE IF NOT EXISTS seed_versions (name TEXT PRIMARY KEY, version INTEGER NOT NULL, checked_at TEXT NOT NULL)").Error; err != nil {
			return err
		}
		if version < 3 {
			if err := tx.Exec("INSERT INTO schema_migrations (version) VALUES (3)").Error; err != nil {
				return err
			}
		}
		if err := tx.Exec("CREATE TABLE IF NOT EXISTS appearance_settings (id INTEGER PRIMARY KEY CHECK (id = 1), layout TEXT NOT NULL, font_family TEXT NOT NULL, report_font_family TEXT NOT NULL, updated_at DATETIME NOT NULL)").Error; err != nil {
			return err
		}
		if version < 4 {
			if err := tx.Exec("INSERT INTO schema_migrations (version) VALUES (4)").Error; err != nil {
				return err
			}
		}
		if err := tx.Exec("CREATE TABLE IF NOT EXISTS report_settings (id INTEGER PRIMARY KEY CHECK (id = 1), settings TEXT NOT NULL, result_entry_settings TEXT, updated_at DATETIME NOT NULL)").Error; err != nil {
			return err
		}
		reportColumns := []struct {
			table      string
			column     string
			definition string
		}{
			{"test_panels", "report_title", "TEXT NOT NULL DEFAULT ''"},
			{"test_panels", "method", "TEXT NOT NULL DEFAULT ''"},
			{"test_panels", "instrumentation", "TEXT NOT NULL DEFAULT ''"},
			{"test_panels", "use_literature", "INTEGER NOT NULL DEFAULT 0"},
			{"test_panels", "literature", "TEXT"},
			{"facillity", "street", "TEXT"},
			{"facillity", "additional_info", "TEXT"},
		}
		for _, column := range reportColumns {
			if err := ensureSQLiteColumn(tx, column.table, column.column, column.definition); err != nil {
				return fmt.Errorf("schema upgrade aborted while preparing report settings: %w", err)
			}
		}
		if version < 5 {
			if err := tx.Exec("INSERT INTO schema_migrations (version) VALUES (5)").Error; err != nil {
				return err
			}
		}
		if err := tx.Exec(`CREATE TABLE IF NOT EXISTS activity_logs (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			employee_id INTEGER NOT NULL,
			username TEXT NOT NULL,
			role TEXT NOT NULL,
			method TEXT NOT NULL,
			path TEXT NOT NULL,
			action TEXT NOT NULL,
			status INTEGER NOT NULL,
			ip TEXT,
			duration_ms INTEGER NOT NULL DEFAULT 0,
			created_at DATETIME NOT NULL
		)`).Error; err != nil {
			return fmt.Errorf("schema upgrade aborted while creating activity_logs: %w", err)
		}
		if err := tx.Exec("CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at DESC)").Error; err != nil {
			return err
		}
		if err := tx.Exec("CREATE INDEX IF NOT EXISTS idx_activity_logs_employee_id ON activity_logs(employee_id)").Error; err != nil {
			return err
		}
		if version < 6 {
			if err := tx.Exec("INSERT INTO schema_migrations (version) VALUES (6)").Error; err != nil {
				return err
			}
		}
		if err := ensureSQLiteColumn(tx, "appearance_settings", "primary_color", "TEXT NOT NULL DEFAULT 'ghana-blue'"); err != nil {
			return fmt.Errorf("schema upgrade aborted while adding primary_color: %w", err)
		}
		if version < 7 {
			if err := tx.Exec("INSERT INTO schema_migrations (version) VALUES (7)").Error; err != nil {
				return err
			}
		}
		if err := ensureSQLiteColumn(tx, "test_panels", "is_service", "INTEGER NOT NULL DEFAULT 0"); err != nil {
			return fmt.Errorf("schema upgrade aborted while adding is_service: %w", err)
		}
		if version < 8 {
			if err := tx.Exec("INSERT INTO schema_migrations (version) VALUES (8)").Error; err != nil {
				return err
			}
		}
		if err := tx.AutoMigrate(
			&models.MasterTestCategory{},
			&models.MasterTestPanel{},
			&models.MasterTestCreationRuleCategory{},
			&models.MasterTestCreationRule{},
		); err != nil {
			return fmt.Errorf("schema upgrade aborted while creating master catalogue tables: %w", err)
		}
		if version < 9 {
			if err := tx.Exec("INSERT INTO schema_migrations (version) VALUES (9)").Error; err != nil {
				return err
			}
		}
		if err := tx.AutoMigrate(&models.UltrasoundTemplate{}); err != nil {
			return fmt.Errorf("schema upgrade aborted while creating ultrasound_templates table: %w", err)
		}
		if version < 10 {
			if err := tx.Exec("INSERT INTO schema_migrations (version) VALUES (10)").Error; err != nil {
				return err
			}
		}
		if err := tx.AutoMigrate(
			&models.SyncConfig{},
			&models.SyncOutbox{},
			&models.SyncConflict{},
		); err != nil {
			return fmt.Errorf("schema upgrade aborted while creating sync tables: %w", err)
		}
		if err := tx.Exec("INSERT OR IGNORE INTO sync_config (id, enabled, interval_seconds, last_status, updated_at) VALUES (1, 0, 60, 'idle', CURRENT_TIMESTAMP)").Error; err != nil {
			return err
		}
		if version < 11 {
			if err := tx.Exec("INSERT INTO schema_migrations (version) VALUES (11)").Error; err != nil {
				return err
			}
		}
		syncTables := []string{
			"facillity",
			"organizations",
			"practitioners",
			"test_categories",
			"test_panels",
			"testcreationrules",
			"ultrasound_templates",
			"clients",
			"billings",
			"services",
			"payment_histories",
			"test_results",
			"test_result_comments",
		}
		const sqliteUUIDExpr = "lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)),2) || '-' || substr('89ab',abs(random()) % 4 + 1, 1) || substr(hex(randomblob(2)),2) || '-' || hex(randomblob(6)))"
		for _, tbl := range syncTables {
			if !tx.Migrator().HasTable(tbl) {
				continue
			}
			if err := ensureSQLiteColumn(tx, tbl, "sync_id", "TEXT NOT NULL DEFAULT ''"); err != nil {
				return fmt.Errorf("schema upgrade aborted while adding sync_id to %s: %w", tbl, err)
			}
			if err := tx.Exec(fmt.Sprintf("UPDATE %s SET sync_id = %s WHERE sync_id IS NULL OR sync_id = ''", tbl, sqliteUUIDExpr)).Error; err != nil {
				return fmt.Errorf("schema upgrade aborted while backfilling sync_id for %s: %w", tbl, err)
			}
			idx := fmt.Sprintf("CREATE UNIQUE INDEX IF NOT EXISTS idx_%s_sync_id ON %s(sync_id) WHERE sync_id IS NOT NULL AND sync_id != ''", tbl, tbl)
			if err := tx.Exec(idx).Error; err != nil {
				return fmt.Errorf("schema upgrade aborted while indexing sync_id for %s: %w", tbl, err)
			}
		}
		if version < 12 {
			if err := tx.Exec("INSERT INTO schema_migrations (version) VALUES (12)").Error; err != nil {
				return err
			}
		}
		if err := ensureSQLiteColumn(tx, "facillity", "alternative_number", "TEXT DEFAULT ''"); err != nil {
			return fmt.Errorf("schema upgrade aborted while adding alternative_number: %w", err)
		}
		if version < 13 {
			if err := tx.Exec("INSERT INTO schema_migrations (version) VALUES (13)").Error; err != nil {
				return err
			}
		}
		var roleCount int64
		if err := tx.Model(&models.Role{}).Count(&roleCount).Error; err != nil {
			return err
		}
		if roleCount == 1 {
			if err := tx.Model(&models.Role{}).Where("role = ?", models.Admin).Update("role", models.SuperAdmin).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

func ensureSQLiteColumn(tx *gorm.DB, table, column, definition string) error {
	var count int64
	query := fmt.Sprintf("SELECT COUNT(*) FROM pragma_table_info('%s') WHERE name = ?", table)
	if err := tx.Raw(query, column).Scan(&count).Error; err != nil {
		return err
	}
	if count > 0 {
		return nil
	}
	return tx.Exec(fmt.Sprintf("ALTER TABLE %s ADD COLUMN %s %s", table, column, definition)).Error
}
