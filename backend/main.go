package main

import (
	"context"
	"crypto/subtle"
	"flag"
	"fmt"
	"log"
	"net"
	"os"
	"os/signal"
	"path/filepath"
	"primebasic/config"
	"primebasic/handlers"
	"primebasic/middleware"
	"primebasic/models"
	"primebasic/repository"
	"primebasic/routes"
	"primebasic/syncengine"
	"primebasic/utils"
	"syscall"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
)

func main() {
	backup := flag.String("backup", "", "Create a verified SQLite backup at a new absolute path")
	restore := flag.String("restore", "", "Restore a SQLite backup to a new database file")
	destination := flag.String("destination", "", "New absolute database path for restore; never overwrites")
	factoryReset := flag.Bool("factory-reset", false, "Clear all login credentials and operational data while preserving master catalogue tables")
	confirmReset := flag.Bool("confirm", false, "Required confirmation flag for --factory-reset")
	flag.Parse()
	if *restore != "" {
		if err := config.RestoreSQLite(*restore, *destination); err != nil {
			log.Fatal(err)
		}
		fmt.Println("Restore verified. The original database was not changed. Select the restored database path before launching.")
		return
	}
	db, err := config.InitDB()
	if err != nil {
		log.Fatal("Failed to connect to database:", err)
	}
	connection, _ := db.DB()
	defer connection.Close()
	if *backup != "" {
		if err := config.BackupSQLite(db, *backup); err != nil {
			log.Fatal(err)
		}
		fmt.Println("Database backup created and verified.")
		return
	}
	if *factoryReset {
		backupPath, err := config.FactoryReset(db, *confirmReset)
		if err != nil {
			log.Fatal(err)
		}
		if backupPath != "" {
			fmt.Printf("Verified backup created at: %s\n", backupPath)
		}
		fmt.Println("Factory reset complete. Master catalogue preserved. Restart the app to open first-run setup.")
		return
	}
	if err := utils.InitializeSigningKey(db); err != nil {
		log.Fatal("Failed to initialize authentication: ", err)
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
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	origins := "http://localhost:1111,http://127.0.0.1:1111"
	if origin := os.Getenv("PLS_FRONTEND_ORIGIN"); origin != "" {
		origins = origin
	}
	app.Use(func(c *fiber.Ctx) error {
		if key := os.Getenv("PLS_DESKTOP_TOKEN"); key != "" && subtle.ConstantTimeCompare([]byte(c.Get("X-PLS-Desktop-Key")), []byte(key)) != 1 {
			return c.SendStatus(fiber.StatusForbidden)
		}
		return c.Next()
	})

	app.Use(cors.New(cors.Config{
		AllowOrigins: origins,
		AllowMethods: "POST,GET,OPTIONS,PUT,DELETE",
		AllowHeaders: "Content-Type,Content-Length,Accept-Encoding,Authorization",
	}))
	app.Post("/internal/shutdown", func(c *fiber.Ctx) error {
		if os.Getenv("PLS_DESKTOP_TOKEN") == "" {
			return c.SendStatus(fiber.StatusNotFound)
		}
		go app.Shutdown()
		return c.SendStatus(fiber.StatusAccepted)
	})

	public := app.Group("/api/v1")

	appearanceHandler := handlers.NewAppearanceHandler(db)
	public.Post("/login", authHandler.Login)
	public.Get("/setup", authHandler.SetupStatus)
	public.Post("/setup", authHandler.Setup)
	public.Get("/appearance/theme", appearanceHandler.GetPublicTheme)

	api := app.Group("/api/v1", middleware.AuthMiddleware(db), middleware.ActivityLogger(db))
	api.Get("/session", authHandler.Session)
	activityLogHandler := handlers.NewActivityLogHandler(db)
	api.Get("/activity-logs", middleware.RoleAuth(models.Admin, models.Manager), activityLogHandler.List)
	api.Get("/appearance", appearanceHandler.Get)
	api.Put("/appearance", middleware.RoleAuth(models.Admin), appearanceHandler.Update)
	reportSettingsHandler := handlers.NewReportSettingsHandler(db)
	api.Get("/applicationsetting/resultsettings", reportSettingsHandler.Get)
	api.Put("/applicationsetting/resultsettings", middleware.RoleAuth(models.Admin), reportSettingsHandler.Update)
	api.Get("/applicationsetting/resultentrysettings", reportSettingsHandler.GetResultEntrySettings)
	api.Put("/applicationsetting/resultentrysettings", middleware.RoleAuth(models.Admin), reportSettingsHandler.UpdateResultEntrySettings)
	api.Post("/refresh-token", authHandler.RefreshToken)
	api.Post("/maintenance/backup", middleware.RoleAuth(models.Admin, models.Manager), func(c *fiber.Ctx) error {
		path, err := config.DatabasePath()
		if err != nil {
			return c.SendStatus(fiber.StatusInternalServerError)
		}
		name := "primebasic-" + time.Now().UTC().Format("20060102T150405.000000000") + ".sqlite"
		backup := filepath.Join(filepath.Dir(path), "backups", name)
		if err := config.BackupSQLite(db, backup); err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Backup could not be verified. Existing records are unchanged."})
		}
		return c.Download(backup, name)
	})
	api.Post("/maintenance/factory-reset", middleware.RoleAuth(models.SuperAdmin), func(c *fiber.Ctx) error {
		var body struct {
			Confirmation string `json:"confirmation"`
		}
		if err := c.BodyParser(&body); err != nil || body.Confirmation != "RESET" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Type RESET to confirm factory reset"})
		}
		backupPath, err := config.FactoryReset(db, true)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
		}
		syncengine.SetSyncEnabled(false)
		return c.JSON(fiber.Map{
			"success":    true,
			"backupPath": backupPath,
			"message":    "Factory reset complete. Master catalogue preserved.",
		})
	})

	routes.SetupClientRoutes(api, patientRepo, organizationRepo)
	routes.SetupServiceRoutes(api, serviceRepo, billingHandler)
	routes.SetupRoleRoutes(api, db)
	routes.SetupTestCategoryRoutes(api, db)
	routes.SetupTestAscensionRoutes(api, db)
	routes.SetupTestPanelRoutes(api, db)
	routes.SetupTestRuleRoutes(api, db)
	routes.SetupTestRuleCategoryRoutes(api, db)
	routes.SetupTestResultRoutes(api, db)
	routes.SetupUltrasoundTemplateRoutes(api, db)
	if err := syncengine.RegisterCallbacks(db); err != nil {
		log.Fatal("Failed to register offline sync callbacks: ", err)
	}
	syncEngine := syncengine.NewEngine(db)
	syncCtx, cancelSync := context.WithCancel(context.Background())
	defer cancelSync()
	syncEngine.Start(syncCtx)
	routes.SetupSyncRoutes(api, db, syncEngine)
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
	config.StartAutoBackup(db, 14)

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

	address := os.Getenv("PLS_LISTEN")
	if address == "" {
		address = "127.0.0.1:2222"
	}
	host, _, err := net.SplitHostPort(address)
	if err != nil || net.ParseIP(host) == nil || !net.ParseIP(host).IsLoopback() {
		log.Fatal("PLS_LISTEN must use a loopback IP address")
	}
	listener, err := net.Listen("tcp", address)
	if err != nil {
		log.Fatal("Unable to start local API: ", err)
	}
	fmt.Printf("PLS_BACKEND_READY http://%s/api/v1\n", listener.Addr().String())
	shutdown := make(chan os.Signal, 1)
	signal.Notify(shutdown, os.Interrupt, syscall.SIGTERM)
	go func() { <-shutdown; app.Shutdown() }()
	if err := app.Listener(listener); err != nil {
		log.Print("Local API stopped: ", err)
	}
}
