package config

import (
	"fmt"
	"os"
	"github.com/joho/godotenv"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
)

func InitDB() (*gorm.DB, error) {
	err := godotenv.Load()
	if err != nil {
		return nil, fmt.Errorf("error loading .env file: %v", err)
	}

	// MySQL DSN format: user:password@tcp(host:port)/dbname?charset=utf8mb4&parseTime=True&loc=Local
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?charset=utf8mb4&parseTime=True&loc=Local",
		os.Getenv("DB_USER"),
		os.Getenv("DB_PASSWORD"),
		os.Getenv("DB_HOST"),
		os.Getenv("DB_PORT"),
		os.Getenv("DB_NAME"),
	)

	db, err := gorm.Open(mysql.Open(dsn), &gorm.Config{})
	if err != nil {
		return nil, fmt.Errorf("failed to connect database: %v", err)
	}

	// Set MySQL to use utf8mb4 charset and InnoDB engine
	if err := db.Exec("SET NAMES utf8mb4").Error; err != nil {
		return nil, fmt.Errorf("failed to set charset: %v", err)
	}

	// Set MySQL to use utf8mb4 charset and InnoDB engine
	if err := db.Exec("SET NAMES utf8mb4").Error; err != nil {
		return nil, fmt.Errorf("failed to set charset: %v", err)
	}

	// Create check constraints for MySQL (ENUM validation)
	// Note: MySQL will handle these as VARCHAR with constraints
	// contact_type values: 'self', 'relative', 'friend', 'other'
	// plan values: 'input', 'textreference', 'options', 'plain', 'limits'
	// These will be enforced at the application level

	// tables := []string{
	// 	// "test_results",
	// 	// "organizations",
	// 	// "practitioners",
	// 	// "services",
	// 	// "billings",
	// 	// "clients",
	// 	// "test_panels",
	// 	// "testcreationrules",
	// 	// "test_results_audit",
	// 	"inventory_procurement_orders",
	// 	// "inventory_suppliers ",
	// 	"procurement_order_items",
	// 	"inventory_stock_transactions",
	// 	"inventory_batches",
	// 	"procurement_orders",
	// 	"invoice_summaries",
	// 	// "inventory_alerts",
	// 	// "inventory_items",
	// 	// "drug_categories",
	// 	// "drugs",
	// 	// "test_categories",
	// 	// "test_results",
	// }

	// for _, table := range tables {
	// 	if err := db.Exec("DROP TABLE IF EXISTS " + table + " CASCADE").Error; err != nil {
	// 		return nil, fmt.Errorf("failed to drop %s table: %v", table, err)
	// 	}
	// }

	// if err := db.AutoMigrate(&models.Client{}); err != nil {
	// 	return nil, fmt.Errorf("failed to migrate client: %v", err)
	// }

	// if err := db.AutoMigrate(&models.Billing{}); err != nil {
	// 	return nil, fmt.Errorf("failed to migrate billing: %v", err)
	// }

	// if err := db.AutoMigrate(
	// 	&models.DrugCategory{},
	// 	&models.Drug{},
	// 	&models.TestPanelDrug{},
	// 	&models.Organization{},
	// 	&models.Practitioner{},
	// 	&models.Role{},
	// 	&models.TestCategory{},
	// 	&models.TestPanel{},
	// 	&models.TestCreationRuleCategory{},
	// 	&models.TestCreationRule{},
	// 	&models.TestAscension{},
	// 	&models.TestResultAudit{},
	// 	&models.TestResult{},
	// 	&models.TestResultComment{},
	// 	&models.PaymentMode{},
	// 	&models.PaymentHistory{},
	// 	&models.BillingAudit{},
	// 	&models.BillingDailySummary{},
	// 	&models.Facility{},
	// ); err != nil {
	// 	return nil, fmt.Errorf("failed to migrate remaining tables: %v", err)
	// }

	// if err := db.AutoMigrate(&models.Service{}); err != nil {
	// 	return nil, fmt.Errorf("failed to migrate service: %v", err)
	// }

	return db, nil
}
