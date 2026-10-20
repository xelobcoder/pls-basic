package routes

import (
	"primebasic/handlers"

	"github.com/gofiber/fiber/v2"
)

func SetupBillingRoutes(router fiber.Router, handler *handlers.BillingHandler) {
	billings := router.Group("/billings")
	// Existing routes
	billings.Get("/", handler.List)
	billings.Get("/daily-requests", handler.DailyRequests)
	billings.Get("/billing/:billingId", handler.GetByBillingID)
	billings.Get("/billing/:billingId/audits", handler.GetBillingAuditTrail)
	billings.Get("/client/:clientId", handler.GetByClientID)
	billings.Get("/commissions", handler.GetCommissions)
	billings.Put("/billing/:billingId/void", handler.VoidBilling)
	billings.Get("/:id", handler.GetByID)
	billings.Put("/:id", handler.Update)
	billings.Delete("/:id", handler.Delete)
}
