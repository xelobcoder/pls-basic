package routes

import (
	"primebasic/handlers"
	"github.com/gofiber/fiber/v2"
)

func SetupTestResultAuditRoutes(router fiber.Router, handler *handlers.TestResultAuditHandler) {
	auditGroup := router.Group("/audit/test-results")

	auditGroup.Get("/result/:id", handler.GetByTestResultID)
	auditGroup.Get("/user/:userId", handler.GetByChangedBy)
	auditGroup.Get("/date-range", handler.GetByDateRange)
	auditGroup.Get("/action/:action", handler.GetByAction)
	auditGroup.Get("/", handler.List)
}