package models

import (
	"fmt"
	"math"
	"sort"
	"strings"
	"sync"
	"time"

	"gorm.io/gorm"
)

type BillingAnalytics struct {
	TotalRevenue     float64        `json:"totalRevenue"`
	TotalRefunds     float64        `json:"totalRefunds"`
	NetRevenue       float64        `json:"netRevenue"`
	TotalDiscounts   float64        `json:"totalDiscounts"`
	TransactionCount int64          `json:"transactionCount"`
	StartDate        time.Time      `json:"startDate"`
	EndDate          time.Time      `json:"endDate"`
	DailyRevenue     []DailyRevenue `json:"dailyRevenue,omitempty" gorm:"-"`
}

type DailyRevenue struct {
	Date        string  `json:"date"`
	Revenue     float64 `json:"revenue"`
	Refunds     float64 `json:"refunds"`
	Discounts   float64 `json:"discounts"`
	Transaction int64   `json:"transactions" gorm:"column:transactions"`
}

type DailyLabTrend struct {
	Date           string  `json:"date"`
	Revenue        float64 `json:"revenue"`
	Collected      float64 `json:"collected"`
	Refunds        float64 `json:"refunds"`
	Discounts      float64 `json:"discounts"`
	Transactions   int64   `json:"transactions"`
	TestsOrdered   int64   `json:"testsOrdered"`
	TestsValidated int64   `json:"testsValidated"`
}

type PaymentStatusBreakdown struct {
	PaidCount      int64   `json:"paidCount"`
	PartialCount   int64   `json:"partialCount"`
	PendingCount   int64   `json:"pendingCount"`
	CancelledCount int64   `json:"cancelledCount"`
	PaidAmount     float64 `json:"paidAmount"`
	PartialAmount  float64 `json:"partialAmount"`
	PendingAmount  float64 `json:"pendingAmount"`
}

type PaymentModeStat struct {
	ModeName string  `json:"modeName"`
	Count    int64   `json:"count"`
	Amount   float64 `json:"amount"`
}

type LabOperationsSummary struct {
	TotalTests            int64   `json:"totalTests"`
	PendingTests          int64   `json:"pendingTests"`
	CompletedTests        int64   `json:"completedTests"`
	ValidatedTests        int64   `json:"validatedTests"`
	RefundedTests         int64   `json:"refundedTests"`
	CompletionRate        float64 `json:"completionRate"`
	ValidationRate        float64 `json:"validationRate"`
	AvgEntryTatHours      float64 `json:"avgEntryTatHours"`
	AvgValidationTatHours float64 `json:"avgValidationTatHours"`
}

type TopPanelStat struct {
	TestID         string  `json:"testId"`
	PanelName      string  `json:"panelName"`
	CategoryName   string  `json:"categoryName"`
	Count          int64   `json:"count"`
	ValidatedCount int64   `json:"validatedCount"`
	RefundCount    int64   `json:"refundCount"`
	TotalAmount    float64 `json:"totalAmount"`
}

type CategoryStat struct {
	CategoryName string  `json:"categoryName"`
	Count        int64   `json:"count"`
	TotalAmount  float64 `json:"totalAmount"`
}

type ReferralSourceStat struct {
	Source      string  `json:"source"`
	Count       int64   `json:"count"`
	TotalAmount float64 `json:"totalAmount"`
}

type ReferrerLeaderStat struct {
	ID          uint    `json:"id"`
	Name        string  `json:"name"`
	Subtitle    string  `json:"subtitle"`
	Count       int64   `json:"count"`
	TotalAmount float64 `json:"totalAmount"`
}

type GenderStat struct {
	Gender string `json:"gender"`
	Count  int64  `json:"count"`
}

