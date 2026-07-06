package handlers

import (
	"primebasic/models"
	"primebasic/repository"
	"strconv"
	"strings"

	"github.com/gofiber/fiber/v2"
)

type OrganizationHandler struct {
	repo *repository.OrganizationRepository
}

func NewOrganizationHandler(repo *repository.OrganizationRepository) *OrganizationHandler {
	return &OrganizationHandler{repo: repo}
}

func (h *OrganizationHandler) Create(c *fiber.Ctx) error {
	var org models.Organization
	if err := c.BodyParser(&org); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error":   "Invalid request body",
			"details": err.Error(),
		})
	}

	if err := h.repo.Create(&org); err != nil {
		if strings.Contains(err.Error(), "idx_organizations_phone") {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{
				"error":   "Phone number already exists",
				"details": err.Error(),
			})
		}
		if strings.Contains(err.Error(), "idx_organizations_email") {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{
				"error":   "Email already exists",
				"details": err.Error(),
			})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error":   "Failed to create organization",
			"details": err.Error(),
		})
	}

	return c.Status(fiber.StatusCreated).JSON(org)
}

func (h *OrganizationHandler) Update(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error":   "Invalid ID format",
			"details": err.Error(),
		})
	}

	var payload map[string]interface{}
	if err := c.BodyParser(&payload); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error":   "Invalid request body",
			"details": err.Error(),
		})
	}

	currentOrg, err := h.repo.GetByID(uint(id))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "Organization not found",
		})
	}

	var org models.Organization
	if err := c.BodyParser(&org); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error":   "Invalid request body",
			"details": err.Error(),
		})
	}

	org.ID = uint(id)
	org.Code = currentOrg.Code
	if _, hasCommission := payload["commission_rate"]; !hasCommission {
		org.CommissionRate = currentOrg.CommissionRate
	}
	if err := h.repo.Update(&org); err != nil {
		if strings.Contains(err.Error(), "idx_organizations_phone") {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{
				"error":   "Phone number already exists",
				"details": err.Error(),
			})
		}
		if strings.Contains(err.Error(), "idx_organizations_email") {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{
				"error":   "Email already exists",
				"details": err.Error(),
			})
		}
		if strings.Contains(err.Error(), "record not found") {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"error":   "Organization not found",
				"details": err.Error(),
			})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error":   "Failed to update organization",
			"details": err.Error(),
		})
	}

	return c.JSON(org)
}

func (h *OrganizationHandler) GetByID(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	org, err := h.repo.GetByID(uint(id))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Organization not found"})
	}

	return c.JSON(org)
}

func (h *OrganizationHandler) GetByCode(c *fiber.Ctx) error {
	code := c.Params("code")
	org, err := h.repo.GetByCode(code)
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Organization not found"})
	}

	return c.JSON(org)
}

func (h *OrganizationHandler) List(c *fiber.Ctx) error {
	page, _ := strconv.Atoi(c.Query("page", "1"))
	pageSize, _ := strconv.Atoi(c.Query("pageSize", "10"))
	q := strings.TrimSpace(c.Query("q", ""))

	orgs, total, err := h.repo.List(page, pageSize, q)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{
		"data": orgs,
		"meta": fiber.Map{
			"page":     page,
			"pageSize": pageSize,
			"total":    total,
			"lastPage": (total + int64(pageSize) - 1) / int64(pageSize),
		},
	})
}

func (h *OrganizationHandler) Delete(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	if err := h.repo.Delete(uint(id)); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "Organization deleted successfully"})
}

func (h *OrganizationHandler) GetByType(c *fiber.Ctx) error {
	orgType := c.Params("type")
	orgs, err := h.repo.GetByType(orgType)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(orgs)
}
