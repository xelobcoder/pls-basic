# PLS Layout, Daily Request and Seed Corrections

## Latest Typography and Result Workflow Update

This section supersedes the earlier per-user appearance description below.

- All Google fonts declared in `lobnos/app/layout.tsx` are bundled locally: Inter, Open Sans, Raleway, Lato, Roboto, Nunito Sans, Source Sans 3, Poppins, IBM Plex Sans, Noto Sans, Work Sans, DM Sans, Public Sans and Fira Sans. Lexend Deca, referenced by the lobnos report settings, is included as well. Candara/Segoe UI remain available as Windows font choices.
- Application font, report font and layout selection now live only in the administrator's Settings appearance section. The header and report toolbar no longer provide font/layout selectors. Shared preferences are stored in SQLite, not independently changed by each staff account. `PUT /api/v1/appearance` is enforced as admin-only by Go; authenticated staff can read the configured appearance.
- Schema version 4 adds the singleton appearance-settings table without rewriting patient data. The existing Go process must be restarted to load the new route and migration. An older process returning 404 now produces an explicit restart-required message through the proxy instead of a generic font error.
- The report is adapted from `lobnos/components/ResultView/LaboratoryReport.tsx`, `MdsCompanyInformation.tsx`, `MdsPersonalInformation.tsx`, `result-settings.ts`, `components/ResutlUI/useCustomResultTemplatingPreview.tsx` and `app/result/labreport/4/MDSLancet.Template.module.css`: split lab identity/contact header, patient/lab references, white test-name band, royal-blue table header, configured report font and A4 print margins. Existing values, units, reference selection and abnormal flags are preserved. Missing references remain blank, including preservation of valid zero bounds.
- Result entry follows `lobnos/components/LabTestForms/ResultEntryMainEntryBase.jsx`: Parameter, Value, Unit, Reference, Mode and Constraints, with patient/request context and compact cells. Complete rule metadata is retained rather than dropping demographic-specific bounds.
- Daily Requests defaults to all payment/result states, loads a selected date immediately and retains the current request/date on return. Paid, completed requests no longer disappear behind the old unpaid default. Registration opens billing directly; completed billing opens its request; payment offers Continue to Laboratory; results support Save and Return and in-place refresh.
- Verification: full Go suite, TypeScript, targeted ESLint, production frontend/CGO-disabled Go preparation, font/navigation/reference-format unit checks and runtime appearance persistence all passed. Browser checks loaded all fifteen Google font files, confirmed the configured input/report families, saved and validated synthetic results, verified a paid completed request on its selected date, and inspected a 28-row report in print media with no horizontal overflow and hidden app controls.
- No real patient database was used for destructive testing. Printer-driver-specific pagination and facility-customized lobnos report settings were not certified as pixel-identical; the implementation follows the inspected default report structure and its supported Basic data.

Verified on Windows, 2026-10-20. The latest instruction selects **Slack, Portal and Classical**, superseding the four-layout list in the earlier attachment. Flat and SPA are not added.

## Reference Files Inspected

Paths below are relative to the sibling `lobnos` repository:

- `components/Layout/PrimeLayout.tsx`: layout selection, shared header, workspace/classic navigation, mobile overlay, Portal and Slack sidebar branding.
- `components/Layout/PrimeLayout.module.css`: Classical green navigation, header dimensions, shared content and typography.
- `components/Layout/WorkspaceLayout.module.css`: actual `.slackLayout` and `.portalLayout` colors, dimensions, selected rows, typography and mobile drawer behavior.
- `components/Layout/MainLayout.tsx`: cached application settings and authenticated settings refresh.
- `lib/themes.ts`: Classical Raleway default, Portal Inter, Slack Lato and existing theme tokens.
- `app/layout.tsx`: source font declarations.
- `components/accessories/Datatables/PrimeTable.js` and `PrimeTable.module.css`: shared table typography, controls, borders, row treatment, sorting and pagination. Basic retains its existing TanStack engine rather than adding LabNotes' older react-table and enterprise export dependencies.
- `app/operations/laboratory/main/dailyRequest/page.tsx`: patient/bill grouping, Patient/Request/Progress/Action columns, today/payment filters, selection and request opening.
- `app/operations/laboratory/page.tsx`, `completed/page.tsx`, and `components/operations/Laboratory/singleWorkFlowDeliveryResult.tsx`: scope of enterprise stages/delivery actions that Basic does not claim to implement.
- `components/ResultView/LaboratoryReport.tsx` and `result-settings.ts`: existing report body, fonts, headings and clinical presentation.

The sibling server's `src/models/operations/LaboratoryWorkflow.ts` was also inspected. Its physical-sample prerequisites, recollection and configurable enterprise stages are not fabricated in Basic.

