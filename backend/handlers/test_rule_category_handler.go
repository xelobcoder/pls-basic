package handlers

import (
	"github.com/gofiber/fiber/v2"
	"primebasic/models"
	"primebasic/repository"
	"strconv"
)

type TestRuleCategoryHandler struct {
	repo *repository.TestRuleCategoryRepository
}

func NewTestRuleCategoryHandler(repo *repository.TestRuleCategoryRepository) *TestRuleCategoryHandler {
	return &TestRuleCategoryHandler{repo: repo}
}

func (h *TestRuleCategoryHandler) Create(c *fiber.Ctx) error {
	var category models.TestCreationRuleCategory
	if err := c.BodyParser(&category); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	if err := h.repo.Create(&category); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.Status(fiber.StatusCreated).JSON(category)
}

func (h *TestRuleCategoryHandler) GetByID(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	category, err := h.repo.GetByID(uint(id))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Category not found"})
	}

	return c.JSON(category)
}

func (h *TestRuleCategoryHandler) GetByTestID(c *fiber.Ctx) error {
	testID := c.Params("testId")
	categories, err := h.repo.GetByTestID(testID)
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Categories not found"})
	}

	return c.JSON(categories)
}

func (h *TestRuleCategoryHandler) Update(c *fiber.Ctx) error {
	var category models.TestCreationRuleCategory
	if err := c.BodyParser(&category); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	if err := h.repo.Update(&category); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(category)
}

func (h *TestRuleCategoryHandler) Delete(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	if err := h.repo.Delete(uint(id)); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "Category deleted successfully"})
}

func (h *TestRuleCategoryHandler) List(c *fiber.Ctx) error {
	categories, err := h.repo.List()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(categories)
}
