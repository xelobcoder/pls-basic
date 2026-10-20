package config

import (
	"errors"
	"fmt"
	"os"
	"primebasic/seeds"

	"github.com/joho/godotenv"
	"gorm.io/gorm"
)

func InitDB() (*gorm.DB, error) {
	if err := godotenv.Load(); err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, fmt.Errorf("read optional environment configuration: %w", err)
	}
	if (os.Getenv("DB_NAME") != "" || os.Getenv("DB_HOST") != "") && os.Getenv("PLS_FRESH_INSTALL") != "true" {
		return nil, fmt.Errorf("legacy database configuration detected: back up and verify a MySQL import before using SQLite; for an intentionally separate empty installation set PLS_FRESH_INSTALL=true")
	}
	path, err := DatabasePath()
	if err != nil {
		return nil, err
	}
	db, err := OpenSQLite(path)
	if err != nil {
		return nil, err
	}
	if err := MigrateSQLite(db); err != nil {
		connection, _ := db.DB()
		connection.Close()
		return nil, err
	}
	if err := seeds.RunAllSeeds(db); err != nil {
		connection, _ := db.DB()
		connection.Close()
		return nil, err
	}
	if err := CheckIntegrity(db); err != nil {
		connection, _ := db.DB()
		connection.Close()
		return nil, err
	}
	return db, nil
}
