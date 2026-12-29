package main

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/google/uuid"
	"gorm.io/driver/mysql"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
	_ "modernc.org/sqlite"
)

type PushItem struct {
	IdempotencyKey string          `json:"idempotencyKey"`
	EntityType     string          `json:"entityType"`
	EntityID       string          `json:"entityId"`
	Operation      string          `json:"operation"`
	Payload        json.RawMessage `json:"payload"`
	CreatedAt      time.Time       `json:"createdAt"`
}

type PushRequest struct {
	FacilityID string     `json:"facilityId"`
	Items      []PushItem `json:"items"`
}

type PushAck struct {
	IdempotencyKey string `json:"idempotencyKey"`
	Status         string `json:"status"`
	Error          string `json:"error,omitempty"`
	RemotePayload  string `json:"remotePayload,omitempty"`
}

type PushResponse struct {
	Results []PushAck `json:"results"`
}

type PullItem struct {
	EntityType string          `json:"entityType"`
	EntityID   string          `json:"entityId"`
	Operation  string          `json:"operation"`
	Payload    json.RawMessage `json:"payload"`
	UpdatedAt  time.Time       `json:"updatedAt"`
}

type PullResponse struct {
	Items      []PullItem `json:"items"`
	NextCursor string     `json:"nextCursor"`
}

func generateAPIKey() (plaintext, hash, prefix string, err error) {
	raw := make([]byte, 24)
	if _, err = rand.Read(raw); err != nil {
		return "", "", "", err
	}
	plaintext = "pls_sync_" + hex.EncodeToString(raw)
	sum := sha256.Sum256([]byte(plaintext))
	hash = hex.EncodeToString(sum[:])
	prefix = plaintext[:16] + "..."
	return plaintext, hash, prefix, nil
}

func hashAPIKey(key string) string {
	sum := sha256.Sum256([]byte(strings.TrimSpace(key)))
	return hex.EncodeToString(sum[:])
}

func openDB() (*gorm.DB, error) {
	driver := strings.ToLower(strings.TrimSpace(os.Getenv("DB_DRIVER")))
	dsn := strings.TrimSpace(os.Getenv("DATABASE_URL"))

	switch driver {
	case "mysql":
		if dsn == "" {
			return nil, errors.New("DATABASE_URL is required when DB_DRIVER=mysql")
		}
		return gorm.Open(mysql.Open(dsn), &gorm.Config{
			Logger:  logger.Default.LogMode(logger.Silent),
			NowFunc: func() time.Time { return time.Now().UTC() },
		})
	default:
		if dsn == "" {
			dsn = filepath.Join(".", "data", "sync-server.sqlite")
		}
		absPath, err := filepath.Abs(dsn)
		if err != nil {
			return nil, err
		}
		if err := os.MkdirAll(filepath.Dir(absPath), 0700); err != nil {
			return nil, err
		}
		uriPath := filepath.ToSlash(absPath)
		if filepath.VolumeName(absPath) != "" {
			uriPath = "/" + uriPath
		}
		fileURL := url.URL{Scheme: "file", Path: uriPath}
		q := url.Values{}
		q.Set("_txlock", "immediate")
		q.Add("_pragma", "busy_timeout(10000)")
		q.Add("_pragma", "journal_mode(WAL)")
		fileURL.RawQuery = q.Encode()
		conn, err := sql.Open("sqlite", fileURL.String())
		if err != nil {
			return nil, err
		}
		conn.SetMaxOpenConns(1)
		return gorm.Open(sqlite.Dialector{DriverName: "sqlite", Conn: conn}, &gorm.Config{
			Logger:  logger.Default.LogMode(logger.Silent),
			NowFunc: func() time.Time { return time.Now().UTC() },
		})
	}
}

func migrateDB(db *gorm.DB) error {
	if err := db.AutoMigrate(&Facility{}, &SyncedRecord{}, &ProcessedIdempotency{}, &SyncCounter{}); err != nil {
		return err
	}
	var count int64
	db.Model(&SyncCounter{}).Where("id = ?", 1).Count(&count)
	if count == 0 {
		return db.Create(&SyncCounter{ID: 1, Value: 0}).Error
	}
	return nil
}

