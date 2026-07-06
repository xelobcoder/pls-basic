package handlers

import (
	"github.com/gofiber/fiber/v2"
	"primebasic/models"
	"primebasic/repository"
	"strconv"
)

type TestAscensionHandler struct {
	repo *repository.TestAscensionRepository
}

func NewTestAscensionHandler(repo *repository.TestAscensionRepository) *TestAscensionHandler {
	return &TestAscensionHandler{repo: repo}
}

func (h *TestAscensionHandler) Create(c *fiber.Ctx) error {
	var test models.TestAscension
	if err := c.BodyParser(&test); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	if err := h.repo.Create(&test); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.Status(fiber.StatusCreated).JSON(test)
}

func (h *TestAscensionHandler) GetByID(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	test, err := h.repo.GetByID(uint(id))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Test not found"})
	}

	return c.JSON(test)
}

func (h *TestAscensionHandler) List(c *fiber.Ctx) error {
	tests, err := h.repo.List()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(tests)
}

func (h *TestAscensionHandler) GetByServiceID(c *fiber.Ctx) error {
	serviceID, err := strconv.ParseUint(c.Params("serviceId"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid Service ID"})
	}

	tests, err := h.repo.GetByServiceID(uint(serviceID))
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(tests)
}

func (h *TestAscensionHandler) GetByBillingID(c *fiber.Ctx) error {
	billingID, err := strconv.ParseUint(c.Params("billingId"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid Billing ID"})
	}

	tests, err := h.repo.GetByBillingID(uint(billingID))
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(tests)
}

func (h *TestAscensionHandler) Update(c *fiber.Ctx) error {
	var test models.TestAscension
	if err := c.BodyParser(&test); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	if err := h.repo.Update(&test); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(test)
}

func (h *TestAscensionHandler) Delete(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	if err := h.repo.Delete(uint(id)); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "Test deleted successfully"})
}