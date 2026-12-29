package repository

import (
	"errors"
	"primebasic/models"
	"time"

	"gorm.io/gorm"
)

var ErrResultConflict = errors.New("result changed since it was opened; reload and review the current result before saving")

type TestResultRepository struct {
	db *gorm.DB
}

func NewTestResultRepository(db *gorm.DB) *TestResultRepository {
	return &TestResultRepository{db: db}
}

func (r *TestResultRepository) Create(result *models.TestResult) error {
	return r.db.Create(result).Error
}

func (r *TestResultRepository) Upsert(result *models.TestResult) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		var existing models.TestResult
		err := tx.Where("serviceid = ?", result.ServiceID).First(&existing).Error
		if err == nil {
			return ErrResultConflict
		} else if err == gorm.ErrRecordNotFound {
			// Create new record
			return tx.Create(result).Error
		}
		return err
	})
}

func (r *TestResultRepository) GetByID(id uint) (*models.TestResult, error) {
	var result models.TestResult
	err := r.db.Preload("Comments").First(&result, id).Error
	return &result, err
}

func (r *TestResultRepository) GetByTestID(testID string) ([]models.TestResult, error) {
	var results []models.TestResult
	err := r.db.Preload("Comments").Where("testid = ?", testID).Find(&results).Error
	return results, err
}

func (r *TestResultRepository) GetByPatientID(patientID uint) ([]models.TestResult, error) {
	var results []models.TestResult
	err := r.db.Preload("Comments").Where("patientid = ?", patientID).Find(&results).Error
	return results, err
}

func (r *TestResultRepository) GetByDateRange(startDate, endDate time.Time) ([]models.TestResult, error) {
	var results []models.TestResult
	err := r.db.Preload("Comments").
		Where("year BETWEEN ? AND ?", startDate.Year(), endDate.Year()).
		Where("(year = ? AND month >= ?) OR year > ?", startDate.Year(), startDate.Month(), startDate.Year()).
		Where("(year = ? AND month <= ?) OR year < ?", endDate.Year(), endDate.Month(), endDate.Year()).
		Find(&results).Error
	return results, err
}

func (r *TestResultRepository) GetByPatientIDAndYear(patientID uint, year int) ([]models.TestResult, error) {
	var results []models.TestResult
	err := r.db.Preload("Comments").
		Where("patientid = ? AND year = ?", patientID, year).
		Order("month DESC, day DESC").
		Find(&results).Error
	return results, err
}

func (r *TestResultRepository) GetByAscensionID(ascensionID uint) (*models.TestResult, error) {
	var result models.TestResult
	err := r.db.Preload("Comments").
		Where("ascensionid = ?", ascensionID).
		First(&result).Error
	return &result, err
}

func (r *TestResultRepository) GetPendingResults() ([]models.TestResult, error) {
	var results []models.TestResult
	err := r.db.Preload("Comments").
		Where("status = ?", "pending").
		Order("year DESC, month DESC, day DESC").
		Find(&results).Error
	return results, err
}

func (r *TestResultRepository) GetValidatedResults() ([]models.TestResult, error) {
	var results []models.TestResult
	err := r.db.Preload("Comments").
		Where("status = ?", "validated").
		Order("year DESC, month DESC, day DESC").
		Find(&results).Error
	return results, err
}

func (r *TestResultRepository) List(page, pageSize int) ([]models.TestResult, int64, error) {
	var results []models.TestResult
	var total int64

	query := r.db.Model(&models.TestResult{})
	query.Count(&total)

	err := query.Preload("Comments").
		Order("year DESC, month DESC, day DESC").
		Offset((page - 1) * pageSize).
		Limit(pageSize).
		Find(&results).Error

	return results, total, err
}

func timestampsMatch(a, b time.Time) bool {
	if a.IsZero() || b.IsZero() {
		return false
	}
	return a.UTC().Truncate(time.Millisecond).Equal(b.UTC().Truncate(time.Millisecond))
}

func (r *TestResultRepository) Update(result *models.TestResult) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		var existing models.TestResult
		if err := tx.First(&existing, result.ID).Error; err != nil {
			return err
		}

		if !timestampsMatch(result.UpdatedAt, existing.UpdatedAt) {
			return ErrResultConflict
		}
		result.CreatedAt = existing.CreatedAt
		result.UpdatedAt = time.Now().UTC()
		result.ValidatedAt = nil
		result.ValidatedBy = nil
		update := tx.Model(&models.TestResult{}).Where("id = ?", existing.ID).Updates(map[string]interface{}{
			"results": result.Results, "status": "completed", "resultentryby": result.ResultEntryBy,
			"test_creation_rule_ids": result.TestCreationRuleIDs, "validatedby": nil, "validatedat": nil, "updated_at": result.UpdatedAt,
		})
		if update.Error != nil {
			return update.Error
		}
		if update.RowsAffected != 1 {
			return ErrResultConflict
		}

		auditEntry := models.TestResultAudit{
			ResultEntryId: existing.ID,
			ServiceID:     existing.ServiceID,
			Action:        "UPDATE",
			OldData:       existing.Results,
			NewData:       result.Results,
			ChangedBy:     result.ResultEntryBy,
			ChangedAt:     time.Now(),
		}

		return tx.Create(&auditEntry).Error
	})
}

