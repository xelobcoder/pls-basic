package routes

import (
	"github.com/gofiber/fiber/v2"
	"primebasic/handlers"
)

func SetupDrugRoutes(router fiber.Router, drugHandler *handlers.DrugHandler, categoryHandler *handlers.DrugCategoryHandler) {
	// Drug Category Routes
	categoryGroup := router.Group("/drug-categories")
	categoryGroup.Post("/", categoryHandler.Create)
	categoryGroup.Put("/:id", categoryHandler.Update)
	categoryGroup.Delete("/:id", categoryHandler.Delete)
	categoryGroup.Get("/:id", categoryHandler.GetByID)
	categoryGroup.Get("/", categoryHandler.GetAll)

	// Drug Routes
	drugGroup := router.Group("/drugs")
	drugGroup.Post("/", drugHandler.Create)
	drugGroup.Put("/:id", drugHandler.Update)
	drugGroup.Delete("/:id", drugHandler.Delete)
	drugGroup.Get("/:id", drugHandler.GetByID)
	drugGroup.Get("/", drugHandler.GetAll)
	drugGroup.Get("/category/:categoryId", drugHandler.GetByCategory)
}