type LaboratoryOverviewAnalytics struct {
	StartDate          time.Time              `json:"startDate"`
	EndDate            time.Time              `json:"endDate"`
	TotalRevenue       float64                `json:"totalRevenue"`
	TotalCollected     float64                `json:"totalCollected"`
	OutstandingBalance float64                `json:"outstandingBalance"`
	TotalRefunds       float64                `json:"totalRefunds"`
	TotalDiscounts     float64                `json:"totalDiscounts"`
	NetRevenue         float64                `json:"netRevenue"`
	TransactionCount   int64                  `json:"transactionCount"`
	AverageTicket      float64                `json:"averageTicket"`
	CollectionRate     float64                `json:"collectionRate"`
	UniquePatients     int64                  `json:"uniquePatients"`
	PaymentStatuses    PaymentStatusBreakdown `json:"paymentStatuses"`
	PaymentModes       []PaymentModeStat      `json:"paymentModes"`
	LabOperations      LabOperationsSummary   `json:"labOperations"`
	DailyTrends        []DailyLabTrend        `json:"dailyTrends"`
	TopPanels          []TopPanelStat         `json:"topPanels"`
	CategoryBreakdown  []CategoryStat         `json:"categoryBreakdown"`
	ReferralSources    []ReferralSourceStat   `json:"referralSources"`
	TopPractitioners   []ReferrerLeaderStat   `json:"topPractitioners"`
	TopOrganizations   []ReferrerLeaderStat   `json:"topOrganizations"`
	GenderBreakdown    []GenderStat           `json:"genderBreakdown"`
}

type CachedAnalytics struct {
	Data      *BillingAnalytics
	CachedAt  time.Time
	ExpiresAt time.Time
}

var (
	analyticsCache = make(map[string]*CachedAnalytics)
	cacheMutex     sync.RWMutex
)

type ConsistencyChecker struct {
	db       *gorm.DB
	interval time.Duration
	stopChan chan struct{}
	logger   Logger
}

func NewConsistencyChecker(db *gorm.DB, logger Logger) *ConsistencyChecker {
	return &ConsistencyChecker{
		db:       db,
		interval: 6 * time.Hour,
		stopChan: make(chan struct{}),
		logger:   logger,
	}
}

func (c *ConsistencyChecker) Start() {
	go func() {
		ticker := time.NewTicker(c.interval)
		defer ticker.Stop()

		for {
			select {
			case <-ticker.C:
				c.checkConsistency()
			case <-c.stopChan:
				return
			}
		}
	}()
}

func (c *ConsistencyChecker) Stop() {
	close(c.stopChan)
}

func normalizeAnalyticsRange(startDate, endDate time.Time) (time.Time, time.Time) {
	loc := startDate.Location()
	start := time.Date(startDate.Year(), startDate.Month(), startDate.Day(), 0, 0, 0, 0, loc)
	// Exclusive upper bound (start of next day) so SQLite string comparisons include all
	// timestamps on endDate regardless of 'T' vs space separator or fractional seconds.
	endExclusive := time.Date(endDate.Year(), endDate.Month(), endDate.Day(), 0, 0, 0, 0, loc).AddDate(0, 0, 1)
	return start, endExclusive
}

func (c *ConsistencyChecker) checkConsistency() {
	endDate := time.Now()
	startDate := endDate.AddDate(0, 0, -30)
	startDate, endDate = normalizeAnalyticsRange(startDate, endDate)

	var actualTotals []struct {
		Date         string
		Revenue      float64
		Refunds      float64
		Discounts    float64
		Transactions int64
	}

	err := c.db.Model(&Billing{}).
		Select(`
            DATE(billing_date) as date,
            COALESCE(SUM(total_payable), 0) as revenue,
            COALESCE(SUM(total_refunded), 0) as refunds,
            COALESCE(SUM(total_discount), 0) as discounts,
            COUNT(*) as transactions
        `).
		Where("billing_date >= ? AND billing_date < ?", startDate, endDate).
		Group("DATE(billing_date)").
		Order("date").
		Find(&actualTotals).Error

	if err != nil {
		if c.logger != nil {
			c.logger.Errorf("Error checking consistency: %v", err)
		}
		return
	}

	for _, total := range actualTotals {
		err := c.db.Exec(`
            INSERT INTO billing_daily_summary 
                (date, total_revenue, total_refunds, total_discounts, transaction_count)
            VALUES 
                (?, ?, ?, ?, ?)
			ON CONFLICT(date) DO UPDATE SET
				total_revenue = excluded.total_revenue,
				total_refunds = excluded.total_refunds,
				total_discounts = excluded.total_discounts,
				transaction_count = excluded.transaction_count
        `, total.Date, total.Revenue, total.Refunds, total.Discounts, total.Transactions).Error

		if err != nil && c.logger != nil {
			c.logger.Errorf("Error updating summary for date %v: %v", total.Date, err)
		}
	}

	InvalidateAnalyticsCache()
}

