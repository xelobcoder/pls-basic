package handlers

import (
	"errors"
	"net/url"
	"strconv"
	"strings"

	"primebasic/models"
	"primebasic/seeds"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func (h *TestPanelHandler) ensureMasterTablesSeeded() error {
	return h.repo.DB().Transaction(func(tx *gorm.DB) error {
		return seeds.SeedMasterTables(tx)
	})
}

// GetMasterCatalogue returns all master categories, master panels (with parameter counts),
// and current client table counts. Restricted to SuperAdmin and Developer roles.
func (h *TestPanelHandler) GetMasterCatalogue(c *fiber.Ctx) error {
	if err := h.ensureMasterTablesSeeded(); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	db := h.repo.DB()

	var categories []models.MasterTestCategory
	if err := db.Order("CATEGORY asc").Find(&categories).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	var panels []models.MasterTestPanel
	if err := db.Order("name asc").Find(&panels).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	var masterRuleCount int64
	if err := db.Model(&models.MasterTestCreationRule{}).Count(&masterRuleCount).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	var clientPanelCount int64
	if err := db.Model(&models.TestPanel{}).Count(&clientPanelCount).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	var clientRuleCount int64
	if err := db.Model(&models.TestCreationRule{}).Count(&clientRuleCount).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	type ruleCountRow struct {
		TestID string
		Count  int
	}
	var counts []ruleCountRow
	if err := db.Model(&models.MasterTestCreationRule{}).
		Select("testid as test_id, COUNT(*) as count").
		Group("testid").
		Scan(&counts).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	ruleCountByTestID := make(map[string]int, len(counts))
	for _, row := range counts {
		ruleCountByTestID[row.TestID] = row.Count
	}

	categoryNameByID := make(map[uint]string, len(categories))
	for _, cat := range categories {
		categoryNameByID[cat.ID] = cat.Category
	}

	type masterPanelSummary struct {
		models.MasterTestPanel
		CategoryName   string `json:"categoryName"`
		ParameterCount int    `json:"parameterCount"`
	}

	panelSummaries := make([]masterPanelSummary, 0, len(panels))
	for _, p := range panels {
		panelSummaries = append(panelSummaries, masterPanelSummary{
			MasterTestPanel: p,
			CategoryName:    categoryNameByID[p.Category],
			ParameterCount:  ruleCountByTestID[p.TestID],
		})
	}

	return c.JSON(fiber.Map{
		"source":              "master_database",
		"masterCategoryCount": len(categories),
		"masterPanelCount":    len(panels),
		"masterRuleCount":     masterRuleCount,
		"clientPanelCount":    clientPanelCount,
		"clientRuleCount":     clientRuleCount,
		"categories":          categories,
		"panels":              panelSummaries,
	})
}

// RunMasterCatalogue pre-fills client test tables from the master_test_* tables.
func (h *TestPanelHandler) RunMasterCatalogue(c *fiber.Ctx) error {
	var body struct {
		Mode string `json:"mode"`
	}
	_ = c.BodyParser(&body)
	mode := strings.TrimSpace(strings.ToLower(body.Mode))
	if mode == "" {
		mode = "if_empty"
	}
	if mode != "if_empty" && mode != "sync_missing" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Unsupported mode; expected 'if_empty' or 'sync_missing'"})
	}

	db := h.repo.DB()
	var beforePanels int64
	if err := db.Model(&models.TestPanel{}).Count(&beforePanels).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	var beforeRules int64
	if err := db.Model(&models.TestCreationRule{}).Count(&beforeRules).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	if mode == "if_empty" && beforePanels > 0 {
		return c.JSON(fiber.Map{
			"status":       "skipped",
			"message":      "Client test_panels table is already populated. Existing panels were preserved.",
			"beforePanels": beforePanels,
			"afterPanels":  beforePanels,
			"addedPanels":  0,
			"beforeRules":  beforeRules,
			"afterRules":   beforeRules,
			"addedRules":   0,
		})
	}

	if err := db.Transaction(func(tx *gorm.DB) error {
		return seeds.SeedMasterCatalogue(tx)
	}); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	var afterPanels int64
	if err := db.Model(&models.TestPanel{}).Count(&afterPanels).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	var afterRules int64
	if err := db.Model(&models.TestCreationRule{}).Count(&afterRules).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	status := "prefilled"
	message := "Master catalogue pre-filled into empty client test tables."
	if beforePanels > 0 {
		status = "synced"
		message = "Missing master catalogue panels and parameters synced without overwriting existing records."
	}

	return c.JSON(fiber.Map{
		"status":       status,
		"message":      message,
		"beforePanels": beforePanels,
		"afterPanels":  afterPanels,
		"addedPanels":  afterPanels - beforePanels,
		"beforeRules":  beforeRules,
		"afterRules":   afterRules,
		"addedRules":   afterRules - beforeRules,
	})
}

