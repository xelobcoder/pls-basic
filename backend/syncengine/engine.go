package syncengine

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"primebasic/models"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

const (
	defaultBatchSize = 100
	maxAutoAttempts  = 10
)

type Engine struct {
	db     *gorm.DB
	client *http.Client
	mu     sync.Mutex
	wakeCh chan struct{}
}

func NewEngine(db *gorm.DB) *Engine {
	e := &Engine{
		db:     db,
		client: &http.Client{Timeout: 30 * time.Second},
		wakeCh: make(chan struct{}, 1),
	}
	if cfg, err := e.GetConfig(); err == nil {
		SetSyncEnabled(cfg.Enabled)
	}
	return e
}

type SyncStatus struct {
	Config        models.SyncConfig `json:"config"`
	HasAPIKey     bool              `json:"hasApiKey"`
	APIKeyPreview string            `json:"apiKeyPreview"`
	PendingCount  int64             `json:"pendingCount"`
	FailedCount   int64             `json:"failedCount"`
	SyncedCount   int64             `json:"syncedCount"`
	ConflictCount int64             `json:"conflictCount"`
	IsSyncing     bool              `json:"isSyncing"`
}

type PushItem struct {
	IdempotencyKey string          `json:"idempotencyKey"`
	EntityType     string          `json:"entityType"`
	EntityID       string          `json:"entityId"`
	Operation      string          `json:"operation"`
	Payload        json.RawMessage `json:"payload"`
	CreatedAt      time.Time       `json:"createdAt"`
}

type PushRequest struct {
	FacilityID string     `json:"facilityId"`
	Items      []PushItem `json:"items"`
}

type PushAck struct {
	IdempotencyKey string `json:"idempotencyKey"`
	Status         string `json:"status"` // "synced" | "conflict" | "failed"
	Error          string `json:"error,omitempty"`
	RemotePayload  string `json:"remotePayload,omitempty"`
}

type PushResponse struct {
	Results []PushAck `json:"results"`
}

type PullItem struct {
	EntityType string          `json:"entityType"`
	EntityID   string          `json:"entityId"`
	Operation  string          `json:"operation"`
	Payload    json.RawMessage `json:"payload"`
	UpdatedAt  time.Time       `json:"updatedAt"`
}

type PullResponse struct {
	Items      []PullItem `json:"items"`
	NextCursor string     `json:"nextCursor"`
}

type SyncSummary struct {
	Pushed    int    `json:"pushed"`
	Pulled    int    `json:"pulled"`
	Conflicts int    `json:"conflicts"`
	Failed    int    `json:"failed"`
	Status    string `json:"status"`
	Error     string `json:"error,omitempty"`
}

func (e *Engine) GetConfig() (models.SyncConfig, error) {
	var cfg models.SyncConfig
	err := e.db.WithContext(WithSkipOutbox(context.Background())).First(&cfg, 1).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		cfg = models.SyncConfig{ID: 1, IntervalSeconds: 60, LastStatus: "idle"}
		err = e.db.WithContext(WithSkipOutbox(context.Background())).Create(&cfg).Error
	}
	if cfg.IntervalSeconds < 15 {
		cfg.IntervalSeconds = 60
	}
	return cfg, err
}

func (e *Engine) UpdateConfig(enabled bool, remoteURL, apiKey, facilityID string, intervalSeconds int) (models.SyncConfig, error) {
	cfg, err := e.GetConfig()
	if err != nil {
		return cfg, err
	}
	cfg.Enabled = enabled
	cfg.RemoteURL = strings.TrimRight(strings.TrimSpace(remoteURL), "/")
	if strings.TrimSpace(apiKey) != "" {
		cfg.APIKey = strings.TrimSpace(apiKey)
	}
	cfg.FacilityID = strings.TrimSpace(facilityID)
	if intervalSeconds >= 15 {
		cfg.IntervalSeconds = intervalSeconds
	}
	cfg.UpdatedAt = time.Now().UTC()
	err = e.db.WithContext(WithSkipOutbox(context.Background())).Save(&cfg).Error
	if err == nil {
		SetSyncEnabled(cfg.Enabled)
	}
	return cfg, err
}

