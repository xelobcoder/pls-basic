package config

import (
	"fmt"
	"io"
	"log"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"gorm.io/gorm"
)

func StartAutoBackup(db *gorm.DB, keepDays int) {
	if keepDays <= 0 {
		keepDays = 14
	}
	go func() {
		run := func() {
			dbPath, err := DatabasePath()
			if err != nil {
				return
			}
			backupDir := filepath.Join(filepath.Dir(dbPath), "backups")
			todayPrefix := "auto-" + time.Now().UTC().Format("20060102")
			entries, _ := os.ReadDir(backupDir)
			for _, entry := range entries {
				if strings.HasPrefix(entry.Name(), todayPrefix) && strings.HasSuffix(entry.Name(), ".sqlite") {
					return
				}
			}
			dest := filepath.Join(backupDir, todayPrefix+"-"+time.Now().UTC().Format("150405")+".sqlite")
			if err := BackupSQLite(db, dest); err != nil {
				log.Printf("Automatic daily backup warning: %v", err)
				return
			}
			log.Printf("Automatic verified SQLite backup created: %s", filepath.Base(dest))
			pruneOldBackups(backupDir, keepDays)
		}
		run()
		ticker := time.NewTicker(24 * time.Hour)
		defer ticker.Stop()
		for range ticker.C {
			run()
		}
	}()
}

func pruneOldBackups(dir string, keep int) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return
	}
	var autos []string
	for _, entry := range entries {
		if !entry.IsDir() && strings.HasPrefix(entry.Name(), "auto-") && strings.HasSuffix(entry.Name(), ".sqlite") {
			autos = append(autos, entry.Name())
		}
	}
	if len(autos) <= keep {
		return
	}
	sort.Strings(autos)
	for _, name := range autos[:len(autos)-keep] {
		_ = os.Remove(filepath.Join(dir, name))
	}
}

func BackupSQLite(db *gorm.DB, destination string) error {
	if !filepath.IsAbs(destination) {
		return fmt.Errorf("backup destination must be an absolute local path")
	}
	if err := os.MkdirAll(filepath.Dir(destination), 0700); err != nil {
		return err
	}
	if _, err := os.Stat(destination); !os.IsNotExist(err) {
		return fmt.Errorf("backup destination already exists or is inaccessible; choose a new filename")
	}
	if err := db.Exec("VACUUM INTO ?", destination).Error; err != nil {
		return fmt.Errorf("create consistent database backup: %w", err)
	}
	backup, err := OpenSQLite(destination)
	if err != nil {
		return fmt.Errorf("backup verification failed; do not use this backup: %w", err)
	}
	connection, _ := backup.DB()
	defer connection.Close()
	return CheckIntegrity(backup)
}

func RestoreSQLite(source, destination string) error {
	if !filepath.IsAbs(source) || !filepath.IsAbs(destination) {
		return fmt.Errorf("restore paths must be absolute local paths")
	}
	input, err := os.Open(source)
	if err != nil {
		return fmt.Errorf("open backup: %w", err)
	}
	defer input.Close()
	if err := os.MkdirAll(filepath.Dir(destination), 0700); err != nil {
		return err
	}
	output, err := os.OpenFile(destination, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return fmt.Errorf("restore never overwrites a database; choose a new destination: %w", err)
	}
	_, copyError := io.Copy(output, input)
	syncError := output.Sync()
	closeError := output.Close()
	if copyError != nil || syncError != nil || closeError != nil {
		return fmt.Errorf("restore copy failed; do not use destination: copy=%v sync=%v close=%v", copyError, syncError, closeError)
	}
	restored, err := OpenSQLite(destination)
	if err != nil {
		return fmt.Errorf("restored database is invalid; retain original database: %w", err)
	}
	connection, _ := restored.DB()
	defer connection.Close()
	return CheckIntegrity(restored)
}
