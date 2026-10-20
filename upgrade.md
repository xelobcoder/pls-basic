Brother, the key is to instruct your AI coding agent to audit the existing Prime Laboratory Basic project first, reuse the established PLS/LabNotes design and workflows, and migrate the Go backend to SQLite without losing existing functionality or laboratory data. It must not rebuild the application from scratch or turn the free version into a complicated enterprise system.

Here is the complete prompt you can paste into your AI coding agent in VS Code.

# MASTER IMPLEMENTATION PROMPT: PRIME LABORATORY SYSTEM BASIC

## SQLite Migration, Tauri Desktop Application, PLS UI Unification, and Free Distribution Strategy

### 1. YOUR ROLE

Act as a senior software architect, Go backend engineer, Tauri desktop application engineer, laboratory information management systems (LIMS) specialist, database migration specialist, and enterprise UI/UX engineer.

You have access to my existing VS Code workspace and the relevant projects, including:

- **Prime Laboratory System Basic:** The simplified, free-to-use laboratory software that is the primary project to modify.
- **LabNotes (`lobnos`):** The existing main PLS frontend and its established design language, components, typography, workflows, and result presentation.
- **LabNotes Server (`lobnos-server`):** The existing main PLS backend, which can serve as a reference for laboratory business logic, daily requests, validation rules, and established workflows.

First, inspect the actual workspace and identify the correct directories and repositories. Do not assume that project names, folder structures, or paths are identical to these descriptions.

Your responsibility is to improve the existing Basic application while preserving its deliberately limited feature set. This is an implementation task, not merely a code review or a proposal-writing exercise.

**Do not start by rewriting the application. Audit the existing code, establish the current architecture, prepare an implementation plan, and then implement the changes incrementally.**

---

### 2. PRODUCT VISION AND STRATEGY

Prime Laboratory System Basic is designed for laboratories in underserved, remote, and resource-constrained areas where reliable internet connectivity, technical support, and IT infrastructure may be limited.

The product must be:

- Free to download and install during the intended free-use period.
- Easy for a laboratory owner or technician to install without advanced IT knowledge.
- Capable of running locally without a permanent internet connection.
- Lightweight and reliable on ordinary Windows computers.
- Easy to learn for staff already familiar with the main Prime Laboratory System.
- Consistent with the visual identity and workflows of the main PLS application.
- Secure against accidental data loss, unauthorized access, and inappropriate modification.
- Architected so that a future commercial edition or migration to the wider PLS ecosystem is feasible.

The strategic objective is to reduce the barrier to adoption, build a broad user base, establish trust, and provide a pathway for facilities to adopt additional PLS capabilities when they need them.

Do not compromise patient safety, laboratory data integrity, security, or usability to achieve this growth objective.

### 3. MANDATORY INITIAL WORKSPACE AUDIT

Before modifying code, inspect the Basic frontend and backend, the existing LabNotes frontend, and the LabNotes Server where accessible.

Determine and document:

1. The current frontend framework and version.
2. Whether Tauri is already configured and which version is used.
3. The current Go version, application entry points, package structure, and build process.
4. The existing database driver, database access layer, connection management, and SQL dialect.
5. Every MySQL dependency, including drivers, DSNs, connection pools, SQL syntax, schema definitions, migration scripts, and database-specific functions.
6. All current Basic features and the endpoints, services, models, and database tables supporting them.
7. The current authentication and authorization implementation.
8. How patient registration, billing, daily requests, result entry, result validation, printing, and analytics work.
9. The main PLS typography, colors, spacing, navigation, tables, dialogs, forms, icons, and result-report layouts.
10. The existing daily request workflow in LabNotes, including its actual terminology, statuses, filtering, actions, and validation rules.
11. Existing automated tests, test data, build scripts, packaging configuration, and known defects.

Use the real source code as the authority. Do not invent files, endpoints, components, schemas, or functionality.

Create a concise audit report containing:

- Current architecture.
- Existing functionality to preserve.
- Differences between Basic and the main PLS.
- Risks associated with the database migration.
- Proposed implementation sequence.
- Files and modules likely to require modification.

After documenting the findings, proceed with implementation unless a genuine blocker requires clarification.

### 4. DATABASE MIGRATION: MYSQL TO SQLITE

