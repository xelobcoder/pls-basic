package routes

import (
	"primebasic/handlers"
	"primebasic/repository"

	"github.com/gofiber/fiber/v2"
)

func SetupClientRoutes(api fiber.Router, patientRepo *repository.PatientRepository, orgRepo *repository.OrganizationRepository) {
	clients := api.Group("/clients")
	clients.Post("/register", func(c *fiber.Ctx) error {
		return handlers.HandleRegisterClient(c, patientRepo, orgRepo)
	})
	clients.Get("/", func(c *fiber.Ctx) error {
		return handlers.HandleGetClients(c, patientRepo)
	})
	clients.Get("/:id", func(c *fiber.Ctx) error {
		return handlers.HandleGetClient(c, patientRepo)
	})
	clients.Put("/:id", func(c *fiber.Ctx) error {
		return handlers.HandleUpdateClient(c, patientRepo, orgRepo)
	})
	clients.Delete("/:id", func(c *fiber.Ctx) error {
		return handlers.HandleDeleteClient(c, patientRepo)
	})
}
