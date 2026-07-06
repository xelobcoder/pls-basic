package routes

import (
	"github.com/gofiber/fiber/v2"
	"primebasic/handlers"
	"primebasic/repository"
	"gorm.io/gorm"
)

func SetupPaymentModeRoutes(router fiber.Router, db *gorm.DB) {
	repo := repository.NewPaymentModeRepository(db)
	handler := handlers.NewPaymentModeHandler(repo)

	routes := router.Group("/payment-modes")
	routes.Post("/", handler.Create)
	routes.Get("/", handler.List)
	routes.Get("/:id", handler.GetByID)
	routes.Put("/:id", handler.Update)
	routes.Delete("/:id", handler.Delete)
	routes.Post("/refund", handler.ProcessRefund) 
}