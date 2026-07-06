package routes

import (
	"github.com/gofiber/fiber/v2"
	"primebasic/handlers"
)

func SetupFacilityRoutes(router fiber.Router, handler *handlers.FacilityHandler) {
	facility := router.Group("/facilities")
	{
		facility.Post("/", handler.Create)
		facility.Get("/", handler.List)
		facility.Get("/:id", handler.GetByID)
		facility.Put("/:id", handler.Update)
		facility.Delete("/:id", handler.Delete)
		facility.Static("/images", "./uploads/facilities")
	}
}