func (e *Engine) Status() (SyncStatus, error) {
	cfg, err := e.GetConfig()
	if err != nil {
		return SyncStatus{}, err
	}
	var st SyncStatus
	st.Config = cfg
	st.HasAPIKey = cfg.APIKey != ""
	if len(cfg.APIKey) >= 12 {
		st.APIKeyPreview = cfg.APIKey[:12] + "..." + cfg.APIKey[len(cfg.APIKey)-4:]
	} else if cfg.APIKey != "" {
		st.APIKeyPreview = "****"
	}
	ctx := WithSkipOutbox(context.Background())
	e.db.WithContext(ctx).Model(&models.SyncOutbox{}).Where("status = ?", "pending").Count(&st.PendingCount)
	e.db.WithContext(ctx).Model(&models.SyncOutbox{}).Where("status = ?", "failed").Count(&st.FailedCount)
	e.db.WithContext(ctx).Model(&models.SyncOutbox{}).Where("status = ?", "synced").Count(&st.SyncedCount)
	e.db.WithContext(ctx).Model(&models.SyncConflict{}).Where("resolution = ?", "pending").Count(&st.ConflictCount)
	return st, nil
}

// Start runs the background sync loop until ctx is canceled.
func (e *Engine) Start(ctx context.Context) {
	go func() {
		for {
			cfg, err := e.GetConfig()
			interval := 60 * time.Second
			if err == nil && cfg.IntervalSeconds >= 15 {
				interval = time.Duration(cfg.IntervalSeconds) * time.Second
			}

			select {
			case <-ctx.Done():
				return
			case <-e.wakeCh:
			case <-time.After(interval):
			}

			cfg, err = e.GetConfig()
			if err != nil || !cfg.Enabled || cfg.RemoteURL == "" {
				continue
			}
			if _, err := e.SyncNow(ctx); err != nil {
				log.Printf("syncengine: background sync error: %v", err)
			}
		}
	}()
}

// SyncNow executes a Push followed by a Pull. Safe to call manually or from background worker.
func (e *Engine) SyncNow(ctx context.Context) (SyncSummary, error) {
	if !e.mu.TryLock() {
		return SyncSummary{Status: "busy", Error: "A sync cycle is already running"}, nil
	}
	defer e.mu.Unlock()

	cfg, err := e.GetConfig()
	if err != nil {
		return SyncSummary{Status: "error", Error: err.Error()}, err
	}
	if cfg.RemoteURL == "" {
		return SyncSummary{Status: "unconfigured", Error: "Remote Sync API URL is not configured"}, errors.New("remote sync URL is not configured")
	}

	summary := SyncSummary{Status: "ok"}
	pushed, conflicts, failed, pushErr := e.pushPending(ctx, cfg)
	summary.Pushed = pushed
	summary.Conflicts += conflicts
	summary.Failed = failed

	pulled, pullConflicts, pullErr := e.pullRemote(ctx, cfg)
	summary.Pulled = pulled
	summary.Conflicts += pullConflicts

	now := time.Now().UTC()
	updates := map[string]any{
		"updated_at": now,
	}
	if pushErr != nil {
		if strings.Contains(pushErr.Error(), "HTTP 401") || strings.Contains(pushErr.Error(), "HTTP 403") {
			summary.Status = "error"
			updates["last_status"] = "error"
		} else {
			summary.Status = "offline"
			updates["last_status"] = "offline"
		}
		summary.Error = pushErr.Error()
		updates["last_error"] = pushErr.Error()
	} else if pullErr != nil {
		summary.Status = "partial"
		summary.Error = pullErr.Error()
		updates["last_status"] = "partial"
		updates["last_error"] = pullErr.Error()
		updates["last_pushed_at"] = now
	} else {
		if summary.Conflicts > 0 || summary.Failed > 0 {
			summary.Status = "warning"
		} else {
			summary.Status = "ok"
		}
		updates["last_status"] = summary.Status
		updates["last_error"] = ""
		updates["last_pushed_at"] = now
		updates["last_sync_at"] = now
	}

	_ = e.db.WithContext(WithSkipOutbox(ctx)).Model(&models.SyncConfig{}).Where("id = ?", 1).Updates(updates).Error
	if pushErr != nil {
		return summary, pushErr
	}
	return summary, pullErr
}