The Basic application must use SQLite as its local database engine instead of MySQL.

The Go backend must be able to run without a MySQL server, MySQL credentials, MySQL installation, or a MySQL connection string.

#### 4.1 Inspect before migrating

Identify every MySQL-specific assumption in the current implementation, including:

- Database driver and connection initialization.
- DSN parsing and environment configuration.
- Table creation and schema migrations.
- Auto-increment columns and primary keys.
- Boolean, date, time, decimal, and JSON representations.
- SQL placeholders and parameter binding.
- Upserts and conflict handling.
- Transactions and transaction isolation assumptions.
- Foreign-key constraints.
- Indexes and unique constraints.
- Locking behavior and concurrent writes.
- Database-specific functions and SQL syntax.
- Reporting queries and aggregate functions.
- Pagination and sorting.
- Database seeding and initial administrator creation.
- Backup, restore, and database upgrade procedures.

Do not perform a superficial replacement of the MySQL driver. Adapt the persistence layer and queries to SQLite correctly.

#### 4.2 SQLite implementation requirements

Use a maintained, production-appropriate Go SQLite driver compatible with the target Windows deployment and the selected Tauri architecture.

Evaluate the available driver options and choose one based on reliability, maintenance, Windows build compatibility, transaction behavior, and deployment simplicity.

Use a clearly defined SQLite database access layer rather than scattering database-specific code throughout business logic.

Implement:

- Automatic local database creation on first launch.
- Versioned, repeatable schema migrations.
- Foreign-key enforcement.
- Appropriate indexes and unique constraints.
- Parameterized queries.
- Explicit transactions for multi-step operations.
- Safe handling of concurrent requests and writes.
- Predictable date and time storage.
- Appropriate monetary precision for laboratory billing.
- Database integrity checks and actionable error messages.
- A documented backup and restore process.
- Database schema version tracking.
- Safe upgrades that preserve existing records.
- Database initialization that is safe when multiple application components start concurrently.

Configure SQLite deliberately for a local desktop application. Evaluate WAL mode, busy timeouts, connection-pool limits, and checkpoint behavior rather than enabling settings blindly.

Do not store the live database inside a directory that Windows application upgrades routinely overwrite or remove. Use a stable, per-installation or per-user application data location, with a clear policy for database ownership and access.

If a facility uses multiple Windows accounts, determine how the application will access the same facility database safely without creating multiple unintended databases.

Do not place the database in a temporary directory, the application installation directory, or a synchronized folder that may cause locking or corruption problems.

#### 4.3 Data integrity

If an existing Basic installation uses MySQL, do not silently discard its data or switch it to an empty SQLite database.

Provide an appropriate migration or import utility if existing installations need to move to SQLite.

Where migration is required:

1. Back up the source database.
2. Validate the source schema and data.
3. Import records while preserving relationships and identifiers where possible.
4. Handle incompatible types and SQL constructs explicitly.
5. Validate row counts and referential integrity.
6. Verify representative patient records, requests, bills, and results.
7. Produce a migration report.
8. Retain a recoverable source backup until the migration has been verified.

If the intended deployment is a fresh installation only, document that assumption and do not introduce unnecessary MySQL migration tooling.

#### 4.4 Database acceptance criteria

The migration is not complete until:

- The Go backend starts with no MySQL server installed or running.
- A fresh installation creates and initializes SQLite automatically.
- All existing Basic features operate against SQLite.
- Database migrations work on fresh installations and existing databases.
- Failed transactions do not leave partially completed billing or result operations.
- Foreign keys and uniqueness constraints are enforced.
- The application can back up and restore its database successfully.
- Tests confirm that patient records, bills, requests, and results survive application restarts.

---

### 5. FRONTEND: TWO CONSISTENT DESIGN OPTIONS

The frontend should retain the established Prime Laboratory System identity and offer two alternative layout presentations.

These are two layouts for the same application, not two different products.

#### Option A: Portal layout

Create a professional laboratory portal layout with:

- A clear application header.
- A compact, structured navigation sidebar.
- A main content area with consistent spacing.
- Useful summaries for the existing Basic features.
- Well-organized patient registration, billing, daily requests, result entry, and analytics screens.
- Responsive tables and forms.
- Clear visual hierarchy and accessible controls.
- Minimal unnecessary decoration.

