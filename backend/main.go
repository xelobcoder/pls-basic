package main

import (
	"log"
	"primebasic/config"
	"primebasic/handlers"
	"primebasic/models"
	"primebasic/repository"
	"primebasic/routes"
	"primebasic/utils"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
)

func main() {
	db, err := config.InitDB()
	if err != nil {
		log.Fatal("Failed to connect to database:", err)
	}

	// if err := seeds.RunAllSeeds(db); err != nil {
	// 	log.Fatal("Failed to seed database: ", err)
	// }

	// if err := migrations.MigrateConsolidateFBC(db); err != nil {
	// 	log.Fatal("Migration failed (FBC consolidation): ", err)
	// }

	// if err := migrations.AddPricingTierToBilling(db); err != nil {
	// 	log.Fatal("Migration failed (Add pricing tier): ", err)
	// }

	// if err := migrations.MakePractitionerEmailAndPhoneNullable(db); err != nil {
	// 	log.Fatal("Migration failed (Make email/phone nullable): ", err)
	// }

	// if err := utils.ValidateLicense(); err != nil {
	// 	log.Fatal("License validation failed: ", err)
	// }

	// categoryRepo := repository.NewTestCategoryRepository(db)
	// if err := categoryRepo.InitializeDefaultCategories(); err != nil {
	// 	log.Printf("Warning: Failed to initialize test categories: %v", err)
	// }

	patientRepo := repository.NewPatientRepository(db)
	serviceRepo := repository.NewServiceRepository(db)
	organizationRepo := repository.NewOrganizationRepository(db)
	practitionerRepo := repository.NewPractitionerRepository(db)
	billingRepo := repository.NewBillingRepository(db)
	organizationHandler := handlers.NewOrganizationHandler(organizationRepo)
	practitionerHandler := handlers.NewPractitionerHandler(practitionerRepo)
	billingHandler := handlers.NewBillingHandler(billingRepo)
	paymentHistoryRepo := repository.NewPaymentHistoryRepository(db)
	roleRepo := repository.NewRoleRepository(db)
	authHandler := handlers.NewAuthHandler(roleRepo)
	paymentHistoryHandler := handlers.NewPaymentHistoryHandler(paymentHistoryRepo)
	app := fiber.New()

	app.Use(cors.New(cors.Config{
		AllowOrigins: "*",
		AllowMethods: "POST,GET,OPTIONS,PUT,DELETE",
		AllowHeaders: "Content-Type,Content-Length,Accept-Encoding,Authorization",
	}))

	public := app.Group("/api/v1")

	public.Post("/login", authHandler.Login)
	public.Post("/refresh-token", authHandler.RefreshToken)

	// api.Use(middleware.AuthMiddleware())
	api := app.Group("/api/v1")

	routes.SetupClientRoutes(api, patientRepo, organizationRepo)
	routes.SetupServiceRoutes(api, serviceRepo, billingHandler)
	routes.SetupRoleRoutes(api, db)
	routes.SetupTestCategoryRoutes(api, db)
	routes.SetupTestAscensionRoutes(api, db)
	routes.SetupTestPanelRoutes(api, db)
	routes.SetupTestRuleRoutes(api, db)
	routes.SetupTestRuleCategoryRoutes(api, db)
	routes.SetupTestResultRoutes(api, db)
	routes.SetupOrganizationRoutes(api, organizationHandler)
	routes.SetupPractitionerRoutes(api, practitionerHandler)
	routes.SetupBillingRoutes(api, billingHandler)
	routes.SetupPaymentModeRoutes(api, db)
	routes.SetupPaymentHistoryRoutes(api, paymentHistoryHandler)

	analyticsHandler := handlers.NewBillingAnalyticsHandler(db)
	logger := utils.NewLoggerAdapter(log.Default())
	checker := models.NewConsistencyChecker(db, logger)
	checker.Start()
	defer checker.Stop()

	routes.SetupAnalyticsRoutes(api, analyticsHandler)
	// //  For migrating testpanels and their respective fields
	// metadataPath := "data/test_creation_metadata.json"
	// migrationSeedsPath := "data/migrationseeds"

	// if err := models.CreateTestFromMetadata(db, metadataPath, migrationSeedsPath); err != nil {
	// 	log.Fatalf("Error creating tests: %v", err)
	// }

	drugRepo := repository.NewDrugRepository(db)
	drugCategoryRepo := repository.NewDrugCategoryRepository(db)

	drugHandler := handlers.NewDrugHandler(drugRepo)
	drugCategoryHandler := handlers.NewDrugCategoryHandler(drugCategoryRepo)

	routes.SetupDrugRoutes(api, drugHandler, drugCategoryHandler)
	testResultAuditRepo := repository.NewTestResultAuditRepository(db)
	testResultAuditHandler := handlers.NewTestResultAuditHandler(testResultAuditRepo)
	routes.SetupTestResultAuditRoutes(api, testResultAuditHandler)

	facilityRepo := repository.NewFacilityRepository(db)
	facilityHandler := handlers.NewFacilityHandler(facilityRepo)
	routes.SetupFacilityRoutes(api, facilityHandler)

	log.Fatal(app.Listen(":8080"))
}
