package data

import "embed"

//go:embed test_creation_metadata.json master_test_catalogue.json migrationseeds/*.json
var SeedFiles embed.FS
