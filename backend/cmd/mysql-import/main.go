package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"regexp"
	"time"

	"primebasic/config"

	"github.com/go-sql-driver/mysql"
)

func saveNew(path string, value interface{}) error {
	file, err := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	defer file.Close()
	if err := json.NewEncoder(file).Encode(value); err != nil {
		return err
	}
	return file.Sync()
}

func main() {
	snapshotPath := flag.String("snapshot", "", "New absolute path for recoverable source snapshot (contains patient data)")
	destination := flag.String("destination", "", "New absolute SQLite destination")
	flag.Parse()
	if !filepath.IsAbs(*snapshotPath) || !filepath.IsAbs(*destination) {
		log.Fatal("Provide absolute --snapshot and --destination paths in an existing secure local directory")
	}
	sourceDSN := os.Getenv("PLS_MYSQL_SOURCE_DSN")
	parsed, err := mysql.ParseDSN(sourceDSN)
	if err != nil || sourceDSN == "" {
		log.Fatal("Set PLS_MYSQL_SOURCE_DSN securely; credentials must not appear in command arguments")
	}
	parsed.ParseTime = false
	connection, err := sql.Open("mysql", parsed.FormatDSN())
	if err != nil {
		log.Fatal("Unable to open source connection")
	}
	defer connection.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Minute)
	defer cancel()
	transaction, err := connection.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true})
	if err != nil {
		log.Fatal("Unable to create a read-only consistent source snapshot")
	}
	defer transaction.Rollback()
	rows, err := transaction.QueryContext(ctx, "SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'")
	if err != nil {
		log.Fatal("Unable to inspect source tables")
	}
	var names []string
	for rows.Next() {
		var name, kind string
		if err := rows.Scan(&name, &kind); err != nil {
			log.Fatal("Unable to read source schema")
		}
		names = append(names, name)
	}
	if err := rows.Err(); err != nil {
		log.Fatal("Source schema read failed")
	}
	rows.Close()
	snapshot := config.DatabaseSnapshot{Format: 1, CreatedAt: time.Now().UTC()}
	identifier := regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*$`)
	for _, name := range names {
		if !identifier.MatchString(name) {
			log.Fatal("Source table identifier requires manual schema review")
		}
		table := config.SnapshotTable{Name: name}
		var returnedName string
		if err := transaction.QueryRowContext(ctx, "SHOW CREATE TABLE `"+name+"`").Scan(&returnedName, &table.CreateSQL); err != nil {
			log.Fatal("Unable to back up source schema")
		}
		data, err := transaction.QueryContext(ctx, "SELECT * FROM `"+name+"`")
		if err != nil {
			log.Fatal("Unable to read source table")
		}
		table.Columns, err = data.Columns()
		if err != nil {
			log.Fatal("Unable to inspect source columns")
		}
		for data.Next() {
			values := make([]*string, len(table.Columns))
			targets := make([]interface{}, len(values))
			for index := range values {
				targets[index] = &values[index]
			}
			if err := data.Scan(targets...); err != nil {
				log.Fatal("Source type needs explicit conversion; no destination data written")
			}
			table.Rows = append(table.Rows, values)
		}
		if err := data.Err(); err != nil {
			log.Fatal("Source data read failed")
		}
		data.Close()
		snapshot.Tables = append(snapshot.Tables, table)
	}
	if err := transaction.Commit(); err != nil {
		log.Fatal("Source snapshot could not be completed")
	}
	if err := saveNew(*snapshotPath, snapshot); err != nil {
		log.Fatal("Source backup could not be saved; no SQLite import attempted")
	}
	file, err := os.Open(*snapshotPath)
	if err != nil {
		log.Fatal("Source backup cannot be verified")
	}
	var verified config.DatabaseSnapshot
	err = json.NewDecoder(file).Decode(&verified)
	file.Close()
	if err != nil {
		log.Fatal("Source backup verification failed; no import attempted")
	}
	report, err := config.ImportSnapshot(verified, *destination)
	if err != nil {
		log.Fatal(err)
	}
	if err := saveNew(*destination+".migration.json", report); err != nil {
		log.Fatal("Import succeeded, but report could not be saved; retain both databases and the snapshot")
	}
	fmt.Println("Import integrity and row counts verified. Retain the source database and snapshot; clinically review representative patients, bills and results before switching installations.")
}
