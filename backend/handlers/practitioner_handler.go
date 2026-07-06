package handlers

import (
	"primebasic/models"
	"primebasic/repository"
	"strconv"
	"strings"

	"github.com/gofiber/fiber/v2"
)

type PractitionerHandler struct {
	repo *repository.PractitionerRepository
}

func NewPractitionerHandler(repo *repository.PractitionerRepository) *PractitionerHandler {
	return &PractitionerHandler{repo: repo}
}

func (h *PractitionerHandler) Create(c *fiber.Ctx) error {
	var practitioner models.Practitioner
	if err := c.BodyParser(&practitioner); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	if err := h.repo.Create(&practitioner); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.Status(fiber.StatusCreated).JSON(practitioner)
}

func (h *PractitionerHandler) GetByID(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	practitioner, err := h.repo.GetByID(uint(id))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Practitioner not found"})
	}

	return c.JSON(practitioner)
}

func (h *PractitionerHandler) List(c *fiber.Ctx) error {
	page, _ := strconv.Atoi(c.Query("page", "1"))
	pageSize, _ := strconv.Atoi(c.Query("pageSize", "10"))
	q := strings.TrimSpace(c.Query("q", ""))

	practitioners, total, err := h.repo.List(page, pageSize, q)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{
		"data": practitioners,
		"meta": fiber.Map{
			"page":     page,
			"pageSize": pageSize,
			"total":    total,
			"lastPage": (total + int64(pageSize) - 1) / int64(pageSize),
		},
	})
}

func (h *PractitionerHandler) Update(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	var payload map[string]interface{}
	if err := c.BodyParser(&payload); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid request body"})
	}

	currentPractitioner, err := h.repo.GetByID(uint(id))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Practitioner not found"})
	}

	var updatedPractitioner models.Practitioner
	if err := c.BodyParser(&updatedPractitioner); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid request body"})
	}

	updatedPractitioner.ID = uint(id)
	updatedPractitioner.Code = currentPractitioner.Code
	updatedPractitioner.CreatedAt = currentPractitioner.CreatedAt
	if updatedPractitioner.Email == nil || *updatedPractitioner.Email == "" {
		updatedPractitioner.Email = currentPractitioner.Email
	}
	if updatedPractitioner.Phone == nil || *updatedPractitioner.Phone == "" {
		updatedPractitioner.Phone = currentPractitioner.Phone
	}
	if _, hasCommission := payload["commission_rate"]; !hasCommission {
		updatedPractitioner.CommissionRate = currentPractitioner.CommissionRate
	}

	if err := h.repo.Update(&updatedPractitioner); err != nil {
		if strings.Contains(err.Error(), "idx_practitioners_phone") {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "Phone number already exists"})
		}
		if strings.Contains(err.Error(), "idx_practitioners_email") {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "Email already exists"})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to update practitioner"})
	}

	return c.JSON(updatedPractitioner)
}

func (h *PractitionerHandler) Delete(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	if err := h.repo.Delete(uint(id)); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "Practitioner deleted successfully"})
}

func (h *PractitionerHandler) GetByOrganization(c *fiber.Ctx) error {
	orgID, err := strconv.ParseUint(c.Params("orgId"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid Organization ID"})
	}

	practitioners, err := h.repo.GetByOrganization(uint(orgID))
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(practitioners)
}

func (h *PractitionerHandler) GetByOccupation(c *fiber.Ctx) error {
	occupation := c.Params("occupation")
	practitioners, err := h.repo.GetByOccupation(occupation)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(practitioners)
}

func (h *PractitionerHandler) SearchByName(c *fiber.Ctx) error {
	name := c.Query("name")
	if name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Name parameter is required"})
	}

	practitioners, err := h.repo.SearchByName(name)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(practitioners)
}