## Layouts

One authenticated shell renders all existing routes:

| Choice | Reference Characteristics Adapted |
| --- | --- |
| Classical | Green `#27ae60` navigation, 248px full-height sidebar, compact white header, bundled Raleway default |
| Slack | Actual plum `#4a154b` sidebar, 272px navigation below a 58px full-width header, compact selected items, bundled Lato |
| Portal | Actual dark `#18212f` full-height sidebar, 250px navigation, 64px header, green selected accent, 1320px content constraint, bundled Inter |

Select through the header's **Application layout** dropdown or **Settings > Application Layout**. `primebasic-layout:<employeeid>` stores each user's local choice. Older `primebasic-layout` preferences and the `classic` spelling remain readable. The same-tab change event keeps Settings and the shell synchronized. All three use the same routes, authentication, APIs and business logic.

Navigation collapses on desktop and becomes an explicit open/close drawer on mobile. Existing PLS logo assets and fonts are bundled locally. Explicit existing font preferences are preserved.

## Table Comparison Checklist

| Basic Surface | Reference / Verification |
| --- | --- |
| Patients, organizations, practitioners, appointments and commissions | Existing columns/actions retained; shared PLS typography, 13px semibold headers, 10px/12px header padding, consistent borders and horizontal scroll |
| Test panels, categories and users | Existing TanStack `PrimeTable` adapted to PLS tokens; inherited font replaces hardcoded Candara; accessible sorting; corrected footer span and previous/next icon labels |
| Patient table | Shared styling, horizontal viewport, stable page-size selection, valid empty-page count |
| Billing/report lists and service dialogs | Shared screen-table conventions and plain status text; monetary values/actions retained |
| Daily requests | Actual PLS selection + Patient, Request, Progress, Action structure; bill-level server pagination |
| Printable laboratory reports | Explicitly excluded from global screen-table styles using `data-laboratory-report`; reference values and calculations unchanged |

The shared table token namespace follows the reference `--pt-*` definitions. Existing bespoke column sets are not blindly replaced with enterprise columns. Status pills were removed from the relevant organization, practitioner, service, refund and billing-result displays. Daily requests explicitly color pending, partial, paid and cancelled rows.

## Daily Request Workflow

Previously Basic listed individual services and mixed result status with the main request filter. Now:

- `GET /api/v1/billings/daily-requests` groups active services by existing bill and patient.
- Date filtering defaults to Today. Payment filters match the PLS Pending/Partial/Paid terminology; All and the existing Cancelled state remain available.
- A separate result-stage filter retains Basic's Pending/Completed/Validated functionality. Missing result records are pending, never falsely completed or validated.
- Patient name, patient ID, bill ID and laboratory-test filters map to parameterized Go queries. Sorting and request-level `page`/`count` pagination occur in the backend.
- Patient/request identifiers, billing timestamp and payment amounts are visible. Progress lists the actual tests and supported result stages.
- Open and Open Selected use a top-aligned, non-animated request-details dialog. Service IDs, test IDs, prices, referrer type and creation times remain available there.
- Enter Result, review, validated-result view/print and Billing and Results navigate to existing Basic pages. Existing backend validation permissions, optimistic result-write checks and transactions remain in force.
- Loading, empty and error/retry states are explicit. Selection resets after a data refresh, and focus/return reloads current request state.

Deliberate differences: LabNotes opens separate patient folders/windows; Basic reuses one dialog and its existing routes. Physical sample/collection, elapsed accession timers and enterprise delivery actions are not displayed because the corresponding Basic data is absent. The original service endpoints remain available.

## Seed Datasets and Safety

1. **Payment modes:** the six existing defaults from `seeds/paymentmode_seed.go`, required by billing/payment forms.
2. **Test categories:** the ten existing categories from `models.GetDefaultCategories()`, required by test configuration. The old drop-and-recreate initializer is removed.
3. **Bundled catalogue and field definitions:** the existing 77 entries in `data/test_creation_metadata.json` and their `migrationseeds/*.json` files, embedded in the Go executable for offline availability.

No patients, results, default administrator password or invented laboratory identity are seeded. Initial administrator/laboratory identity remains user-supplied through secure setup. Roles are user-account role values, not a separate universal role lookup dataset. The old default-password administrator seeder no longer creates accounts.

Bundled catalogue definitions are the repository's data, not newly generated clinical intervals. New panels are unpriced (the existing zero defaults); local pricing and classification require facility review. Category assignments absent from the metadata are not guessed. Existing panel prices, renamed records, units, rule definitions and user configuration are never overwritten by startup seed checks.

### Initialization Order

