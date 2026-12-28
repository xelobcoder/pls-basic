package handlers

import (
	"bytes"
	"net/http/httptest"
	"path/filepath"
	"primebasic/config"
	"primebasic/middleware"
	"primebasic/models"
	"primebasic/repository"
	"primebasic/utils"
	"testing"

	"github.com/gofiber/fiber/v2"
)

func TestSecureFirstRun(t *testing.T) {
	db, err := config.OpenSQLite(filepath.Join(t.TempDir(), "setup.sqlite"))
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
	handler := NewAuthHandler(repository.NewRoleRepository(db))
	app := fiber.New()
	app.Post("/setup", handler.Setup)
	app.Get("/session", middleware.AuthMiddleware(db), handler.Session)
	for attempt, expected := range []int{201, 409} {
		request := httptest.NewRequest("POST", "/setup", bytes.NewBufferString(`{"username":"synthetic-admin","password":"only-for-test-12345"}`))
		request.Header.Set("Content-Type", "application/json")
		response, err := app.Test(request)
		if err != nil {
			t.Fatal(err)
		}
		response.Body.Close()
		if response.StatusCode != expected {
			t.Fatalf("setup attempt %d: status=%d", attempt, response.StatusCode)
		}
	}
	var admin models.Role
	if err := db.First(&admin).Error; err != nil {
		t.Fatal(err)
	}
	if admin.Role != models.SuperAdmin {
		t.Fatalf("first setup user role=%s expected=%s", admin.Role, models.SuperAdmin)
	}
	if admin.Password == "only-for-test-12345" {
		t.Fatal("password stored in plaintext")
	}
	token, err := utils.GenerateToken(&admin)
	if err != nil {
		t.Fatal(err)
	}
	for _, credential := range []struct {
		token  string
		status int
	}{{"", 401}, {token + "tampered", 401}, {token, 200}} {
		request := httptest.NewRequest("GET", "/session", nil)
		if credential.token != "" {
			request.Header.Set("Authorization", "Bearer "+credential.token)
		}
		response, err := app.Test(request)
		if err != nil {
			t.Fatal(err)
		}
		response.Body.Close()
		if response.StatusCode != credential.status {
			t.Fatalf("session status=%d expected=%d", response.StatusCode, credential.status)
		}
	}
}

func TestAppearanceUpdatesRequireAdministrator(t *testing.T) {
	db, err := config.OpenSQLite(filepath.Join(t.TempDir(), "appearance.sqlite"))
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
	handler := NewAppearanceHandler(db)
	app := fiber.New()
	app.Get("/appearance", middleware.AuthMiddleware(db), handler.Get)
	app.Put("/appearance", middleware.AuthMiddleware(db), middleware.RoleAuth(models.Admin), handler.Update)
	for _, role := range []models.RoleType{models.Scientist, models.Admin} {
		user := models.Role{Username: "synthetic-" + string(role), Role: role, Password: "synthetic-test-hash", Status: models.Activated}
		if err := db.Create(&user).Error; err != nil {
			t.Fatal(err)
		}
		token, err := utils.GenerateToken(&user)
		if err != nil {
			t.Fatal(err)
		}
		request := httptest.NewRequest("PUT", "/appearance", bytes.NewBufferString(`{"layout":"classical","fontFamily":"raleway","reportFontFamily":"times-new-roman"}`))
		request.Header.Set("Authorization", "Bearer "+token)
		request.Header.Set("Content-Type", "application/json")
		response, err := app.Test(request)
		if err != nil {
			t.Fatal(err)
		}
		response.Body.Close()
		expected := 403
		if role == models.Admin {
			expected = 200
		}
		if response.StatusCode != expected {
			t.Fatalf("role %s update: got %d expected %d", role, response.StatusCode, expected)
		}
	}
	var stored AppearanceSettings
	if err := db.First(&stored, 1).Error; err != nil || stored.Layout != "classical" || stored.FontFamily != "raleway" {
		t.Fatalf("administrator preference did not persist: %+v %v", stored, err)
	}
	var admin models.Role
	if err := db.Where("username = ?", "synthetic-admin").First(&admin).Error; err != nil {
		t.Fatal(err)
	}
	token, err := utils.GenerateToken(&admin)
	if err != nil {
		t.Fatal(err)
	}
	for _, font := range []string{"inter", "open-sans", "raleway", "lato", "roboto", "nunito-sans", "source-sans-3", "poppins", "ibm-plex-sans", "noto-sans", "work-sans", "dm-sans", "public-sans", "fira-sans", "lexend-deca"} {
		body := `{"layout":"portal","fontFamily":"` + font + `","reportFontFamily":"` + font + `"}`
		request := httptest.NewRequest("PUT", "/appearance", bytes.NewBufferString(body))
		request.Header.Set("Authorization", "Bearer "+token)
		request.Header.Set("Content-Type", "application/json")
		response, err := app.Test(request)
		if err != nil {
			t.Fatal(err)
		}
		response.Body.Close()
		if response.StatusCode != 200 {
			t.Fatalf("lobnos font %s rejected: %d", font, response.StatusCode)
		}
	}
}
