package handlers

import (
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"time"

	"primebasic/models"

	"gorm.io/gorm"
)

type reportCompanyInfo struct {
	Name              string `json:"name"`
	Address           string `json:"address"`
	Street            string `json:"street"`
	PhoneNumber       string `json:"phonenumber"`
	Email             string `json:"email"`
	PrNum             string `json:"prNum"`
	AlternativeNumber string `json:"alternativenumber"`
	AdditionalInfo    string `json:"additionalInfo"`
	Website           string `json:"website"`
	Motto             string `json:"motto"`
}

type reportPatientInformation struct {
	FirstName     string `json:"firstname"`
	LastName      string `json:"lastname"`
	MiddleName    string `json:"middlename"`
	FullPatientID string `json:"fullpatientid"`
	Age           int    `json:"age"`
	AgeType       string `json:"agetype"`
	Gender        string `json:"gender"`
	DateOfBirth   string `json:"dob"`
	Organization  string `json:"organization"`
}

type reportReferrerFacility struct {
	ClinicianID    uint   `json:"clinicianId,omitempty"`
	OrganizationID uint   `json:"organizationId,omitempty"`
	FacilityName   string `json:"facility_name"`
	FacilityEmail  string `json:"facility_email"`
	FacilityPhone  string `json:"facility_phone"`
	ClinicianName  string `json:"clinician_name"`
	ClinicianEmail string `json:"clinician_email"`
	ClinicianPhone string `json:"clinician_phone"`
}

type reportSamplingInformation struct {
	ID                uint       `json:"id"`
	BillingID         string     `json:"billingid"`
	CollectionEndDate time.Time  `json:"collectionEndDate"`
	ResultEntryEnd    *time.Time `json:"resultEntryEnd,omitempty"`
}

type reportTestInfo struct {
	ReportTitle     string `json:"reportitle"`
	Method          string `json:"method"`
	Instrumentation string `json:"instrumentation"`
}

type reportCategoryDetail struct {
	CategoryID   uint   `json:"categoryid"`
	CategoryName string `json:"categoryname"`
	TestID       string `json:"testid"`
}

type reportDrug struct {
	AscensionID uint   `json:"ascensionid"`
	ID          int    `json:"id"`
	Sensitivity string `json:"sensitivity"`
	Drug        string `json:"drug"`
}

type reportValidator struct {
	Username   string `json:"username"`
	EmployeeID uint   `json:"employeeid"`
}

type reportGeneralValidation struct {
	Username string `json:"username"`
}

func loadReportSettings(db *gorm.DB) (map[string]interface{}, error) {
	var record models.ReportSettingsRecord
	err := db.First(&record, 1).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return models.DefaultReportSettings(), nil
	}
	if err != nil {
		return nil, err
	}
	var settings map[string]interface{}
	if err := json.Unmarshal(record.Settings, &settings); err != nil || len(settings) == 0 {
		return models.DefaultReportSettings(), nil
	}
	return mergeSettingsMaps(models.DefaultReportSettings(), settings), nil
}

func buildLaboratoryReportData(
	db *gorm.DB,
	service *models.Service,
	result *models.TestResult,
	patient *models.Client,
	facility *models.Facility,
	panel *models.TestPanel,
	generalUser *models.Role,
	settings map[string]interface{},
	entryUser *models.Role,
	validationUser *models.Role,
) map[string]interface{} {
	var rawItems []map[string]interface{}
	if result.Results != nil {
		_ = json.Unmarshal(result.Results, &rawItems)
	}

	records, drugs := buildReportRecords(service, result, rawItems, patient)
	testName := ""
	testInfo := interface{}(nil)
	hasDrugs := false
	literatureReview := interface{}(nil)
	if panel != nil {
		testName = panel.Name
		info := reportTestInfo{
			ReportTitle:     strings.TrimSpace(panel.ReportTitle),
			Method:          strings.TrimSpace(panel.Method),
			Instrumentation: strings.TrimSpace(panel.Instrumentation),
		}
		if info.ReportTitle == "" {
			info.ReportTitle = panel.Name
		}
		testInfo = info
		hasDrugs = panel.HasDrugs
		if panel.UseLiterature && strings.TrimSpace(panel.Literature) != "" {
			literatureReview = panel.Literature
		}
	}
	if testName == "" {
		testName = service.PanelName
	}

	categories := buildTestDetailCategories(db, service.TestID)

	sampling := reportSamplingInformation{
		ID:                service.ID,
		BillingID:         service.BillingID,
		CollectionEndDate: service.Time,
	}
	if sampling.CollectionEndDate.IsZero() {
		sampling.CollectionEndDate = service.CreatedAt
	}
	switch {
	case result.ValidatedAt != nil:
		sampling.ResultEntryEnd = result.ValidatedAt
	case !result.UpdatedAt.IsZero():
		reportedAt := result.UpdatedAt
		sampling.ResultEntryEnd = &reportedAt
	}

	validators := []reportValidator{}
	if validationUser != nil {
		validators = append(validators, reportValidator{Username: validationUser.Username, EmployeeID: validationUser.EmployeeID})
	}

	reportEntry := interface{}(nil)
	if entryUser != nil {
		reportEntry = entryUser.Username
	}

	var lastUpdatedOn interface{}
	if result.ValidatedAt != nil {
		lastUpdatedOn = *result.ValidatedAt
	} else if !result.UpdatedAt.IsZero() {
		lastUpdatedOn = result.UpdatedAt
	}

	generalValidation := interface{}(nil)
	if generalUser != nil {
		generalValidation = reportGeneralValidation{Username: generalUser.Username}
	}

	return map[string]interface{}{
		"ascensionid":         service.ID,
		"patientid":           service.PatientID,
		"billingid":           service.BillingID,
		"companyInfo":         buildCompanyInfo(facility),
		"patientInformation":  buildPatientInformation(patient),
		"referrerFacility":    buildReferrerFacility(db, service),
		"records":             records,
		"resultsettings":      settings,
		"testname":            testName,
		"testInfo":            testInfo,
		"testdetailcategory":  categories,
		"samplingInformation": sampling,
		"comments":            commentsToHTML(result.Comments),
		"literatureReview":    literatureReview,
		"hasDrugs":            hasDrugs,
		"drugList":            drugs,
		"validators":          validators,
		"resultentry":         reportEntry,
		"enteredOn":           result.CreatedAt,
		"lastupdatedon":       lastUpdatedOn,
		"generalValidation":   generalValidation,
		"logourl":             facilityLogoURL(facility),
	}
}

