# Basic Desktop Upgrade Audit

The baseline below records the initial audit, not the current implementation state. See [PLS_CORRECTION_REPORT.md](PLS_CORRECTION_REPORT.md) for the verified Slack/Portal/Classical, daily-request and startup-seeding corrections.

## Verified baseline

- Basic root: `pls-basic`; reference projects: sibling `lobnos` and `lobnos-server`.
- Frontend: Next.js 16.0.1-canary.1, React 18.3.1, Pages Router, Bootstrap, Lucide and Remix icons. `_app.tsx` owns the authenticated shell.
- Tauri 2.9.1 JavaScript dependencies exist, but no `src-tauri` project or installer configuration exists.
- Backend: Go 1.25.5, Fiber 2, GORM. `backend/main.go` is the application entry point.
- Baseline `go -C backend test ./...` passes compilation; every package reports no tests.
- MySQL connection initialization requires `.env`; schema creation and seeds are commented out. The older PostgreSQL migration document is historical, not a schema authority.
- MySQL SQL remains in billing-summary upserts, name concatenation, and result validation (`NOW()`). Money currently uses float64 and decimal tags; SQLite does not enforce decimal precision.
- API authentication middleware is commented out. CORS permits all origins and the listener binds all interfaces. Refresh-token assumes a middleware local that is not populated.
- Existing feature areas include registration, patients, billing, payments/refunds, organizations, practitioners, users/roles, test configuration, drugs linked to test panels, daily operations, results/audits, facility details and analytics. These are preservation requirements, not permission to add enterprise modules.
- LabNotes `PrimeLayout.tsx` already supports portal and Slack layouts. Its stylesheet uses `--theme-font-family`, falling back to Open Sans; actual preference tokens must be inspected before adopting fonts.

## Implementation order and checks

1. Isolated SQLite opener, migrations, foreign keys, integrity and restart/rollback tests. Use official GORM SQLite adapter with a modernc pure-Go connection, avoiding a C compiler requirement.
2. Convert dialect-specific SQL and test real patient/bill/service/result repositories against temporary SQLite files. Preserve monetary API contracts until exact-money storage has dedicated tests.
3. Add verified database backups/recovery, explicit legacy-data safeguards and source migration tooling before certifying upgrades from MySQL.
4. Secure first-run administrator setup, random persistent signing key, authenticated local-only API, then integrate existing frontend authentication.
5. Inspect main PLS daily-request/result implementations directly; reuse supported terminology, print structure and design tokens. Use one shared shell with persisted portal/workspace preference.
6. Add Tauri managed backend lifecycle and packaging only after the local backend and static/frontend architecture are verified.
7. Run targeted tests, full backend tests, frontend type/build checks, then desktop packaging where prerequisites exist. Never run tests against patient databases.

## Data safety and unresolved decisions

- No existing patient database has been opened, changed, or imported by this work.
- Existing `DB_HOST`/`DB_NAME` configuration must not silently open an empty SQLite installation. Require a deliberate fresh-install decision or a separately verified import.
- Default database belongs to one Windows account under LocalAppData. Multiple-account facility use requires an explicitly administered shared local directory and access policy; do not auto-create a database for every account and call it a shared installation.
- Do not store the database alongside binaries or in a synchronized/network folder. Do not delete it during upgrades or uninstall.
- Licensing checks currently exist but are disabled in startup. Leave commercial policy unchanged; do not introduce expiry shutdowns.
- Windows installer, source import, clinical print comparison, exact-money migration and packaged restart testing are not yet certified. Update this report with observed results rather than treating planned work as complete.