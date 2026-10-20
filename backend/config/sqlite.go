package config

import (
	"database/sql"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"primebasic/models"
	"strings"

	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	_ "modernc.org/sqlite"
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
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		connection.Close()
		return nil, fmt.Errorf("initialize SQLite: %w", err)
	}
	if err := db.Exec("PRAGMA journal_mode=WAL").Error; err != nil {
		connection.Close()
		return nil, fmt.Errorf("enable SQLite WAL: %w", err)
	}
	if err := CheckIntegrity(db); err != nil {
		connection.Close()
		return nil, err
	}
	return db, nil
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
		if version > 1 {
			return fmt.Errorf("database schema is newer than this application; install the newer application")
		}
		if version == 1 {
			return nil
		}
		if err := tx.AutoMigrate(
			&models.Client{}, &models.Organization{}, &models.Practitioner{}, &models.Role{},
			&models.DrugCategory{}, &models.Drug{}, &models.TestCategory{}, &models.TestPanel{},
			&models.TestPanelDrug{}, &models.TestCreationRuleCategory{}, &models.TestCreationRule{},
			&models.Billing{}, &models.Service{}, &models.TestAscension{}, &models.TestResult{},
			&models.TestResultComment{}, &models.TestResultAudit{}, &models.PaymentMode{},
			&models.PaymentHistory{}, &models.BillingAudit{}, &models.BillingDailySummary{}, &models.Facility{},
		); err != nil {
			return fmt.Errorf("initialize database schema: %w", err)
		}
		return tx.Exec("INSERT INTO schema_migrations (version) VALUES (1)").Error
	})
}
