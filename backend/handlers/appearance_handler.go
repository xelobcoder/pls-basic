package handlers

import (
	"errors"
	"time"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type AppearanceSettings struct {
	ID               uint      `json:"-" gorm:"primaryKey"`
	Layout           string    `json:"layout"`
	FontFamily       string    `json:"fontFamily"`
	ReportFontFamily string    `json:"reportFontFamily"`
	PrimaryColor     string    `json:"primaryColor"`
	UpdatedAt        time.Time `json:"updatedAt"`
}

func (AppearanceSettings) TableName() string { return "appearance_settings" }

type AppearanceHandler struct{ db *gorm.DB }

func NewAppearanceHandler(db *gorm.DB) *AppearanceHandler { return &AppearanceHandler{db: db} }

func (h *AppearanceHandler) Get(c *fiber.Ctx) error {
	settings := AppearanceSettings{}
	err := h.db.First(&settings, 1).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		settings = AppearanceSettings{ID: 1, Layout: "portal", FontFamily: "ubuntu", ReportFontFamily: "times-new-roman", PrimaryColor: "ghana-blue"}
	} else if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to load appearance settings"})
	}
	if settings.PrimaryColor == "" {
		settings.PrimaryColor = "ghana-blue"
	}
	return c.JSON(settings)
}

func (h *AppearanceHandler) GetPublicTheme(c *fiber.Ctx) error {
	settings := AppearanceSettings{}
	err := h.db.First(&settings, 1).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return c.JSON(fiber.Map{"primaryColor": "ghana-blue", "fontFamily": "ubuntu"})
	}
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to load theme"})
	}
	primaryColor := settings.PrimaryColor
	if primaryColor == "" {
		primaryColor = "ghana-blue"
	}
	fontFamily := settings.FontFamily
	if fontFamily == "" {
		fontFamily = "ubuntu"
	}
	return c.JSON(fiber.Map{"primaryColor": primaryColor, "fontFamily": fontFamily})
}

func (h *AppearanceHandler) Update(c *fiber.Ctx) error {
	var settings AppearanceSettings
	if err := c.BodyParser(&settings); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid appearance settings"})
	}
	if settings.PrimaryColor == "" {
		settings.PrimaryColor = "ghana-blue"
	}
	validLayout := settings.Layout == "classical" || settings.Layout == "slack" || settings.Layout == "portal"
	validColor := settings.PrimaryColor == "ghana-blue" || settings.PrimaryColor == "prime-green"
	fonts := map[string]bool{"ubuntu": true, "raleway": true, "inter": true, "lato": true, "open-sans": true, "candara": true, "segoe-ui": true, "roboto": true, "nunito-sans": true, "source-sans-3": true, "poppins": true, "ibm-plex-sans": true, "noto-sans": true, "work-sans": true, "dm-sans": true, "public-sans": true, "fira-sans": true, "lexend-deca": true}
	if !validLayout || !validColor || !fonts[settings.FontFamily] || !(fonts[settings.ReportFontFamily] || settings.ReportFontFamily == "times-new-roman") {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Select a supported PLS layout, primary color, and font family"})
	}
	settings.ID = 1
	settings.UpdatedAt = time.Now().UTC()
	if err := h.db.Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "id"}}, DoUpdates: clause.AssignmentColumns([]string{"layout", "font_family", "report_font_family", "primary_color", "updated_at"})}).Create(&settings).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Appearance settings could not be saved"})
	}
	return c.JSON(settings)
}
