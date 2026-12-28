package routes

import (
	"primebasic/handlers"
	"primebasic/middleware"
	"primebasic/models"
	"primebasic/repository"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func SetupTestPanelRoutes(router fiber.Router, db *gorm.DB) {
	repo := repository.NewTestPanelRepository(db)
	handler := handlers.NewTestPanelHandler(repo)

	panelGroup := router.Group("/panels")
	panelGroup.Get("/master-catalogue", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.GetMasterCatalogue)
	panelGroup.Post("/master-catalogue/run", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.RunMasterCatalogue)
	panelGroup.Post("/", handler.Create)
	panelGroup.Get("/with-rules", handler.ListWithRules)
	panelGroup.Get("/test/:testId/drugs", handler.GetDrugsByTestID)
	panelGroup.Get("/test/:testId", handler.GetByTestID)
	panelGroup.Get("/", handler.List)
	panelGroup.Get("/:id", handler.GetByID)
	panelGroup.Put("/bulk-prices", handler.BulkUpdatePrices)
	panelGroup.Put("/test/:testId/drugs", handler.UpdateDrugsByTestID)
	panelGroup.Put("/test/:testId", handler.Update)
	panelGroup.Delete("/test/:testId", handler.Delete)
}
