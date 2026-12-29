package handlers

import (
	"primebasic/repository"
	"time"

	"github.com/gofiber/fiber/v2"
)

func (h *BillingHandler) DailyRequests(c *fiber.Ctx) error {
	page, count := c.QueryInt("page", 1), c.QueryInt("count", 1000)
	if page < 1 || count < 1 || count > 1000 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Use page >= 1 and count between 1 and 1000"})
	}
	filter := repository.DailyRequestFilter{PaymentStatus: c.Query("paymentStatus", "all"), ResultStatus: c.Query("resultStatus", "all"), FilterType: c.Query("filterType"), Query: c.Query("q"), Sort: c.Query("sort"), Department: c.Query("department")}
	for _, field := range []struct {
		name        string
		destination *time.Time
	}{{"startDate", &filter.StartDate}, {"endDate", &filter.EndDate}} {
		if value := c.Query(field.name); value != "" {
			parsed, err := time.Parse("2006-01-02", value)
			if err != nil {
				return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Use YYYY-MM-DD dates"})
			}
			*field.destination = parsed
		}
	}
	if !filter.StartDate.IsZero() && !filter.EndDate.IsZero() && filter.StartDate.After(filter.EndDate) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Start date must not follow end date"})
	}
	requests, total, err := h.repo.DailyRequests(page, count, filter)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to load daily requests"})
	}
	return c.JSON(fiber.Map{"data": requests, "total": total, "page": page, "count": count})
}
