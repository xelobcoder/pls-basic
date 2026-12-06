package config

import (
	"fmt"
	"os"
	"regexp"
	"sort"
	"strings"
	"time"

	"gorm.io/gorm"
)

type SnapshotTable struct {
	Name      string      `json:"name"`
	CreateSQL string      `json:"createSQL"`
	Columns   []string    `json:"columns"`
	Rows      [][]*string `json:"rows"`
}

type DatabaseSnapshot struct {
	Format    int             `json:"format"`
	CreatedAt time.Time       `json:"createdAt"`
	Tables    []SnapshotTable `json:"tables"`
}

type MigrationReport struct {
	CompletedAt       time.Time        `json:"completedAt"`
	Counts            map[string]int64 `json:"rowCounts"`
	IntegrityVerified bool             `json:"integrityVerified"`
}

func ImportSnapshot(snapshot DatabaseSnapshot, destination string) (*MigrationReport, error) {
	if snapshot.Format != 1 || len(snapshot.Tables) == 0 {
		return nil, fmt.Errorf("unsupported or empty source snapshot")
	}
	file, err := os.OpenFile(destination, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return nil, fmt.Errorf("import requires a new destination; existing databases are never overwritten: %w", err)
	}
	file.Close()
	db, err := OpenSQLite(destination)
	if err != nil {
		return nil, err
	}
	connection, _ := db.DB()
	defer connection.Close()
	if err := MigrateSQLite(db); err != nil {
		return nil, err
	}
	order := []string{"clients", "organizations", "practitioners", "roles", "drug_categories", "drugs", "test_categories", "test_panels", "test_panel_drugs", "testcreationrulecategories", "testcreationrules", "billings", "services", "test_ascension", "test_results", "test_result_comments", "test_results_audit", "paymentmodes", "payment_histories", "billing_audits", "billing_daily_summary", "facillity", "report_settings"}
	priority := make(map[string]int)
	for index, name := range order {
		priority[name] = index
	}
	tables := append([]SnapshotTable(nil), snapshot.Tables...)
	sort.SliceStable(tables, func(left, right int) bool { return priority[tables[left].Name] < priority[tables[right].Name] })
	identifier := regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*$`)
	report := &MigrationReport{Counts: make(map[string]int64)}
	err = db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("PRAGMA defer_foreign_keys=ON").Error; err != nil {
			return err
		}
		seen := make(map[string]bool)
		for _, table := range tables {
			if !identifier.MatchString(table.Name) || seen[table.Name] || !tx.Migrator().HasTable(table.Name) || table.Name == "schema_migrations" || table.Name == "application_secrets" {
				return fmt.Errorf("source table %q requires a reviewed schema mapping; no imported records were committed", table.Name)
			}
			seen[table.Name] = true
			columns, err := tx.Migrator().ColumnTypes(table.Name)
			if err != nil {
				return err
			}
			available := make(map[string]bool)
			for _, column := range columns {
				available[strings.ToLower(column.Name())] = true
			}
			quoted := make([]string, len(table.Columns))
			placeholders := make([]string, len(table.Columns))
			for index, column := range table.Columns {
				if !identifier.MatchString(column) || !available[strings.ToLower(column)] {
					return fmt.Errorf("source column %s.%s needs explicit mapping; import aborted", table.Name, column)
				}
				quoted[index] = `"` + column + `"`
				placeholders[index] = "?"
			}
			for _, row := range table.Rows {
				if len(row) != len(table.Columns) {
					return fmt.Errorf("source row width differs from schema in %s", table.Name)
				}
				values := make([]interface{}, len(row))
				for index, value := range row {
					if value != nil {
						values[index] = *value
					}
					if table.Name == "roles" && strings.EqualFold(table.Columns[index], "password") && (value == nil || !strings.HasPrefix(*value, "$2")) {
						return fmt.Errorf("legacy user passwords require a reviewed reset process; import aborted without changing source")
					}
				}
				statement := `INSERT INTO "` + table.Name + `" (` + strings.Join(quoted, ",") + ") VALUES (" + strings.Join(placeholders, ",") + ")"
				if err := tx.Exec(statement, values...).Error; err != nil {
					return fmt.Errorf("import table %s failed; transaction rolled back", table.Name)
				}
			}
			var count int64
			if err := tx.Table(table.Name).Count(&count).Error; err != nil {
				return err
			}
			if count != int64(len(table.Rows)) {
				return fmt.Errorf("row count mismatch in %s", table.Name)
			}
			report.Counts[table.Name] = count
		}
		if err := CheckIntegrity(tx); err != nil {
			return err
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	report.CompletedAt = time.Now().UTC()
	report.IntegrityVerified = true
	return report, nil
}