The interface should feel appropriate for a professional clinical laboratory rather than a generic business administration dashboard.

#### Option B: Slack-inspired layout

Create an alternative compact, workspace-oriented layout inspired by Slack's information architecture without copying Slack's branding or proprietary interface.

Consider:

- A narrow primary navigation rail.
- A contextual module or navigation sidebar.
- A central work area.
- Compact patient and request lists.
- Clear selected-item states.
- Efficient keyboard and mouse workflows.
- Contextual details panels where useful.
- A dense but readable interface suitable for laboratory staff processing many requests.

Do not add chat, messaging, collaboration, or other Slack functionality. The reference concerns layout and navigation only.

#### Shared layout requirements

Both layouts must use the same:

- Authentication and authorization.
- Routes and application services.
- Patient and request data.
- Laboratory business rules.
- Daily request workflow.
- Result-entry logic.
- Result-printing templates.
- Forms, validation, notifications, and error handling.
- Database and API.
- Supported Basic features.

Implement the layout choice as a user-configurable preference if the existing architecture supports it cleanly. Persist the choice locally and ensure the setting survives application restarts.

Do not create duplicate pages or duplicate business logic for the two layouts.

Do not add complexity that materially increases the Basic application's installation size, startup time, or maintenance burden.

### 6. DESIGN CONSISTENCY WITH LABNOTES

Treat the existing LabNotes frontend as the primary design reference.

Inspect its actual implementation and reuse appropriate components, styles, design tokens, and conventions wherever technically feasible.

#### Typography

Use the same font family and typographic hierarchy as the existing LabNotes interface.

Inspect the actual font declarations, font files, weights, sizes, line heights, and fallbacks. Do not guess the font family.

If the font is distributed with LabNotes, evaluate whether it can be reused or bundled appropriately in the Basic desktop application, subject to its licensing requirements.

Maintain consistency across:

- Page titles.
- Section headings.
- Table headers.
- Table rows.
- Form labels.
- Inputs.
- Buttons.
- Navigation items.
- Dialogs.
- Printed laboratory reports.

#### Visual design

Align Basic with LabNotes in:

- Brand colors.
- Backgrounds and surfaces.
- Borders and corner radii.
- Spacing and sizing.
- Icons.
- Buttons and button states.
- Form controls.
- Tables and pagination.
- Modal dialogs.
- Loading states.
- Empty states.
- Error messages.
- Success notifications.
- Status indicators.
- Focus states and keyboard accessibility.

Extract shared design tokens or reusable components where practical.

Avoid copying large amounts of unrelated enterprise functionality into Basic simply to obtain visual consistency.

**The objective is to make Basic look and behave like a simplified edition of the main PLS, not like a separately designed product.**

### 7. LABORATORY RESULT PRESENTATION

Result presentation is a critical consistency requirement.

Inspect the actual patient result views, result-entry components, printable reports, and report-generation logic in LabNotes.

Align the Basic application's result presentation with the main PLS wherever the corresponding features exist.

This includes:

- Patient and laboratory identification.
- Request or accession number.
- Specimen and relevant collection details.
- Test name and result.
- Units.
- Reference intervals.
- Abnormal-result indicators.
- Appropriate qualitative and quantitative result formatting.
- Result comments and interpretations where supported.
- Validation or authorization status where supported.
- Laboratory branding and report headers.
- Print layout, page breaks, margins, and readability.
- Consistent date formatting.
- Consistent typography and spacing.

Do not invent clinical values, reference intervals, interpretations, or approval statuses.

Preserve the existing Basic result capabilities. If a presentation feature from the main PLS depends on a business capability that Basic does not support, do not imply that the capability exists.

Separate on-screen presentation from print styling where necessary, while ensuring both are visually consistent with LabNotes.

Preserve any existing clinically important validation and result-release safeguards.

Test generated reports using realistic test data, including long test names, multiple results, abnormal values, long comments, and multipage reports where applicable.

### 8. DAILY REQUEST WORKFLOW: EXACT FUNCTIONAL ALIGNMENT

The daily request workflow must be compared directly with the equivalent workflow in LabNotes.

Inspect the actual source code and determine how LabNotes handles:

