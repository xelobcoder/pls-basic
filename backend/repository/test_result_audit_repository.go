package repository

import (
	"gorm.io/gorm"
	"primebasic/models"
)

type TestResultAuditRepository struct {
	db *gorm.DB
}

func NewTestResultAuditRepository(db *gorm.DB) *TestResultAuditRepository {
	return &TestResultAuditRepository{db: db}
}

func (r *TestResultAuditRepository) GetByTestResultID(testResultID uint) ([]models.TestResultAudit, error) {
	var audits []models.TestResultAudit
	err := r.db.Where("test_result_id = ?", testResultID).Order("changed_at DESC").Find(&audits).Error
	return audits, err
}

func (r *TestResultAuditRepository) GetByChangedBy(changedBy uint) ([]models.TestResultAudit, error) {
	var audits []models.TestResultAudit
	err := r.db.Where("changed_by = ?", changedBy).Order("changed_at DESC").Find(&audits).Error
	return audits, err
}

func (r *TestResultAuditRepository) GetByDateRange(startDate, endDate string) ([]models.TestResultAudit, error) {
	var audits []models.TestResultAudit
	err := r.db.Where("changed_at BETWEEN ? AND ?", startDate, endDate).
		Order("changed_at DESC").
		Find(&audits).Error
	return audits, err
}

func (r *TestResultAuditRepository) GetByAction(action string) ([]models.TestResultAudit, error) {
	var audits []models.TestResultAudit
	err := r.db.Where("action = ?", action).Order("changed_at DESC").Find(&audits).Error
	return audits, err
}

func (r *TestResultAuditRepository) List(page, pageSize int) ([]models.TestResultAudit, int64, error) {
	var audits []models.TestResultAudit
	var total int64

	if err := r.db.Model(&models.TestResultAudit{}).Count(&total).Error; err != nil {
		return nil, 0, err
	}

	offset := (page - 1) * pageSize
	err := r.db.Order("changed_at DESC").
		Offset(offset).
		Limit(pageSize).
		Find(&audits).Error

	return audits, total, err
}