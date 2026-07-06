# PrimeBasic Backend Database Migration Analysis
## PostgreSQL → MySQL 8.0 Migration Guide

---

## 1. CURRENT DATABASE SETUP DETAILS

### Database Driver
- **Current Driver**: PostgreSQL
- **GORM Driver**: `gorm.io/driver/postgres`
- **Connection Configuration**: Environment-based DSN (Database Source Name)

### Connection Configuration
**File**: [backend/config/database.go](backend/config/database.go)

```go
dsn := fmt.Sprintf("host=%s user=%s password=%s dbname=%s port=%s sslmode=disable TimeZone=%s",
    os.Getenv("DB_HOST"),
    os.Getenv("DB_USER"),
    os.Getenv("DB_PASSWORD"),
    os.Getenv("DB_NAME"),
    os.Getenv("DB_PORT"),
    os.Getenv("DB_TIMEZONE"),
)
db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
```

### Environment Variables Required
- `DB_HOST` - Database host
- `DB_USER` - Database user
- `DB_PASSWORD` - Database password
- `DB_NAME` - Database name
- `DB_PORT` - Database port (typically 5432 for PostgreSQL)
- `DB_TIMEZONE` - Timezone string (e.g., "UTC")

---

## 2. GORM USAGE PATTERNS & COMPLEXITY ANALYSIS

### GORM Usage Level: **MODERATE - 70% GORM, 30% Raw SQL**

### A. **GORM-Based Operations (Majority)**

#### Basic CRUD Operations
All basic operations use GORM standard methods:
- `db.Create()` - Insert records
- `db.First()`, `db.Find()` - Retrieve records
- `db.Save()`, `db.Updates()` - Update records
- `db.Delete()` - Delete records
- `db.Preload()` - Eager loading of associations

**Example from [backend/repository/billing_repository.go](backend/repository/billing_repository.go)**:
```go
func (r *BillingRepository) GetByID(id uint) (*models.Billing, error) {
    var billing models.Billing
    if err := r.db.Preload("Client").Preload("Services").First(&billing, id).Error; err != nil {
        return nil, err
    }
    if err := billing.LoadTotals(r.db); err != nil {
        return nil, err
    }
    return &billing, nil
}
```

#### Query Patterns Used
1. **Filtering**: `.Where("condition = ?", value)`
2. **Pagination**: `.Offset().Limit()`
3. **Ordering**: `.Order("field DESC")`
4. **Aggregation**: `.Select("SUM(), COUNT()").Scan()`
5. **Transactions**: `.Transaction(func(tx *gorm.DB))`
6. **Preloading**: `.Preload("Association")`

**Example from [backend/repository/test_result_repository.go](backend/repository/test_result_repository.go)**:
```go
func (r *TestResultRepository) GetByDateRange(startDate, endDate time.Time) ([]models.TestResult, error) {
    var results []models.TestResult
    err := r.db.Preload("Comments").
        Where("year BETWEEN ? AND ?", startDate.Year(), endDate.Year()).
        Where("(year = ? AND month >= ?) OR year > ?", startDate.Year(), startDate.Month(), startDate.Year()).
        Where("(year = ? AND month <= ?) OR year < ?", endDate.Year(), endDate.Month(), endDate.Year()).
        Find(&results).Error
    return results, err
}
```

#### Model Hooks Used
- `BeforeCreate(tx *gorm.DB)` - Generate IDs, validation
- `AfterMigrate(tx *gorm.DB)` - Custom table creation
- `AfterSave(tx *gorm.DB)` - Update parent records

### B. **Raw SQL Operations (Minority - Complex Cases)**

Raw SQL is used in 3 specific areas:

1. **PostgreSQL Custom Types/Enums** [backend/config/database.go](backend/config/database.go)
   ```go
   db.Exec(`DO $$ 
   BEGIN 
       IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'contact_type') THEN
           CREATE TYPE contact_type AS ENUM ('self', 'relative', 'friend', 'other');
       END IF;
   END $$;`)
   ```

2. **Table Partitioning** [backend/models/test_result.go](backend/models/test_result.go)
   ```go
   tx.Exec(`CREATE TABLE IF NOT EXISTS test_results_y_? 
       PARTITION OF test_results 
       FOR VALUES FROM (?) TO (?)`, currentYear, currentYear, currentYear+1)
   ```

