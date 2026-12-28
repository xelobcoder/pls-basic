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
	panelGroup.Post("/master-catalogue/categories", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.CreateMasterCategory)
	panelGroup.Put("/master-catalogue/categories/:id", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.UpdateMasterCategory)
	panelGroup.Delete("/master-catalogue/categories/:id", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.DeleteMasterCategory)
	panelGroup.Get("/master-catalogue/panels/:testId", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.GetMasterPanel)
	panelGroup.Post("/master-catalogue/panels", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.CreateMasterPanel)
	panelGroup.Put("/master-catalogue/panels/:testId", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.UpdateMasterPanel)
	panelGroup.Delete("/master-catalogue/panels/:testId", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.DeleteMasterPanel)
	panelGroup.Get("/master-catalogue/panels/:testId/rule-categories", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.ListMasterRuleCategories)
	panelGroup.Post("/master-catalogue/panels/:testId/rule-categories", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.CreateMasterRuleCategory)
	panelGroup.Delete("/master-catalogue/panels/:testId/rule-categories/:id", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.DeleteMasterRuleCategory)
	panelGroup.Get("/master-catalogue/panels/:testId/rules", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.ListMasterRules)
	panelGroup.Post("/master-catalogue/panels/:testId/rules", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.CreateMasterRule)
	panelGroup.Put("/master-catalogue/panels/:testId/rules/:ruleKey", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.UpdateMasterRule)
	panelGroup.Delete("/master-catalogue/panels/:testId/rules/:ruleKey", middleware.RoleAuth(models.SuperAdmin, models.Developer), handler.DeleteMasterRule)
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