func (r *TestResultRepository) UpdateStatus(serviceID uint, status string) error {
	if status != "pending" && status != "completed" {
		return errors.New("use the authorized validation action to validate a result")
	}
	return r.db.Model(&models.TestResult{}).Where("serviceid = ?", serviceID).Update("status", status).Error
}

func (r *TestResultRepository) Validate(id uint, validatedBy uint, expected time.Time) error {
	if expected.IsZero() {
		return ErrResultConflict
	}
	return r.db.Transaction(func(tx *gorm.DB) error {
		var existing models.TestResult
		if err := tx.Where("serviceid = ?", id).First(&existing).Error; err != nil {
			return ErrResultConflict
		}
		if existing.Status != "completed" || !timestampsMatch(expected, existing.UpdatedAt) {
			return ErrResultConflict
		}
		now := time.Now().UTC()
		update := tx.Model(&models.TestResult{}).Where("id = ? AND status = ?", existing.ID, "completed").Updates(map[string]interface{}{
			"validatedby": validatedBy,
			"validatedat": now,
			"status":      "validated",
			"updated_at":  now,
		})
		if update.Error != nil {
			return update.Error
		}
		if update.RowsAffected != 1 {
			return ErrResultConflict
		}
		return nil
	})
}

func (r *TestResultRepository) Delete(id uint) error {
	return r.db.Delete(&models.TestResult{}, id).Error
}

func (r *TestResultRepository) GetTestIDFromService(serviceID string) (string, error) {
	var service models.Service
	if err := r.db.Where("id = ?", serviceID).First(&service).Error; err != nil {
		return "", err
	}
	return service.TestID, nil
}

func (r *TestResultRepository) GetTestCreationRules(testID string) (interface{}, error) {
	var rules []models.TestCreationRule
	if err := r.db.Where("testid = ?", testID).Order("ordering ASC, id ASC").Find(&rules).Error; err != nil {
		return nil, err
	}
	return rules, nil
}

func (r *TestResultRepository) GetTestCreationRulesByIDs(ids []uint) (interface{}, error) {
	var rules []models.TestCreationRule
	if err := r.db.Where("id IN ?", ids).Find(&rules).Error; err != nil {
		return nil, err
	}
	return rules, nil
}

func (r *TestResultRepository) GetByServiceID(serviceID uint) (*models.TestResult, error) {
	var result models.TestResult
	if err := r.db.Preload("Comments").Where("serviceid = ?", serviceID).First(&result).Error; err != nil {
		return nil, err
	}
	return &result, nil
}

func (r *TestResultRepository) ListComments(serviceID uint) ([]models.TestResultComment, error) {
	var result models.TestResult
	if err := r.db.Select("id").Where("serviceid = ?", serviceID).First(&result).Error; err != nil {
		return nil, err
	}
	var comments []models.TestResultComment
	err := r.db.Where("testresultid = ?", result.ID).Order("commentedat ASC, id ASC").Find(&comments).Error
	return comments, err
}

func (r *TestResultRepository) AddComment(serviceID, employeeID uint, comment string) (*models.TestResultComment, error) {
	var result models.TestResult
	if err := r.db.Where("serviceid = ?", serviceID).First(&result).Error; err != nil {
		return nil, err
	}
	entry := models.TestResultComment{
		TestResultID: result.ID,
		Comment:      comment,
		CommentedBy:  employeeID,
	}
	if err := r.db.Create(&entry).Error; err != nil {
		return nil, err
	}
	return &entry, nil
}

func (r *TestResultRepository) DeleteComment(serviceID, commentID uint) error {
	var result models.TestResult
	if err := r.db.Where("serviceid = ?", serviceID).First(&result).Error; err != nil {
		return err
	}
	deletion := r.db.Where("id = ? AND testresultid = ?", commentID, result.ID).Delete(&models.TestResultComment{})
	if deletion.Error != nil {
		return deletion.Error
	}
	if deletion.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}
	return nil
}

// GetStatusByBillingID returns lightweight status records for all test results
// whose service belongs to the given billingId.
func (r *TestResultRepository) GetStatusByBillingID(billingID string) ([]map[string]interface{}, error) {
	type Row struct {
		ServiceID uint   `gorm:"column:serviceid"`
		Status    string `gorm:"column:status"`
	}
	var rows []Row
	err := r.db.Model(&models.TestResult{}).
		Joins("JOIN services ON services.id = test_results.serviceid").
		Where("services.billing_id = ?", billingID).
		Select("test_results.serviceid, test_results.status").
		Scan(&rows).Error
	if err != nil {
		return nil, err
	}
	result := make([]map[string]interface{}, len(rows))
	for i, row := range rows {
		result[i] = map[string]interface{}{
			"serviceId": row.ServiceID,
			"status":    row.Status,
		}
	}
	return result, nil
}