- Displaying daily laboratory requests.
- Request and accession identifiers.
- Patient information.
- Requested investigations.
- Specimen and collection information.
- Request statuses.
- Search and filtering.
- Date selection.
- Pagination or list navigation.
- Opening and processing a request.
- Entering and saving results.
- Validation and status transitions.
- Printing results.
- Empty states and error handling.
- Duplicate submissions and repeated actions.

Reproduce the relevant workflow and terminology in Basic.

Maintain Basic's deliberately smaller feature set, but eliminate unnecessary differences in how shared laboratory tasks are performed.

Do not merely make the daily request page look similar. Its supported workflow, statuses, labels, and user interactions must match the corresponding main PLS behavior.

Do not assume that every enterprise workflow belongs in Basic. Only adopt capabilities that are appropriate to its current feature scope.

Create a feature-by-feature comparison and tests for the shared workflow.

### 9. TAURI DESKTOP APPLICATION AND INSTALLATION

The application is intended for straightforward Windows deployment.

Inspect the existing Tauri configuration before modifying it.

Ensure the packaged application includes the required frontend assets and the Go backend executable or an equivalent correctly integrated backend component.

The packaging design must address:

- Building the Go backend for the target operating system and architecture.
- Integrating the backend with Tauri's application lifecycle.
- Starting the backend when the desktop application launches.
- Stopping the backend safely when the application exits.
- Preventing duplicate backend instances.
- Selecting an available local communication port safely if using HTTP.
- Restricting local API access to trusted application origins and interfaces.
- Handling startup failures clearly.
- Preventing unintended exposure of the backend to the local network.
- Database initialization and storage permissions.
- Windows installer generation.
- Application versioning and upgrades.
- Database preservation during upgrades and uninstallation.
- Application logging and diagnostics.
- Code signing considerations.
- Offline installation and first launch.

Do not assume that a running local HTTP server is automatically secure just because it listens on localhost. Apply appropriate authentication, origin validation, request protections, and local API access controls for the chosen architecture.

Evaluate whether the Go backend should run as a managed child process or use another suitable Tauri integration pattern. Select the simplest maintainable approach compatible with the existing code.

Keep the application usable without internet access for all features that are intended to be local.

Document the actual build prerequisites and provide reproducible build instructions.

### 10. SIMPLE FIRST-RUN EXPERIENCE

Design a straightforward onboarding flow for nontechnical laboratory staff.

On first launch:

1. Initialize the local database.
2. Create the initial authorized administrator through a secure setup process.
3. Allow the administrator to configure the laboratory's basic identity and report details where supported.
4. Make it clear when setup is complete.
5. Provide direct navigation to patient registration and the daily request workflow.

Avoid requiring the user to configure MySQL, edit environment files, run terminal commands, or manually create database tables.

Never ship a publicly known default administrator password or hardcoded universal credentials.

Do not disable authentication simply because the application is free.

Provide useful recovery instructions if initial setup is interrupted or the database cannot be initialized.

---

### 11. PROTECTING THE FREE SOFTWARE WITHOUT HARMING TRUST

The Basic version is intended to be free to use during a defined free-use period, with a possible transition to paid services or editions later.

Design the architecture so that licensing or subscription functionality can be introduced without compromising local data.

However, do not implement an arbitrary shutdown mechanism or introduce a licensing service that makes routine laboratory work dependent on continuous internet access.

First establish the intended product policy and inspect any existing licensing implementation.

If a time-limited free-use model is implemented, use a transparent, documented entitlement mechanism with:

- Clear disclosure of the free-use terms.
- A defined start date and expiration policy.
- Clear user-facing expiry warnings.
- A documented method for activation and legitimate renewal.
- Graceful handling of offline operation.
- Secure entitlement validation appropriate to the threat model.
- Protection against trivial modification of licensing checks where commercially justified.
- No collection of patient records or other sensitive clinical information for license verification.
- No hidden telemetry.
- No remote deletion of patient data.
- No corruption, encryption, or destruction of the local database when the free-use period ends.
- A documented recovery or upgrade path.

A purely offline application cannot reliably enforce a trusted real-world calendar expiry against a determined administrator who controls the computer and its system clock. Explain this limitation in the architecture documentation rather than pretending it can be eliminated entirely.

Consider a transparent model that preserves read-only access to existing records if an entitlement expires, while restricting only clearly disclosed functions if required by the final commercial policy.