func tablePriorityCase() string {
	var b strings.Builder
	b.WriteString("CASE entity_type")
	for idx, table := range TrackedTables {
		b.WriteString(fmt.Sprintf(" WHEN '%s' THEN %d", table, idx))
	}
	b.WriteString(" ELSE 999 END ASC, id ASC")
	return b.String()
}

func (e *Engine) pushPending(ctx context.Context, cfg models.SyncConfig) (pushed, conflicts, failed int, err error) {
	skipCtx := WithSkipOutbox(ctx)
	for {
		var items []models.SyncOutbox
		if qErr := e.db.WithContext(skipCtx).
			Where("status IN ? AND attempts < ?", []string{"pending", "failed"}, maxAutoAttempts).
			Order(tablePriorityCase()).
			Limit(defaultBatchSize).
			Find(&items).Error; qErr != nil {
			return pushed, conflicts, failed, qErr
		}
		if len(items) == 0 {
			break
		}

		reqPayload := PushRequest{
			FacilityID: cfg.FacilityID,
			Items:      make([]PushItem, 0, len(items)),
		}
		byKey := make(map[string]models.SyncOutbox, len(items))
		for _, item := range items {
			byKey[item.IdempotencyKey] = item
			reqPayload.Items = append(reqPayload.Items, PushItem{
				IdempotencyKey: item.IdempotencyKey,
				EntityType:     item.EntityType,
				EntityID:       item.EntityID,
				Operation:      item.Operation,
				Payload:        json.RawMessage(item.Payload),
				CreatedAt:      item.CreatedAt,
			})
		}

		body, _ := json.Marshal(reqPayload)
		endpoint := cfg.RemoteURL + "/api/v1/sync/push"
		httpReq, rErr := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
		if rErr != nil {
			return pushed, conflicts, failed, rErr
		}
		httpReq.Header.Set("Content-Type", "application/json")
		if cfg.APIKey != "" {
			httpReq.Header.Set("Authorization", "Bearer "+cfg.APIKey)
		}
		if cfg.FacilityID != "" {
			httpReq.Header.Set("X-Facility-ID", cfg.FacilityID)
		}

		resp, doErr := e.client.Do(httpReq)
		if doErr != nil {
			return pushed, conflicts, failed, fmt.Errorf("cannot reach sync server: %w", doErr)
		}
		respBody, _ := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
		resp.Body.Close()

		if resp.StatusCode < 200 || resp.StatusCode >= 300 {
			return pushed, conflicts, failed, fmt.Errorf("sync server returned HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(respBody)))
		}

		var pushResp PushResponse
		if uErr := json.Unmarshal(respBody, &pushResp); uErr != nil {
			return pushed, conflicts, failed, fmt.Errorf("invalid push response from sync server: %w", uErr)
		}

		now := time.Now().UTC()
		acked := make(map[string]bool, len(pushResp.Results))
		for _, ack := range pushResp.Results {
			item, ok := byKey[ack.IdempotencyKey]
			if !ok {
				continue
			}
			acked[ack.IdempotencyKey] = true
			switch ack.Status {
			case "synced":
				pushed++
				_ = e.db.WithContext(skipCtx).Model(&models.SyncOutbox{}).Where("id = ?", item.ID).Updates(map[string]any{
					"status":    "synced",
					"synced_at": now,
					"attempts":  item.Attempts + 1,
				}).Error
			case "conflict":
				conflicts++
				_ = e.db.WithContext(skipCtx).Model(&models.SyncOutbox{}).Where("id = ?", item.ID).Updates(map[string]any{
					"status":     "conflict",
					"last_error": ack.Error,
					"attempts":   item.Attempts + 1,
				}).Error
				_ = e.db.WithContext(skipCtx).Create(&models.SyncConflict{
					EntityType:    item.EntityType,
					EntityID:      item.EntityID,
					LocalPayload:  item.Payload,
					RemotePayload: ack.RemotePayload,
					Reason:        ack.Error,
					Resolution:    "pending",
					CreatedAt:     now,
				}).Error
			default:
				failed++
				_ = e.db.WithContext(skipCtx).Model(&models.SyncOutbox{}).Where("id = ?", item.ID).Updates(map[string]any{
					"status":     "failed",
					"last_error": ack.Error,
					"attempts":   item.Attempts + 1,
				}).Error
			}
		}

		// Any item not acknowledged is kept pending/retried next cycle.
		if len(items) < defaultBatchSize {
			break
		}
		if len(acked) == 0 {
			break
		}
	}
	return pushed, conflicts, failed, nil
}

func (e *Engine) pullRemote(ctx context.Context, cfg models.SyncConfig) (pulled, conflicts int, err error) {
	skipCtx := WithSkipOutbox(ctx)
	u, err := url.Parse(cfg.RemoteURL + "/api/v1/sync/pull")
	if err != nil {
		return 0, 0, err
	}
	q := u.Query()
	if cfg.FacilityID != "" {
		q.Set("facilityId", cfg.FacilityID)
	}
	if cfg.LastPulledAt != "" {
		q.Set("cursor", cfg.LastPulledAt)
	}
	u.RawQuery = q.Encode()

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodGet, u.String(), nil)
	if err != nil {
		return 0, 0, err
	}
	if cfg.APIKey != "" {
		httpReq.Header.Set("Authorization", "Bearer "+cfg.APIKey)
	}
	if cfg.FacilityID != "" {
		httpReq.Header.Set("X-Facility-ID", cfg.FacilityID)
	}

	resp, err := e.client.Do(httpReq)
	if err != nil {
		return 0, 0, fmt.Errorf("cannot reach sync server for pull: %w", err)
	}
	respBody, _ := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
	resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return 0, 0, fmt.Errorf("pull failed with HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(respBody)))
	}

	var pullResp PullResponse
	if err := json.Unmarshal(respBody, &pullResp); err != nil {
		return 0, 0, fmt.Errorf("invalid pull response: %w", err)
	}

	// Apply pulled records in dependency order (clients -> billings -> services -> test_results).
	tableRank := make(map[string]int, len(TrackedTables))
	for idx, t := range TrackedTables {
		tableRank[t] = idx
	}
	sort.SliceStable(pullResp.Items, func(i, j int) bool {
		ri, oki := tableRank[pullResp.Items[i].EntityType]
		if !oki {
			ri = 999
		}
		rj, okj := tableRank[pullResp.Items[j].EntityType]
		if !okj {
			rj = 999
		}
		return ri < rj
	})

	for _, item := range pullResp.Items {
		if !trackedTableSet[item.EntityType] {
			continue
		}
		// Conflict guard: never silently overwrite a locally validated test result.
		if item.EntityType == "test_results" && item.Operation == "upsert" {
			syncID := extractSyncIDFromPayload(item.Payload, item.EntityID)
			var existing models.TestResult
			qErr := e.db.WithContext(skipCtx).Where("sync_id = ?", syncID).First(&existing).Error
			if errors.Is(qErr, gorm.ErrRecordNotFound) {
				qErr = e.db.WithContext(skipCtx).Where("id = ?", item.EntityID).First(&existing).Error
			}
			if qErr == nil && existing.Status == "validated" {
				localJSON, _ := json.Marshal(existing)
				conflicts++
				_ = e.db.WithContext(skipCtx).Create(&models.SyncConflict{
					EntityType:    item.EntityType,
					EntityID:      syncID,
					LocalPayload:  string(localJSON),
					RemotePayload: string(item.Payload),
					Reason:        "Remote update skipped because local result is already validated",
					Resolution:    "pending",
					CreatedAt:     time.Now().UTC(),
				}).Error
				continue
			}
		}

		if err := applyRemoteItem(e.db.WithContext(skipCtx), item); err != nil {
			log.Printf("syncengine: failed applying remote %s/%s: %v", item.EntityType, item.EntityID, err)
			continue
		}
		pulled++
	}

	if pullResp.NextCursor != "" {
		_ = e.db.WithContext(skipCtx).Model(&models.SyncConfig{}).Where("id = ?", 1).Update("last_pulled_at", pullResp.NextCursor).Error
	}
	return pulled, conflicts, nil
}

