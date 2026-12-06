package handlers

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"path/filepath"
	"primebasic/config"
	"primebasic/middleware"
	"primebasic/models"
	"primebasic/utils"
	"testing"

	"github.com/gofiber/fiber/v2"
)

func TestReportSettingsDefaultsAndAdministratorUpdates(t *testing.T) {
	db, err := config.OpenSQLite(filepath.Join(t.TempDir(), "report-settings.sqlite"))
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
	handler := NewReportSettingsHandler(db)
	app := fiber.New()
	app.Get("/applicationsetting/resultsettings", middleware.AuthMiddleware(db), handler.Get)
	app.Put("/applicationsetting/resultsettings", middleware.AuthMiddleware(db), middleware.RoleAuth(models.Admin), handler.Update)
	app.Get("/applicationsetting/resultentrysettings", middleware.AuthMiddleware(db), handler.GetResultEntrySettings)
	app.Put("/applicationsetting/resultentrysettings", middleware.AuthMiddleware(db), middleware.RoleAuth(models.Admin), handler.UpdateResultEntrySettings)

	admin := models.Role{Username: "synthetic-report-admin", Role: models.Admin, Password: "synthetic-test-hash", Status: models.Activated}
	if err := db.Create(&admin).Error; err != nil {
		t.Fatal(err)
	}
	token, err := utils.GenerateToken(&admin)
	if err != nil {
		t.Fatal(err)
	}

	var defaults map[string]interface{}
	defaultRequest := httptest.NewRequest("GET", "/applicationsetting/resultsettings", nil)
	defaultRequest.Header.Set("Authorization", "Bearer "+token)
	response, err := app.Test(defaultRequest)
	if err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != 200 {
		t.Fatalf("default report settings status=%d", response.StatusCode)
	}
	if err := json.NewDecoder(response.Body).Decode(&defaults); err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if defaults["template"] != float64(1) || defaults["includeBarcode"] != true {
		t.Fatalf("unexpected defaults: %+v", defaults)
	}
	if _, ok := defaults["testBody"].(map[string]interface{}); !ok {
		t.Fatalf("nested defaults missing: %+v", defaults)
	}

	var scientist models.Role
	scientist = models.Role{Username: "synthetic-report-scientist", Role: models.Scientist, Password: "synthetic-test-hash", Status: models.Activated}
	if err := db.Create(&scientist).Error; err != nil {
		t.Fatal(err)
	}
	scientistToken, err := utils.GenerateToken(&scientist)
	if err != nil {
		t.Fatal(err)
	}
	request := httptest.NewRequest("PUT", "/applicationsetting/resultsettings", bytes.NewBufferString(`{"template":2}`))
	request.Header.Set("Authorization", "Bearer "+scientistToken)
	request.Header.Set("Content-Type", "application/json")
	response, err = app.Test(request)
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if response.StatusCode != 403 {
		t.Fatalf("scientist update status=%d", response.StatusCode)
	}

	request = httptest.NewRequest("PUT", "/applicationsetting/resultsettings", bytes.NewBufferString(`{"data":{"template":2,"testBody":{"trFirstColumnName":"Analyte"}}}`))
	request.Header.Set("Authorization", "Bearer "+token)
	request.Header.Set("Content-Type", "application/json")
	response, err = app.Test(request)
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if response.StatusCode != 200 {
		t.Fatalf("administrator update status=%d", response.StatusCode)
	}

	var stored models.ReportSettingsRecord
	if err := db.First(&stored, 1).Error; err != nil {
		t.Fatal(err)
	}
	var saved map[string]interface{}
	if err := json.Unmarshal(stored.Settings, &saved); err != nil {
		t.Fatal(err)
	}
	testBody, ok := saved["testBody"].(map[string]interface{})
	if !ok || testBody["trFirstColumnName"] != "Analyte" || testBody["trSecondColumnName"] != "Observed Value" {
		t.Fatalf("nested settings merge failed: %+v", saved["testBody"])
	}
	if saved["includeBarcode"] != true {
		t.Fatalf("defaults were dropped on update: %+v", saved)
	}

	entryRequest := httptest.NewRequest("GET", "/applicationsetting/resultentrysettings", nil)
	entryRequest.Header.Set("Authorization", "Bearer "+token)
	response, err = app.Test(entryRequest)
	if err != nil {
		t.Fatal(err)
	}
	var entryDefaults map[string]interface{}
	if err := json.NewDecoder(response.Body).Decode(&entryDefaults); err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if entryDefaults["maximumResultValidation"] != float64(10) {
		t.Fatalf("unexpected result entry defaults: %+v", entryDefaults)
	}

	request = httptest.NewRequest("PUT", "/applicationsetting/resultentrysettings", bytes.NewBufferString(`{"data":{"isPinOnResultEntry":1}}`))
	request.Header.Set("Authorization", "Bearer "+token)
	request.Header.Set("Content-Type", "application/json")
	response, err = app.Test(request)
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if response.StatusCode != 200 {
		t.Fatalf("result entry update status=%d", response.StatusCode)
	}
	if err := db.First(&stored, 1).Error; err != nil {
		t.Fatal(err)
	}
	var savedEntry map[string]interface{}
	if err := json.Unmarshal(stored.ResultEntrySettings, &savedEntry); err != nil {
		t.Fatal(err)
	}
	if savedEntry["isPinOnResultEntry"] != float64(1) || savedEntry["minimumResultValidation"] != float64(1) {
		t.Fatalf("result entry settings not merged: %+v", savedEntry)
	}
}
