package seeds

import (
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"primebasic/data"
	"primebasic/models"
	"reflect"
	"strconv"
	"strings"

	"gorm.io/gorm"
)

func RunAllSeeds(db *gorm.DB) error {
	err := db.Transaction(func(tx *gorm.DB) error {
		for _, mode := range GetDefaultPaymentModes() {
			if err := ensureRecord(tx, "payment-modes/"+mode.Name, &mode, "name = ? COLLATE NOCASE", mode.Name); err != nil {
				return err
			}
		}
		for _, category := range models.GetDefaultCategories() {
			if err := ensureRecord(tx, "test-categories/"+category.Category, &category, "CATEGORY = ? COLLATE NOCASE", category.Category); err != nil {
				return err
			}
		}
		if err := seedCatalogue(tx); err != nil {
			return err
		}
		for _, group := range []string{"payment-modes", "test-categories", "bundled-test-catalogue"} {
			if err := tx.Exec("INSERT INTO seed_versions (name, version, checked_at) VALUES (?, 1, CURRENT_TIMESTAMP) ON CONFLICT(name) DO UPDATE SET version = 1, checked_at = CURRENT_TIMESTAMP", group).Error; err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return fmt.Errorf("mandatory seed verification failed; initialization stopped without resetting existing data: %w", err)
	}
	log.Print("Mandatory payment, category and bundled catalogue seed records verified")
	return nil
}

func ensureRecord(tx *gorm.DB, key string, record interface{}, query string, value interface{}) error {
	var mapping struct{ RecordID uint }
	if err := tx.Raw("SELECT record_id FROM seed_records WHERE seed_key = ?", key).Scan(&mapping).Error; err != nil {
		return err
	}
	if mapping.RecordID != 0 {
		if err := tx.First(record, mapping.RecordID).Error; err == nil {
			return nil
		} else if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
	} else {
		if err := tx.Where(query, value).First(record).Error; err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
	}
	statement := &gorm.Statement{DB: tx}
	if err := statement.Parse(record); err != nil {
		return err
	}
	primary := statement.Schema.PrioritizedPrimaryField
	if primary == nil {
		return fmt.Errorf("seed model has no primary key")
	}
	reflected := reflect.ValueOf(record).Elem()
	current, zero := primary.ValueOf(tx.Statement.Context, reflected)
	if zero {
		if mapping.RecordID != 0 {
			if err := primary.Set(tx.Statement.Context, reflected, mapping.RecordID); err != nil {
				return err
			}
		}
		if err := tx.Create(record).Error; err != nil {
			return err
		}
		current, _ = primary.ValueOf(tx.Statement.Context, reflected)
	}
	return tx.Exec("INSERT INTO seed_records (seed_key, record_id) VALUES (?, ?) ON CONFLICT(seed_key) DO UPDATE SET record_id = excluded.record_id", key, current).Error
}

func seedCatalogue(tx *gorm.DB) error {
	content, err := data.SeedFiles.ReadFile("test_creation_metadata.json")
	if err != nil {
		return err
	}
	var metadata models.TestMetadata
	if err := json.Unmarshal(content, &metadata); err != nil {
		return err
	}
	for _, test := range metadata.Tests {
		var maximum uint
		if err := tx.Model(&models.TestPanel{}).Select("COALESCE(MAX(prim_key), 0)").Scan(&maximum).Error; err != nil {
			return err
		}
		identifier := strconv.FormatUint(uint64(maximum)+10000, 10)
		for {
			var count int64
			if err := tx.Model(&models.TestPanel{}).Where("test_id = ?", identifier).Count(&count).Error; err != nil {
				return err
			}
			if count == 0 {
				break
			}
			maximum++
			identifier = strconv.FormatUint(uint64(maximum)+10000, 10)
		}
		panel := models.TestPanel{TestID: identifier, Name: test.TestInformation.TestName}
		if err := ensureRecord(tx, "catalogue/"+test.Filename, &panel, "name = ? COLLATE NOCASE", panel.Name); err != nil {
			return err
		}
		filename := "migrationseeds/" + test.Filename
		if strings.Contains(test.Filename, "/") || strings.Contains(test.Filename, "\\") {
			return fmt.Errorf("invalid bundled seed filename")
		}
		content, err := data.SeedFiles.ReadFile(filename)
		if err != nil {
			return fmt.Errorf("read bundled catalogue %s: %w", test.Filename, err)
		}
		var definitions models.TestCreationRuleFile
		if err := json.Unmarshal(content, &definitions); err != nil {
			return err
		}
		for _, rule := range definitions.TestCreationRule {
			rule.ID = 0
			rule.TestID = panel.TestID
			if err := ensureRule(tx, "rule/"+test.Filename+"/"+rule.Name, &rule); err != nil {
				return err
			}
		}
	}
	return nil
}

func ensureRule(tx *gorm.DB, key string, rule *models.TestCreationRule) error {
	var existing models.TestCreationRule
	if err := tx.Where("testid = ? AND name = ?", rule.TestID, rule.Name).First(&existing).Error; err == nil {
		*rule = existing
	} else if !errors.Is(err, gorm.ErrRecordNotFound) {
		return err
	}
	return ensureRecord(tx, key, rule, "id = ?", rule.ID)
}
