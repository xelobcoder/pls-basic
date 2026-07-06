package routes

import (
	"github.com/gofiber/fiber/v2"
	"primebasic/handlers"
	"primebasic/repository"
	"gorm.io/gorm"
)

func SetupTestRuleRoutes(router fiber.Router, db *gorm.DB) {
	repo := repository.NewTestRuleRepository(db)
	handler := handlers.NewTestRuleHandler(repo)

	ruleGroup := router.Group("/testcreationrules")
	ruleGroup.Post("/", handler.Create)
	ruleGroup.Get("/", handler.List)
	ruleGroup.Get("/:id", handler.GetByID)
	ruleGroup.Get("/test/:testId", handler.GetByTestID)
	ruleGroup.Put("/:id", handler.Update)
	ruleGroup.Put("/bulk/:testId", handler.BulkUpdate)
	ruleGroup.Delete("/:id", handler.Delete)
}