func (h *TestPanelHandler) CreateMasterCategory(c *fiber.Ctx) error {
	var body struct {
		Category    string `json:"category"`
		Description string `json:"description"`
	}
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}
	name := strings.TrimSpace(body.Category)
	if name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Category name is required"})
	}
	desc := strings.TrimSpace(body.Description)
	if desc == "" {
		desc = "Master catalog"
	}
	db := h.repo.DB()
	var existing models.MasterTestCategory
	if err := db.Where("CATEGORY = ? COLLATE NOCASE", name).First(&existing).Error; err == nil {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "Master category already exists"})
	}
	created := models.MasterTestCategory{Category: name, Description: desc}
	if err := db.Create(&created).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.Status(fiber.StatusCreated).JSON(created)
}

func (h *TestPanelHandler) UpdateMasterCategory(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid category ID"})
	}
	var body struct {
		Category    string `json:"category"`
		Description string `json:"description"`
	}
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}
	name := strings.TrimSpace(body.Category)
	if name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Category name is required"})
	}
	db := h.repo.DB()
	var existing models.MasterTestCategory
	if err := db.First(&existing, uint(id)).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Master category not found"})
	}
	var dup models.MasterTestCategory
	if err := db.Where("CATEGORY = ? COLLATE NOCASE AND ID != ?", name, uint(id)).First(&dup).Error; err == nil {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "Another master category already has that name"})
	}
	existing.Category = name
	if desc := strings.TrimSpace(body.Description); desc != "" {
		existing.Description = desc
	}
	if err := db.Save(&existing).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(existing)
}

func (h *TestPanelHandler) DeleteMasterCategory(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid category ID"})
	}
	db := h.repo.DB()
	var count int64
	if err := db.Model(&models.MasterTestPanel{}).Where("category = ?", uint(id)).Count(&count).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	if count > 0 {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "Cannot delete category while master panels are assigned to it"})
	}
	res := db.Delete(&models.MasterTestCategory{}, uint(id))
	if res.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": res.Error.Error()})
	}
	if res.RowsAffected == 0 {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Master category not found"})
	}
	return c.JSON(fiber.Map{"message": "Master category deleted"})
}

func (h *TestPanelHandler) GetMasterPanel(c *fiber.Ctx) error {
	testID := strings.TrimSpace(c.Params("testId"))
	db := h.repo.DB()
	var panel models.MasterTestPanel
	if err := db.Where("test_id = ?", testID).First(&panel).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Master panel not found"})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(panel)
}

func (h *TestPanelHandler) CreateMasterPanel(c *fiber.Ctx) error {
	var body models.MasterTestPanel
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}
	body.Name = strings.TrimSpace(body.Name)
	body.TestID = strings.TrimSpace(body.TestID)
	if body.Name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Panel name is required"})
	}
	db := h.repo.DB()
	var dup models.MasterTestPanel
	if err := db.Where("name = ? COLLATE NOCASE", body.Name).First(&dup).Error; err == nil {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "A master panel with this name already exists"})
	}
	if body.TestID == "" {
		var maxPrimKey uint
		_ = db.Model(&models.MasterTestPanel{}).Select("COALESCE(MAX(prim_key), 0)").Scan(&maxPrimKey).Error
		candidate := 100300 + int(maxPrimKey)
		for {
			var cCount int64
			_ = db.Model(&models.MasterTestPanel{}).Where("test_id = ?", strconv.Itoa(candidate)).Count(&cCount).Error
			if cCount == 0 {
				break
			}
			candidate++
		}
		body.TestID = strconv.Itoa(candidate)
	} else {
		var idDup models.MasterTestPanel
		if err := db.Where("test_id = ?", body.TestID).First(&idDup).Error; err == nil {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "A master panel with this Test ID already exists"})
		}
	}
	body.PrimKey = 0
	if err := db.Create(&body).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.Status(fiber.StatusCreated).JSON(body)
}

func (h *TestPanelHandler) UpdateMasterPanel(c *fiber.Ctx) error {
	testID := strings.TrimSpace(c.Params("testId"))
	db := h.repo.DB()
	var existing models.MasterTestPanel
	if err := db.Where("test_id = ?", testID).First(&existing).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Master panel not found"})
	}
	var body models.MasterTestPanel
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}
	body.Name = strings.TrimSpace(body.Name)
	if body.Name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Panel name is required"})
	}
	var dup models.MasterTestPanel
	if err := db.Where("name = ? COLLATE NOCASE AND test_id != ?", body.Name, testID).First(&dup).Error; err == nil {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "Another master panel already has this name"})
	}
	body.PrimKey = existing.PrimKey
	body.TestID = existing.TestID
	if err := db.Save(&body).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(body)
}

func (h *TestPanelHandler) DeleteMasterPanel(c *fiber.Ctx) error {
	testID := strings.TrimSpace(c.Params("testId"))
	db := h.repo.DB()
	err := db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("testid = ?", testID).Delete(&models.MasterTestCreationRule{}).Error; err != nil {
			return err
		}
		if err := tx.Where("testid = ?", testID).Delete(&models.MasterTestCreationRuleCategory{}).Error; err != nil {
			return err
		}
		res := tx.Where("test_id = ?", testID).Delete(&models.MasterTestPanel{})
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return gorm.ErrRecordNotFound
		}
		return nil
	})
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Master panel not found"})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"message": "Master panel deleted"})
}

