package handlers

import (
	"primebasic/models"
	"primebasic/repository"
	"strconv"
	"strings"

	"github.com/gofiber/fiber/v2"
)

type TestRuleHandler struct {
	repo *repository.TestRuleRepository
}

func NewTestRuleHandler(repo *repository.TestRuleRepository) *TestRuleHandler {
	return &TestRuleHandler{repo: repo}
}

func (h *TestRuleHandler) Create(c *fiber.Ctx) error {
	var rule models.TestCreationRule
	if err := c.BodyParser(&rule); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	switch rule.Plan {
	case models.Limits:
		// Accept if demographic limits are provided (any of male/female/children/neonates)
		hasDemographicLimits := rule.LowerLimitMale != "" || rule.UpperLimitMale != "" ||
			rule.LowerLimitFemale != "" || rule.UpperLimitFemale != "" ||
			rule.LowerLimitChildren != "" || rule.UpperLimitChildren != "" ||
			rule.LowerLimitNeonates != "" || rule.UpperLimitNeonates != ""
		// If no demographic limits, require the general upper/lower limits
		if !hasDemographicLimits {
			if rule.UpperLimit == "" || rule.LowerLimit == "" {
				return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Upper and lower limits are required for limit type"})
			}
		}

	case models.Options:
		if rule.Options == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Options are required for options type"})
		}
		if len(rule.Options) > 0 && !strings.Contains(rule.Options, ",") {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Options must be comma-separated"})
		}

	case models.TextReference:
		if rule.TextReference == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Text reference is required"})
		}

	case models.GreaterLess, models.GreaterLessEqualTo:
		if rule.TextReference == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Reference value is required for compare type"})
		}
	}

	if err := h.repo.Create(&rule); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.Status(fiber.StatusCreated).JSON(rule)
}

func (h *TestRuleHandler) GetByID(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	rule, err := h.repo.GetByID(uint(id))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Rule not found"})
	}

	return c.JSON(rule)
}

func (h *TestRuleHandler) GetByTestID(c *fiber.Ctx) error {
	testID := c.Params("testId")
	rules, err := h.repo.GetByTestID(testID)
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Rules not found"})
	}

	return c.JSON(rules)
}

func (h *TestRuleHandler) Update(c *fiber.Ctx) error {
	var rule models.TestCreationRule
	if err := c.BodyParser(&rule); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	if err := h.repo.Update(&rule); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(rule)
}

func (h *TestRuleHandler) Delete(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	if err := h.repo.Delete(uint(id)); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "Rule deleted successfully"})
}

func (h *TestRuleHandler) List(c *fiber.Ctx) error {
	rules, err := h.repo.List()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(rules)
}

func (h *TestRuleHandler) BulkUpdate(c *fiber.Ctx) error {
	testID := c.Params("testId")
	var rules []models.TestCreationRule

	if err := c.BodyParser(&rules); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	for _, rule := range rules {
		if rule.TestID != testID {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "All rules must belong to the same test ID",
			})
		}
	}

	if err := h.repo.BulkUpdate(testID, rules); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "Rules updated successfully"})
}