func resolveLocalServiceID(db *gorm.DB, row map[string]any) error {
	patientID := strings.TrimSpace(fmt.Sprint(row["patientid"]))
	testID := strings.TrimSpace(fmt.Sprint(row["testid"]))
	if patientID == "" || patientID == "<nil>" || testID == "" || testID == "<nil>" {
		return nil
	}
	if sid := row["serviceid"]; sid != nil {
		var exact int64
		db.Table("services").Where("id = ? AND patient_id = ? AND test_id = ?", sid, patientID, testID).Count(&exact)
		if exact > 0 {
			return nil
		}
	}
	var match struct {
		ID uint `gorm:"column:id"`
	}
	if err := db.Table("services").
		Select("id").
		Where("patient_id = ? AND test_id = ?", patientID, testID).
		Order("id DESC").
		First(&match).Error; err == nil && match.ID > 0 {
		row["serviceid"] = match.ID
		return nil
	}
	return fmt.Errorf("cannot apply result: ordered service for patient %s / test %s does not exist locally yet — run Sync Now to pull the service first", patientID, testID)
}

func tableColumnMap(db *gorm.DB, table string) (map[string]string, error) {
	var cols []struct {
		Name string `gorm:"column:name"`
	}
	if err := db.Raw(fmt.Sprintf("PRAGMA table_info('%s')", table)).Scan(&cols).Error; err != nil {
		return nil, err
	}
	out := make(map[string]string, len(cols)*2)
	for _, col := range cols {
		lower := strings.ToLower(col.Name)
		out[lower] = col.Name
		out[strings.ReplaceAll(lower, "_", "")] = col.Name
	}
	return out, nil
}

