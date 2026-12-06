package handlers

import (
	"encoding/json"
	"errors"
	"fmt"
	"primebasic/models"
	"primebasic/repository"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

type TestResultHandler struct {
	repo            *repository.TestResultRepository
	services        *repository.ServiceRepository
	role            *repository.RoleRepository
	testPanelRepo   *repository.TestPanelRepository
	db              *gorm.DB
	wkhtmltopdfPath string
	templatesDir    string
}

// Update constructor
func NewTestResultHandler(
	repo *repository.TestResultRepository,
	services *repository.ServiceRepository,
	role *repository.RoleRepository,
	testPanelRepo *repository.TestPanelRepository,
	db *gorm.DB,
) *TestResultHandler {
	return &TestResultHandler{
		repo:          repo,
		services:      services,
		role:          role,
		testPanelRepo: testPanelRepo,
		db:            db,
	}
}

func (h *TestResultHandler) Create(c *fiber.Ctx) error {
	// Parse body as raw JSON to preserve nested structures
	bodyRaw := c.Body()

	var bodyData map[string]interface{}
	if err := json.Unmarshal(bodyRaw, &bodyData); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	result := models.TestResult{}

	// Extract ServiceID
	if v, ok := bodyData["serviceid"].(float64); ok {
		result.ServiceID = uint(v)
	}

	// Extract TestID if provided
	if v, ok := bodyData["testId"].(string); ok {
		result.TestID = v
	}

	// Extract ResultEntryBy if provided
	if v, ok := bodyData["resultEntryBy"].(float64); ok {
		result.ResultEntryBy = uint(v)
	}

	// Directly assign results array as JSON bytes
	if resultsRaw, ok := bodyData["results"]; ok && resultsRaw != nil {
		if resultsJSON, err := json.Marshal(resultsRaw); err == nil {
			result.Results = resultsJSON
		}
	}

	service, err := h.services.GetByID(result.ServiceID)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid service ID"})
	}

	if service.PatientID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Patient ID not found in service"})
	}

	if result.TestID == "" {
		result.TestID = service.TestID
	}

	result.PatientID = service.PatientID
	result.Year = time.Now().Year()
	result.Month = int(time.Now().Month())
	result.Day = time.Now().Day()
	result.Status = "completed"
	result.ResultEntryBy, _ = c.Locals("employeeId").(uint)

	// Fetch test creation rules and set their IDs
	if service.TestID != "" {
		rules, err := h.repo.GetTestCreationRules(service.TestID)
		if err == nil {
			if ruleList, ok := rules.([]models.TestCreationRule); ok {
				ruleIDs := make([]uint, len(ruleList))
				nameToID := make(map[string]uint)
				for i, rule := range ruleList {
					ruleIDs[i] = rule.ID
					nameToID[rule.Name] = rule.ID
				}
				ruleIDsJSON, _ := json.Marshal(ruleIDs)
				result.TestCreationRuleIDs = ruleIDsJSON

				// Replace "name" with "id" in results and sanitize drug sensitivity values.
				if result.Results != nil {
					var results []map[string]interface{}
					if unmarshalErr := json.Unmarshal(result.Results, &results); unmarshalErr == nil {
						for _, r := range results {
							if name, ok := r["name"].(string); ok {
								if id, exists := nameToID[name]; exists {
									r["id"] = id
								}
							}
						}
						sanitized := sanitizeResultItems(results)
						updatedResults, _ := json.Marshal(sanitized)
						result.Results = updatedResults
					}
				}
			}
		}
	}

	if err := h.repo.Upsert(&result); err != nil {
		if errors.Is(err, repository.ErrResultConflict) {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": err.Error()})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success": false,
			"error":   err.Error(),
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"result":  result,
	})
}

