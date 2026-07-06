package routes

import (
	"github.com/gofiber/fiber/v2"
	"primebasic/handlers"
	"primebasic/repository"
	"gorm.io/gorm"
)

func SetupTestRuleCategoryRoutes(router fiber.Router, db *gorm.DB) {
	repo := repository.NewTestRuleCategoryRepository(db)
	handler := handlers.NewTestRuleCategoryHandler(repo)

	categoryGroup := router.Group("/testcreationrulecategories")
	categoryGroup.Post("/", handler.Create)
	categoryGroup.Get("/", handler.List)
	categoryGroup.Get("/:id", handler.GetByID)
	categoryGroup.Get("/test/:testId", handler.GetByTestID)
	categoryGroup.Put("/:id", handler.Update)
	categoryGroup.Delete("/:id", handler.Delete)
}