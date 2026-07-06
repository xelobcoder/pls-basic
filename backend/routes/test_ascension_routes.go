package routes

import (
	"github.com/gofiber/fiber/v2"
	"primebasic/handlers"
	"primebasic/repository"
	"gorm.io/gorm"
)

func SetupTestAscensionRoutes(router fiber.Router, db *gorm.DB) {
	repo := repository.NewTestAscensionRepository(db)
	handler := handlers.NewTestAscensionHandler(repo)

	testGroup := router.Group("/tests")
	testGroup.Get("/service/:serviceId", handler.GetByServiceID)
	testGroup.Get("/billing/:billingId", handler.GetByBillingID)
}