func extractSyncIDFromPayload(raw json.RawMessage, fallback string) string {
	var m map[string]any
	if err := json.Unmarshal(raw, &m); err == nil {
		for _, k := range []string{"sync_id", "syncId", "SyncID"} {
			if v, ok := m[k].(string); ok && strings.TrimSpace(v) != "" {
				return strings.TrimSpace(v)
			}
		}
	}
	return strings.TrimSpace(fallback)
}

func applyRemoteItem(db *gorm.DB, item PullItem) error {
	if !trackedTableSet[item.EntityType] {
		return fmt.Errorf("untracked table: %s", item.EntityType)
	}
	colMap, err := tableColumnMap(db, item.EntityType)
	if err != nil {
		return err
	}
	_, hasSyncIDCol := colMap["syncid"]
	syncID := extractSyncIDFromPayload(item.Payload, "")
	if syncID == "" && hasSyncIDCol && strings.Contains(item.EntityID, "-") {
		syncID = strings.TrimSpace(item.EntityID)
	}

	if item.Operation == "delete" {
		if hasSyncIDCol && syncID != "" {
			return db.Table(item.EntityType).Where("sync_id = ?", syncID).Delete(map[string]any{}).Error
		}
		return db.Table(item.EntityType).Where("id = ?", item.EntityID).Delete(map[string]any{}).Error
	}

	var rawRow map[string]any
	if err := json.Unmarshal(item.Payload, &rawRow); err != nil {
		return err
	}
	// Map camelCase / snake_case JSON keys to actual SQLite columns, drop unknown keys (relations),
	// and flatten nested JSON objects/arrays into JSON strings so SQLite can bind them.
	row := make(map[string]any, len(rawRow))
	for k, v := range rawRow {
		norm := strings.ReplaceAll(strings.ToLower(k), "_", "")
		sqlCol, ok := colMap[norm]
		if !ok {
			continue
		}
		switch v.(type) {
		case map[string]any, []any:
			if encoded, err := json.Marshal(v); err == nil {
				row[sqlCol] = string(encoded)
			}
		default:
			row[sqlCol] = v
		}
	}
	if len(row) == 0 {
		return nil
	}

	// Ensure test_results.serviceid matches a real local services row for the same patient_id + test_id
	// (satisfies the SQLite result_service_identity_insert/update triggers across devices with different local IDs).
	if item.EntityType == "test_results" {
		if err := resolveLocalServiceID(db, row); err != nil {
			return err
		}
	}

	// Never allow a stale remote billings snapshot (e.g. from initial AfterCreate) to overwrite
	// locally computed totals when services or payments already exist for this billing_id.
	var affectedBillingID string
	switch item.EntityType {
	case "billings":
		if bid, ok := row["billing_id"].(string); ok {
			affectedBillingID = strings.TrimSpace(bid)
		}
		// Never blindly overwrite totals on update; recompute them from services/payment_histories afterward.
		delete(row, "total_paid")
		delete(row, "total_payable")
		delete(row, "total_refunded")
	case "services", "payment_histories":
		if bid, ok := row["billing_id"].(string); ok {
			affectedBillingID = strings.TrimSpace(bid)
		}
	}

	var applyErr error
	if hasSyncIDCol && syncID != "" {
		row["sync_id"] = syncID
		var count int64
		if err := db.Table(item.EntityType).Where("sync_id = ?", syncID).Count(&count).Error; err != nil {
			return err
		}
		if count > 0 {
			// Keep existing local auto-increment id intact when updating by sync_id.
			delete(row, "id")
			applyErr = db.Table(item.EntityType).Where("sync_id = ?", syncID).Updates(row).Error
		} else {
			// New remote record: strip remote auto-increment id so SQLite assigns a conflict-free local id!
			delete(row, "id")
			applyErr = db.Table(item.EntityType).Create(row).Error
		}
	} else {
		// Backward compatibility for legacy records without sync_id.
		var count int64
		if err := db.Table(item.EntityType).Where("id = ?", item.EntityID).Count(&count).Error; err != nil {
			return err
		}
		if count > 0 {
			applyErr = db.Table(item.EntityType).Where("id = ?", item.EntityID).Updates(row).Error
		} else {
			applyErr = db.Table(item.EntityType).Create(row).Error
		}
	}
	if applyErr != nil {
		return applyErr
	}

	// Recompute authoritative billing totals whenever a billing, service, or payment is synced.
	if affectedBillingID != "" {
		recomputeBillingTotalsFromDB(db, affectedBillingID)
	}
	return nil
}

