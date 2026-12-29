package models

import "time"

type SyncConfig struct {
	ID              uint       `json:"id" gorm:"primaryKey;check:id = 1"`
	Enabled         bool       `json:"enabled" gorm:"default:false"`
	RemoteURL       string     `json:"remoteUrl" gorm:"column:remote_url;type:text;default:''"`
	APIKey          string     `json:"-" gorm:"column:api_key;type:text;default:''"`
	FacilityID      string     `json:"facilityId" gorm:"column:facility_id;type:varchar(100);default:''"`
	IntervalSeconds int        `json:"intervalSeconds" gorm:"column:interval_seconds;default:60"`
	LastPulledAt    string     `json:"lastPulledAt" gorm:"column:last_pulled_at;type:text;default:''"`
	LastPushedAt    *time.Time `json:"lastPushedAt" gorm:"column:last_pushed_at"`
	LastSyncAt      *time.Time `json:"lastSyncAt" gorm:"column:last_sync_at"`
	LastStatus      string     `json:"lastStatus" gorm:"column:last_status;type:varchar(30);default:'idle'"`
	LastError       string     `json:"lastError" gorm:"column:last_error;type:text;default:''"`
	UpdatedAt       time.Time  `json:"updatedAt" gorm:"column:updated_at"`
}

func (SyncConfig) TableName() string {
	return "sync_config"
}

type SyncOutbox struct {
	ID             uint       `json:"id" gorm:"primaryKey;autoIncrement"`
	IdempotencyKey string     `json:"idempotencyKey" gorm:"column:idempotency_key;type:varchar(191);uniqueIndex;not null"`
	EntityType     string     `json:"entityType" gorm:"column:entity_type;type:varchar(64);index;not null"`
	EntityID       string     `json:"entityId" gorm:"column:entity_id;type:varchar(128);index;not null"`
	Operation      string     `json:"operation" gorm:"type:varchar(16);not null"`
	Payload        string     `json:"payload" gorm:"type:text;not null"`
	Status         string     `json:"status" gorm:"type:varchar(20);index;not null;default:'pending'"`
	Attempts       int        `json:"attempts" gorm:"default:0"`
	LastError      string     `json:"lastError" gorm:"column:last_error;type:text;default:''"`
	CreatedAt      time.Time  `json:"createdAt" gorm:"column:created_at;index"`
	SyncedAt       *time.Time `json:"syncedAt" gorm:"column:synced_at"`
}

func (SyncOutbox) TableName() string {
	return "sync_outbox"
}

type SyncConflict struct {
	ID            uint       `json:"id" gorm:"primaryKey;autoIncrement"`
	EntityType    string     `json:"entityType" gorm:"column:entity_type;type:varchar(64);index;not null"`
	EntityID      string     `json:"entityId" gorm:"column:entity_id;type:varchar(128);index;not null"`
	LocalPayload  string     `json:"localPayload" gorm:"column:local_payload;type:text;not null"`
	RemotePayload string     `json:"remotePayload" gorm:"column:remote_payload;type:text;not null"`
	Reason        string     `json:"reason" gorm:"type:text;default:''"`
	Resolution    string     `json:"resolution" gorm:"type:varchar(20);index;default:'pending'"`
	CreatedAt     time.Time  `json:"createdAt" gorm:"column:created_at"`
	ResolvedAt    *time.Time `json:"resolvedAt" gorm:"column:resolved_at"`
}

func (SyncConflict) TableName() string {
	return "sync_conflicts"
}