func (h *TestResultHandler) GetByID(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	var response fiber.Map
	var testID string
	var servicePanelName string

	service, err := h.services.GetByID(uint(id))
	if err == nil {
		servicePanelName = service.PanelName
	}

	result, err := h.repo.GetByServiceID(uint(id))
	if err != nil {
		if service == nil {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"error": "Neither test result nor service found",
			})
		}
		testID = service.TestID
		response = fiber.Map{
			"servicePanelName": servicePanelName,
			"isNew":            true,
			"testId":           testID,
		}
	} else {
		drugSelections := extractDrugSelections(result)
		response = fiber.Map{
			"result":           result,
			"servicePanelName": servicePanelName,
			"isNew":            false,
			"testId":           service.TestID,
			"drugResults":      drugSelections,
		}
		testID = service.TestID
	}

	if testID != "" {
		rules, err := h.repo.GetTestCreationRules(testID)
		if err == nil {
			if ruleList, ok := rules.([]models.TestCreationRule); ok {
				mergedRules := h.mergeResultsWithRules(result, ruleList)
				response["testCreationRules"] = mergedRules
			}
		}

		if panel, panelErr := h.testPanelRepo.GetByTestID(testID); panelErr == nil {
			response["hasDrugs"] = panel.HasDrugs
		}
	}

	if result != nil && result.ResultEntryBy != 0 {
		if user, err := h.role.GetUserByID(result.ResultEntryBy); err == nil {
			response["resultEntryByUser"] = fiber.Map{
				"id":   user.EmployeeID,
				"name": user.Username,
				"role": user.Role,
			}
		}
	}

	// Include patient demographics for demographic-aware range display
	response["service"] = service
	if service != nil && service.PatientID != "" {
		patientRepo := repository.NewPatientRepository(h.db)
		if patient, patErr := patientRepo.GetByPatientID(service.PatientID); patErr == nil {
			response["patient"] = patient
		}
	}

	return c.JSON(response)
}

