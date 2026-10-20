package routes

import (
	"primebasic/handlers"
	"primebasic/middleware"
	"primebasic/models"
	"primebasic/repository"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func SetupRoleRoutes(router fiber.Router, db *gorm.DB) {
	repo := repository.NewRoleRepository(db)
	handler := handlers.NewRoleHandler(repo)

	roleGroup := router.Group("/roles", middleware.RoleAuth(models.Admin, models.Manager))
	roleGroup.Post("/", handler.Create)
	roleGroup.Get("/", handler.GetActiveUsers)
	roleGroup.Get("/all", handler.List)
	roleGroup.Get("/:id", handler.GetByID)
	roleGroup.Put("/:id", handler.Update)
	roleGroup.Put("/:id/deactivate", handler.DeactivateUser)
	roleGroup.Put("/:id/activate", handler.ActivateUser)
}
