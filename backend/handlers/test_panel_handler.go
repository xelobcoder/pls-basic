package handlers

import (
	"strings"

	"primebasic/models"
	"primebasic/repository"

	"github.com/gofiber/fiber/v2"
)

type TestPanelHandler struct {
	repo *repository.TestPanelRepository
}

func NewTestPanelHandler(repo *repository.TestPanelRepository) *TestPanelHandler {
	return &TestPanelHandler{repo: repo}
}

func (h *TestPanelHandler) Create(c *fiber.Ctx) error {
	var panel models.TestPanel
	if err := c.BodyParser(&panel); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	if err := h.repo.Create(&panel); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.Status(fiber.StatusCreated).JSON(panel)
}

func (h *TestPanelHandler) GetByID(c *fiber.Ctx) error {
	id := c.Params("id")
	if id == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	panel, err := h.repo.GetByID(id)
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Test panel not found"})
	}

	return c.JSON(panel)
}

func (h *TestPanelHandler) GetByTestID(c *fiber.Ctx) error {
	testID := c.Params("testId")
	panel, err := h.repo.GetByTestID(testID)
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Test panel not found"})
	}

	return c.JSON(panel)
}

func (h *TestPanelHandler) List(c *fiber.Ctx) error {
	panels, err := h.repo.List()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(panels)
}

func (h *TestPanelHandler) ListWithRules(c *fiber.Ctx) error {
	panels, err := h.repo.GetPanelsWithRules()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	rules, err := h.repo.GetAllRules()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	type PanelWithRules struct {
		models.TestPanel
		Rules []models.TestCreationRule `json:"rules"`
	}

	var response []PanelWithRules
	for _, panel := range panels {
		panelRules := make([]models.TestCreationRule, 0)
		for _, rule := range rules {
			if rule.TestID == panel.TestID {
				panelRules = append(panelRules, rule)
			}
		}
		response = append(response, PanelWithRules{
			TestPanel: panel,
			Rules:     panelRules,
		})
	}

	return c.JSON(response)
}

func (h *TestPanelHandler) Update(c *fiber.Ctx) error {
	testID := c.Params("testId")
	if testID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Test ID is required"})
	}

	// Get existing panel
	existingPanel, err := h.repo.GetByTestID(testID)
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Test panel not found"})
	}

	// Parse update data
	var updateData models.TestPanel
	if err := c.BodyParser(&updateData); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	// Preserve the TestID and PrimKey
	updateData.TestID = existingPanel.TestID
	updateData.PrimKey = existingPanel.PrimKey

	if err := h.repo.Update(&updateData); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(updateData)
}

func (h *TestPanelHandler) Delete(c *fiber.Ctx) error {
	testID := c.Params("testId")
	if testID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Test ID is required"})
	}

	if err := h.repo.DeleteByTestID(testID); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "Test panel deleted successfully"})
}

func (h *TestPanelHandler) BulkUpdatePrices(c *fiber.Ctx) error {
	type bulkUpdatePriceItem struct {
		TestID         string  `json:"testId"`
		Price          float64 `json:"price"`
		CorporatePrice float64 `json:"corporatePrice"`
		NhisPrice      float64 `json:"nhisPrice"`
		PhisPrice      float64 `json:"phisPrice"`
		StaffPrice     float64 `json:"staffPrice"`
		InsurancePrice float64 `json:"insurancePrice"`
		PartnerPrice   float64 `json:"partnerPrice"`
	}

	type bulkUpdatePriceRequest struct {
		Updates []bulkUpdatePriceItem `json:"updates"`
	}

	var req bulkUpdatePriceRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	if len(req.Updates) == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "No updates provided"})
	}

	updates := make([]repository.TestPanelBulkPriceUpdate, 0, len(req.Updates))
	for _, item := range req.Updates {
		testID := strings.TrimSpace(item.TestID)
		if testID == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Each item must have testId"})
		}

		updates = append(updates, repository.TestPanelBulkPriceUpdate{
			TestID:         testID,
			Price:          item.Price,
			CorporatePrice: item.CorporatePrice,
			NhisPrice:      item.NhisPrice,
			PhisPrice:      item.PhisPrice,
			StaffPrice:     item.StaffPrice,
			InsurancePrice: item.InsurancePrice,
			PartnerPrice:   item.PartnerPrice,
		})
	}

	if err := h.repo.BulkUpdatePrices(updates); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "Prices updated successfully", "count": len(updates)})
}

func (h *TestPanelHandler) GetDrugsByTestID(c *fiber.Ctx) error {
	testID := strings.TrimSpace(c.Params("testId"))
	if testID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Test ID is required"})
	}

	drugs, err := h.repo.GetDrugsByTestID(testID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"testId": testID, "drugs": drugs})
}

func (h *TestPanelHandler) UpdateDrugsByTestID(c *fiber.Ctx) error {
	testID := strings.TrimSpace(c.Params("testId"))
	if testID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Test ID is required"})
	}

	type updateDrugLinksRequest struct {
		DrugIDs []string `json:"drugIds"`
	}

	var req updateDrugLinksRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	cleanDrugIDs := make([]string, 0, len(req.DrugIDs))
	seen := make(map[string]struct{}, len(req.DrugIDs))
	for _, rawID := range req.DrugIDs {
		drugID := strings.TrimSpace(rawID)
		if drugID == "" {
			continue
		}
		if _, exists := seen[drugID]; exists {
			continue
		}
		seen[drugID] = struct{}{}
		cleanDrugIDs = append(cleanDrugIDs, drugID)
	}

	if err := h.repo.SetDrugsByTestID(testID, cleanDrugIDs); err != nil {
		if strings.Contains(err.Error(), "not found") {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": err.Error()})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	drugs, err := h.repo.GetDrugsByTestID(testID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{
		"message": "Drug links updated successfully",
		"testId":  testID,
		"drugs":   drugs,
	})
}