func buildReportRecords(service *models.Service, result *models.TestResult, items []map[string]interface{}, patient *models.Client) ([]map[string]interface{}, []reportDrug) {
	records := make([]map[string]interface{}, 0, len(items))
	drugs := make([]reportDrug, 0)

	for _, item := range items {
		plan := strings.ToLower(strings.TrimSpace(fmt.Sprintf("%v", item["plan"])))
		drugID := strings.TrimSpace(fmt.Sprintf("%v", item["drugId"]))
		if drugID == "<nil>" {
			drugID = ""
		}
		isDrug := plan == "drugsensitivity" || drugID != ""

		if isDrug {
			value := normalizeDrugSensitivity(fmt.Sprintf("%v", item["value"]))
			if value == "" {
				continue
			}
			drugName := strings.TrimSpace(fmt.Sprintf("%v", item["drugName"]))
			if drugName == "" || drugName == "<nil>" {
				drugName = strings.TrimSpace(fmt.Sprintf("%v", item["name"]))
			}
			drugs = append(drugs, reportDrug{
				AscensionID: service.ID,
				ID:          numericID(drugID),
				Sensitivity: titleCaseWord(value),
				Drug:        drugName,
			})
			continue
		}

		records = append(records, item)
	}

	resolveReportLimits(records, patient)
	sort.SliceStable(records, func(i, j int) bool {
		return intValue(records[i]["ordering"]) < intValue(records[j]["ordering"])
	})
	sort.SliceStable(drugs, func(i, j int) bool {
		return drugs[i].Drug < drugs[j].Drug
	})

	return records, drugs
}

func resolveReportLimits(records []map[string]interface{}, patient *models.Client) {
	ageGroup := patientAgeGroup(patient)
	for _, record := range records {
		if strings.ToLower(strings.TrimSpace(fmt.Sprintf("%v", record["plan"]))) != "limits" {
			continue
		}

		var lower, upper string
		switch ageGroup {
		case "male":
			lower, upper = stringValue(record["lowerLimitMale"]), stringValue(record["upperLimitMale"])
		case "female":
			lower, upper = stringValue(record["lowerLimitFemale"]), stringValue(record["upperLimitFemale"])
		case "children":
			lower, upper = stringValue(record["lowerLimitChildren"]), stringValue(record["upperLimitChildren"])
		case "neonates":
			lower, upper = stringValue(record["lowerLimitNeonates"]), stringValue(record["upperLimitNeonates"])
		}
		if lower == "" && upper == "" {
			lower, upper = stringValue(record["lowerLimit"]), stringValue(record["upperLimit"])
		}
		record["lowerlimit"] = lower
		record["upperlimit"] = upper
	}
}

func patientAgeGroup(patient *models.Client) string {
	if patient == nil {
		return ""
	}
	ageType := strings.ToLower(strings.TrimSpace(patient.AgeType))
	age := patient.Age
	gender := strings.ToLower(strings.TrimSpace(patient.Gender))

	if ageType == "days" && age <= 28 {
		return "neonates"
	}
	if ageType == "months" || (strings.HasPrefix(ageType, "yr") && age < 18) {
		return "children"
	}
	if gender == "male" || gender == "m" {
		return "male"
	}
	return "female"
}

