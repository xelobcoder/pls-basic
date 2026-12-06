package routes

import (
    "github.com/gofiber/fiber/v2"
    "primebasic/handlers"
)

func SetupAnalyticsRoutes(router fiber.Router, h *handlers.BillingAnalyticsHandler) {
    analytics := router.Group("/analytics")
    
    analytics.Get("/billing", func(c *fiber.Ctx) error {
        return h.GetBillingAnalytics(c)
    })
    analytics.Get("/overview", func(c *fiber.Ctx) error {
        return h.GetOverviewAnalytics(c)
    })
    analytics.Get("/services", func(c *fiber.Ctx) error {
        return h.GetServiceAnalytics(c)
    })
    analytics.Post("/daily", func(c *fiber.Ctx) error {
        return h.UpdateDailyAnalytics(c)
    })
}