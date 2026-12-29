package routes

import (
	"primebasic/handlers"
	"primebasic/middleware"
	"primebasic/models"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func SetupUltrasoundTemplateRoutes(router fiber.Router, db *gorm.DB) {
	handler := handlers.NewUltrasoundTemplateHandler(db)
	group := router.Group("/ultrasound-templates")
	group.Get("/", handler.List)
	group.Get("/:id", handler.GetByID)
	group.Post("/", middleware.RoleAuth(models.Admin, models.Manager, models.Sonographer, models.SuperAdmin, models.Developer), handler.Create)
	group.Put("/:id", middleware.RoleAuth(models.Admin, models.Manager, models.Sonographer, models.SuperAdmin, models.Developer), handler.Update)
	group.Delete("/:id", middleware.RoleAuth(models.Admin, models.Manager, models.Sonographer, models.SuperAdmin, models.Developer), handler.Delete)
}