func buildCompanyInfo(facility *models.Facility) interface{} {
	if facility == nil {
		return nil
	}
	return reportCompanyInfo{
		Name:              facility.FacilityName,
		Address:           facility.Address,
		Street:            facility.Street,
		PhoneNumber:       facility.Phone,
		AlternativeNumber: facility.AlternativeNumber,
		Email:             facility.Email,
		PrNum:             facility.Email,
		AdditionalInfo:    facility.AdditionalInfo,
		Website:           facility.Website,
	}
}

func buildPatientInformation(patient *models.Client) interface{} {
	if patient == nil {
		return nil
	}
	ageType := patient.AgeType
	if strings.TrimSpace(ageType) == "" {
		ageType = "Yrs"
	}
	return reportPatientInformation{
		FirstName:     patient.FirstName,
		LastName:      patient.LastName,
		MiddleName:    patient.MiddleName,
		FullPatientID: patient.PatientID,
		Age:           patient.Age,
		AgeType:       ageType,
		Gender:        patient.Gender,
		DateOfBirth:   patient.DateOfBirth,
		Organization:  patient.PatientOrganization,
	}
}

func buildReferrerFacility(db *gorm.DB, service *models.Service) interface{} {
	if service == nil || service.RefererID == 0 {
		return nil
	}

	switch service.RefererType {
	case models.HealthcareProvider:
		var practitioner models.Practitioner
		if err := db.First(&practitioner, service.RefererID).Error; err != nil {
			return nil
		}
		referrer := reportReferrerFacility{
			ClinicianID:   practitioner.ID,
			ClinicianName: strings.TrimSpace(fmt.Sprintf("%s %s", practitioner.FirstName, practitioner.LastName)),
		}
		if practitioner.Email != nil {
			referrer.ClinicianEmail = *practitioner.Email
		}
		if practitioner.Phone != nil {
			referrer.ClinicianPhone = *practitioner.Phone
		}
		if practitioner.OrganizationID != 0 {
			var organization models.Organization
			if err := db.First(&organization, practitioner.OrganizationID).Error; err == nil {
				referrer.OrganizationID = organization.ID
				referrer.FacilityName = organization.Name
				referrer.FacilityEmail = organization.Email
				referrer.FacilityPhone = organization.Phone
			}
		}
		return referrer
	case models.OrganizationReferer:
		var organization models.Organization
		if err := db.First(&organization, service.RefererID).Error; err != nil {
			return nil
		}
		return reportReferrerFacility{
			OrganizationID: organization.ID,
			FacilityName:   organization.Name,
			FacilityEmail:  organization.Email,
			FacilityPhone:  organization.Phone,
		}
	default:
		return nil
	}
}

func buildTestDetailCategories(db *gorm.DB, testID string) interface{} {
	if strings.TrimSpace(testID) == "" {
		return nil
	}
	var categories []models.TestCreationRuleCategory
	if err := db.Where("testid = ?", testID).Order("id ASC").Find(&categories).Error; err != nil || len(categories) == 0 {
		return nil
	}
	details := make([]reportCategoryDetail, 0, len(categories))
	for _, category := range categories {
		details = append(details, reportCategoryDetail{
			CategoryID:   category.ID,
			CategoryName: category.Name,
			TestID:       category.TestID,
		})
	}
	return details
}

func commentsToHTML(comments []models.TestResultComment) string {
	var builder strings.Builder
	for _, comment := range comments {
		text := strings.TrimSpace(comment.Comment)
		if text == "" {
			continue
		}
		escaped := html.EscapeString(text)
		escaped = strings.ReplaceAll(escaped, "\r\n", "\n")
		escaped = strings.ReplaceAll(escaped, "\n", "<br/>")
		builder.WriteString("<p>")
		builder.WriteString(escaped)
		builder.WriteString("</p>")
	}
	return builder.String()
}

func facilityLogoURL(facility *models.Facility) string {
	if facility == nil || strings.TrimSpace(facility.Image) == "" {
		return ""
	}
	return "/api/backend/facilities/images/" + url.PathEscape(facility.Image)
}

func titleCaseWord(value string) string {
	value = strings.TrimSpace(strings.ToLower(value))
	if value == "" {
		return ""
	}
	return strings.ToUpper(value[:1]) + value[1:]
}

func numericID(raw string) int {
	value, err := strconv.Atoi(strings.TrimSpace(raw))
	if err != nil {
		return 0
	}
	return value
}

func intValue(value interface{}) int {
	switch typed := value.(type) {
	case float64:
		return int(typed)
	case int:
		return typed
	case int64:
		return int(typed)
	default:
		parsed, _ := strconv.Atoi(strings.TrimSpace(fmt.Sprintf("%v", value)))
		return parsed
	}
}

func stringValue(value interface{}) string {
	if value == nil {
		return ""
	}
	raw := strings.TrimSpace(fmt.Sprintf("%v", value))
	if raw == "<nil>" {
		return ""
	}
	return raw
}
