package models

import (
	"fmt"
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
	DailyRevenue     []DailyRevenue `json:"dailyRevenue,omitempty" gorm:"-"` // Add gorm:"-" to skip this field
}

type DailyRevenue struct {
	Date        time.Time `json:"date"`
	Revenue     float64   `json:"revenue"`
	Refunds     float64   `json:"refunds"`
	Discounts   float64   `json:"discounts"`
	Transaction int64     `json:"transactions"`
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

func (c *ConsistencyChecker) checkConsistency() {
	endDate := time.Now()
	startDate := endDate.AddDate(0, 0, -30)

	var actualTotals []struct {
		Date         time.Time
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
		Where("billing_date BETWEEN ? AND ?", startDate, endDate).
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
            ON DUPLICATE KEY UPDATE
                total_revenue = VALUES(total_revenue),
                total_refunds = VALUES(total_refunds),
                total_discounts = VALUES(total_discounts),
                transaction_count = VALUES(transaction_count)
        `, total.Date, total.Revenue, total.Refunds, total.Discounts, total.Transactions).Error

		if err != nil && c.logger != nil {
			c.logger.Errorf("Error updating summary for date %v: %v", total.Date, err)
		}
	}

	cacheMutex.Lock()
	analyticsCache = make(map[string]*CachedAnalytics)
	cacheMutex.Unlock()
}

func GetBillingAnalytics(db *gorm.DB, startDate, endDate time.Time) (*BillingAnalytics, error) {
	cacheKey := fmt.Sprintf("%s-%s", startDate.Format("2006-01-02"), endDate.Format("2006-01-02"))

	cacheMutex.RLock()
	cached, exists := analyticsCache[cacheKey]
	cacheMutex.RUnlock()

	if exists && time.Now().Before(cached.ExpiresAt) {
		return cached.Data, nil
	}

	analytics, err := computeBillingAnalytics(db, startDate, endDate)
	if err != nil {
		return nil, err
	}

	cacheMutex.Lock()
	analyticsCache[cacheKey] = &CachedAnalytics{
		Data:      analytics,
		CachedAt:  time.Now(),
		ExpiresAt: time.Now().Add(15 * time.Minute),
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
	type ServiceStats struct {
		TestID       string  `json:"testId"`
		Count        int64   `json:"count"`
		TotalAmount  float64 `json:"totalAmount"`
		RefundCount  int64   `json:"refundCount"`
		RefundAmount float64 `json:"refundAmount"`
	}

	var stats []ServiceStats
	err := db.Model(&Service{}).
		Joins("JOIN billings ON billings.billing_id = services.billing_id").
		Where("billings.billing_date BETWEEN ? AND ?", startDate, endDate).
		Select(`
			services.test_id,
			COUNT(*) as count,
			COALESCE(SUM(services.price), 0) as total_amount,
			COUNT(CASE WHEN services.refunded = true THEN 1 END) as refund_count,
			COALESCE(SUM(services.refund_amount), 0) as refund_amount
		`).
		Group("services.test_id").
		Limit(limit).
		Scan(&stats).Error

	if err != nil {
		return nil, err
	}

	return map[string]interface{}{
		"serviceStats": stats,
		"startDate":    startDate,
		"endDate":      endDate,
	}, nil
}

func UpdateDailyAnalytics(db *gorm.DB, date time.Time) error {
	var stats DailyRevenue

	err := db.Model(&Billing{}).
		Where("DATE(billing_date) = ?", date).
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
        VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            total_revenue = VALUES(total_revenue),
            total_refunds = VALUES(total_refunds),
            total_discounts = VALUES(total_discounts),
            transaction_count = VALUES(transaction_count)
    `, date, stats.Revenue, stats.Refunds, stats.Discounts, stats.Transaction).Error
}

func computeBillingAnalytics(db *gorm.DB, startDate, endDate time.Time) (*BillingAnalytics, error) {
	var analytics BillingAnalytics
	analytics.StartDate = startDate
	analytics.EndDate = endDate

	var summaries []BillingDailySummary
	err := db.Where("date BETWEEN ? AND ?", startDate, endDate).
		Order("date").
		Find(&summaries).Error

	if err != nil {
		return nil, err
	}

	if len(summaries) > 0 {
		for _, summary := range summaries {
			analytics.TotalRevenue += summary.TotalRevenue
			analytics.TotalRefunds += summary.TotalRefunds
			analytics.TotalDiscounts += summary.TotalDiscounts
			analytics.TransactionCount += int64(summary.TransactionCount)

			dailyRev := DailyRevenue{
				Date:        summary.Date,
				Revenue:     summary.TotalRevenue,
				Refunds:     summary.TotalRefunds,
				Discounts:   summary.TotalDiscounts,
				Transaction: int64(summary.TransactionCount),
			}
			analytics.DailyRevenue = append(analytics.DailyRevenue, dailyRev)
		}
	} else {
		result := db.Model(&Billing{}).
			Where("billing_date BETWEEN ? AND ?", startDate, endDate).
			Select(`
                COUNT(*) as transaction_count,
                COALESCE(SUM(total_payable), 0) as total_revenue,
                COALESCE(SUM(total_refunded), 0) as total_refunds,
                COALESCE(SUM(total_discount), 0) as total_discounts
            `).
			Scan(&analytics)

		if result.Error != nil {
			return nil, result.Error
		}

		var dailyStats []DailyRevenue
		err := db.Model(&Billing{}).
			Where("billing_date BETWEEN ? AND ?", startDate, endDate).
			Select(`
                DATE(billing_date) as date,
                COUNT(*) as transactions,
                COALESCE(SUM(total_payable), 0) as revenue,
                COALESCE(SUM(total_refunded), 0) as refunds,
                COALESCE(SUM(total_discount), 0) as discounts
            `).
			Group("DATE(billing_date)").
			Order("date").
			Scan(&dailyStats).Error

		if err != nil {
			return nil, err
		}

		analytics.DailyRevenue = dailyStats
	}

	analytics.NetRevenue = analytics.TotalRevenue - analytics.TotalRefunds
	return &analytics, nil
}