func (h *TestResultHandler) mergeResultsWithRules(result *models.TestResult, rules []models.TestCreationRule) []map[string]interface{} {
	var merged []map[string]interface{}
	resultMap := make(map[uint]map[string]interface{})
	nameMap := make(map[string]map[string]interface{})
	resultIdxByID := make(map[uint]int)
	resultIdxByName := make(map[string]int)
	used := make(map[int]struct{})
	var rawResults []map[string]interface{}

	if result != nil {
		if err := json.Unmarshal(result.Results, &rawResults); err == nil {
			for idx, r := range rawResults {
				if idFloat, ok := r["id"].(float64); ok {
					id := uint(idFloat)
					resultMap[id] = r
					resultIdxByID[id] = idx
				}
				if name, ok := r["name"].(string); ok {
					nameMap[name] = r
					resultIdxByName[name] = idx
				}
			}
		}
	}

	for _, rule := range rules {
		mergedRule := map[string]interface{}{
			"id":                 rule.ID,
			"name":               rule.Name,
			"plan":               rule.Plan,
			"options":            rule.Options,
			"hasUnits":           rule.HasUnits,
			"units":              rule.Units,
			"textReference":      rule.TextReference,
			"upperLimit":         rule.UpperLimit,
			"lowerLimit":         rule.LowerLimit,
			"upperLimitMale":     rule.UpperLimitMale,
			"lowerLimitMale":     rule.LowerLimitMale,
			"upperLimitFemale":   rule.UpperLimitFemale,
			"lowerLimitFemale":   rule.LowerLimitFemale,
			"upperLimitChildren": rule.UpperLimitChildren,
			"lowerLimitChildren": rule.LowerLimitChildren,
			"upperLimitNeonates": rule.UpperLimitNeonates,
			"lowerLimitNeonates": rule.LowerLimitNeonates,
			"lowerlimit":         rule.LowerLimit,
			"upperlimit":         rule.UpperLimit,
			"plain":              rule.Plain,
			"ordering":           rule.Ordering,
			"underCategory":      rule.UnderCategory,
			"categoryid":         rule.CategoryID,
		}

		var res map[string]interface{}
		var exists bool
		if res, exists = resultMap[rule.ID]; !exists {
			res, exists = nameMap[rule.Name]
		}

		if exists {
			mergedRule["value"] = res["value"]
			mergedRule["testId"] = res["testId"]
			if idx, ok := resultIdxByID[rule.ID]; ok {
				used[idx] = struct{}{}
			} else if idx, ok := resultIdxByName[rule.Name]; ok {
				used[idx] = struct{}{}
			}
			if textRef, ok := res["textReference"].(string); ok && strings.TrimSpace(textRef) != "" {
				mergedRule["textReference"] = textRef
			}
		} else {
			mergedRule["value"] = nil
		}

		merged = append(merged, mergedRule)
	}

	// Preserve drug sensitivity rows that are not part of the base rule set.
	for idx, raw := range rawResults {
		if _, alreadyMapped := used[idx]; alreadyMapped {
			continue
		}

		plan := strings.ToLower(strings.TrimSpace(fmt.Sprintf("%v", raw["plan"])))
		drugIDVal, hasDrugID := raw["drugId"]
		var drugID string
		if hasDrugID && drugIDVal != nil {
			drugID = strings.TrimSpace(fmt.Sprintf("%v", drugIDVal))
		}
		isDrugSensitivity := plan == "drugsensitivity" || (hasDrugID && drugID != "")

		if !isDrugSensitivity {
			continue
		}

		value := normalizeDrugSensitivity(fmt.Sprintf("%v", raw["value"]))
		if value == "" {
			continue
		}

		name := strings.TrimSpace(fmt.Sprintf("%v", raw["name"]))
		if name == "" {
			name = strings.TrimSpace(fmt.Sprintf("%v", raw["drugName"]))
		}

		merged = append(merged, map[string]interface{}{
			"name":         name,
			"value":        value,
			"plan":         "drugSensitivity",
			"drugId":       drugID,
			"drugName":     strings.TrimSpace(fmt.Sprintf("%v", raw["drugName"])),
			"categoryName": "Drug Sensitivity",
		})
	}

	return merged
}

