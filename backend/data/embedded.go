package data

import "embed"

//go:embed test_creation_metadata.json migrationseeds/*.json
var SeedFiles embed.FS
