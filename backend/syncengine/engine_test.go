package syncengine

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"primebasic/config"
	"primebasic/models"
	"testing"
	"time"
)

func TestOfflineOutboxPushPullAndConflict(t *testing.T) {
	db, err := config.OpenSQLite(t.TempDir() + "/sync.sqlite")
	if err != nil {
		t.Fatal(err)
	}
	if sqlDB, dbErr := db.DB(); dbErr == nil {
		defer sqlDB.Close()
	}
	if err := config.MigrateSQLite(db); err != nil {
		t.Fatal(err)
	}
	if err := RegisterCallbacks(db); err != nil {
		t.Fatal(err)
	}

	engine := NewEngine(db)
	// Enable hybrid mode before testing offline outbox recording.
	if _, err := engine.UpdateConfig(true, "", "secret-key", "FAC-001", 60); err != nil {
		t.Fatal(err)
	}

	// 1. Offline write automatically records into sync_outbox inside the same transaction.
	tmpl := models.UltrasoundTemplate{
		TestID:  "100222",
		Title:   "Normal Pelvic",
		Content: "<p>Normal uterus and ovaries</p>",
	}
	if err := db.Create(&tmpl).Error; err != nil {
		t.Fatal(err)
	}

	st, err := engine.Status()
	if err != nil {
		t.Fatal(err)
	}
	if sqlDB, dbErr := db.DB(); dbErr == nil {
		defer sqlDB.Close()
	}
	if st.PendingCount != 1 {
		t.Fatalf("expected 1 pending outbox item, got %d", st.PendingCount)
	}

	// 2. Mock remote sync server for Push & Pull.
	pushedCount := 0
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/api/v1/sync/push":
			var req PushRequest
			if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
				http.Error(w, err.Error(), http.StatusBadRequest)
				return
			}
			acks := make([]PushAck, 0, len(req.Items))
			for _, item := range req.Items {
				pushedCount++
				acks = append(acks, PushAck{IdempotencyKey: item.IdempotencyKey, Status: "synced"})
			}
			_ = json.NewEncoder(w).Encode(PushResponse{Results: acks})
		case "/api/v1/sync/pull":
			resp := PullResponse{
				NextCursor: "cursor-2",
				Items: []PullItem{
					{
						EntityType: "ultrasound_templates",
						EntityID:   "999",
						Operation:  "upsert",
						Payload:    json.RawMessage(`{"id":999,"test_id":"100222","title":"Remote Template","content":"<p>From cloud</p>"}`),
						UpdatedAt:  time.Now().UTC(),
					},
				},
			}
			_ = json.NewEncoder(w).Encode(resp)
		default:
			http.NotFound(w, r)
		}
	}))
	defer server.Close()

	if _, err := engine.UpdateConfig(true, server.URL, "secret-key", "FAC-001", 60); err != nil {
		t.Fatal(err)
	}

	summary, err := engine.SyncNow(context.Background())
	if err != nil {
		t.Fatalf("SyncNow failed: %v", err)
	}
	if summary.Pushed != 1 || pushedCount != 1 {
		t.Fatalf("expected pushed=1, got summary=%+v pushedCount=%d", summary, pushedCount)
	}
	if summary.Pulled != 1 {
		t.Fatalf("expected pulled=1, got summary=%+v", summary)
	}

	// Verify pulled template exists and did NOT echo back into outbox.
	var pulled models.UltrasoundTemplate
	if err := db.First(&pulled, 999).Error; err != nil {
		t.Fatalf("pulled template missing: %v", err)
	}
	st, _ = engine.Status()
	if st.PendingCount != 0 {
		t.Fatalf("expected 0 pending items after sync, got %d", st.PendingCount)
	}
	if st.SyncedCount != 1 {
		t.Fatalf("expected 1 synced item, got %d", st.SyncedCount)
	}
}

func TestTwoWritersSameAutoIncrementIDNoCollision(t *testing.T) {
	db, err := config.OpenSQLite(t.TempDir() + "/twowriter.sqlite")
	if err != nil {
		t.Fatal(err)
	}
	if sqlDB, dbErr := db.DB(); dbErr == nil {
		defer sqlDB.Close()
	}
	if err := config.MigrateSQLite(db); err != nil {
		t.Fatal(err)
	}
	if err := RegisterCallbacks(db); err != nil {
		t.Fatal(err)
	}

	engine := NewEngine(db)
	if _, err := engine.UpdateConfig(true, "", "secret-key", "FAC-001", 60); err != nil {
		t.Fatal(err)
	}

	// Local creates template with auto-increment id = 1.
	local := models.UltrasoundTemplate{
		TestID:  "100222",
		Title:   "Local Pelvic Template",
		Content: "<p>Created offline locally</p>",
	}
	if err := db.Create(&local).Error; err != nil {
		t.Fatal(err)
	}

	// Online ALSO created a DIFFERENT template with auto-increment id = 1, different sync_id.
	remoteItem := PullItem{
		EntityType: "ultrasound_templates",
		EntityID:   "remote-uuid-0001",
		Operation:  "upsert",
		Payload:    json.RawMessage(`{"id":1,"sync_id":"remote-uuid-0001","test_id":"100223","title":"Online Abdominal Template","content":"<p>Created online</p>"}`),
		UpdatedAt:  time.Now().UTC(),
	}

	if err := applyRemoteItem(db.WithContext(WithSkipOutbox(context.Background())), remoteItem); err != nil {
		t.Fatalf("applyRemoteItem failed: %v", err)
	}

	var all []models.UltrasoundTemplate
	if err := db.Order("id ASC").Find(&all).Error; err != nil {
		t.Fatal(err)
	}
	if len(all) != 2 {
		t.Fatalf("expected BOTH local and online records to survive (2 total), got %d: %+v", len(all), all)
	}
	if all[0].Title != "Local Pelvic Template" || all[1].Title != "Online Abdominal Template" {
		t.Fatalf("unexpected merged records: %+v", all)
	}
}