func (h *TestResultHandler) Update(c *fiber.Ctx) error {
	serviceID, err := strconv.ParseUint(c.Params("serviceid"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid service ID"})
	}

	if serviceID == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid service ID"})
	}

	existingResult, err := h.repo.GetByServiceID(uint(serviceID))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Result not found for this service"})
	}

	// Parse request body as raw JSON to preserve results array
	bodyRaw := c.Body()
	var bodyData map[string]interface{}
	if err := json.Unmarshal(bodyRaw, &bodyData); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Failed to parse request body"})
	}

	// Convert to TestResult and explicitly handle results JSON
	updatedResult := models.TestResult{
		ID:            existingResult.ID,
		ServiceID:     existingResult.ServiceID,
		TestID:        existingResult.TestID,
		PatientID:     existingResult.PatientID,
		Day:           existingResult.Day,
		Month:         existingResult.Month,
		Year:          existingResult.Year,
		Status:        "completed",
		ResultEntryBy: existingResult.ResultEntryBy,
	}
	updatedAt, ok := bodyData["updatedAt"].(string)
	if !ok {
		return c.Status(fiber.StatusPreconditionRequired).JSON(fiber.Map{"error": "Reload the result before saving"})
	}
	updatedResult.UpdatedAt, err = time.Parse(time.RFC3339Nano, updatedAt)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid result revision"})
	}

	// Extract fields from parsed body
	if v, ok := bodyData["resultEntryBy"].(float64); ok {
		updatedResult.ResultEntryBy = uint(v)
	}
	if v, ok := bodyData["testId"].(string); ok && v != "" {
		updatedResult.TestID = v
	}

	// Directly assign results array as JSON bytes
	if resultsRaw, ok := bodyData["results"]; ok && resultsRaw != nil {
		if resultsJSON, err := json.Marshal(resultsRaw); err == nil {
			updatedResult.Results = resultsJSON
		}
	}

	// If results still empty after parsing, preserve existing
	if len(updatedResult.Results) == 0 {
		updatedResult.Results = existingResult.Results
	}

	// If resultEntryBy not provided, preserve existing
	if updatedResult.ResultEntryBy == 0 {
		updatedResult.ResultEntryBy = existingResult.ResultEntryBy
	}

	// If testId not provided, preserve existing
	if updatedResult.TestID == "" {
		updatedResult.TestID = existingResult.TestID
	}

	// Fetch test creation rules and update their IDs if needed
	if updatedResult.TestID != "" {
		rules, err := h.repo.GetTestCreationRules(updatedResult.TestID)
		if err == nil {
			if ruleList, ok := rules.([]models.TestCreationRule); ok {
				ruleIDs := make([]uint, len(ruleList))
				nameToID := make(map[string]uint)
				for i, rule := range ruleList {
					ruleIDs[i] = rule.ID
					nameToID[rule.Name] = rule.ID
				}
				ruleIDsJSON, _ := json.Marshal(ruleIDs)
				updatedResult.TestCreationRuleIDs = ruleIDsJSON

				// Replace "name" with "id" in results and sanitize drug sensitivity values.
				if updatedResult.Results != nil {
					var results []map[string]interface{}
					if unmarshalErr := json.Unmarshal(updatedResult.Results, &results); unmarshalErr == nil {
						for _, r := range results {
							if name, ok := r["name"].(string); ok {
								if id, exists := nameToID[name]; exists {
									r["id"] = id
								}
							}
						}
						sanitized := sanitizeResultItems(results)
						updatedResults, _ := json.Marshal(sanitized)
						updatedResult.Results = updatedResults
					}
				}
			}
		}
	}

	updatedResult.ResultEntryBy, _ = c.Locals("employeeId").(uint)
	if err := h.repo.Update(&updatedResult); err != nil {
		if errors.Is(err, repository.ErrResultConflict) {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": err.Error()})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"result":  updatedResult,
	})
}

func (h *TestResultHandler) Delete(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	if err := h.repo.Delete(uint(id)); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "Result deleted successfully"})
}

func (h *TestResultHandler) List(c *fiber.Ctx) error {
	page, _ := strconv.Atoi(c.Query("page", "1"))
	pageSize, _ := strconv.Atoi(c.Query("pageSize", "10"))

	if page < 1 {
		page = 1
	}
	if pageSize < 1 {
		pageSize = 10
	}

	results, total, err := h.repo.List(page, pageSize)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{
		"data": results,
		"meta": fiber.Map{
			"page":     page,
			"pageSize": pageSize,
			"total":    total,
			"lastPage": (total + int64(pageSize) - 1) / int64(pageSize),
		},
	})
}

func (h *TestResultHandler) UpdateStatus(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	var body struct {
		Status string `json:"status"`
	}
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	if err := h.repo.UpdateStatus(uint(id), body.Status); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "Status updated successfully"})
}

func (h *TestResultHandler) Validate(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	var body struct {
		ValidatedBy uint      `json:"validatedBy"`
		UpdatedAt   time.Time `json:"updatedAt"`
	}
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}

	body.ValidatedBy, _ = c.Locals("employeeId").(uint)
	if err := h.repo.Validate(uint(id), body.ValidatedBy, body.UpdatedAt); err != nil {
		if errors.Is(err, repository.ErrResultConflict) {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": err.Error()})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "Result validated successfully", "status": "success"})
}

func (h *TestResultHandler) GetByTestID(c *fiber.Ctx) error {
	testID := c.Params("testId")
	results, err := h.repo.GetByTestID(testID)
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Results not found"})
	}

	return c.JSON(results)
}