func nextChangeSeq(tx *gorm.DB) (int64, error) {
	if err := tx.Model(&SyncCounter{}).Where("id = ?", 1).UpdateColumn("value", gorm.Expr("value + 1")).Error; err != nil {
		return 0, err
	}
	var counter SyncCounter
	if err := tx.First(&counter, 1).Error; err != nil {
		return 0, err
	}
	return counter.Value, nil
}

func extractBearer(header string) string {
	parts := strings.Fields(strings.TrimSpace(header))
	if len(parts) == 2 && strings.EqualFold(parts[0], "bearer") {
		return strings.TrimSpace(parts[1])
	}
	return ""
}

func extractResultStatus(raw json.RawMessage) string {
	var m map[string]any
	if err := json.Unmarshal(raw, &m); err != nil {
		return ""
	}
	if v, ok := m["status"].(string); ok {
		return strings.ToLower(strings.TrimSpace(v))
	}
	return ""
}

func buildApp(db *gorm.DB, adminKey string) *fiber.App {
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Use(cors.New())

	app.Get("/health", func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{"status": "ok", "time": time.Now().UTC()})
	})

	// Admin auth middleware for onboarding facilities & rotating keys.
	adminAuth := func(c *fiber.Ctx) error {
		if adminKey == "" {
			return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{"error": "ADMIN_API_KEY is not configured on the sync server"})
		}
		provided := strings.TrimSpace(c.Get("X-Admin-Key"))
		if provided == "" {
			provided = extractBearer(c.Get("Authorization"))
		}
		if provided == "" || subtle.ConstantTimeCompare([]byte(provided), []byte(adminKey)) != 1 {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "Invalid admin API key"})
		}
		return c.Next()
	}

	admin := app.Group("/api/v1/admin", adminAuth)

	admin.Post("/facilities", func(c *fiber.Ctx) error {
		var body struct {
			FacilityID string `json:"facilityId"`
			Name       string `json:"name"`
		}
		if err := c.BodyParser(&body); err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid request body"})
		}
		name := strings.TrimSpace(body.Name)
		if name == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Facility name is required"})
		}
		facilityID := strings.TrimSpace(body.FacilityID)
		if facilityID == "" {
			facilityID = "FAC-" + strings.ToUpper(uuid.NewString()[:8])
		}
		plainKey, keyHash, prefix, err := generateAPIKey()
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to generate API key"})
		}
		now := time.Now().UTC()
		fac := Facility{
			FacilityID:   facilityID,
			Name:         name,
			APIKeyHash:   keyHash,
			APIKeyPrefix: prefix,
			Active:       true,
			CreatedAt:    now,
			UpdatedAt:    now,
		}
		if err := db.Create(&fac).Error; err != nil {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "Facility ID already exists"})
		}
		return c.Status(fiber.StatusCreated).JSON(fiber.Map{
			"facility": fac,
			"apiKey":   plainKey,
			"note":     "Store this API key securely; it will not be shown again.",
		})
	})

	admin.Get("/facilities", func(c *fiber.Ctx) error {
		var facilities []Facility
		if err := db.Order("id DESC").Find(&facilities).Error; err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to list facilities"})
		}
		type facilityView struct {
			Facility
			RecordCount int64 `json:"recordCount"`
		}
		out := make([]facilityView, 0, len(facilities))
		for _, f := range facilities {
			var count int64
			db.Model(&SyncedRecord{}).Where("facility_id = ?", f.FacilityID).Count(&count)
			out = append(out, facilityView{Facility: f, RecordCount: count})
		}
		return c.JSON(fiber.Map{"data": out})
	})

	admin.Post("/facilities/:facilityId/rotate-key", func(c *fiber.Ctx) error {
		facilityID := strings.TrimSpace(c.Params("facilityId"))
		var fac Facility
		if err := db.Where("facility_id = ?", facilityID).First(&fac).Error; err != nil {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Facility not found"})
		}
		plainKey, keyHash, prefix, err := generateAPIKey()
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to generate API key"})
		}
		if err := db.Model(&fac).Updates(map[string]any{
			"api_key_hash":   keyHash,
			"api_key_prefix": prefix,
			"updated_at":     time.Now().UTC(),
		}).Error; err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to rotate API key"})
		}
		return c.JSON(fiber.Map{
			"facilityId": fac.FacilityID,
			"apiKey":     plainKey,
			"prefix":     prefix,
		})
	})

	admin.Patch("/facilities/:facilityId/status", func(c *fiber.Ctx) error {
		facilityID := strings.TrimSpace(c.Params("facilityId"))
		var body struct {
			Active bool `json:"active"`
		}
		if err := c.BodyParser(&body); err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid request body"})
		}
		res := db.Model(&Facility{}).Where("facility_id = ?", facilityID).Updates(map[string]any{
			"active":     body.Active,
			"updated_at": time.Now().UTC(),
		})
		if res.Error != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to update status"})
		}
		if res.RowsAffected == 0 {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Facility not found"})
		}
		return c.JSON(fiber.Map{"facilityId": facilityID, "active": body.Active})
	})

	admin.Get("/facilities/:facilityId/records", func(c *fiber.Ctx) error {
		facilityID := strings.TrimSpace(c.Params("facilityId"))
		entityType := strings.TrimSpace(c.Query("entityType"))
		limit := c.QueryInt("limit", 100)
		if limit < 1 || limit > 500 {
			limit = 100
		}
		q := db.Model(&SyncedRecord{}).Where("facility_id = ?", facilityID)
		if entityType != "" {
			q = q.Where("entity_type = ?", entityType)
		}
		var records []SyncedRecord
		if err := q.Order("change_seq DESC").Limit(limit).Find(&records).Error; err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to load records"})
		}
		return c.JSON(fiber.Map{"data": records})
	})

	// Facility device auth middleware for /api/v1/sync/*
	facilityAuth := func(c *fiber.Ctx) error {
		token := extractBearer(c.Get("Authorization"))
		if token == "" {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "Missing bearer API key"})
		}
		facilityID := strings.TrimSpace(c.Get("X-Facility-ID"))
		if facilityID == "" {
			facilityID = strings.TrimSpace(c.Query("facilityId"))
		}
		if facilityID == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Missing X-Facility-ID header"})
		}
		var fac Facility
		if err := db.Where("facility_id = ?", facilityID).First(&fac).Error; err != nil {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "Unknown facility ID"})
		}
		if !fac.Active {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "Facility is deactivated"})
		}
		providedHash := hashAPIKey(token)
		if subtle.ConstantTimeCompare([]byte(providedHash), []byte(fac.APIKeyHash)) != 1 {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "Invalid facility API key"})
		}
		c.Locals("facilityId", fac.FacilityID)
		return c.Next()
	}

	syncGroup := app.Group("/api/v1/sync", facilityAuth)

	syncGroup.Post("/push", func(c *fiber.Ctx) error {
		facilityID := c.Locals("facilityId").(string)
		var req PushRequest
		if err := c.BodyParser(&req); err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid push payload"})
		}
		if req.FacilityID != "" && req.FacilityID != facilityID {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "Facility ID mismatch"})
		}

		acks := make([]PushAck, 0, len(req.Items))
		for _, item := range req.Items {
			if item.IdempotencyKey == "" || item.EntityType == "" || item.EntityID == "" {
				acks = append(acks, PushAck{IdempotencyKey: item.IdempotencyKey, Status: "failed", Error: "Missing required fields"})
				continue
			}

			var ack PushAck
			err := db.Transaction(func(tx *gorm.DB) error {
				// 1. Idempotency check
				var seen ProcessedIdempotency
				if qErr := tx.Where("idempotency_key = ? AND facility_id = ?", item.IdempotencyKey, facilityID).First(&seen).Error; qErr == nil {
					ack = PushAck{IdempotencyKey: item.IdempotencyKey, Status: seen.Status}
					return nil
				}

				// 2. Load existing record strictly scoped to this facility
				var existing SyncedRecord
				findErr := tx.Where("facility_id = ? AND entity_type = ? AND entity_id = ?", facilityID, item.EntityType, item.EntityID).First(&existing).Error

				// Protect already-validated cloud test results from being silently overwritten.
				if findErr == nil && item.EntityType == "test_results" && item.Operation == "upsert" {
					if extractResultStatus(json.RawMessage(existing.Payload)) == "validated" && extractResultStatus(item.Payload) != "validated" {
						ack = PushAck{
							IdempotencyKey: item.IdempotencyKey,
							Status:         "conflict",
							Error:          "Cloud record is already validated",
							RemotePayload:  existing.Payload,
						}
						return tx.Create(&ProcessedIdempotency{
							IdempotencyKey: item.IdempotencyKey,
							FacilityID:     facilityID,
							Status:         "conflict",
							CreatedAt:      time.Now().UTC(),
						}).Error
					}
				}

				seq, seqErr := nextChangeSeq(tx)
				if seqErr != nil {
					return seqErr
				}
				now := time.Now().UTC()
				if errors.Is(findErr, gorm.ErrRecordNotFound) {
					rec := SyncedRecord{
						FacilityID: facilityID,
						EntityType: item.EntityType,
						EntityID:   item.EntityID,
						Operation:  item.Operation,
						Payload:    string(item.Payload),
						Version:    1,
						ChangeSeq:  seq,
						UpdatedAt:  now,
					}
					if err := tx.Create(&rec).Error; err != nil {
						return err
					}
				} else if findErr != nil {
					return findErr
				} else {
					if err := tx.Model(&existing).Updates(map[string]any{
						"operation":  item.Operation,
						"payload":    string(item.Payload),
						"version":    existing.Version + 1,
						"change_seq": seq,
						"updated_at": now,
					}).Error; err != nil {
						return err
					}
				}

				if err := tx.Create(&ProcessedIdempotency{
					IdempotencyKey: item.IdempotencyKey,
					FacilityID:     facilityID,
					Status:         "synced",
					CreatedAt:      now,
				}).Error; err != nil {
					return err
				}
				ack = PushAck{IdempotencyKey: item.IdempotencyKey, Status: "synced"}
				return nil
			})
			if err != nil {
				acks = append(acks, PushAck{IdempotencyKey: item.IdempotencyKey, Status: "failed", Error: err.Error()})
			} else {
				acks = append(acks, ack)
			}
		}

		now := time.Now().UTC()
		_ = db.Model(&Facility{}).Where("facility_id = ?", facilityID).Update("last_push_at", now).Error
		return c.JSON(PushResponse{Results: acks})
	})

	syncGroup.Get("/pull", func(c *fiber.Ctx) error {
		facilityID := c.Locals("facilityId").(string)
		cursorStr := strings.TrimSpace(c.Query("cursor", "0"))
		var cursor int64
		if cursorStr != "" {
			if parsed, err := strconv.ParseInt(cursorStr, 10, 64); err == nil && parsed >= 0 {
				cursor = parsed
			}
		}
		limit := c.QueryInt("limit", 200)
		if limit < 1 || limit > 500 {
			limit = 200
		}

		var records []SyncedRecord
		if err := db.Where("facility_id = ? AND change_seq > ?", facilityID, cursor).
			Order("change_seq ASC").
			Limit(limit).
			Find(&records).Error; err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to pull records"})
		}

		items := make([]PullItem, 0, len(records))
		nextCursor := cursor
		for _, rec := range records {
			items = append(items, PullItem{
				EntityType: rec.EntityType,
				EntityID:   rec.EntityID,
				Operation:  rec.Operation,
				Payload:    json.RawMessage(rec.Payload),
				UpdatedAt:  rec.UpdatedAt,
			})
			if rec.ChangeSeq > nextCursor {
				nextCursor = rec.ChangeSeq
			}
		}

		now := time.Now().UTC()
		_ = db.Model(&Facility{}).Where("facility_id = ?", facilityID).Update("last_pull_at", now).Error
		return c.JSON(PullResponse{
			Items:      items,
			NextCursor: strconv.FormatInt(nextCursor, 10),
		})
	})

	return app
}

func main() {
	db, err := openDB()
	if err != nil {
		log.Fatal("Failed to open sync database:", err)
	}
	if err := migrateDB(db); err != nil {
		log.Fatal("Failed to migrate sync database:", err)
	}
	adminKey := strings.TrimSpace(os.Getenv("ADMIN_API_KEY"))
	if adminKey == "" {
		log.Println("WARNING: ADMIN_API_KEY is not set; /api/v1/admin/* endpoints will return 503 until configured.")
	}
	addr := strings.TrimSpace(os.Getenv("SYNC_LISTEN"))
	if addr == "" {
		addr = ":8080"
	}
	app := buildApp(db, adminKey)
	fmt.Printf("PLS_SYNC_SERVER_READY http://%s\n", addr)
	log.Fatal(app.Listen(addr))
}
