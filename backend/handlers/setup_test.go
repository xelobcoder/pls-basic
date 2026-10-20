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
