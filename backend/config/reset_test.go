package config

import (
	"os"
	"path/filepath"
	"primebasic/models"
	"testing"
)

func TestFactoryResetPreservesMasterCatalogue(t *testing.T) {
	dbPath := filepath.Join(t.TempDir(), "reset-test.sqlite")
	db, err := OpenSQLite(dbPath)
	if err != nil {
		t.Fatal(err)
	}
	if sqlDB, err := db.DB(); err == nil {
		defer sqlDB.Close()
	}
	if err := MigrateSQLite(db); err != nil {
		t.Fatal(err)
	}

	// Seed a user, a client, and a master catalogue category.
	if err := db.Create(&models.Role{Username: "admin", Password: "hashedpassword", Role: models.SuperAdmin, Status: models.Activated}).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&models.Client{PatientID: "PAT-1", FirstName: "Ama", LastName: "Mensah", Gender: "female"}).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&models.MasterTestCategory{Category: "Imaging", Description: "Ultrasound & scans"}).Error; err != nil {
		t.Fatal(err)
	}

	// Must refuse without confirm=true.
	if _, err := FactoryReset(db, false); err == nil {
		t.Fatal("expected error when confirm=false")
	}

	backupPath, err := FactoryReset(db, true)
	if err != nil {
		t.Fatalf("FactoryReset failed: %v", err)
	}
	if _, err := os.Stat(backupPath); err != nil {
		t.Fatalf("expected backup file at %s: %v", backupPath, err)
	}

	var roleCount, clientCount, masterCount int64
	db.Model(&models.Role{}).Count(&roleCount)
	db.Model(&models.Client{}).Count(&clientCount)
	db.Model(&models.MasterTestCategory{}).Count(&masterCount)

	if roleCount != 0 {
		t.Fatalf("expected 0 roles after reset, got %d", roleCount)
	}
	if clientCount != 0 {
		t.Fatalf("expected 0 clients after reset, got %d", clientCount)
	}
	if masterCount != 1 {
		t.Fatalf("expected master catalogue preserved (1), got %d", masterCount)
	}
}
