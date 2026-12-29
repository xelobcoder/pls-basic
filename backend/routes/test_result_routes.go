package routes

import (
	"primebasic/handlers"
	"primebasic/middleware"
	"primebasic/models"
	"primebasic/repository"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func SetupTestResultRoutes(router fiber.Router, db *gorm.DB) {
	repo := repository.NewTestResultRepository(db)
	serviceRepo := repository.NewServiceRepository(db)
	roleRepo := repository.NewRoleRepository(db)
	testPanelRepo := repository.NewTestPanelRepository(db)
	handler := handlers.NewTestResultHandler(repo, serviceRepo, roleRepo, testPanelRepo, db)

	resultGroup := router.Group("/testresults")
	resultGroup.Post("/", handler.Create)
	resultGroup.Put("/:serviceid", handler.Update)
	resultGroup.Get("/", handler.List)
	resultGroup.Get("/service/:id", handler.GetByID)
	resultGroup.Get("/billing/:billingId/status", handler.GetStatusByBillingID)
	resultGroup.Get("/test/:testId", handler.GetByTestID)
	resultGroup.Get("/patient/:patientId", handler.GetByPatientID)
	resultGroup.Put("/:id/status", handler.UpdateStatus)
	resultGroup.Put("/:id/validate", middleware.RoleAuth(models.Admin, models.Manager, models.Scientist, models.Sonographer), handler.Validate)
	resultGroup.Delete("/:id", handler.Delete)
	resultGroup.Get("/result/printout/detail/:serviceid", handler.GetFullTestResultDetail)
	resultGroup.Get("/:serviceid/comments", handler.ListComments)
	resultGroup.Post("/:serviceid/comments", middleware.RoleAuth(models.Admin, models.Manager, models.Scientist, models.Sonographer), handler.CreateComment)
	resultGroup.Delete("/:serviceid/comments/:commentid", middleware.RoleAuth(models.Admin, models.Manager), handler.DeleteComment)
}
