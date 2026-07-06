package routes

import (
	"github.com/gofiber/fiber/v2"
	"primebasic/handlers"
	"primebasic/repository"
)

func SetupServiceRoutes(api fiber.Router, repo *repository.ServiceRepository, billingHandler *handlers.BillingHandler) {
	services := api.Group("/services")
	

	services.Get("/patient/:patientId", func(c *fiber.Ctx) error {
		return handlers.HandleGetPatientServices(c, repo)
	})
	services.Get("/patient/:patientId/date-range", func(c *fiber.Ctx) error {
		return handlers.HandleGetPatientServicesByDateRange(c, repo)
	})
	services.Get("/billing/:billingId", func(c *fiber.Ctx) error {
		return handlers.HandleGetServicesByBillingID(c, repo)
	})

	services.Post("/", func(c *fiber.Ctx) error {
		return handlers.HandleCreateService(c, repo, billingHandler)
	})

	services.Get("/", func(c *fiber.Ctx) error {
		return handlers.HandleGetServices(c, repo)
	})
	services.Get("/:id", func(c *fiber.Ctx) error {
		return handlers.HandleGetService(c, repo)
	})
	services.Put("/:id", func(c *fiber.Ctx) error {
		return handlers.HandleUpdateService(c, repo)
	})
	services.Delete("/:id", func(c *fiber.Ctx) error {
		return handlers.HandleDeleteService(c, repo)
	})
}