package handlers

import (
	"primebasic/repository"
	"strconv"
	"time"
	"github.com/gofiber/fiber/v2"
)

type TestResultAuditHandler struct {
	repo *repository.TestResultAuditRepository
}

func NewTestResultAuditHandler(repo *repository.TestResultAuditRepository) *TestResultAuditHandler {
	return &TestResultAuditHandler{repo: repo}
}

func (h *TestResultAuditHandler) GetByTestResultID(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	audits, err := h.repo.GetByTestResultID(uint(id))
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(audits)
}

func (h *TestResultAuditHandler) GetByChangedBy(c *fiber.Ctx) error {
	userID, err := strconv.ParseUint(c.Params("userId"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid user ID"})
	}

	audits, err := h.repo.GetByChangedBy(uint(userID))
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(audits)
}

func (h *TestResultAuditHandler) GetByDateRange(c *fiber.Ctx) error {
	startDate, err := time.Parse("2006-01-02", c.Query("startDate"))
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid start date format"})
	}

	endDate, err := time.Parse("2006-01-02", c.Query("endDate"))
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid end date format"})
	}

	audits, err := h.repo.GetByDateRange(startDate.Format("2006-01-02"), endDate.Format("2006-01-02"))
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(audits)
}

func (h *TestResultAuditHandler) GetByAction(c *fiber.Ctx) error {
	action := c.Params("action")
	if action != "UPDATE" && action != "DELETE" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid action type"})
	}

	audits, err := h.repo.GetByAction(action)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(audits)
}

func (h *TestResultAuditHandler) List(c *fiber.Ctx) error {
	page, _ := strconv.Atoi(c.Query("page", "1"))
	pageSize, _ := strconv.Atoi(c.Query("pageSize", "10"))

	if page < 1 {
		page = 1
	}
	if pageSize < 1 {
		pageSize = 10
	}

	audits, total, err := h.repo.List(page, pageSize)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{
		"data": audits,
		"meta": fiber.Map{
			"page":     page,
			"pageSize": pageSize,
			"total":    total,
			"lastPage": (total + int64(pageSize) - 1) / int64(pageSize),
		},
	})
}