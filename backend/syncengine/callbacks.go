package syncengine

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"reflect"
	"strings"
	"sync/atomic"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

var syncEnabled atomic.Bool

// SetSyncEnabled toggles whether database mutations are queued into sync_outbox (hybrid mode).
func SetSyncEnabled(enabled bool) {
	syncEnabled.Store(enabled)
}

// IsSyncEnabled reports whether hybrid outbox queueing is active.
func IsSyncEnabled() bool {
	return syncEnabled.Load()
}

type skipOutboxKey struct{}

// WithSkipOutbox returns a context that suppresses outbox recording (used when applying remote pulls).
func WithSkipOutbox(ctx context.Context) context.Context {
	if ctx == nil {
		ctx = context.Background()
	}
	return context.WithValue(ctx, skipOutboxKey{}, true)
}

func shouldSkipOutbox(ctx context.Context) bool {
	if ctx == nil {
		return false
	}
	v, _ := ctx.Value(skipOutboxKey{}).(bool)
	return v
}

// TrackedTables defines the syncable tables in dependency order for pushing.
var TrackedTables = []string{
	"facillity",
	"organizations",
	"practitioners",
	"test_categories",
	"test_panels",
	"testcreationrules",
	"ultrasound_templates",
	"clients",
	"billings",
	"services",
	"payment_history",
	"test_results",
	"test_result_comments",
}

var trackedTableSet = func() map[string]bool {
	m := make(map[string]bool, len(TrackedTables))
	for _, t := range TrackedTables {
		m[t] = true
	}
	return m
}()

// RegisterCallbacks attaches transactional outbox callbacks onto db.
func RegisterCallbacks(db *gorm.DB) error {
	if err := db.Callback().Create().After("gorm:create").Register("syncengine:after_create", func(tx *gorm.DB) {
		recordMutation(tx, "upsert")
	}); err != nil {
		return err
	}
	if err := db.Callback().Update().After("gorm:update").Register("syncengine:after_update", func(tx *gorm.DB) {
		recordMutation(tx, "upsert")
	}); err != nil {
		return err
	}
	if err := db.Callback().Delete().After("gorm:delete").Register("syncengine:after_delete", func(tx *gorm.DB) {
		recordMutation(tx, "delete")
	}); err != nil {
		return err
	}
	return nil
}

func recordMutation(tx *gorm.DB, operation string) {
	if !syncEnabled.Load() {
		return
	}
	if tx == nil || tx.Error != nil || tx.Statement == nil || tx.Statement.Schema == nil {
		return
	}
	if shouldSkipOutbox(tx.Statement.Context) {
		return
	}
	table := tx.Statement.Schema.Table
	if !trackedTableSet[table] {
		return
	}
	// Never recurse into sync tables.
	if strings.HasPrefix(table, "sync_") {
		return
	}

	entityID := extractPrimaryKey(tx)
	if entityID == "" {
		return
	}

	payloadBytes, err := marshalStatementPayload(tx, operation)
	if err != nil {
		return
	}

	idempotencyKey := fmt.Sprintf("%s:%s:%s:%s", table, entityID, operation, uuid.NewString())
	now := time.Now().UTC()

	// Insert directly into sync_outbox using the active transaction's ConnPool so it is atomic and cannot recurse.
	const insertSQL = `INSERT INTO sync_outbox (idempotency_key, entity_type, entity_id, operation, payload, status, attempts, last_error, created_at) VALUES (?, ?, ?, ?, ?, 'pending', 0, '', ?)`
	if tx.Statement.ConnPool != nil {
		if _, err := tx.Statement.ConnPool.ExecContext(WithSkipOutbox(tx.Statement.Context), insertSQL, idempotencyKey, table, entityID, operation, string(payloadBytes), now); err != nil {
			log.Printf("syncengine: failed to enqueue %s/%s: %v", table, entityID, err)
		}
	}
}

func extractPrimaryKey(tx *gorm.DB) string {
	schema := tx.Statement.Schema
	if schema == nil || len(schema.PrimaryFields) == 0 {
		return ""
	}
	rv := tx.Statement.ReflectValue
	if !rv.IsValid() {
		return ""
	}
	for rv.Kind() == reflect.Ptr || rv.Kind() == reflect.Interface {
		if rv.IsNil() {
			return ""
		}
		rv = rv.Elem()
	}
	if rv.Kind() != reflect.Struct {
		return ""
	}
	field := schema.PrimaryFields[0]
	val, isZero := field.ValueOf(tx.Statement.Context, rv)
	if isZero || val == nil {
		return ""
	}
	return fmt.Sprint(val)
}

func marshalStatementPayload(tx *gorm.DB, operation string) ([]byte, error) {
	if operation == "delete" {
		return json.Marshal(map[string]any{"id": extractPrimaryKey(tx), "deleted": true})
	}
	if tx.Statement.Dest == nil {
		return json.Marshal(map[string]any{"id": extractPrimaryKey(tx)})
	}
	return json.Marshal(tx.Statement.Dest)
}