func GetBillingAnalytics(db *gorm.DB, startDate, endDate time.Time) (*BillingAnalytics, error) {
	start, end := normalizeAnalyticsRange(startDate, endDate)
	cacheKey := fmt.Sprintf("%s-%s", start.Format("2006-01-02"), end.Format("2006-01-02"))

	cacheMutex.RLock()
	cached, exists := analyticsCache[cacheKey]
	cacheMutex.RUnlock()

	if exists && time.Now().Before(cached.ExpiresAt) {
		return cached.Data, nil
	}

	analytics, err := computeBillingAnalytics(db, start, end)
	if err != nil {
		return nil, err
	}

	cacheMutex.Lock()
	analyticsCache[cacheKey] = &CachedAnalytics{
		Data:      analytics,
		CachedAt:  time.Now(),
		ExpiresAt: time.Now().Add(5 * time.Minute),
	}
	cacheMutex.Unlock()

	return analytics, nil
}

// InvalidateAnalyticsCache clears all cached analytics so next request gets fresh data.
func InvalidateAnalyticsCache() {
	cacheMutex.Lock()
	analyticsCache = make(map[string]*CachedAnalytics)
	cacheMutex.Unlock()
}

func GetServiceAnalytics(db *gorm.DB, startDate, endDate time.Time, limit int) (map[string]interface{}, error) {
	start, end := normalizeAnalyticsRange(startDate, endDate)
	type ServiceStats struct {
		TestID       string  `json:"testId"`
		PanelName    string  `json:"panelName"`
		Count        int64   `json:"count"`
		TotalAmount  float64 `json:"totalAmount"`
		RefundCount  int64   `json:"refundCount"`
		RefundAmount float64 `json:"refundAmount"`
	}

	var stats []ServiceStats
	err := db.Model(&Service{}).
		Joins("JOIN billings ON billings.billing_id = services.billing_id").
		Joins("LEFT JOIN test_panels ON test_panels.test_id = services.test_id").
		Where("billings.billing_date >= ? AND billings.billing_date < ?", start, end).
		Select(`
			services.test_id,
			COALESCE(NULLIF(services.panel_name, ''), test_panels.name, services.test_id) as panel_name,
			COUNT(*) as count,
			COALESCE(SUM(services.price), 0) as total_amount,
			COUNT(CASE WHEN services.refunded = true THEN 1 END) as refund_count,
			COALESCE(SUM(services.refund_amount), 0) as refund_amount
		`).
		Group("services.test_id").
		Order("count DESC").
		Limit(limit).
		Scan(&stats).Error

	if err != nil {
		return nil, err
	}

	return map[string]interface{}{
		"serviceStats": stats,
		"startDate":    start,
		"endDate":      end,
	}, nil
}

func UpdateDailyAnalytics(db *gorm.DB, date time.Time) error {
	var stats DailyRevenue

	err := db.Model(&Billing{}).
		Where("DATE(billing_date) = DATE(?)", date).
		Select(`
            COUNT(*) as transactions,
            COALESCE(SUM(total_payable), 0) as revenue,
            COALESCE(SUM(total_refunded), 0) as refunds,
            COALESCE(SUM(total_discount), 0) as discounts
        `).
		Scan(&stats).Error

	if err != nil {
		return err
	}

	return db.Exec(`
        INSERT INTO billing_daily_summary (date, total_revenue, total_refunds, total_discounts, transaction_count)
		VALUES (DATE(?), ?, ?, ?, ?)
		ON CONFLICT(date) DO UPDATE SET
			total_revenue = excluded.total_revenue,
			total_refunds = excluded.total_refunds,
			total_discounts = excluded.total_discounts,
			transaction_count = excluded.transaction_count
    `, date, stats.Revenue, stats.Refunds, stats.Discounts, stats.Transaction).Error
}

