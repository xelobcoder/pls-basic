package handlers

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"path/filepath"
	"primebasic/config"
	"primebasic/middleware"
	"primebasic/models"
	"primebasic/repository"
	"primebasic/utils"
	"testing"
	"time"

	"github.com/gofiber/fiber/v2"
)

func TestLaboratoryReportPrintoutMatchesLobnosShape(t *testing.T) {
	db, err := config.OpenSQLite(filepath.Join(t.TempDir(), "laboratory-report.sqlite"))
	if err != nil {
		t.Fatal(err)
	}
	connection, _ := db.DB()
	defer connection.Close()
	if err := config.MigrateSQLite(db); err != nil {
		t.Fatal(err)
	}
	if err := utils.InitializeSigningKey(db); err != nil {
		t.Fatal(err)
	}

	admin := models.Role{Username: "report-admin", Role: models.Admin, Password: "synthetic-test-hash", Status: models.Activated}
	if err := db.Create(&admin).Error; err != nil {
		t.Fatal(err)
	}
	scientist := models.Role{Username: "report-scientist", Role: models.Scientist, Password: "synthetic-test-hash", Status: models.Activated}
	if err := db.Create(&scientist).Error; err != nil {
		t.Fatal(err)
	}
	manager := models.Role{Username: "report-manager", Role: models.Manager, Password: "synthetic-test-hash", Status: models.Activated}
	if err := db.Create(&manager).Error; err != nil {
		t.Fatal(err)
	}

	category := models.TestCategory{Category: "Haematology", Description: "Blood tests"}
	if err := db.Create(&category).Error; err != nil {
		t.Fatal(err)
	}

	panel := models.TestPanel{
		TestID:          "10001",
		Name:            "Full Blood Count",
		Category:        category.ID,
		HasDrugs:        true,
		ReportTitle:     "Complete Blood Count",
		Method:          "Automated analyser",
		Instrumentation: "Sysmex XN-1000",
		UseLiterature:   true,
		Literature:      "Reference literature for the report.",
	}
	if err := db.Create(&panel).Error; err != nil {
		t.Fatal(err)
	}

	ruleCategory := models.TestCreationRuleCategory{TestID: panel.TestID, Name: "Differential", CreatedBy: admin.EmployeeID}
	if err := db.Create(&ruleCategory).Error; err != nil {
		t.Fatal(err)
	}

	rules := []models.TestCreationRule{
		{TestID: panel.TestID, Name: "Haemoglobin", Plan: models.Limits, Units: "g/dL", HasUnits: true, Ordering: 2, LowerLimit: "11", UpperLimit: "17", LowerLimitMale: "13", UpperLimitMale: "17", LowerLimitFemale: "12", UpperLimitFemale: "15.5", Options: ""},
		{TestID: panel.TestID, Name: "White Cell Count", Plan: models.Limits, Units: "x10^9/L", HasUnits: true, Ordering: 1, LowerLimit: "4", UpperLimit: "11", UnderCategory: true, CategoryID: &ruleCategory.ID, Options: ""},
		{TestID: panel.TestID, Name: "Interpretation", Plan: models.Plain, Plain: "Results should be interpreted by a clinician.", Ordering: 3, Options: ""},
	}
	if err := db.Create(&rules).Error; err != nil {
		t.Fatal(err)
	}

	patient := models.Client{PatientID: "PLS-TEST-001", FirstName: "Ada", LastName: "Lovelace", MiddleName: "Augusta", Gender: "female", Age: 30, AgeType: "Years", PatientOrganization: "Analytical Engines"}
	if err := db.Create(&patient).Error; err != nil {
		t.Fatal(err)
	}

	facility := models.Facility{FacilityName: "Prime Laboratories", Address: "12 Health Avenue", Street: "Central District", Phone: "0200000000", Email: "lab@example.com", Website: "example.com", AdditionalInfo: "Accredited laboratory", Image: "prime-logo.png"}
	if err := db.Create(&facility).Error; err != nil {
		t.Fatal(err)
	}

	billing := models.Billing{PatientID: patient.PatientID, TotalPayable: 25, BillingDate: time.Now(), Status: models.BillingStatusInitiated, UpdatedBy: admin.EmployeeID}
	if err := db.Create(&billing).Error; err != nil {
		t.Fatal(err)
	}

	service := models.Service{PatientID: patient.PatientID, BillingID: billing.BillingID, TestID: panel.TestID, Price: 25, Time: time.Now().Add(-2 * time.Hour)}
	if err := db.Create(&service).Error; err != nil {
		t.Fatal(err)
	}

	validatedAt := time.Now().Add(-time.Hour)
	resultsJSON, err := json.Marshal([]map[string]interface{}{
		{"name": "Haemoglobin", "plan": "limits", "value": "11.2", "units": "g/dL"},
		{"name": "White Cell Count", "plan": "limits", "value": "6.4", "units": "x10^9/L"},
		{"name": "Interpretation", "plan": "plain", "value": ""},
		{"name": "Ampicillin", "plan": "drugSensitivity", "drugId": "20001", "drugName": "Ampicillin", "value": "resistant"},
		{"name": "Gentamicin", "plan": "drugSensitivity", "drugId": "20002", "drugName": "Gentamicin", "value": "sensitive"},
		{"name": "Vancomycin", "plan": "drugSensitivity", "drugId": "20003", "drugName": "Vancomycin", "value": "none"},
	})
	if err != nil {
		t.Fatal(err)
	}
	result := models.TestResult{
		ServiceID:     service.ID,
		TestID:        panel.TestID,
		PatientID:     patient.PatientID,
		Year:          service.Time.Year(),
		Month:         int(service.Time.Month()),
		Day:           service.Time.Day(),
		Results:       resultsJSON,
		Status:        "validated",
		ResultEntryBy: scientist.EmployeeID,
		ValidatedBy:   &admin.EmployeeID,
		ValidatedAt:   &validatedAt,
	}
	if err := db.Create(&result).Error; err != nil {
		t.Fatal(err)
	}
	comment := models.TestResultComment{TestResultID: result.ID, Comment: "<b>Sample haemolysed</b> - repeat advised.", CommentedBy: scientist.EmployeeID}
	if err := db.Create(&comment).Error; err != nil {
		t.Fatal(err)
	}

	handler := NewTestResultHandler(
		repository.NewTestResultRepository(db),
		repository.NewServiceRepository(db),
		repository.NewRoleRepository(db),
		repository.NewTestPanelRepository(db),
		db,
	)
	app := fiber.New()
	app.Get("/testresults/result/printout/detail/:serviceid", middleware.AuthMiddleware(db), handler.GetFullTestResultDetail)
	app.Get("/testresults/:serviceid/comments", middleware.AuthMiddleware(db), handler.ListComments)
	app.Post("/testresults/:serviceid/comments", middleware.AuthMiddleware(db), middleware.RoleAuth(models.Admin, models.Manager, models.Scientist), handler.CreateComment)
	app.Delete("/testresults/:serviceid/comments/:commentid", middleware.AuthMiddleware(db), middleware.RoleAuth(models.Admin, models.Manager), handler.DeleteComment)

	adminToken, err := utils.GenerateToken(&admin)
	if err != nil {
		t.Fatal(err)
	}
	request := httptest.NewRequest("GET", "/testresults/result/printout/detail/"+jsonNumber(service.ID), nil)
	request.Header.Set("Authorization", "Bearer "+adminToken)
	response, err := app.Test(request)
	if err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != 200 {
		t.Fatalf("printout status=%d", response.StatusCode)
	}
	defer response.Body.Close()

	var payload struct {
		Report         map[string]interface{}   `json:"report"`
		ReportSettings map[string]interface{}   `json:"reportSettings"`
		TestPanel      map[string]interface{}   `json:"testPanel"`
		Result         map[string]interface{}   `json:"result"`
		Comments       []map[string]interface{} `json:"comments"`
	}
	if err := json.NewDecoder(response.Body).Decode(&payload); err != nil {
		t.Fatal(err)
	}

	report := payload.Report
	if report == nil {
		t.Fatal("report payload missing")
	}
	companyInfo, _ := report["companyInfo"].(map[string]interface{})
	if companyInfo["name"] != "Prime Laboratories" || companyInfo["street"] != "Central District" {
		t.Fatalf("company info mismatch: %+v", companyInfo)
	}
	patientInfo, _ := report["patientInformation"].(map[string]interface{})
	if patientInfo["fullpatientid"] != "PLS-TEST-001" || patientInfo["agetype"] != "Years" || patientInfo["organization"] != "Analytical Engines" {
		t.Fatalf("patient information mismatch: %+v", patientInfo)
	}
	testInfo, _ := report["testInfo"].(map[string]interface{})
	if testInfo["reportitle"] != "Complete Blood Count" || testInfo["method"] != "Automated analyser" || testInfo["instrumentation"] != "Sysmex XN-1000" {
		t.Fatalf("test info mismatch: %+v", testInfo)
	}
	if report["logourl"] != "/api/backend/facilities/images/prime-logo.png" {
		t.Fatalf("logo url mismatch: %v", report["logourl"])
	}
	if report["literatureReview"] != "Reference literature for the report." {
		t.Fatalf("literature mismatch: %v", report["literatureReview"])
	}

	records, _ := report["records"].([]interface{})
	if len(records) != 3 {
		t.Fatalf("expected 3 report records, got %d: %+v", len(records), records)
	}
	first, _ := records[0].(map[string]interface{})
	second, _ := records[1].(map[string]interface{})
	if first["name"] != "White Cell Count" || second["name"] != "Haemoglobin" {
		t.Fatalf("records not ordered: %+v", records)
	}
	if first["categoryid"] != float64(ruleCategory.ID) {
		t.Fatalf("category id missing from record: %+v", first)
	}
	if second["lowerlimit"] != "12" || second["upperlimit"] != "15.5" {
		t.Fatalf("demographic limits not resolved: %+v", second)
	}

	drugList, _ := report["drugList"].([]interface{})
	if len(drugList) != 2 {
		t.Fatalf("expected resistant and sensitive drugs only, got %+v", drugList)
	}
	drugNames := map[string]string{}
	for _, rawDrug := range drugList {
		drug, _ := rawDrug.(map[string]interface{})
		drugNames[drug["drug"].(string)] = drug["sensitivity"].(string)
	}
	if drugNames["Ampicillin"] != "Resistant" || drugNames["Gentamicin"] != "Sensitive" {
		t.Fatalf("drug list mismatch: %+v", drugNames)
	}

	validators, _ := report["validators"].([]interface{})
	if len(validators) != 1 {
		t.Fatalf("expected one validator, got %+v", validators)
	}
	validator, _ := validators[0].(map[string]interface{})
	if validator["username"] != "report-admin" {
		t.Fatalf("validator mismatch: %+v", validator)
	}
	if report["resultentry"] != "report-scientist" {
		t.Fatalf("result entry mismatch: %v", report["resultentry"])
	}
	general, _ := report["generalValidation"].(map[string]interface{})
	if general["username"] != "report-admin" {
		t.Fatalf("general validation mismatch: %+v", general)
	}
	comments, _ := report["comments"].(string)
	if !bytes.Contains([]byte(comments), []byte("&lt;b&gt;Sample haemolysed&lt;/b&gt;")) {
		t.Fatalf("comments are not escaped: %q", comments)
	}
	if payload.ReportSettings["template"] != float64(1) || payload.ReportSettings["includeBarcode"] != true {
		t.Fatalf("report settings missing from printout: %+v", payload.ReportSettings)
	}

	scientistToken, err := utils.GenerateToken(&scientist)
	if err != nil {
		t.Fatal(err)
	}
	commentRequest := httptest.NewRequest("POST", "/testresults/"+jsonNumber(service.ID)+"/comments", bytes.NewBufferString(`{"comment":"Repeat sample required"}`))
	commentRequest.Header.Set("Authorization", "Bearer "+scientistToken)
	commentRequest.Header.Set("Content-Type", "application/json")
	commentResponse, err := app.Test(commentRequest)
	if err != nil {
		t.Fatal(err)
	}
	if commentResponse.StatusCode != 201 {
		t.Fatalf("comment create status=%d", commentResponse.StatusCode)
	}
	var created struct {
		Comment map[string]interface{} `json:"comment"`
	}
	if err := json.NewDecoder(commentResponse.Body).Decode(&created); err != nil {
		t.Fatal(err)
	}
	commentResponse.Body.Close()
	if created.Comment["commentedByName"] != "report-scientist" {
		t.Fatalf("comment author mismatch: %+v", created.Comment)
	}

	listRequest := httptest.NewRequest("GET", "/testresults/"+jsonNumber(service.ID)+"/comments", nil)
	listRequest.Header.Set("Authorization", "Bearer "+scientistToken)
	listResponse, err := app.Test(listRequest)
	if err != nil {
		t.Fatal(err)
	}
	var listed struct {
		Comments []map[string]interface{} `json:"comments"`
	}
	if err := json.NewDecoder(listResponse.Body).Decode(&listed); err != nil {
		t.Fatal(err)
	}
	listResponse.Body.Close()
	if len(listed.Comments) != 2 {
		t.Fatalf("expected two comments, got %+v", listed.Comments)
	}

	deleteRequest := httptest.NewRequest("DELETE", "/testresults/"+jsonNumber(service.ID)+"/comments/"+jsonNumber(created.Comment["id"].(float64)), nil)
	deleteRequest.Header.Set("Authorization", "Bearer "+adminToken)
	deleteResponse, err := app.Test(deleteRequest)
	if err != nil {
		t.Fatal(err)
	}
	deleteResponse.Body.Close()
	if deleteResponse.StatusCode != 200 {
		t.Fatalf("comment delete status=%d", deleteResponse.StatusCode)
	}

	deleteRequest = httptest.NewRequest("DELETE", "/testresults/"+jsonNumber(service.ID)+"/comments/"+jsonNumber(comment.ID), nil)
	deleteRequest.Header.Set("Authorization", "Bearer "+scientistToken)
	deleteResponse, err = app.Test(deleteRequest)
	if err != nil {
		t.Fatal(err)
	}
	deleteResponse.Body.Close()
	if deleteResponse.StatusCode != 403 {
		t.Fatalf("scientist comment delete status=%d", deleteResponse.StatusCode)
	}
}

func TestNormalizeDrugSensitivitySupportsResistance(t *testing.T) {
	for _, value := range []string{"sensitive", "reactive", "resistant", "intermediate"} {
		if got := normalizeDrugSensitivity(value); got != value {
			t.Fatalf("normalizeDrugSensitivity(%q)=%q", value, got)
		}
	}
	if got := normalizeDrugSensitivity("none"); got != "" {
		t.Fatalf("none should be excluded, got %q", got)
	}
}

func jsonNumber[T ~uint | ~int | ~float64](value T) string {
	raw, _ := json.Marshal(value)
	return string(raw)
}
