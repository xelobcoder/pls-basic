package routes

import (
	"github.com/gofiber/fiber/v2"
	"primebasic/handlers"
)

func SetupOrganizationRoutes(router fiber.Router, handler *handlers.OrganizationHandler) {
	organizations := router.Group("/organizations")

	organizations.Post("/", handler.Create)
	organizations.Get("/", handler.List)
	organizations.Get("/:id", handler.GetByID)
	organizations.Get("/type/:type", handler.GetByType)
	organizations.Put("/:id", handler.Update)
	organizations.Delete("/:id", handler.Delete)
}