Do not make a licensing decision that could unexpectedly interrupt access to clinically important records.

Keep licensing modular so it can be added or changed later without rewriting registration, billing, result entry, or database access.

Do not allow licensing logic to become entangled with laboratory business logic.

### 12. PRESERVE THE BASIC FEATURE BOUNDARY

Before implementation, identify the actual features that already exist.

The intended core scope is:

- Patient registration.
- Laboratory billing.
- Laboratory daily requests.
- Result entry.
- Result viewing and printing.
- Basic analytics.

Preserve the actual implemented capabilities, even if their names or organization differ from this list.

Do not add enterprise modules such as multi-tenant administration, complex accounting, payroll, inventory management, telemedicine, or cloud orchestration unless the existing Basic product already depends on a specific capability.

Do not remove existing working features merely because they are not mentioned above.

Maintain a documented boundary between Basic and the full PLS platform.

### 13. SECURITY, PRIVACY, AND CLINICAL DATA INTEGRITY

Review the existing implementation for:

- Authentication and authorization weaknesses.
- SQL injection risks.
- Unsafe file and database paths.
- Exposure of local backend endpoints.
- Insecure session or token handling.
- Hardcoded credentials.
- Sensitive data in application logs.
- Missing input validation.
- Unsafe error messages.
- Unprotected administrative operations.
- Patient data leakage between users.
- Inadequate backup and restore procedures.
- Incomplete transactions in billing and result entry.

Apply appropriate controls without adding unnecessary complexity.

Do not log patient results, passwords, session tokens, or other sensitive information unnecessarily.

Use least privilege and enforce permissions in the backend rather than relying solely on hidden frontend controls.

Preserve audit history and existing result validation rules where implemented.

Do not silently overwrite an existing result when a conflicting update occurs.

### 14. PERFORMANCE AND LOW-RESOURCE DEPLOYMENT

The target environment includes facilities with older computers, unstable power, intermittent connectivity, and limited technical support.

Optimize for:

- Fast application startup.
- Low idle CPU usage.
- Reasonable memory consumption.
- Small installer size.
- Efficient SQLite queries and indexes.
- Fast patient searches and daily request loading.
- Predictable database write behavior.
- Resilience to interrupted operations.
- Straightforward backups and recovery.

Do not add Redis, a separate database server, Docker, or other infrastructure that is unnecessary for a standalone Basic installation.

Test on a representative Windows machine or a constrained environment where possible.

Document any minimum hardware assumptions based on actual testing rather than inventing performance guarantees.

### 15. TESTING AND VALIDATION

Create or update automated tests as part of the implementation.

#### Backend tests

Test:

- SQLite database initialization.
- Schema migration and versioning.
- Repository and query behavior.
- Patient registration.
- Billing operations.
- Daily request retrieval.
- Result entry and updates.
- Transaction rollback.
- Validation rules.
- Authentication and authorization.
- Backup and restore.
- Database recovery after interrupted operations.
- Concurrent access where relevant.

Use isolated temporary databases for tests. Do not run destructive tests against production or real patient databases.

#### Frontend tests

Test:

- Both layouts.
- Navigation and routing.
- Patient registration.
- Billing.
- Daily requests and filters.
- Result entry.
- Result presentation.
- Printing.
- Validation and error messages.
- Persistence of the selected layout.
- Accessibility and basic responsive behavior.

#### Integration tests

Verify that the frontend can communicate with the packaged Go backend and that data persists across complete application restarts.

#### Build validation

Run the available formatting, linting, tests, frontend build, Go build, and Tauri packaging checks appropriate to the project.

Do not claim that a test, build, or installer succeeds unless you actually ran it and observed the result.

If a check cannot be run because the environment lacks a prerequisite, state the limitation and provide the exact command needed to complete it.

---

### 16. IMPLEMENTATION SEQUENCE

Execute the work in the following order.

**Phase 1 — Audit and baseline**

- Identify the correct repositories and project roots.
- Inspect the current architecture.
- Inventory existing features and tests.
- Identify the MySQL dependencies.
- Inspect LabNotes design, daily requests, and result presentation.
- Establish a baseline build and test status.

**Phase 2 — Database abstraction and SQLite**