func (h *TestResultHandler) GetByPatientID(c *fiber.Ctx) error {
	patientID, err := strconv.ParseUint(c.Params("patientId"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid Patient ID"})
	}

	results, err := h.repo.GetByPatientID(uint(patientID))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Results not found"})
	}

	return c.JSON(results)
}

func (h *TestResultHandler) GetByDateRange(c *fiber.Ctx) error {
	startDate, err := time.Parse("2006-01-02", c.Query("startDate"))
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid start date format"})
	}

	endDate, err := time.Parse("2006-01-02", c.Query("endDate"))
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid end date format"})
	}

	results, err := h.repo.GetByDateRange(startDate, endDate)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(results)
}

func (h *TestResultHandler) GetByPatientIDAndYear(c *fiber.Ctx) error {
	patientID, err := strconv.ParseUint(c.Params("patientId"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid Patient ID"})
	}

	year, err := strconv.Atoi(c.Params("year"))
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid year"})
	}

	results, err := h.repo.GetByPatientIDAndYear(uint(patientID), year)
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Results not found"})
	}

	return c.JSON(results)
}

func (h *TestResultHandler) GetByAscensionID(c *fiber.Ctx) error {
	ascensionID, err := strconv.ParseUint(c.Params("ascensionId"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid Ascension ID"})
	}

	result, err := h.repo.GetByAscensionID(uint(ascensionID))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Result not found"})
	}

	return c.JSON(result)
}

func (h *TestResultHandler) GetPendingResults(c *fiber.Ctx) error {
	results, err := h.repo.GetPendingResults()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(results)
}

func (h *TestResultHandler) GetValidatedResults(c *fiber.Ctx) error {
	results, err := h.repo.GetValidatedResults()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(results)
}

// GetStatusByBillingID returns lightweight {serviceId, status} rows for a billing.
func (h *TestResultHandler) GetStatusByBillingID(c *fiber.Ctx) error {
	billingID := c.Params("billingId")
	rows, err := h.repo.GetStatusByBillingID(billingID)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"data": rows})
}

func (h *TestResultHandler) GetFullTestResult(serviceID uint) (*models.Service, *models.TestResult, *models.Client, *models.Facility, map[string]interface{}, error) {
	service, err := h.services.GetByID(serviceID)
	if err != nil {
		return nil, nil, nil, nil, nil, fmt.Errorf("service not found: %w", err)
	}

	result, err := h.repo.GetByServiceID(serviceID)
	if err != nil {
		return nil, nil, nil, nil, nil, fmt.Errorf("result not found: %w", err)
	}

	patientRepo := repository.NewPatientRepository(h.db)
	patient, err := patientRepo.GetByPatientID(service.PatientID)
	if err != nil {
		return nil, nil, nil, nil, nil, fmt.Errorf("patient not found: %w", err)
	}

	// Merge rule metadata (including all demographic limits) into the result items
	// so the printout can determine the correct reference range per patient.
	if service.TestID != "" {
		rules, rulesErr := h.repo.GetTestCreationRules(service.TestID)
		if rulesErr == nil {
			if ruleList, ok := rules.([]models.TestCreationRule); ok {
				mergedItems := h.mergeResultsWithRules(result, ruleList)
				if enriched, marshalErr := json.Marshal(mergedItems); marshalErr == nil {
					result.Results = enriched
				}
			}
		}
	}

	facilityRepo := repository.NewFacilityRepository(h.db)
	facility, err := facilityRepo.GetFirst()
	if err != nil {
		return nil, nil, nil, nil, nil, fmt.Errorf("facility not found: %w", err)
	}

	var entryUser, validationUser *models.Role
	if result.ResultEntryBy != 0 {
		entryUser, _ = h.role.GetUserByID(result.ResultEntryBy)
	}

	// Fix test panel lookup with correct repository
	var testPanel *models.TestPanel
	if service.TestID != "" {
		testPanel, _ = h.testPanelRepo.GetByID(service.TestID)
	}

	// Add nil check for testPanel
	var entryUserData map[string]interface{}
	if entryUser != nil {
		entryUserData = map[string]interface{}{
			"name":  entryUser.Username,
			"phone": entryUser.Mobile,
			"role":  entryUser.Role,
		}
	}

	additionalData := map[string]interface{}{
		"entryUser":      entryUserData,
		"validationUser": validationUser,
	}

	if result.ValidatedBy != nil && *result.ValidatedBy != 0 {
		validationUser, _ = h.role.GetUserByID(*result.ValidatedBy)
		if validationUser != nil {
			additionalData["validationUser"] = map[string]interface{}{
				"name":  validationUser.Username,
				"phone": validationUser.Mobile,
				"role":  validationUser.Role,
			}
		}
	}

	if testPanel != nil {
		additionalData["testPanel"] = testPanel
		categoryRepo := repository.NewTestCategoryRepository(h.db)
		if category, err := categoryRepo.GetByID(testPanel.Category); err == nil {
			additionalData["category"] = category
		}
	}

	return service, result, patient, facility, additionalData, nil
}

