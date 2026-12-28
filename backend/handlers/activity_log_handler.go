package handlers

import (
	"math"
	"primebasic/models"
	"strconv"
	"strings"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

type ActivityLogHandler struct {
	db *gorm.DB
}

func NewActivityLogHandler(db *gorm.DB) *ActivityLogHandler {
	return &ActivityLogHandler{db: db}
}

func (h *ActivityLogHandler) List(c *fiber.Ctx) error {
	page, _ := strconv.Atoi(c.Query("page", "1"))
	if page < 1 {
		page = 1
	}
	pageSize, _ := strconv.Atoi(c.Query("pageSize", "20"))
	if pageSize < 1 || pageSize > 100 {
		pageSize = 20
	}
	q := strings.TrimSpace(c.Query("q", ""))
	method := strings.ToUpper(strings.TrimSpace(c.Query("method", "")))

	query := h.db.Model(&models.ActivityLog{})
	if method != "" && method != "ALL" {
		query = query.Where("method = ?", method)
	}
	if q != "" {
		like := "%" + q + "%"
		query = query.Where("username LIKE ? OR path LIKE ? OR action LIKE ? OR role LIKE ?", like, like, like, like)
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to count activity logs"})
	}

	var logs []models.ActivityLog
	offset := (page - 1) * pageSize
	if err := query.Order("created_at DESC, id DESC").Limit(pageSize).Offset(offset).Find(&logs).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Failed to fetch activity logs"})
	}

	lastPage := int(math.Ceil(float64(total) / float64(pageSize)))
	if lastPage < 1 {
		lastPage = 1
	}

	return c.JSON(fiber.Map{
		"data": logs,
		"meta": fiber.Map{
			"page":     page,
			"pageSize": pageSize,
			"total":    total,
			"lastPage": lastPage,
		},
	})
}
