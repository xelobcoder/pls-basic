# PrimeLabsys Central Sync Server

Multi-organization synchronization hub for single-device `pls-basic` installations.

Each organization/facility gets its own `facilityId` and `apiKey`. All data pushed or pulled by a device is strictly isolated by `facility_id`, deduplicated via `idempotencyKey`, and versioned with a monotonic cursor (`change_seq`).

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `SYNC_LISTEN` | `:8080` | HTTP listen address |
| `ADMIN_API_KEY` | *(required)* | Secret key protecting `/api/v1/admin/*` endpoints |
| `DB_DRIVER` | `sqlite` | `sqlite` (default) or `mysql` |
| `DATABASE_URL` | `./data/sync-server.sqlite` | SQLite file path or MySQL DSN |

## Quick Start

```bash
export ADMIN_API_KEY="replace-with-a-strong-secret"
export SYNC_LISTEN=":8080"
go run .
```

## Onboard a New Organization (Facility)

```bash
curl -X POST http://localhost:8080/api/v1/admin/facilities \
  -H "X-Admin-Key: $ADMIN_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"facilityId":"FAC-001","name":"Organization A Lab"}'
```

Copy the returned `facilityId` and one-time `apiKey` into that facility's `pls-basic` UI under **Platform → Cloud Sync** (`/settings/sync`).

## Admin Endpoints

- `POST /api/v1/admin/facilities` — Create organization & generate API key
- `GET /api/v1/admin/facilities` — List organizations, last push/pull times, and record counts
- `POST /api/v1/admin/facilities/:facilityId/rotate-key` — Rotate API key (immediately revokes the old key)
- `PATCH /api/v1/admin/facilities/:facilityId/status` — Activate/deactivate `{ "active": false }`
- `GET /api/v1/admin/facilities/:facilityId/records?entityType=clients` — Inspect synced records

## Device Sync Endpoints

- `POST /api/v1/sync/push` — Requires `Authorization: Bearer <apiKey>` and `X-Facility-ID`
- `GET /api/v1/sync/pull?facilityId=<id>&cursor=<seq>` — Requires `Authorization: Bearer <apiKey>` and `X-Facility-ID`