// Update the GetFullTestResultDetail method
func (h *TestResultHandler) GetFullTestResultDetail(c *fiber.Ctx) error {
	serviceID, err := strconv.ParseUint(c.Params("serviceid"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid service ID",
		})
	}

	service, result, patient, facility, additionalData, err := h.GetFullTestResult(uint(serviceID))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	settings, err := loadReportSettings(h.db)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to load report settings",
		})
	}

	var panel *models.TestPanel
	if rawPanel, ok := additionalData["testPanel"]; ok && rawPanel != nil {
		panel, _ = rawPanel.(*models.TestPanel)
	}

	var entryUser, validationUser, generalUser *models.Role
	if result.ResultEntryBy != 0 {
		entryUser, _ = h.role.GetUserByID(result.ResultEntryBy)
	}
	if result.ValidatedBy != nil && *result.ValidatedBy != 0 {
		validationUser, _ = h.role.GetUserByID(*result.ValidatedBy)
	}
	if employeeID, ok := c.Locals("employeeId").(uint); ok && employeeID != 0 {
		generalUser, _ = h.role.GetUserByID(employeeID)
	}

	return c.JSON(fiber.Map{
		"service":        service,
		"result":         result,
		"patient":        patient,
		"facility":       facility,
		"entryUser":      additionalData["entryUser"],
		"validationUser": additionalData["validationUser"],
		"testPanel":      additionalData["testPanel"],
		"specimen":       additionalData["specimen"],
		"category":       additionalData["category"],
		"reportSettings": settings,
		"report":         buildLaboratoryReportData(h.db, service, result, patient, facility, panel, generalUser, settings, entryUser, validationUser),
	})
}

func (h *TestResultHandler) ListComments(c *fiber.Ctx) error {
	serviceID, err := strconv.ParseUint(c.Params("serviceid"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid service ID"})
	}

	comments, err := h.repo.ListComments(uint(serviceID))
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return c.JSON(fiber.Map{"comments": []fiber.Map{}})
	}
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	names := make(map[uint]string)
	items := make([]fiber.Map, 0, len(comments))
	for _, comment := range comments {
		name, resolved := names[comment.CommentedBy]
		if !resolved {
			if user, userErr := h.role.GetUserByID(comment.CommentedBy); userErr == nil {
				name = user.Username
			}
			names[comment.CommentedBy] = name
		}
		items = append(items, fiber.Map{
			"id":              comment.ID,
			"testResultId":    comment.TestResultID,
			"comment":         comment.Comment,
			"commentedBy":     comment.CommentedBy,
			"commentedByName": name,
			"commentedAt":     comment.CommentedAt,
			"createdAt":       comment.CreatedAt,
			"updatedAt":       comment.UpdatedAt,
		})
	}

	return c.JSON(fiber.Map{"comments": items})
}

