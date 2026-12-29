package handlers

import (
	"primebasic/models"
	"primebasic/syncengine"
	"strconv"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

type SyncHandler struct {
	db     *gorm.DB
	engine *syncengine.Engine
}

func NewSyncHandler(db *gorm.DB, engine *syncengine.Engine) *SyncHandler {
	return &SyncHandler{db: db, engine: engine}
}

func (h *SyncHandler) Status(c *fiber.Ctx) error {
	status, err := h.engine.Status()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to load sync status"})
	}
	return c.JSON(status)
}

func (h *SyncHandler) RevealAPIKey(c *fiber.Ctx) error {
	cfg, err := h.engine.GetConfig()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to load API key"})
	}
	return c.JSON(fiber.Map{"apiKey": cfg.APIKey})
}

func (h *SyncHandler) UpdateConfig(c *fiber.Ctx) error {
	var body struct {
		Enabled         bool   `json:"enabled"`
		RemoteURL       string `json:"remoteUrl"`
		APIKey          string `json:"apiKey"`
		FacilityID      string `json:"facilityId"`
		IntervalSeconds int    `json:"intervalSeconds"`
	}
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid request body"})
	}
	cfg, err := h.engine.UpdateConfig(body.Enabled, body.RemoteURL, body.APIKey, body.FacilityID, body.IntervalSeconds)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to save sync configuration"})
	}
	return c.JSON(fiber.Map{"config": cfg, "hasApiKey": cfg.APIKey != ""})
}

func (h *SyncHandler) RunNow(c *fiber.Ctx) error {
	summary, err := h.engine.SyncNow(c.Context())
	if err != nil {
		return c.Status(fiber.StatusOK).JSON(summary)
	}
	return c.JSON(summary)
}

func (h *SyncHandler) QueueSnapshot(c *fiber.Ctx) error {
	queued, err := h.engine.QueueFullSnapshot()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to queue local snapshot"})
	}
	return c.JSON(fiber.Map{"queued": queued, "message": "Local records queued for synchronization"})
}

func (h *SyncHandler) ListOutbox(c *fiber.Ctx) error {
	status := c.Query("status", "")
	limit := c.QueryInt("limit", 100)
	if limit < 1 || limit > 500 {
		limit = 100
	}
	query := h.db.WithContext(syncengine.WithSkipOutbox(c.Context())).Model(&models.SyncOutbox{})
	if status != "" && status != "all" {
		query = query.Where("status = ?", status)
	}
	var items []models.SyncOutbox
	if err := query.Order("id DESC").Limit(limit).Find(&items).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to load outbox queue"})
	}
	return c.JSON(fiber.Map{"data": items})
}

func (h *SyncHandler) RetryFailed(c *fiber.Ctx) error {
	count, err := h.engine.RetryFailed()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to retry failed items"})
	}
	return c.JSON(fiber.Map{"retried": count})
}

func (h *SyncHandler) ListConflicts(c *fiber.Ctx) error {
	resolution := c.Query("resolution", "pending")
	query := h.db.WithContext(syncengine.WithSkipOutbox(c.Context())).Model(&models.SyncConflict{})
	if resolution != "" && resolution != "all" {
		query = query.Where("resolution = ?", resolution)
	}
	var items []models.SyncConflict
	if err := query.Order("id DESC").Limit(100).Find(&items).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to load sync conflicts"})
	}
	return c.JSON(fiber.Map{"data": items})
}

func (h *SyncHandler) ResolveConflict(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid conflict ID"})
	}
	var body struct {
		Resolution string `json:"resolution"`
	}
	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid request body"})
	}
	if err := h.engine.ResolveConflict(uint(id), body.Resolution); err != nil {
		return c.Status(fiber.StatusOK).JSON(fiber.Map{"success": false, "message": err.Error()})
	}
	return c.JSON(fiber.Map{"success": true, "message": "Conflict resolved"})
}
