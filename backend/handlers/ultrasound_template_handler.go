package handlers

import (
	"primebasic/models"
	"strconv"
	"strings"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

type UltrasoundTemplateHandler struct {
	db *gorm.DB
}

func NewUltrasoundTemplateHandler(db *gorm.DB) *UltrasoundTemplateHandler {
	return &UltrasoundTemplateHandler{db: db}
}

func (h *UltrasoundTemplateHandler) List(c *fiber.Ctx) error {
	testID := strings.TrimSpace(c.Query("testId"))
	includeAll := c.QueryBool("all", false)

	query := h.db.Model(&models.UltrasoundTemplate{})
	if testID != "" && !includeAll {
		query = query.Where("test_id = ?", testID)
	}

	var templates []models.UltrasoundTemplate
	if err := query.Order("title ASC, id DESC").Find(&templates).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to load ultrasound templates"})
	}
	return c.JSON(fiber.Map{"data": templates})
}

func (h *UltrasoundTemplateHandler) GetByID(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid template ID"})
	}

	var tmpl models.UltrasoundTemplate
	if err := h.db.First(&tmpl, uint(id)).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Template not found"})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to load template"})
	}
	return c.JSON(tmpl)
}

func (h *UltrasoundTemplateHandler) Create(c *fiber.Ctx) error {
	var body struct {
		TestID  string `json:"testId"`
		Title   string `json:"title"`
		Content string `json:"content"`
	}
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid request body"})
	}

	title := strings.TrimSpace(body.Title)
	if title == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Template title is required"})
	}
	if strings.TrimSpace(body.Content) == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Template content is required"})
	}

	var createdBy uint
	if userID, ok := c.Locals("employeeId").(uint); ok {
		createdBy = userID
	}

	tmpl := models.UltrasoundTemplate{
		TestID:    strings.TrimSpace(body.TestID),
		Title:     title,
		Content:   body.Content,
		CreatedBy: createdBy,
	}

	if err := h.db.Create(&tmpl).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to create template"})
	}
	return c.Status(fiber.StatusCreated).JSON(tmpl)
}

func (h *UltrasoundTemplateHandler) Update(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid template ID"})
	}

	var tmpl models.UltrasoundTemplate
	if err := h.db.First(&tmpl, uint(id)).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Template not found"})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to load template"})
	}

	var body struct {
		TestID  *string `json:"testId"`
		Title   *string `json:"title"`
		Content *string `json:"content"`
	}
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid request body"})
	}

	if body.TestID != nil {
		tmpl.TestID = strings.TrimSpace(*body.TestID)
	}
	if body.Title != nil {
		trimmed := strings.TrimSpace(*body.Title)
		if trimmed == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Template title is required"})
		}
		tmpl.Title = trimmed
	}
	if body.Content != nil {
		if strings.TrimSpace(*body.Content) == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Template content is required"})
		}
		tmpl.Content = *body.Content
	}

	if err := h.db.Save(&tmpl).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to update template"})
	}
	return c.JSON(tmpl)
}

func (h *UltrasoundTemplateHandler) Delete(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid template ID"})
	}

	res := h.db.Delete(&models.UltrasoundTemplate{}, uint(id))
	if res.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to delete template"})
	}
	if res.RowsAffected == 0 {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Template not found"})
	}
	return c.JSON(fiber.Map{"success": true, "message": "Template deleted"})
}