- Implement the SQLite persistence layer.
- Adapt the schema, migrations, queries, and transactions.
- Add initialization, integrity checks, backup, and restore.
- Preserve existing application behavior.
- Add tests for all critical database operations.

**Phase 3 — Frontend design unification**

- Extract the relevant LabNotes design tokens and reusable components.
- Apply the shared typography and visual language.
- Implement the portal layout.
- Implement the Slack-inspired alternative layout.
- Ensure both layouts use the same underlying functionality.

**Phase 4 — Laboratory workflow alignment**

- Align daily requests with LabNotes.
- Align result presentation and printing.
- Validate registration and billing workflows.
- Preserve the Basic feature boundary.

**Phase 5 — Tauri packaging and onboarding**

- Integrate the Go backend lifecycle.
- Configure secure local communication.
- Implement first-run setup.
- Build the Windows installer.
- Verify offline operation and database persistence.

**Phase 6 — Hardening and final verification**

- Run the test suite.
- Fix regressions.
- Verify database migration and backup recovery.
- Review security and performance.
- Produce installation and maintenance documentation.

Work in small, verifiable changes. Do not perform a risky, repository-wide rewrite in a single step.

### 17. REQUIRED DELIVERABLES

At completion, provide:

1. A concise architecture audit.
2. A list of modified and newly created files.
3. The SQLite migration design and selected Go driver.
4. The database schema migration strategy.
5. Documentation for database location, backups, restoration, and upgrades.
6. The implementation of both frontend layouts.
7. A summary of the LabNotes design elements reused.
8. A comparison of the daily request and result workflows before and after the changes.
9. Automated tests added or updated.
10. Actual test and build results.
11. Windows installer build instructions.
12. First-run and offline installation instructions.
13. Known limitations and unresolved issues.
14. A list of anything that could not be completed, with the precise reason.

### 18. NON-NEGOTIABLE RULES

- Do not rebuild the project from scratch.
- Do not replace Go with another backend language.
- Do not retain MySQL as a runtime requirement for Basic.
- Do not perform a superficial MySQL-to-SQLite driver swap.
- Do not remove existing working Basic functionality.
- Do not invent features that are absent from the source code.
- Do not duplicate business logic for the two layouts.
- Do not invent the LabNotes font, colors, endpoints, schemas, or workflow.
- Do not change clinical calculations or result semantics just to match the visual design.
- Do not delete, overwrite, or migrate real patient data without a verified backup and explicit authorization.
- Do not expose the local backend unnecessarily to the network.
- Do not make local patient data inaccessible simply because internet connectivity is lost.
- Do not implement destructive or hidden license enforcement.
- Do not claim success without running the relevant checks.
- Do not stop after producing an audit report when implementation can proceed safely.
- Do not ask me to repeat information that is already available in the workspace.

### FINAL OBJECTIVE

Deliver a reliable, lightweight, self-installable Prime Laboratory System Basic desktop application using **Tauri for the desktop frontend and Go with SQLite for the backend**.

It must retain the existing Basic laboratory features, operate offline, and be easy to install in resource-constrained facilities.

Its interface must have two selectable layout options—a professional portal layout and a Slack-inspired workspace layout—while remaining visually and functionally consistent with the existing LabNotes/Prime Laboratory System design, especially its typography, daily request workflow, and laboratory result presentation.

Prioritize clinical data integrity, maintainability, ease of deployment, and user adoption.

**Start by auditing the real workspace, then implement, test, and document the changes.**

## My recommendation before you run the prompt

Brother, there are three architectural decisions worth keeping in mind.

- SQLite is a sensible choice for standalone PLS Basic. It removes the need to install and administer a separate MySQL server. However, configure it carefully for transaction safety, database backups, and abrupt power interruptions.
- Keep the Basic and full PLS products visually consistent, but not functionally identical. Reuse the design language and shared workflows without importing enterprise modules that would make the free edition unnecessarily heavy.
- Be careful with the one-year free-use policy. An offline Windows application cannot reliably enforce an expiration date against a determined user who controls the computer. Plan licensing transparently, and never make patient records disappear or become irretrievable when an entitlement expires.

One additional point: if your goal is market adoption, the strongest strategy is to make Basic genuinely useful and dependable. A clear upgrade path to the full PLS can then generate revenue without undermining the trust that the free edition builds.