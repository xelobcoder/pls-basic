package config

import (
	"fmt"
	"path/filepath"
	"time"

	"gorm.io/gorm"
)

// operationalTables are cleared during a factory reset.
// Master catalogue tables (master_*), payment_modes, and schema_migrations are intentionally preserved.
var operationalTables = []string{
	"test_result_comments",
	"test_result_audits",
	"test_results",
	"test_ascensions",
	"services",
	"payment_histories",
	"billing_audits",
	"billing_daily_summaries",
	"billings",
	"clients",
	"organizations",
	"practitioners",
	"test_panel_drugs",
	"testcreationrules",
	"testcreationrulecategories",
	"test_panels",
	"test_categories",
	"drugs",
	"drug_categories",
	"ultrasound_templates",
	"activity_logs",
	"sync_conflicts",
	"sync_outbox",
	"sync_config",
	"report_settings",
	"appearance_settings",
	"facillity",
	"roles",
	"seed_records",
	"seed_versions",
}

// FactoryReset clears all credentials and operational data while preserving master catalogue tables.
// It always creates a verified SQLite backup first and requires confirm=true.
func FactoryReset(db *gorm.DB, confirm bool) (string, error) {
	if !confirm {
		return "", fmt.Errorf("factory reset aborted: pass --confirm to proceed")
	}

	var databases []struct {
		Name string
		File string
	}
	if err := db.Raw("PRAGMA database_list").Scan(&databases).Error; err != nil {
		return "", fmt.Errorf("locate database file: %w", err)
	}
	backupPath := ""
	for _, d := range databases {
		if d.Name == "main" && d.File != "" {
			backupPath = filepath.Join(
				filepath.Dir(d.File),
				"backups",
				"before-factory-reset-"+time.Now().UTC().Format("20060102T150405.000000000")+".sqlite",
			)
			if err := BackupSQLite(db, backupPath); err != nil {
				return "", fmt.Errorf("factory reset aborted because backup failed: %w", err)
			}
			break
		}
	}

	if err := db.Exec("PRAGMA foreign_keys = OFF").Error; err != nil {
		return backupPath, err
	}
	defer func() {
		_ = db.Exec("PRAGMA foreign_keys = ON").Error
	}()

	err := db.Transaction(func(tx *gorm.DB) error {
		hasSeq := tx.Migrator().HasTable("sqlite_sequence")
		for _, table := range operationalTables {
			if !tx.Migrator().HasTable(table) {
				continue
			}
			if err := tx.Exec(fmt.Sprintf("DELETE FROM %s", table)).Error; err != nil {
				return fmt.Errorf("clear table %s: %w", table, err)
			}
			if hasSeq {
				_ = tx.Exec("DELETE FROM sqlite_sequence WHERE name = ?", table).Error
			}
		}
		// Restore singleton sync_config row in online-only mode (enabled=0).
		if tx.Migrator().HasTable("sync_config") {
			if err := tx.Exec("INSERT OR IGNORE INTO sync_config (id, enabled, interval_seconds, last_status, updated_at) VALUES (1, 0, 60, 'idle', CURRENT_TIMESTAMP)").Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return backupPath, err
	}

	if err := CheckIntegrity(db); err != nil {
		return backupPath, fmt.Errorf("post-reset integrity check failed: %w", err)
	}
	return backupPath, nil
}