3. **Billing Analytics Upsert** [backend/models/billing_analytics.go](backend/models/billing_analytics.go)
   ```go
   db.Exec(`
       INSERT INTO billing_daily_summary 
           (date, total_revenue, total_refunds, total_discounts, transaction_count)
       VALUES 
           (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
           total_revenue = VALUES(total_revenue),
           ...
   `)
   ```

---

## 3. MODEL DEFINITIONS & DATA STRUCTURES

### Core Models (25+ models)

| Model | Purpose | Complexity |
|-------|---------|-----------|
| `Client` | Patient/Customer records | Low |
| `Organization` | Healthcare organization references | Low |
| `Practitioner` | Medical practitioners | Low |
| `TestResult` | Lab test results (PARTITIONED) | **High** - Uses partitioning |
| `Billing` | Invoice/billing records | **Medium** - Has hooks |
| `Service` | Billable services | **Medium** - AfterSave hooks |
| `TestPanel` | Lab test panels | Low |
| `TestCreationRule` | Logic for test creation | Medium |
| `PaymentHistory` | Payment tracking | Low |
| `Drug` | Pharmaceutical inventory | Low |
| `Inventory*` | Complex inventory system | **High** - Multiple related tables |
| `BillingAnalytics` | Reporting data | **Medium** - Raw SQL aggregations |

### Data Types Used

| Type | Usage | MySQL 8 Compatibility |
|------|-------|----------------------|
| `datatypes.JSON` (JSONB) | Results, rules stored as JSON | ✅ JSON type exists |
| `ENUM` (PostgreSQL) | Status fields | ⚠️ Needs conversion |
| `time.Time` | Timestamps | ✅ DATETIME/TIMESTAMP |
| `decimal(10,2)` | Financial data | ✅ DECIMAL type |
| `varchar(255)` | Standard strings | ✅ VARCHAR |
| `smallint` | Status codes | ✅ TINYINT/SMALLINT |

### Key Relationships

```
Client
├── Billing (1:N via PatientID)
├── Contact
└── Service (1:N)

Organization
├── Practitioner (1:N)
└── Commission tracking (1:N)

TestResult (PARTITIONED BY year)
├── TestPanel (1:1)
├── Service (1:1)
└── TestResultComment (1:N via Preload)

Billing
├── Client (1:1)
├── Service (1:N via BillingID)
└── PaymentHistory (1:N)
```

### Indexes Used
- Composite indexes on frequently queried columns
- Partitioning key index (year) on test_results
- Foreign key indexes on relationships

---

## 4. AUTOMATE MIGRATION SETUP

**File**: [backend/config/database.go](backend/config/database.go) AutoMigrate section

```go
db.AutoMigrate(
    &models.Client{},
    &models.Billing{},
    &models.DrugCategory{},
    &models.Drug{},
    &models.Organization{},
    &models.Practitioner{},
    &models.Role{},
    &models.TestCategory{},
    &models.TestPanel{},
    &models.TestCreationRuleCategory{},
    &models.TestCreationRule{},
    &models.TestAscension{},
    &models.TestResultAudit{},
    &models.TestResult{},           // SPECIAL: Has custom AfterMigrate
    &models.TestResultComment{},
    &models.PaymentMode{},
    &models.PaymentHistory{},
    &models.BillingAudit{},
    &models.BillingDailySummary{},
    &models.Facility{},
    // ... inventory models
)
```

**23 models are auto-migrated via GORM**

---

## 5. MIGRATION COMPLEXITY AREAS

### 🔴 **CRITICAL - High Effort**

1. **Test Result Partitioning** [backend/models/test_result.go](backend/models/test_result.go)
   - PostgreSQL uses PARTITION BY RANGE (year)
   - MySQL 8.0 supports partitioning but syntax differs
   - Requires AfterMigrate rewrite
   - **Impact**: Performance, data organization

2. **ENUM Types** [backend/config/database.go](backend/config/database.go)
   - PostgreSQL: Custom ENUM types (`contact_type`, `plan`)
   - MySQL 8: Limited ENUM size, stored as strings
   - **Solution**: Keep as VARCHAR or use MySQL ENUM (with constraints)

3. **JSONB Type** [backend/models/test_result.go](backend/models/test_result.go)
   - PostgreSQL: `JSONB` with native query operators
   - MySQL 8: `JSON` type (different syntax, less efficient)
   - **Note**: `gorm.datatypes.JSON` should work with MySQL JSON type

4. **ON DUPLICATE KEY UPDATE** [backend/models/billing_analytics.go](backend/models/billing_analytics.go)
   - PostgreSQL: Uses different upsert syntax
   - MySQL 8: Supports ON DUPLICATE KEY (your syntax is already MySQL!)
   - **Note**: This query is already MySQL 8 compatible

### 🟡 **MEDIUM - Moderate Effort**

1. **Model Hooks Optimization**
   - `BeforeCreate` hooks work in MySQL
   - `AfterSave` hooks may need performance review
   - Cascading updates might be slower in MySQL

2. **String Length Handling**
   - PostgreSQL `varchar` is unlimited
   - MySQL `varchar(255)` needs checking
   - Some PatientID fields might exceed 255

---

## 6. RAW SQL VS GORM: RECOMMENDATION

### Summary Table

| Aspect | GORM | Raw SQL |
|--------|------|---------|
| **Type Safety** | ✅ High | ❌ Low |
| **MySQL 8 Compatibility** | ✅ Excellent | ✅ Needs Review |
| **Performance** | ✅ Good (with proper indexing) | ✅ Excellent |
| **Maintainability** | ✅ High | ❌ Low |
| **Migration Effort** | ✅ Low | ⚠️ High |

### RECOMMENDATION: **Hybrid Approach (85% GORM, 15% Raw SQL)**

#### **Use GORM For:**
1. ✅ All standard CRUD operations
2. ✅ Basic queries with WHERE, ORDER BY, LIMIT
3. ✅ Joins, Preloads, Associations
4. ✅ Transactions for consistency
5. ✅ Aggregations (SUM, COUNT, etc.)

**Rationale**: GORM abstracts database differences. Most code stays unchanged.

#### **Use Raw SQL For:**
1. ✅ Table partitioning setup (AfterMigrate hooks)
2. ✅ Complex performance-critical queries (if needed)
3. ✅ Bulk operations with specific constraints
4. ✅ Database-specific features

**Rationale**: MySQL 8 partitioning syntax differs significantly from PostgreSQL.

### Migration Strategy

**PHASE 1: GORM-First Migration (80% of work)**
```
1. Change driver: postgres.Open() → mysql.Open()
2. Update DSN format for MySQL
3. Deploy with GORM - most models work unchanged
4. Test CRUD operations
```

**PHASE 2: MySQL-Specific Optimization (20% of work)**
```
1. Rewrite AfterMigrate hooks for MySQL partitioning
2. Convert ENUM types to VARCHAR or MySQL ENUM
3. Test JSONB queries with JSON type
4. Performance tune with MySQL EXPLAIN
```

---

## 7. KEY FILES TO MODIFY FOR MIGRATION

### Priority 1 - CRITICAL (Must change)

| File | Changes | Effort |
|------|---------|--------|
| [backend/config/database.go](backend/config/database.go) | Change postgres driver to mysql; Update DSN format | **10 mins** |
| [backend/go.mod](backend/go.mod) | Switch driver: `gorm.io/driver/mysql` instead of postgres | **5 mins** |
| [backend/models/test_result.go](backend/models/test_result.go) | Rewrite AfterMigrate for MySQL partitioning syntax | **30-45 mins** |
| [backend/models/test_result.go](backend/models/test_result.go) | Review JSONB queries, test with MySQL JSON type | **15-30 mins** |

### Priority 2 - IMPORTANT (Should check)

| File | Changes | Effort |
|------|---------|--------|
| [backend/models/organization.go](backend/models/organization.go) | Check ENUM compatibility | **5 mins** |
| [backend/models/client.go](backend/models/client.go) | Convert contact_type ENUM to VARCHAR | **10 mins** |
| [backend/models/billing_analytics.go](backend/models/billing_analytics.go) | Raw SQL already MySQL-compatible ✅ | **0 mins** |
| [backend/config/database.go](backend/config/database.go) | Remove PostgreSQL-specific type creation (DO $$ BEGIN...) | **15 mins** |

### Priority 3 - OPTIONAL (Nice to have)

| File | Changes | Effort |
|------|---------|--------|
| All repository files | Add `.WithContext()` for cancellation support | **20-30 mins** |
| All repository files | Review indexes for MySQL optimization | **30-45 mins** |
| [backend/main.go](backend/main.go) | Connection pooling tuning for MySQL | **15 mins** |

---

## 8. DATABASE CONFIGURATION CHANGES

### DSN Format Change

**Before (PostgreSQL):**
```
host=localhost user=admin password=pass dbname=primebasic port=5432 sslmode=disable TimeZone=UTC
```

**After (MySQL 8):**
```
admin:pass@tcp(localhost:3306)/primebasic?charset=utf8mb4&parseTime=True&loc=UTC
```

### Go Module Update

**Before:**
```go
require gorm.io/driver/postgres v1.5.11
```

**After:**
```go
require gorm.io/driver/mysql v1.5.6
```

---

## 9. SPECIFIC INCOMPATIBILITIES & SOLUTIONS

### Issue 1: PostgreSQL ENUM Type
**Location**: [backend/config/database.go](backend/config/database.go)

**PostgreSQL:**
```sql
CREATE TYPE contact_type AS ENUM ('self', 'relative', 'friend', 'other');
```

**MySQL 8 Solutions:**
```sql
-- Option A: VARCHAR with CHECK constraint
ALTER TABLE clients ADD CHECK (contact_belongs_to IN ('self', 'relative', 'friend', 'other'));

-- Option B: MySQL ENUM
ALTER TABLE clients MODIFY contact_belongs_to ENUM('self', 'relative', 'friend', 'other');
```

**Recommendation**: Use VARCHAR + validation in Go code (more flexible)

---

### Issue 2: Table Partitioning
**Location**: [backend/models/test_result.go](backend/models/test_result.go)

**PostgreSQL:**
```go
tx.Exec(`CREATE TABLE IF NOT EXISTS test_results_y_? 
    PARTITION OF test_results 
    FOR VALUES FROM (?) TO (?)`, currentYear, currentYear, currentYear+1)
```

**MySQL 8 Equivalent:**
```go
tx.Exec(`CREATE TABLE test_results_y_? PARTITION OF test_results 
    VALUES LESS THAN (?)`, currentYear+1)

// Or use RANGE partitioning directly:
tx.Exec(`ALTER TABLE test_results PARTITION BY RANGE (year) (
    PARTITION p_2024 VALUES LESS THAN (2025),
    PARTITION p_2025 VALUES LESS THAN (2026)
)`)
```

**Note**: MySQL partitioning has limitations. Test thoroughly.

---

### Issue 3: JSONB Queries
**Location**: [backend/models/test_result.go](backend/models/test_result.go)

**PostgreSQL JSONB:**
```sql
SELECT * FROM test_results WHERE results @> '{"key":"value"}'::jsonb
```

**MySQL 8 JSON:**
```sql
SELECT * FROM test_results WHERE JSON_EXTRACT(results, '$.key') = 'value'
```

**GORM Impact**: Check current queries. GORM handles this automatically for basic operations.

---

### Issue 4: Column Naming
PostgreSQL allows case-sensitive quoted identifiers. MySQL is case-insensitive by default.

**Review**:
- `serviceid` vs `serviceId`
- `testid` vs `testId`
- `patientid` vs `patientId`

**Current Models**: Use consistent snake_case in gorm tags. Should be fine.

---

## 10. TESTING CHECKLIST FOR MIGRATION

### Phase 1: Setup Testing
- [ ] MySQL 8.0 instance running
- [ ] GORM mysql driver installed
- [ ] Connection string working
- [ ] AutoMigrate creates all tables

### Phase 2: Data Integrity Testing
- [ ] Create test client records
- [ ] Create billing records with relationships
- [ ] Verify foreign key constraints
- [ ] Test Preload() operations

### Phase 3: Complex Query Testing
- [ ] TestResult partitioning works
- [ ] JSONB queries return results
- [ ] Date range queries accurate
- [ ] Aggregation queries correct

### Phase 4: Performance Testing
- [ ] QueryTime for large result sets
- [ ] Partitioned table query performance
- [ ] Index usage verification (EXPLAIN)
- [ ] Concurrent connection handling

### Phase 5: Edge Cases
- [ ] Empty result sets
- [ ] Null value handling
- [ ] Decimal precision (financial data)
- [ ] Timezone handling

---

## 11. ESTIMATED TIMELINE

| Task | Effort | Notes |
|------|--------|-------|
| Driver & DSN changes | 20 min | Straightforward |
| Table partitioning rewrite | 1-2 hrs | Needs testing |
| ENUM type conversion | 30 min | Replace with VARCHAR |
| JSONB compatibility check | 45 min | Minor adjustments |
| Testing & validation | 2-3 hrs | Critical phase |
| Documentation | 30 min | Update deployment docs |
| **TOTAL** | **5-7 hours** | Single developer |

---

## 12. DEPLOYMENT RECOMMENDATIONS

1. **Data Migration**
   - Use `mysqldump`/`pg_dump` or ETL tool
   - Validate row counts
   - Run integrity checks

2. **Backward Compatibility**
   - Keep PostgreSQL instance running during transition
   - Use feature flags if needed
   - Gradual traffic switch

3. **Monitoring**
   - Enable MySQL slow query log
   - Monitor connection pool exhaustion
   - Track error rates during migration

4. **Rollback Plan**
   - Keep PostgreSQL backup fresh
   - Document rollback procedure
   - Test before going live

---

## CONCLUSION

**Raw SQL vs GORM Recommendation: 85% GORM, 15% Raw SQL**

✅ **KEEP** GORM for:
- All application-level CRUD
- Relationship handling  
- Transaction management

⚠️ **USE** Raw SQL for:
- MySQL-specific partitioning setup
- One-time database initialization
- Complex performance-tuned queries (if needed)

**Migration Complexity**: LOW-TO-MODERATE (5-7 hours)

**Risk Level**: LOW (Most GORM code is database-agnostic)

**Recommendation**: Proceed with GORM-first approach. The hybrid strategy minimizes risk while maintaining performance.