func recomputeBillingTotalsFromDB(db *gorm.DB, billingID string) {
	var billing models.Billing
	if err := db.Where("billing_id = ?", billingID).First(&billing).Error; err != nil {
		return
	}
	var svcTotals struct {
		TotalPayable  float64
		TotalRefunded float64
	}
	db.Model(&models.Service{}).
		Where("billing_id = ?", billingID).
		Select("COALESCE(SUM(price), 0) as total_payable, COALESCE(SUM(refund_amount), 0) as total_refunded").
		Scan(&svcTotals)

	var payTotals struct {
		TotalPaid     float64
		TotalRefunded float64
	}
	db.Model(&models.PaymentHistory{}).
		Where("billing_id = ?", billingID).
		Select(`COALESCE(SUM(CASE WHEN transaction_type = 'DEBIT' THEN -amount ELSE amount END), 0) as total_paid,
		        COALESCE(SUM(CASE WHEN transaction_type = 'DEBIT' THEN amount ELSE 0 END), 0) as total_refunded`).
		Scan(&payTotals)

	payable := svcTotals.TotalPayable - billing.TotalDiscount
	if payable < 0 {
		payable = 0
	}
	refunded := payTotals.TotalRefunded
	if svcTotals.TotalRefunded > refunded {
		refunded = svcTotals.TotalRefunded
	}
	updates := map[string]any{
		"total_payable":  payable,
		"total_paid":     payTotals.TotalPaid,
		"total_refunded": refunded,
	}
	if billing.Status != models.BillingStatusTerminated {
		if payable <= 0 || payTotals.TotalPaid >= payable-0.005 {
			updates["status"] = models.BillingStatusCompleted
		} else {
			updates["status"] = models.BillingStatusInitiated
		}
	}
	_ = db.Model(&models.Billing{}).Where("billing_id = ?", billingID).Updates(updates).Error
}

