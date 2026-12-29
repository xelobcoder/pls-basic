package main

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"time"

	"github.com/gofiber/fiber/v2"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func setupTestServer(t *testing.T) (*fiber.App, *gorm.DB) {
	t.Helper()
	dbPath := filepath.Join(t.TempDir(), "test-sync.sqlite")
	conn, err := sql.Open("sqlite", dbPath)
	if err != nil {
		t.Fatal(err)
	}
	conn.SetMaxOpenConns(1)
	t.Cleanup(func() { _ = conn.Close() })
	db, err := gorm.Open(sqlite.Dialector{DriverName: "sqlite", Conn: conn}, &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		t.Fatal(err)
	}
	if err := migrateDB(db); err != nil {
		t.Fatal(err)
	}
	return buildApp(db, "super-admin-test-key"), db
}

func doJSON(t *testing.T, app *fiber.App, method, path string, headers map[string]string, body any) (int, []byte) {
	t.Helper()
	var reader io.Reader
	if body != nil {
		raw, _ := json.Marshal(body)
		reader = bytes.NewReader(raw)
	}
	req := httptest.NewRequest(method, path, reader)
	req.Header.Set("Content-Type", "application/json")
	for k, v := range headers {
		req.Header.Set(k, v)
	}
	resp, err := app.Test(req, -1)
	if err != nil {
		t.Fatal(err)
	}
	data, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, data
}

func TestMultiFacilityIsolationIdempotencyAndRotation(t *testing.T) {
	app, _ := setupTestServer(t)
	adminHeaders := map[string]string{"X-Admin-Key": "super-admin-test-key"}

	// Create Organization A
	code, data := doJSON(t, app, http.MethodPost, "/api/v1/admin/facilities", adminHeaders, map[string]string{
		"facilityId": "ORG-A",
		"name":       "Organization A Lab",
	})
	if code != http.StatusCreated {
		t.Fatalf("create ORG-A failed: %d %s", code, string(data))
	}
	var orgAResp struct {
		APIKey string `json:"apiKey"`
	}
	_ = json.Unmarshal(data, &orgAResp)

	// Create Organization B
	code, data = doJSON(t, app, http.MethodPost, "/api/v1/admin/facilities", adminHeaders, map[string]string{
		"facilityId": "ORG-B",
		"name":       "Organization B Clinic",
	})
	if code != http.StatusCreated {
		t.Fatalf("create ORG-B failed: %d %s", code, string(data))
	}
	var orgBResp struct {
		APIKey string `json:"apiKey"`
	}
	_ = json.Unmarshal(data, &orgBResp)

	// Push patient #1 from ORG-A
	headersA := map[string]string{"Authorization": "Bearer " + orgAResp.APIKey, "X-Facility-ID": "ORG-A"}
	pushReq := PushRequest{
		FacilityID: "ORG-A",
		Items: []PushItem{
			{
				IdempotencyKey: "key-a-1",
				EntityType:     "clients",
				EntityID:       "1",
				Operation:      "upsert",
				Payload:        json.RawMessage(`{"id":1,"first_name":"Ama"}`),
			},
			{
				IdempotencyKey: "key-a-res-1",
				EntityType:     "test_results",
				EntityID:       "10",
				Operation:      "upsert",
				Payload:        json.RawMessage(`{"id":10,"status":"validated","results":"normal"}`),
			},
		},
	}
	code, data = doJSON(t, app, http.MethodPost, "/api/v1/sync/push", headersA, pushReq)
	if code != http.StatusOK {
		t.Fatalf("push ORG-A failed: %d %s", code, string(data))
	}

	// Retry same idempotency key from ORG-A (should remain synced without error)
	code, data = doJSON(t, app, http.MethodPost, "/api/v1/sync/push", headersA, pushReq)
	if code != http.StatusOK {
		t.Fatalf("retry push ORG-A failed: %d %s", code, string(data))
	}

	// Attempting to overwrite validated result with pending returns conflict
	conflictPush := PushRequest{
		FacilityID: "ORG-A",
		Items: []PushItem{
			{
				IdempotencyKey: "key-a-res-conflict",
				EntityType:     "test_results",
				EntityID:       "10",
				Operation:      "upsert",
				Payload:        json.RawMessage(`{"id":10,"status":"pending","results":"draft"}`),
			},
		},
	}
	code, data = doJSON(t, app, http.MethodPost, "/api/v1/sync/push", headersA, conflictPush)
	if code != http.StatusOK {
		t.Fatalf("conflict push failed: %d %s", code, string(data))
	}
	var conflictResp PushResponse
	_ = json.Unmarshal(data, &conflictResp)
	if len(conflictResp.Results) != 1 || conflictResp.Results[0].Status != "conflict" {
		t.Fatalf("expected conflict status, got %s", string(data))
	}

	// ORG-B pulling should see 0 items (strict isolation from ORG-A)
	headersB := map[string]string{"Authorization": "Bearer " + orgBResp.APIKey, "X-Facility-ID": "ORG-B"}
	code, data = doJSON(t, app, http.MethodGet, "/api/v1/sync/pull?facilityId=ORG-B&cursor=0", headersB, nil)
	if code != http.StatusOK {
		t.Fatalf("pull ORG-B failed: %d %s", code, string(data))
	}
	var pullB PullResponse
	_ = json.Unmarshal(data, &pullB)
	if len(pullB.Items) != 0 {
		t.Fatalf("expected 0 items for ORG-B, got %d", len(pullB.Items))
	}

	// ORG-A cannot use ORG-B's key
	badHeaders := map[string]string{"Authorization": "Bearer " + orgBResp.APIKey, "X-Facility-ID": "ORG-A"}
	code, _ = doJSON(t, app, http.MethodGet, "/api/v1/sync/pull?facilityId=ORG-A&cursor=0", badHeaders, nil)
	if code != http.StatusUnauthorized {
		t.Fatalf("expected 401 when using wrong facility key, got %d", code)
	}

	// Rotate ORG-A key and confirm old key stops working
	code, data = doJSON(t, app, http.MethodPost, "/api/v1/admin/facilities/ORG-A/rotate-key", adminHeaders, nil)
	if code != http.StatusOK {
		t.Fatalf("rotate key failed: %d %s", code, string(data))
	}
	code, _ = doJSON(t, app, http.MethodGet, "/api/v1/sync/pull?facilityId=ORG-A&cursor=0", headersA, nil)
	if code != http.StatusUnauthorized {
		t.Fatalf("expected old key to be rejected after rotation, got %d", code)
	}
}
