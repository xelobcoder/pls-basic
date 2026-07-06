package routes

import (
	"github.com/gofiber/fiber/v2"
	"primebasic/handlers"
	"primebasic/repository"
	"gorm.io/gorm"
)

func SetupTestCategoryRoutes(router fiber.Router, db *gorm.DB) {
	repo := repository.NewTestCategoryRepository(db)
	handler := handlers.NewTestCategoryHandler(repo)

	categoryGroup := router.Group("/categories")
	categoryGroup.Post("/", handler.Create)
	categoryGroup.Get("/:id", handler.GetByID)
	categoryGroup.Get("/", handler.List)
	categoryGroup.Put("/:id", handler.Update)
	categoryGroup.Delete("/:id", handler.Delete)
}