func (h *TestResultHandler) CreateComment(c *fiber.Ctx) error {
	serviceID, err := strconv.ParseUint(c.Params("serviceid"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid service ID"})
	}

	var body struct {
		Comment string `json:"comment"`
	}
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid comment"})
	}
	text := strings.TrimSpace(body.Comment)
	if text == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Comment cannot be empty"})
	}
	if len([]rune(text)) > 2000 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Comment is too long"})
	}

	employeeID, _ := c.Locals("employeeId").(uint)
	comment, err := h.repo.AddComment(uint(serviceID), employeeID, text)
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Result not found for this service"})
	}
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	name := ""
	if user, userErr := h.role.GetUserByID(comment.CommentedBy); userErr == nil {
		name = user.Username
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"success": true,
		"comment": fiber.Map{
			"id":              comment.ID,
			"testResultId":    comment.TestResultID,
			"comment":         comment.Comment,
			"commentedBy":     comment.CommentedBy,
			"commentedByName": name,
			"commentedAt":     comment.CommentedAt,
			"createdAt":       comment.CreatedAt,
			"updatedAt":       comment.UpdatedAt,
		},
	})
}

func (h *TestResultHandler) DeleteComment(c *fiber.Ctx) error {
	serviceID, err := strconv.ParseUint(c.Params("serviceid"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid service ID"})
	}
	commentID, err := strconv.ParseUint(c.Params("commentid"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid comment ID"})
	}

	err = h.repo.DeleteComment(uint(serviceID), uint(commentID))
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Comment not found"})
	}
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(fiber.Map{"success": true})
}

func normalizeDrugSensitivity(raw string) string {
	value := strings.ToLower(strings.TrimSpace(raw))
	switch value {
	case "reactive", "sensitive", "resistant", "intermediate":
		return value
	default:
		return ""
	}
}

func sanitizeResultItems(items []map[string]interface{}) []map[string]interface{} {
	if len(items) == 0 {
		return items
	}

	sanitized := make([]map[string]interface{}, 0, len(items))
	for _, item := range items {
		plan := strings.ToLower(strings.TrimSpace(fmt.Sprintf("%v", item["plan"])))
		drugIDVal, hasDrugID := item["drugId"]
		var drugID string
		if hasDrugID && drugIDVal != nil {
			drugID = strings.TrimSpace(fmt.Sprintf("%v", drugIDVal))
		}

		isDrugSensitivity := plan == "drugsensitivity" || (hasDrugID && drugID != "")
		if isDrugSensitivity {
			normalized := normalizeDrugSensitivity(fmt.Sprintf("%v", item["value"]))
			if normalized == "" {
				continue
			}
			item["value"] = normalized
			item["plan"] = "drugSensitivity"
		}

		sanitized = append(sanitized, item)
	}

	return sanitized
}

func extractDrugSelections(result *models.TestResult) map[string]string {
	selections := map[string]string{}
	if result == nil || result.Results == nil {
		return selections
	}

	var items []map[string]interface{}
	if err := json.Unmarshal(result.Results, &items); err != nil {
		return selections
	}

	for _, item := range items {
		plan := strings.ToLower(strings.TrimSpace(fmt.Sprintf("%v", item["plan"])))
		drugIDVal, hasDrugID := item["drugId"]
		var drugID string
		if hasDrugID && drugIDVal != nil {
			drugID = strings.TrimSpace(fmt.Sprintf("%v", drugIDVal))
		}
		isDrugSensitivity := plan == "drugsensitivity" || (hasDrugID && drugID != "")

		if !isDrugSensitivity || drugID == "" {
			continue
		}

		if value := normalizeDrugSensitivity(fmt.Sprintf("%v", item["value"])); value != "" {
			selections[drugID] = value
		}
	}

	return selections
}
