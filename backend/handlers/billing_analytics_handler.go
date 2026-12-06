package handlers

import (
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
	"primebasic/models"
	"time"
)

type BillingAnalyticsHandler struct {
	db *gorm.DB
}

func NewBillingAnalyticsHandler(db *gorm.DB) *BillingAnalyticsHandler {
	return &BillingAnalyticsHandler{db: db}
}

func (h *BillingAnalyticsHandler) GetBillingAnalytics(c *fiber.Ctx) error {
	startDate := c.Query("startDate")
	endDate := c.Query("endDate")

	start, err := time.Parse("2006-01-02", startDate)
	if err != nil {
		start = time.Now().AddDate(0, -1, 0)
	}

	end, err := time.Parse("2006-01-02", endDate)
	if err != nil {
		end = time.Now()
	}

	analytics, err := models.GetBillingAnalytics(h.db, start, end)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	return c.JSON(analytics)
}

func (h *BillingAnalyticsHandler) GetServiceAnalytics(c *fiber.Ctx) error {
	startDate := c.Query("startDate")
	endDate := c.Query("endDate")
	limit := 10 // Default limit

	start, err := time.Parse("2006-01-02", startDate)
	if err != nil {
		start = time.Now().AddDate(0, -1, 0)
	}

	end, err := time.Parse("2006-01-02", endDate)
	if err != nil {
		end = time.Now()
	}

	stats, err := models.GetServiceAnalytics(h.db, start, end, limit)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	return c.JSON(stats)
}

func (h *BillingAnalyticsHandler) GetOverviewAnalytics(c *fiber.Ctx) error {
	startDate := c.Query("startDate")
	endDate := c.Query("endDate")

	start, err := time.Parse("2006-01-02", startDate)
	if err != nil {
		start = time.Now().AddDate(0, 0, -29)
	}

	end, err := time.Parse("2006-01-02", endDate)
	if err != nil {
		end = time.Now()
	}

	overview, err := models.GetLaboratoryOverviewAnalytics(h.db, start, end)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	return c.JSON(overview)
}

func (h *BillingAnalyticsHandler) UpdateDailyAnalytics(c *fiber.Ctx) error {
	dateStr := c.Query("date")
	date, err := time.Parse("2006-01-02", dateStr)
	if err != nil {
		date = time.Now().AddDate(0, 0, -1) // Default to yesterday
	}

	if err := models.UpdateDailyAnalytics(h.db, date); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	return c.JSON(fiber.Map{
		"message": "Daily analytics updated successfully",
	})
}