func computeBillingAnalytics(db *gorm.DB, startDate, endDate time.Time) (*BillingAnalytics, error) {
	var analytics BillingAnalytics
	analytics.StartDate = startDate
	analytics.EndDate = endDate

	var billings []Billing
	if err := db.Where("billing_date >= ? AND billing_date < ?", startDate, endDate).Order("billing_date ASC").Find(&billings).Error; err != nil {
		return nil, err
	}

	dailyMap := make(map[string]*DailyRevenue)
	for i := range billings {
		_ = billings[i].LoadTotals(db)
		b := billings[i]
		analytics.TransactionCount++
		analytics.TotalRevenue += b.TotalPayable
		analytics.TotalRefunds += b.TotalRefunded
		analytics.TotalDiscounts += b.TotalDiscount

		key := b.BillingDate.Format("2006-01-02")
		entry, exists := dailyMap[key]
		if !exists {
			entry = &DailyRevenue{Date: key}
			dailyMap[key] = entry
		}
		entry.Revenue += b.TotalPayable
		entry.Refunds += b.TotalRefunded
		entry.Discounts += b.TotalDiscount
		entry.Transaction++
	}

	keys := make([]string, 0, len(dailyMap))
	for k := range dailyMap {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	for _, k := range keys {
		analytics.DailyRevenue = append(analytics.DailyRevenue, *dailyMap[k])
	}

	analytics.NetRevenue = analytics.TotalRevenue - analytics.TotalRefunds
	return &analytics, nil
}

func roundTwo(value float64) float64 {
	return math.Round(value*100) / 100
}

func GetLaboratoryOverviewAnalytics(db *gorm.DB, startDate, endDate time.Time) (*LaboratoryOverviewAnalytics, error) {
	start, end := normalizeAnalyticsRange(startDate, endDate)
	overview := &LaboratoryOverviewAnalytics{
		StartDate:        start,
		EndDate:          end,
		PaymentModes:     []PaymentModeStat{},
		DailyTrends:      []DailyLabTrend{},
		TopPanels:        []TopPanelStat{},
		CategoryBreakdown: []CategoryStat{},
		ReferralSources:  []ReferralSourceStat{},
		TopPractitioners: []ReferrerLeaderStat{},
		TopOrganizations: []ReferrerLeaderStat{},
		GenderBreakdown:  []GenderStat{},
	}

	var billings []Billing
	if err := db.Where("billing_date >= ? AND billing_date < ?", start, end).Order("billing_date ASC").Find(&billings).Error; err != nil {
		return nil, err
	}

	dailyMap := make(map[string]*DailyLabTrend)
	ensureDay := func(dateKey string) *DailyLabTrend {
		if entry, exists := dailyMap[dateKey]; exists {
			return entry
		}
		entry := &DailyLabTrend{Date: dateKey}
		dailyMap[dateKey] = entry
		return entry
	}

	patientSet := make(map[string]struct{})
	billingIDs := make([]string, 0, len(billings))
	for i := range billings {
		_ = billings[i].LoadTotals(db)
		b := billings[i]
		billingIDs = append(billingIDs, b.BillingID)
		if strings.TrimSpace(b.PatientID) != "" {
			patientSet[b.PatientID] = struct{}{}
		}
		overview.TransactionCount++
		overview.TotalRevenue += b.TotalPayable
		overview.TotalCollected += b.TotalPaid
		overview.TotalRefunds += b.TotalRefunded
		overview.TotalDiscounts += b.TotalDiscount

		effectivePayable := b.TotalPayable - b.TotalRefunded
		if effectivePayable < 0 {
			effectivePayable = 0
		}
		outstanding := effectivePayable - b.TotalPaid
		if outstanding > 0.005 {
			overview.OutstandingBalance += outstanding
		}

		if b.Status == BillingStatusTerminated {
			overview.PaymentStatuses.CancelledCount++
		} else if b.TotalPaid >= effectivePayable-0.005 {
			overview.PaymentStatuses.PaidCount++
			overview.PaymentStatuses.PaidAmount += b.TotalPaid
		} else if b.TotalPaid > 0.005 {
			overview.PaymentStatuses.PartialCount++
			overview.PaymentStatuses.PartialAmount += b.TotalPaid
		} else {
			overview.PaymentStatuses.PendingCount++
			overview.PaymentStatuses.PendingAmount += effectivePayable
		}

		day := ensureDay(b.BillingDate.Format("2006-01-02"))
		day.Revenue += b.TotalPayable
		day.Collected += b.TotalPaid
		day.Refunds += b.TotalRefunded
		day.Discounts += b.TotalDiscount
		day.Transactions++
	}

	overview.NetRevenue = roundTwo(overview.TotalRevenue - overview.TotalRefunds)
	overview.TotalRevenue = roundTwo(overview.TotalRevenue)
	overview.TotalCollected = roundTwo(overview.TotalCollected)
	overview.OutstandingBalance = roundTwo(overview.OutstandingBalance)
	overview.TotalRefunds = roundTwo(overview.TotalRefunds)
	overview.TotalDiscounts = roundTwo(overview.TotalDiscounts)
	overview.UniquePatients = int64(len(patientSet))
	if overview.TransactionCount > 0 {
		overview.AverageTicket = roundTwo(overview.TotalRevenue / float64(overview.TransactionCount))
	}
	netPayable := overview.TotalRevenue - overview.TotalRefunds
	if netPayable > 0 {
		overview.CollectionRate = roundTwo((overview.TotalCollected / netPayable) * 100)
	}

	// Payment mode breakdown from payment_histories within range
	var paymentHistories []PaymentHistory
	if err := db.Where("created_at >= ? AND created_at < ? AND transaction_type = ?", start, end, "CREDIT").Find(&paymentHistories).Error; err == nil {
		var modes []PaymentMode
		_ = db.Find(&modes).Error
		modeNames := make(map[uint]string, len(modes))
		for _, m := range modes {
			modeNames[m.ID] = m.Name
		}
		modeAgg := make(map[string]*PaymentModeStat)
		for _, ph := range paymentHistories {
			name := modeNames[ph.PaymentModeID]
			if strings.TrimSpace(name) == "" {
				name = fmt.Sprintf("Mode #%d", ph.PaymentModeID)
			}
			stat, ok := modeAgg[name]
			if !ok {
				stat = &PaymentModeStat{ModeName: name}
				modeAgg[name] = stat
			}
			stat.Count++
			stat.Amount += ph.Amount
		}
		for _, stat := range modeAgg {
			stat.Amount = roundTwo(stat.Amount)
			overview.PaymentModes = append(overview.PaymentModes, *stat)
		}
		sort.Slice(overview.PaymentModes, func(i, j int) bool {
			return overview.PaymentModes[i].Amount > overview.PaymentModes[j].Amount
		})
	}

	// Services, panels, categories, results, TAT, and referrers
	if len(billingIDs) > 0 {
		var services []Service
		if err := db.Where("billing_id IN ?", billingIDs).Find(&services).Error; err == nil {
			serviceIDs := make([]uint, 0, len(services))
			for _, s := range services {
				serviceIDs = append(serviceIDs, s.ID)
			}

			resultByService := make(map[uint]TestResult)
			if len(serviceIDs) > 0 {
				var results []TestResult
				if err := db.Where("serviceid IN ?", serviceIDs).Find(&results).Error; err == nil {
					for _, r := range results {
						resultByService[r.ServiceID] = r
					}
				}
			}

			var panels []TestPanel
			_ = db.Find(&panels).Error
			panelByID := make(map[string]TestPanel, len(panels))
			for _, p := range panels {
				panelByID[p.TestID] = p
			}

			var categories []TestCategory
			_ = db.Find(&categories).Error
			catByID := make(map[uint]string, len(categories))
			for _, c := range categories {
				catByID[c.ID] = c.Category
			}

			var practitioners []Practitioner
			_ = db.Find(&practitioners).Error
			pracByID := make(map[uint]Practitioner, len(practitioners))
			for _, p := range practitioners {
				pracByID[p.ID] = p
			}

			var orgs []Organization
			_ = db.Find(&orgs).Error
			orgByID := make(map[uint]Organization, len(orgs))
			for _, o := range orgs {
				orgByID[o.ID] = o
			}

			panelAgg := make(map[string]*TopPanelStat)
			catAgg := make(map[string]*CategoryStat)
			refSourceAgg := make(map[string]*ReferralSourceStat)
			pracAgg := make(map[uint]*ReferrerLeaderStat)
			orgAgg := make(map[uint]*ReferrerLeaderStat)

			var entryTatSum, validTatSum float64
			var entryTatCount, validTatCount int64

			for _, s := range services {
				day := ensureDay(s.CreatedAt.Format("2006-01-02"))
				if s.Refunded {
					overview.LabOperations.RefundedTests++
				} else {
					overview.LabOperations.TotalTests++
					day.TestsOrdered++
				}

				panel := panelByID[s.TestID]
				panelName := strings.TrimSpace(s.PanelName)
				if panelName == "" {
					panelName = strings.TrimSpace(panel.Name)
				}
				if panelName == "" {
					panelName = s.TestID
				}
				catName := strings.TrimSpace(s.CategoryName)
				if catName == "" && panel.Category != 0 {
					catName = catByID[panel.Category]
				}
				if catName == "" {
					catName = "Uncategorized"
				}

				res, hasResult := resultByService[s.ID]
				status := "pending"
				if hasResult && strings.TrimSpace(res.Status) != "" {
					status = strings.ToLower(strings.TrimSpace(res.Status))
				}

				if !s.Refunded {
					switch status {
					case "validated":
						overview.LabOperations.ValidatedTests++
						valDay := day
						if res.ValidatedAt != nil && !res.ValidatedAt.IsZero() {
							valDay = ensureDay(res.ValidatedAt.Format("2006-01-02"))
						}
						valDay.TestsValidated++
					case "completed":
						overview.LabOperations.CompletedTests++
					default:
						overview.LabOperations.PendingTests++
					}

					if hasResult {
						refStart := s.Time
						if refStart.IsZero() {
							refStart = s.CreatedAt
						}
						if !refStart.IsZero() && !res.CreatedAt.IsZero() && res.CreatedAt.After(refStart) {
							entryTatSum += res.CreatedAt.Sub(refStart).Hours()
							entryTatCount++
						}
						if status == "validated" && res.ValidatedAt != nil && !refStart.IsZero() && res.ValidatedAt.After(refStart) {
							validTatSum += res.ValidatedAt.Sub(refStart).Hours()
							validTatCount++
						}
					}
				}

				pStat, ok := panelAgg[s.TestID]
				if !ok {
					pStat = &TopPanelStat{TestID: s.TestID, PanelName: panelName, CategoryName: catName}
					panelAgg[s.TestID] = pStat
				}
				pStat.Count++
				if status == "validated" && !s.Refunded {
					pStat.ValidatedCount++
				}
				if s.Refunded {
					pStat.RefundCount++
				} else {
					pStat.TotalAmount += s.Price
				}

				if !s.Refunded {
					cStat, ok := catAgg[catName]
					if !ok {
						cStat = &CategoryStat{CategoryName: catName}
						catAgg[catName] = cStat
					}
					cStat.Count++
					cStat.TotalAmount += s.Price

					sourceLabel := "Walk-in / Self"
					switch s.RefererType {
					case HealthcareProvider:
						sourceLabel = "Practitioner"
						if s.RefererID != 0 {
							prStat, ok := pracAgg[s.RefererID]
							if !ok {
								pr := pracByID[s.RefererID]
								name := strings.TrimSpace(fmt.Sprintf("%s %s %s", pr.Title, pr.FirstName, pr.LastName))
								if name == "" {
									name = fmt.Sprintf("Practitioner #%d", s.RefererID)
								}
								subtitle := ""
								if pr.OrganizationID != 0 {
									subtitle = orgByID[pr.OrganizationID].Name
								}
								prStat = &ReferrerLeaderStat{ID: s.RefererID, Name: name, Subtitle: subtitle}
								pracAgg[s.RefererID] = prStat
							}
							prStat.Count++
							prStat.TotalAmount += s.Price
						}
					case OrganizationReferer:
						sourceLabel = "Organization"
						if s.RefererID != 0 {
							oStat, ok := orgAgg[s.RefererID]
							if !ok {
								org := orgByID[s.RefererID]
								name := strings.TrimSpace(org.Name)
								if name == "" {
									name = fmt.Sprintf("Organization #%d", s.RefererID)
								}
								oStat = &ReferrerLeaderStat{ID: s.RefererID, Name: name, Subtitle: string(org.Type)}
								orgAgg[s.RefererID] = oStat
							}
							oStat.Count++
							oStat.TotalAmount += s.Price
						}
					}

					rStat, ok := refSourceAgg[sourceLabel]
					if !ok {
						rStat = &ReferralSourceStat{Source: sourceLabel}
						refSourceAgg[sourceLabel] = rStat
					}
					rStat.Count++
					rStat.TotalAmount += s.Price
				}
			}

			if overview.LabOperations.TotalTests > 0 {
				completedOrValidated := overview.LabOperations.CompletedTests + overview.LabOperations.ValidatedTests
				overview.LabOperations.CompletionRate = roundTwo(float64(completedOrValidated) / float64(overview.LabOperations.TotalTests) * 100)
				overview.LabOperations.ValidationRate = roundTwo(float64(overview.LabOperations.ValidatedTests) / float64(overview.LabOperations.TotalTests) * 100)
			}
			if entryTatCount > 0 {
				overview.LabOperations.AvgEntryTatHours = roundTwo(entryTatSum / float64(entryTatCount))
			}
			if validTatCount > 0 {
				overview.LabOperations.AvgValidationTatHours = roundTwo(validTatSum / float64(validTatCount))
			}

			for _, stat := range panelAgg {
				stat.TotalAmount = roundTwo(stat.TotalAmount)
				overview.TopPanels = append(overview.TopPanels, *stat)
			}
			sort.Slice(overview.TopPanels, func(i, j int) bool {
				if overview.TopPanels[i].Count == overview.TopPanels[j].Count {
					return overview.TopPanels[i].TotalAmount > overview.TopPanels[j].TotalAmount
				}
				return overview.TopPanels[i].Count > overview.TopPanels[j].Count
			})
			if len(overview.TopPanels) > 12 {
				overview.TopPanels = overview.TopPanels[:12]
			}

			for _, stat := range catAgg {
				stat.TotalAmount = roundTwo(stat.TotalAmount)
				overview.CategoryBreakdown = append(overview.CategoryBreakdown, *stat)
			}
			sort.Slice(overview.CategoryBreakdown, func(i, j int) bool {
				return overview.CategoryBreakdown[i].TotalAmount > overview.CategoryBreakdown[j].TotalAmount
			})

			for _, stat := range refSourceAgg {
				stat.TotalAmount = roundTwo(stat.TotalAmount)
				overview.ReferralSources = append(overview.ReferralSources, *stat)
			}
			sort.Slice(overview.ReferralSources, func(i, j int) bool {
				return overview.ReferralSources[i].Count > overview.ReferralSources[j].Count
			})

			for _, stat := range pracAgg {
				stat.TotalAmount = roundTwo(stat.TotalAmount)
				overview.TopPractitioners = append(overview.TopPractitioners, *stat)
			}
			sort.Slice(overview.TopPractitioners, func(i, j int) bool {
				return overview.TopPractitioners[i].TotalAmount > overview.TopPractitioners[j].TotalAmount
			})
			if len(overview.TopPractitioners) > 8 {
				overview.TopPractitioners = overview.TopPractitioners[:8]
			}

			for _, stat := range orgAgg {
				stat.TotalAmount = roundTwo(stat.TotalAmount)
				overview.TopOrganizations = append(overview.TopOrganizations, *stat)
			}
			sort.Slice(overview.TopOrganizations, func(i, j int) bool {
				return overview.TopOrganizations[i].TotalAmount > overview.TopOrganizations[j].TotalAmount
			})
			if len(overview.TopOrganizations) > 8 {
				overview.TopOrganizations = overview.TopOrganizations[:8]
			}
		}
	}

	// Gender breakdown of unique patients in period
	if len(patientSet) > 0 {
		pIDs := make([]string, 0, len(patientSet))
		for pid := range patientSet {
			pIDs = append(pIDs, pid)
		}
		var clients []Client
		if err := db.Where("patient_id IN ?", pIDs).Find(&clients).Error; err == nil {
			genderAgg := make(map[string]int64)
			for _, cl := range clients {
				g := strings.TrimSpace(cl.Gender)
				if g == "" {
					g = "Unspecified"
				} else {
					g = strings.ToUpper(g[:1]) + strings.ToLower(g[1:])
				}
				genderAgg[g]++
			}
			for g, c := range genderAgg {
				overview.GenderBreakdown = append(overview.GenderBreakdown, GenderStat{Gender: g, Count: c})
			}
			sort.Slice(overview.GenderBreakdown, func(i, j int) bool {
				return overview.GenderBreakdown[i].Count > overview.GenderBreakdown[j].Count
			})
		}
	}

	dayKeys := make([]string, 0, len(dailyMap))
	for k := range dailyMap {
		dayKeys = append(dayKeys, k)
	}
	sort.Strings(dayKeys)
	for _, k := range dayKeys {
		item := dailyMap[k]
		item.Revenue = roundTwo(item.Revenue)
		item.Collected = roundTwo(item.Collected)
		item.Refunds = roundTwo(item.Refunds)
		item.Discounts = roundTwo(item.Discounts)
		overview.DailyTrends = append(overview.DailyTrends, *item)
	}

	return overview, nil
}
