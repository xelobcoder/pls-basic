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
		if err := SeedMasterCatalogue(tx); err != nil {
			return err
		}
		if err := seedCatalogue(tx); err != nil {
			return err
		}
		for _, group := range []string{"payment-modes", "test-categories", "master-test-catalogue", "bundled-test-catalogue"} {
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

type masterCategorySeed struct {
	SourceID    int    `json:"sourceId"`
	Category    string `json:"category"`
	Description string `json:"description"`
}

type masterPanelSeed struct {
	TestID          string  `json:"testId"`
	Name            string  `json:"name"`
	CategoryID      int     `json:"categoryId"`
	Price           float64 `json:"price"`
	HasDrugs        bool    `json:"hasDrugs"`
	ReportTitle     string  `json:"reportTitle"`
	Method          string  `json:"method"`
	Instrumentation string  `json:"instrumentation"`
	UseLiterature   bool    `json:"useLiterature"`
	Literature      string  `json:"literature"`
}

type masterRuleCategorySeed struct {
	SourceCategoryID int    `json:"sourceCategoryId"`
	TestID           string `json:"testId"`
	Name             string `json:"name"`
}

type masterRuleSeed struct {
	TestID             string `json:"testId"`
	Name               string `json:"name"`
	Value              string `json:"value"`
	HasUnits           bool   `json:"hasUnits"`
	Units              string `json:"units"`
	Plan               string `json:"plan"`
	Plain              string `json:"plain"`
	Ordering           int    `json:"ordering"`
	TextReference      string `json:"textReference"`
	UpperLimit         string `json:"upperLimit"`
	LowerLimit         string `json:"lowerLimit"`
	Options            string `json:"options"`
	UnderCategory      bool   `json:"underCategory"`
	SourceCategoryID   *int   `json:"sourceCategoryId"`
	UpperLimitFemale   string `json:"upperLimitFemale"`
	LowerLimitFemale   string `json:"lowerLimitFemale"`
	UpperLimitMale     string `json:"upperLimitMale"`
	LowerLimitMale     string `json:"lowerLimitMale"`
	UpperLimitChildren string `json:"upperLimitChildren"`
	LowerLimitChildren string `json:"lowerLimitChildren"`
	UpperLimitNeonates string `json:"upperLimitNeonates"`
	LowerLimitNeonates string `json:"lowerLimitNeonates"`
}

type MasterCatalogueSeed struct {
	Source         string                   `json:"source"`
	Categories     []masterCategorySeed     `json:"categories"`
	Panels         []masterPanelSeed        `json:"panels"`
	RuleCategories []masterRuleCategorySeed `json:"ruleCategories"`
	Rules          []masterRuleSeed         `json:"rules"`
}

// LoadMasterCatalogue reads and parses the embedded Enterprise master test catalogue.
func LoadMasterCatalogue() (*MasterCatalogueSeed, error) {
	content, err := data.SeedFiles.ReadFile("master_test_catalogue.json")
	if err != nil {
		return nil, err
	}
	var payload MasterCatalogueSeed
	if err := json.Unmarshal(content, &payload); err != nil {
		return nil, err
	}
	return &payload, nil
}

// SeedMasterCatalogue idempotently populates the Enterprise (LOBNOS primelabmaster)
// categories, test panels, rule categories, and test creation rules without overwriting
// existing customized panels or rules.
func SeedMasterCatalogue(tx *gorm.DB) error {
	payload, err := LoadMasterCatalogue()
	if err != nil {
		return err
	}

	sourceCatToLocalID := make(map[int]uint, len(payload.Categories))
	for _, cat := range payload.Categories {
		rec := models.TestCategory{
			Category:    cat.Category,
			Description: cat.Description,
		}
		if err := ensureRecord(tx, "master-category/"+cat.Category, &rec, "CATEGORY = ? COLLATE NOCASE", cat.Category); err != nil {
			return err
		}
		sourceCatToLocalID[cat.SourceID] = rec.ID
	}

	sourceTestIDToLocal := make(map[string]string, len(payload.Panels))
	for _, p := range payload.Panels {
		var existing models.TestPanel
		err := tx.Where("test_id = ? OR name = ? COLLATE NOCASE", p.TestID, p.Name).First(&existing).Error
		if err == nil {
			sourceTestIDToLocal[p.TestID] = existing.TestID
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}

		panel := models.TestPanel{
			TestID:          p.TestID,
			Name:            p.Name,
			Category:        sourceCatToLocalID[p.CategoryID],
			HasDrugs:        p.HasDrugs,
			Price:           p.Price,
			ReportTitle:     p.ReportTitle,
			Method:          p.Method,
			Instrumentation: p.Instrumentation,
			UseLiterature:   p.UseLiterature,
			Literature:      p.Literature,
		}
		if err := ensureRecord(tx, "master-panel/"+p.TestID, &panel, "test_id = ?", p.TestID); err != nil {
			return err
		}
		sourceTestIDToLocal[p.TestID] = panel.TestID
	}

	sourceRuleCatToLocalID := make(map[int]uint, len(payload.RuleCategories))
	for _, rc := range payload.RuleCategories {
		localTestID := sourceTestIDToLocal[rc.TestID]
		if localTestID == "" {
			continue
		}
		var existing models.TestCreationRuleCategory
		err := tx.Where("testid = ? AND name = ? COLLATE NOCASE", localTestID, rc.Name).First(&existing).Error
		if err == nil {
			sourceRuleCatToLocalID[rc.SourceCategoryID] = existing.ID
			continue
		}
		if !errors.Is(err, gorm.ErrRecordNotFound) {
			return err
		}
		catRec := models.TestCreationRuleCategory{
			TestID:    localTestID,
			Name:      rc.Name,
			CreatedBy: 1,
		}
		if err := tx.Create(&catRec).Error; err != nil {
			return err
		}
		sourceRuleCatToLocalID[rc.SourceCategoryID] = catRec.ID
	}

	for _, r := range payload.Rules {
		localTestID := sourceTestIDToLocal[r.TestID]
		if localTestID == "" {
			continue
		}
		var catIDPtr *uint
		if r.SourceCategoryID != nil {
			if localCatID, ok := sourceRuleCatToLocalID[*r.SourceCategoryID]; ok && localCatID > 0 {
				id := localCatID
				catIDPtr = &id
			}
		}
		rule := models.TestCreationRule{
			TestID:             localTestID,
			Name:               r.Name,
			Value:              r.Value,
			HasUnits:           r.HasUnits,
			Units:              r.Units,
			Plan:               models.Plan(r.Plan),
			Plain:              r.Plain,
			Ordering:           r.Ordering,
			TextReference:      r.TextReference,
			UpperLimit:         r.UpperLimit,
			LowerLimit:         r.LowerLimit,
			Options:            r.Options,
			UnderCategory:      r.UnderCategory && catIDPtr != nil,
			CategoryID:         catIDPtr,
			UpperLimitFemale:   r.UpperLimitFemale,
			LowerLimitFemale:   r.LowerLimitFemale,
			UpperLimitMale:     r.UpperLimitMale,
			LowerLimitMale:     r.LowerLimitMale,
			UpperLimitChildren: r.UpperLimitChildren,
			LowerLimitChildren: r.LowerLimitChildren,
			UpperLimitNeonates: r.UpperLimitNeonates,
			LowerLimitNeonates: r.LowerLimitNeonates,
		}
		if err := ensureRule(tx, "master-rule/"+r.TestID+"/"+r.Name, &rule); err != nil {
			return err
		}
	}

	return nil
}