// QueueFullSnapshot enqueues all existing local records across TrackedTables for initial upload.
func (e *Engine) QueueFullSnapshot() (int, error) {
	skipCtx := WithSkipOutbox(context.Background())
	queued := 0
	for _, table := range TrackedTables {
		if !e.db.Migrator().HasTable(table) {
			continue
		}
		colMap, _ := tableColumnMap(e.db.WithContext(skipCtx), table)
		_, hasSyncID := colMap["syncid"]

		var rows []map[string]any
		if err := e.db.WithContext(skipCtx).Table(table).Find(&rows).Error; err != nil {
			continue
		}
		for _, row := range rows {
			entityID := ""
			if hasSyncID {
				if sid, ok := row["sync_id"].(string); ok && strings.TrimSpace(sid) != "" {
					entityID = strings.TrimSpace(sid)
				} else if localID := extractMapID(row); localID != "" {
					newSID := uuid.NewString()
					_ = e.db.WithContext(skipCtx).Table(table).Where("id = ?", localID).Update("sync_id", newSID).Error
					row["sync_id"] = newSID
					entityID = newSID
				}
			}
			if entityID == "" {
				entityID = extractMapID(row)
			}
			if entityID == "" {
				continue
			}
			payload, err := json.Marshal(row)
			if err != nil {
				continue
			}
			entry := models.SyncOutbox{
				IdempotencyKey: fmt.Sprintf("snapshot:%s:%s:%s", table, entityID, uuid.NewString()),
				EntityType:     table,
				EntityID:       entityID,
				Operation:      "upsert",
				Payload:        string(payload),
				Status:         "pending",
				CreatedAt:      time.Now().UTC(),
			}
			if err := e.db.WithContext(skipCtx).Create(&entry).Error; err == nil {
				queued++
			}
		}
	}
	return queued, nil
}

func extractMapID(row map[string]any) string {
	for _, key := range []string{"id", "ID", "employeeid", "employeeId", "patient_id", "billing_id"} {
		if v, ok := row[key]; ok && v != nil && fmt.Sprint(v) != "" {
			return fmt.Sprint(v)
		}
	}
	return ""
}

// RetryFailed resets failed outbox entries back to pending.
func (e *Engine) RetryFailed() (int64, error) {
	res := e.db.WithContext(WithSkipOutbox(context.Background())).
		Model(&models.SyncOutbox{}).
		Where("status = ?", "failed").
		Updates(map[string]any{"status": "pending", "attempts": 0, "last_error": ""})
	return res.RowsAffected, res.Error
}

// ResolveConflict resolves a pending conflict using "keep_local" or "keep_remote".
func (e *Engine) ResolveConflict(id uint, resolution string) error {
	skipCtx := WithSkipOutbox(context.Background())
	var conflict models.SyncConflict
	if err := e.db.WithContext(skipCtx).First(&conflict, id).Error; err != nil {
		return err
	}
	now := time.Now().UTC()
	switch resolution {
	case "keep_local":
		entry := models.SyncOutbox{
			IdempotencyKey: fmt.Sprintf("resolve:%s:%s:%s", conflict.EntityType, conflict.EntityID, uuid.NewString()),
			EntityType:     conflict.EntityType,
			EntityID:       conflict.EntityID,
			Operation:      "upsert",
			Payload:        conflict.LocalPayload,
			Status:         "pending",
			CreatedAt:      now,
		}
		if err := e.db.WithContext(skipCtx).Create(&entry).Error; err != nil {
			return err
		}
	case "keep_remote":
		item := PullItem{
			EntityType: conflict.EntityType,
			EntityID:   conflict.EntityID,
			Operation:  "upsert",
			Payload:    json.RawMessage(conflict.RemotePayload),
			UpdatedAt:  now,
		}
		if err := applyRemoteItem(e.db.WithContext(skipCtx), item); err != nil {
			return err
		}
	default:
		return errors.New("resolution must be 'keep_local' or 'keep_remote'")
	}
	return e.db.WithContext(skipCtx).Model(&conflict).Updates(map[string]any{
		"resolution":  resolution,
		"resolved_at": now,
	}).Error
}