func (h *TestPanelHandler) ListMasterRuleCategories(c *fiber.Ctx) error {
	testID := strings.TrimSpace(c.Params("testId"))
	var categories []models.MasterTestCreationRuleCategory
	if err := h.repo.DB().Where("testid = ?", testID).Order("id asc").Find(&categories).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(categories)
}

func (h *TestPanelHandler) CreateMasterRuleCategory(c *fiber.Ctx) error {
	testID := strings.TrimSpace(c.Params("testId"))
	var body struct {
		Name string `json:"name"`
	}
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}
	name := strings.TrimSpace(body.Name)
	if name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Category name is required"})
	}
	employeeID, _ := c.Locals("employeeId").(uint)
	if employeeID == 0 {
		employeeID = 1
	}
	cat := models.MasterTestCreationRuleCategory{TestID: testID, Name: name, CreatedBy: employeeID}
	if err := h.repo.DB().Create(&cat).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.Status(fiber.StatusCreated).JSON(cat)
}

func (h *TestPanelHandler) DeleteMasterRuleCategory(c *fiber.Ctx) error {
	testID := strings.TrimSpace(c.Params("testId"))
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid category ID"})
	}
	db := h.repo.DB()
	_ = db.Model(&models.MasterTestCreationRule{}).
		Where("testid = ? AND categoryid = ?", testID, uint(id)).
		Updates(map[string]interface{}{"undercategory": false, "categoryid": nil}).Error
	res := db.Where("testid = ? AND id = ?", testID, uint(id)).Delete(&models.MasterTestCreationRuleCategory{})
	if res.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": res.Error.Error()})
	}
	return c.JSON(fiber.Map{"message": "Rule category deleted"})
}

func (h *TestPanelHandler) ListMasterRules(c *fiber.Ctx) error {
	testID := strings.TrimSpace(c.Params("testId"))
	var rules []models.MasterTestCreationRule
	if err := h.repo.DB().Where("testid = ?", testID).Order("ordering asc, id asc").Find(&rules).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(rules)
}

func (h *TestPanelHandler) CreateMasterRule(c *fiber.Ctx) error {
	testID := strings.TrimSpace(c.Params("testId"))
	var body models.MasterTestCreationRule
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}
	body.Name = strings.TrimSpace(body.Name)
	if body.Name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Parameter name is required"})
	}
	if strings.TrimSpace(string(body.Plan)) == "" {
		body.Plan = models.Input
	}
	db := h.repo.DB()
	var panel models.MasterTestPanel
	if err := db.Where("test_id = ?", testID).First(&panel).Error; err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Master panel not found"})
	}
	body.ID = 0
	body.TestID = testID
	if err := db.Create(&body).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.Status(fiber.StatusCreated).JSON(body)
}

func (h *TestPanelHandler) UpdateMasterRule(c *fiber.Ctx) error {
	testID := strings.TrimSpace(c.Params("testId"))
	ruleKey, err := url.PathUnescape(c.Params("ruleKey"))
	if err != nil {
		ruleKey = c.Params("ruleKey")
	}
	db := h.repo.DB()
	var existing models.MasterTestCreationRule
	if id, parseErr := strconv.ParseUint(ruleKey, 10, 32); parseErr == nil {
		err = db.Where("testid = ? AND id = ?", testID, uint(id)).First(&existing).Error
	} else {
		err = db.Where("testid = ? AND name = ?", testID, ruleKey).First(&existing).Error
	}
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Master parameter not found"})
	}
	var body models.MasterTestCreationRule
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}
	body.Name = strings.TrimSpace(body.Name)
	if body.Name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Parameter name is required"})
	}
	if strings.TrimSpace(string(body.Plan)) == "" {
		body.Plan = models.Input
	}
	body.ID = existing.ID
	body.TestID = testID
	if err := db.Save(&body).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(body)
}

func (h *TestPanelHandler) DeleteMasterRule(c *fiber.Ctx) error {
	testID := strings.TrimSpace(c.Params("testId"))
	ruleKey, err := url.PathUnescape(c.Params("ruleKey"))
	if err != nil {
		ruleKey = c.Params("ruleKey")
	}
	db := h.repo.DB()
	var res *gorm.DB
	if id, parseErr := strconv.ParseUint(ruleKey, 10, 32); parseErr == nil {
		res = db.Where("testid = ? AND id = ?", testID, uint(id)).Delete(&models.MasterTestCreationRule{})
	} else {
		res = db.Where("testid = ? AND name = ?", testID, ruleKey).Delete(&models.MasterTestCreationRule{})
	}
	if res.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": res.Error.Error()})
	}
	if res.RowsAffected == 0 {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Master parameter not found"})
	}
	return c.JSON(fiber.Map{"message": "Master parameter deleted"})
}
