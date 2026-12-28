package handlers

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"primebasic/config"
	"primebasic/middleware"
	"primebasic/models"
	"primebasic/repository"
	"primebasic/utils"
	"testing"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func setupMasterCatalogueTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	t.Setenv("JWT_SECRET", "master-catalogue-test-secret")
	dbPath := filepath.Join(t.TempDir(), "master_catalogue_test.sqlite")
	db, err := config.OpenSQLite(dbPath)
	if err != nil {
		t.Fatal(err)
	}
	sqlDB, _ := db.DB()
	t.Cleanup(func() { sqlDB.Close() })

	if err := db.AutoMigrate(
		&models.Role{},
		&models.TestCategory{},
		&models.TestPanel{},
		&models.TestCreationRuleCategory{},
		&models.TestCreationRule{},
		&models.MasterTestCategory{},
		&models.MasterTestPanel{},
		&models.MasterTestCreationRuleCategory{},
		&models.MasterTestCreationRule{},
	); err != nil {
		t.Fatal(err)
	}
	if err := db.Exec(`CREATE TABLE IF NOT EXISTS seed_records (
		seed_key TEXT PRIMARY KEY,
		record_id INTEGER NOT NULL
	)`).Error; err != nil {
		t.Fatal(err)
	}
	return db
}

func TestMasterCatalogueRoleAccessAndPrefill(t *testing.T) {
	db := setupMasterCatalogueTestDB(t)
	repo := repository.NewTestPanelRepository(db)
	handler := NewTestPanelHandler(repo)

	app := fiber.New()
	app.Get("/panels/master-catalogue", middleware.AuthMiddleware(db), middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.GetMasterCatalogue)
	app.Post("/panels/master-catalogue/run", middleware.AuthMiddleware(db), middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.RunMasterCatalogue)

	users := map[models.RoleType]models.Role{
		models.Scientist:  {Username: "mc-scientist", Role: models.Scientist, Password: "hash", Status: models.Activated},
		models.Admin:      {Username: "mc-admin", Role: models.Admin, Password: "hash", Status: models.Activated},
		models.Manager:    {Username: "mc-manager", Role: models.Manager, Password: "hash", Status: models.Activated},
		models.FrontDesk:  {Username: "mc-frontdesk", Role: models.FrontDesk, Password: "hash", Status: models.Activated},
		models.SuperAdmin: {Username: "mc-superadmin", Role: models.SuperAdmin, Password: "hash", Status: models.Activated},
		models.Developer:  {Username: "mc-developer", Role: models.Developer, Password: "hash", Status: models.Activated},
	}
	for roleType, u := range users {
		if err := db.Create(&u).Error; err != nil {
			t.Fatal(err)
		}
		users[roleType] = u
	}

	// Scientist, Admin, Manager, FrontDesk must be denied access to Master Catalogue
	for _, denied := range []models.RoleType{models.Scientist, models.Admin, models.Manager, models.FrontDesk} {
		u := users[denied]
		token, err := utils.GenerateToken(&u)
		if err != nil {
			t.Fatal(err)
		}
		req := httptest.NewRequest(http.MethodGet, "/panels/master-catalogue", nil)
		req.Header.Set("Authorization", "Bearer "+token)
		resp, err := app.Test(req)
		if err != nil {
			t.Fatal(err)
		}
		if resp.StatusCode != http.StatusForbidden {
			t.Fatalf("expected 403 for role %s on GET master-catalogue, got %d", denied, resp.StatusCode)
		}

		runReq := httptest.NewRequest(http.MethodPost, "/panels/master-catalogue/run", bytes.NewReader([]byte(`{"mode":"if_empty"}`)))
		runReq.Header.Set("Authorization", "Bearer "+token)
		runReq.Header.Set("Content-Type", "application/json")
		runResp, err := app.Test(runReq)
		if err != nil {
			t.Fatal(err)
		}
		if runResp.StatusCode != http.StatusForbidden {
			t.Fatalf("expected 403 for role %s on POST master-catalogue/run, got %d", denied, runResp.StatusCode)
		}
	}

	// Developer can inspect Master Catalogue when client tables are empty
	devUser := users[models.Developer]
	devToken, err := utils.GenerateToken(&devUser)
	if err != nil {
		t.Fatal(err)
	}
	getReq := httptest.NewRequest(http.MethodGet, "/panels/master-catalogue", nil)
	getReq.Header.Set("Authorization", "Bearer "+devToken)
	getResp, err := app.Test(getReq)
	if err != nil {
		t.Fatal(err)
	}
	if getResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 for developer, got %d", getResp.StatusCode)
	}
	var summary struct {
		MasterPanelCount int `json:"masterPanelCount"`
		MasterRuleCount  int `json:"masterRuleCount"`
		ClientPanelCount int `json:"clientPanelCount"`
	}
	if err := json.NewDecoder(getResp.Body).Decode(&summary); err != nil {
		t.Fatal(err)
	}
	if summary.MasterPanelCount != 168 || summary.MasterRuleCount != 401 || summary.ClientPanelCount != 0 {
		t.Fatalf("unexpected master catalogue summary: %+v", summary)
	}

	// SuperAdmin runs Master Catalogue on empty client tables -> pre-fills 168 panels and 401 rules
	saUser := users[models.SuperAdmin]
	saToken, err := utils.GenerateToken(&saUser)
	if err != nil {
		t.Fatal(err)
	}
	prefillReq := httptest.NewRequest(http.MethodPost, "/panels/master-catalogue/run", bytes.NewReader([]byte(`{"mode":"if_empty"}`)))
	prefillReq.Header.Set("Authorization", "Bearer "+saToken)
	prefillReq.Header.Set("Content-Type", "application/json")
	prefillResp, err := app.Test(prefillReq)
	if err != nil {
		t.Fatal(err)
	}
	if prefillResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 for superadmin run, got %d", prefillResp.StatusCode)
	}
	var runResult struct {
		Status      string `json:"status"`
		AddedPanels int64  `json:"addedPanels"`
		AfterPanels int64  `json:"afterPanels"`
		AddedRules  int64  `json:"addedRules"`
		AfterRules  int64  `json:"afterRules"`
	}
	if err := json.NewDecoder(prefillResp.Body).Decode(&runResult); err != nil {
		t.Fatal(err)
	}
	if runResult.Status != "prefilled" || runResult.AddedPanels != 168 || runResult.AfterPanels != 168 || runResult.AfterRules != 401 {
		t.Fatalf("unexpected prefill result: %+v", runResult)
	}

	// Running again with if_empty skips because client tables already have panels
	skipReq := httptest.NewRequest(http.MethodPost, "/panels/master-catalogue/run", bytes.NewReader([]byte(`{"mode":"if_empty"}`)))
	skipReq.Header.Set("Authorization", "Bearer "+saToken)
	skipReq.Header.Set("Content-Type", "application/json")
	skipResp, err := app.Test(skipReq)
	if err != nil {
		t.Fatal(err)
	}
	var skipResult struct {
		Status      string `json:"status"`
		AddedPanels int64  `json:"addedPanels"`
	}
	if err := json.NewDecoder(skipResp.Body).Decode(&skipResult); err != nil {
		t.Fatal(err)
	}
	if skipResult.Status != "skipped" || skipResult.AddedPanels != 0 {
		t.Fatalf("expected skipped when populated, got %+v", skipResult)
	}
}
