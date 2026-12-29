package routes

import (
	"primebasic/handlers"
	"primebasic/middleware"
	"primebasic/models"
	"primebasic/syncengine"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func SetupSyncRoutes(router fiber.Router, db *gorm.DB, engine *syncengine.Engine) {
	handler := handlers.NewSyncHandler(db, engine)
	group := router.Group("/sync")
	group.Get("/status", handler.Status)
	group.Get("/api-key", middleware.RoleAuth(models.Admin, models.Manager, models.SuperAdmin, models.Developer), handler.RevealAPIKey)
	group.Put("/config", middleware.RoleAuth(models.Admin, models.Manager, models.SuperAdmin, models.Developer), handler.UpdateConfig)
	group.Post("/run", middleware.RoleAuth(models.Admin, models.Manager, models.SuperAdmin, models.Developer), handler.RunNow)
	group.Post("/snapshot", middleware.RoleAuth(models.Admin, models.Manager, models.SuperAdmin, models.Developer), handler.QueueSnapshot)
	group.Get("/outbox", middleware.RoleAuth(models.Admin, models.Manager, models.SuperAdmin, models.Developer), handler.ListOutbox)
	group.Post("/outbox/retry", middleware.RoleAuth(models.Admin, models.Manager, models.SuperAdmin, models.Developer), handler.RetryFailed)
	group.Get("/conflicts", middleware.RoleAuth(models.Admin, models.Manager, models.SuperAdmin, models.Developer), handler.ListConflicts)
	group.Post("/conflicts/:id/resolve", middleware.RoleAuth(models.Admin, models.Manager, models.SuperAdmin, models.Developer), handler.ResolveConflict)
}