1. Resolve persistent local database path and guard against accidental empty replacement of a MySQL installation.
2. Open SQLite with foreign keys, 10-second busy timeout, FULL synchronization, WAL and one pooled connection; retry transient WAL initialization contention within a bounded deadline.
3. Acquire SQLite initialization/write coordination through immediate transactions.
4. Apply pending schema migrations; refuse unsupported newer schemas. Existing pre-v2 integrity transformations retain the verified-backup safeguard.
5. Schema version 3 adds `seed_records` and `seed_versions` separately from the data seeder.
6. Transactionally check every required seed record and insert only missing records. Natural-key matching adopts pre-existing defaults; stable seed-key/record-ID mappings preserve renames and enable repair using the original IDs.
7. Update dataset check/version metadata and validate database integrity.
8. Initialize signing and application handlers, then announce readiness and listen. Requests cannot reach a partially seeded database.

Markers are never trusted as proof that records exist. A missing payment mode, category, panel or rule is repaired even when a completion marker is present. Seed failure rolls back the entire seed transaction and prevents normal startup. Invalid/corrupt files are retained, not deleted/recreated. The seeder does not reset users, passwords, billing, requests or results.

## Observed Verification

Passed:

- `go -C backend test ./... -count=1`.
- Direct isolated SQLite tests for initial/repeated seeding, missing individual records, missing groups, misleading markers, preserved panel/payment/rule customization, preserved administrator credentials, rollback/retry, concurrent seed calls, concurrent full startup, migration-before-seeding and corrupt-file retention.
- Repository tests proving validated results and bills survive seed repair, correct request grouping, request-level pagination and result-stage filtering.
- `pnpm.cmd --dir frontend exec tsc --noEmit --incremental false`.
- Targeted ESLint for layout preferences, DashboardLayout, Sidebar, PrimeTable, patient DataTable and Daily Requests, with no remaining findings.
- `node --test frontend/scripts/api.test.cjs frontend/scripts/runtime.test.cjs`: four tests passed, including per-user layout storage and complete Go/Next process restart persistence.
- `node frontend/scripts/prepare-desktop.cjs`: production Next.js build and CGO-disabled Go executable build succeeded.
- Browser checks against an isolated temporary installation: secure setup/login; 77 panels available; one two-test bill rendered as one request; all three layout colors/fonts and reload persistence; Settings/header selection synchronization; open/close mobile drawers at 390px; no page-level horizontal overflow at desktop/mobile sizes; Open Selected details; Enter Result loading actual bundled fields; payment-filter empty state and Reset.
- Screenshot inspection of the Portal daily-request screen and checks that referenced logo assets load.

No real facility database was used for destructive tests. The browser verification instance contains synthetic records in a temporary database only.

## Remaining Limitations

- Full pixel-for-pixel equivalence with every enterprise page is not claimed. Basic keeps its smaller navigation tree, existing table engines/columns and supported workflows.
- Existing general patient/settings table sorting is still page-local where it was page-local before; daily-request ordering is backend-controlled.
- Facilities must review bundled clinical definitions, configure local prices/classification and verify real-world reporting before clinical deployment.
- Live MySQL migration, installed-app upgrade/uninstall and interrupted-power hardware testing were not performed.
- Windows NSIS installer creation was subsequently verified on 2026-10-20. The standalone copy now excludes pnpm's deep `.pnpm` store while preserving explicit short runtime dependency trees. Packaging and runtime restart tests pass, and the full Tauri build produced `frontend/src-tauri/target/release/bundle/nsis/Prime Laboratory Basic_0.1.0_x64-setup.exe`. Installer execution, upgrade and uninstall smoke tests have not been performed.
- Next.js emits its existing React 18 deprecation warning. React was not upgraded as part of these corrections.

## Main Files Changed

- Backend startup/schema: `config/database.go`, `config/sqlite.go`, `config/sqlite_test.go`.
- Seeds/assets: `data/embedded.go`, `seeds/seeds.go`, `seeds/paymentmode_seed.go`, `seeds/role_seed.go`.
- Workflow: `repository/daily_request_repository.go`, `repository/sqlite_test.go`, `repository/test_category_repository.go`, `handlers/daily_request_handler.go`, `handlers/auth_handler.go`, `routes/billing_routes.go`.
- Layouts: `src/hooks/useLayoutPreference.ts`, shared DashboardLayout/Sidebar components and styles, `_app.tsx`, Settings, local fonts/PLS logo.
- Tables: shared PrimeTable/patient DataTable, `styles/SmsTemplateList.module.css`, global screen tokens, existing organization/practitioner/service/refund/report status displays.
- Daily Requests: `pages/operations/index.tsx`.
- Tests/tooling: `scripts/api.test.cjs`, configurable `scripts/test-server.cjs`, existing packaged runtime regression test.