package handlers

import (
	"encoding/json"
	"errors"
	"time"

	"primebasic/models"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type ReportSettingsHandler struct{ db *gorm.DB }

func NewReportSettingsHandler(db *gorm.DB) *ReportSettingsHandler {
	return &ReportSettingsHandler{db: db}
}

func (h *ReportSettingsHandler) Get(c *fiber.Ctx) error {
	settings, err := loadReportSettings(h.db)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to load report settings"})
	}
	return c.JSON(settings)
}

func (h *ReportSettingsHandler) Update(c *fiber.Ctx) error {
	var body map[string]interface{}
	if err := json.Unmarshal(c.Body(), &body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid report settings"})
	}
	if data, ok := body["data"].(map[string]interface{}); ok {
		body = data
	}
	if len(body) == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Report settings cannot be empty"})
	}

	settings := mergeSettingsMaps(models.DefaultReportSettings(), body)
	raw, err := json.Marshal(settings)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Report settings could not be encoded"})
	}

	record := models.ReportSettingsRecord{ID: 1, Settings: raw, UpdatedAt: time.Now().UTC()}
	if err := h.db.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "id"}},
		DoUpdates: clause.AssignmentColumns([]string{"settings", "updated_at"}),
	}).Create(&record).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Report settings could not be saved"})
	}
	return c.JSON(settings)
}

func (h *ReportSettingsHandler) GetResultEntrySettings(c *fiber.Ctx) error {
	var record struct {
		ResultEntrySettings string `gorm:"column:result_entry_settings"`
	}
	err := h.db.Table("report_settings").Select("result_entry_settings").Where("id = 1").Scan(&record).Error
	if err != nil || record.ResultEntrySettings == "" {
		return c.JSON(models.DefaultResultEntrySettings())
	}
	var settings map[string]interface{}
	if err := json.Unmarshal([]byte(record.ResultEntrySettings), &settings); err != nil || len(settings) == 0 {
		return c.JSON(models.DefaultResultEntrySettings())
	}
	return c.JSON(settings)
}

func (h *ReportSettingsHandler) UpdateResultEntrySettings(c *fiber.Ctx) error {
	var body map[string]interface{}
	if err := json.Unmarshal(c.Body(), &body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid result entry settings"})
	}
	if data, ok := body["data"].(map[string]interface{}); ok {
		body = data
	}
	if len(body) == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Result entry settings cannot be empty"})
	}
	raw, err := json.Marshal(mergeSettingsMaps(models.DefaultResultEntrySettings(), body))
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Result entry settings could not be encoded"})
	}
	var existing models.ReportSettingsRecord
	err = h.db.First(&existing, 1).Error
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Result entry settings could not be loaded"})
	}
	reportSettings := existing.Settings
	if len(reportSettings) == 0 {
		reportSettings = models.DefaultReportSettingsJSON()
	}
	record := models.ReportSettingsRecord{
		ID:                  1,
		Settings:            reportSettings,
		ResultEntrySettings: raw,
		UpdatedAt:           time.Now().UTC(),
	}
	if err := h.db.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "id"}},
		DoUpdates: clause.AssignmentColumns([]string{"result_entry_settings", "updated_at"}),
	}).Create(&record).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Result entry settings could not be saved"})
	}
	return c.JSON(json.RawMessage(raw))
}

func mergeSettingsMaps(base, override map[string]interface{}) map[string]interface{} {
	result := make(map[string]interface{}, len(base)+len(override))
	for key, value := range base {
		result[key] = value
	}
	for key, value := range override {
		baseMap, baseIsMap := result[key].(map[string]interface{})
		overrideMap, overrideIsMap := value.(map[string]interface{})
		if baseIsMap && overrideIsMap {
			result[key] = mergeSettingsMaps(baseMap, overrideMap)
			continue
		}
		result[key] = value
	}
	return result
}
