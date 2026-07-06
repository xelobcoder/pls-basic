package routes

import (
	"github.com/gofiber/fiber/v2"
	"primebasic/handlers"
)

func SetupPractitionerRoutes(router fiber.Router, handler *handlers.PractitionerHandler) {
	practitioners := router.Group("/practitioners")

	practitioners.Post("/", handler.Create)
	practitioners.Get("/", handler.List)
	practitioners.Get("/:id", handler.GetByID)
	practitioners.Get("/organization/:orgId", handler.GetByOrganization)
	practitioners.Get("/occupation/:occupation", handler.GetByOccupation)
	practitioners.Get("/search", handler.SearchByName)
	practitioners.Put("/:id", handler.Update)
	practitioners.Delete("/:id", handler.Delete)
}