package repository

import (
	"fmt"
	"primebasic/models"

	"gorm.io/gorm"
)

type TestPanelRepository struct {
	db *gorm.DB
}

type TestPanelBulkPriceUpdate struct {
	TestID         string
	Price          float64
	CorporatePrice float64
	NhisPrice      float64
	PhisPrice      float64
	StaffPrice     float64
	InsurancePrice float64
	PartnerPrice   float64
}

func NewTestPanelRepository(db *gorm.DB) *TestPanelRepository {
	return &TestPanelRepository{db: db}
}

func (r *TestPanelRepository) DB() *gorm.DB {
	return r.db
}

func (r *TestPanelRepository) GetByID(id string) (*models.TestPanel, error) {
	var panel models.TestPanel
	if err := r.db.Where("test_id = ?", id).First(&panel).Error; err != nil {
		return nil, err
	}
	return &panel, nil
}

func (r *TestPanelRepository) Create(panel *models.TestPanel) error {
	var lastPanel models.TestPanel
	if err := r.db.Order("prim_key desc").First(&lastPanel).Error; err != nil && err != gorm.ErrRecordNotFound {
		return err
	}
	panel.TestID = models.GenerateTestID(lastPanel.PrimKey)
	return r.db.Create(panel).Error
}

func (r *TestPanelRepository) GetByTestID(testID string) (*models.TestPanel, error) {
	var panel models.TestPanel
	err := r.db.Where("test_id = ?", testID).First(&panel).Error
	return &panel, err
}

func (r *TestPanelRepository) GetPanelsWithRules() ([]models.TestPanel, error) {
	var panels []models.TestPanel
	err := r.db.Find(&panels).Error
	if err != nil {
		return nil, err
	}

	var rules []models.TestCreationRule
	err = r.db.Find(&rules).Error
	if err != nil {
		return nil, err
	}

	return panels, nil
}

func (r *TestPanelRepository) Update(panel *models.TestPanel) error {
	return r.db.Save(panel).Error
}

func (r *TestPanelRepository) Delete(id uint) error {
	return r.db.Delete(&models.TestPanel{}, id).Error
}

func (r *TestPanelRepository) DeleteByTestID(testID string) error {
	tx := r.db.Begin()

	if err := tx.Where("testid = ?", testID).Delete(&models.TestCreationRule{}).Error; err != nil {
		tx.Rollback()
		return err
	}

	if err := tx.Where("test_id = ?", testID).Delete(&models.TestPanel{}).Error; err != nil {
		tx.Rollback()
		return err
	}

	return tx.Commit().Error
}

func (r *TestPanelRepository) List() ([]models.TestPanel, error) {
	var panels []models.TestPanel
	err := r.db.Find(&panels).Error
	return panels, err
}

func (r *TestPanelRepository) GetAllRules() ([]models.TestCreationRule, error) {
	var rules []models.TestCreationRule
	err := r.db.Find(&rules).Error
	return rules, err
}

func (r *TestPanelRepository) BulkUpdatePrices(updates []TestPanelBulkPriceUpdate) error {
	tx := r.db.Begin()

	uniqueIDs := make([]string, 0, len(updates))
	seen := make(map[string]struct{}, len(updates))
	for _, item := range updates {
		if _, ok := seen[item.TestID]; ok {
			continue
		}
		seen[item.TestID] = struct{}{}
		uniqueIDs = append(uniqueIDs, item.TestID)
	}

	var existingIDs []string
	if err := tx.Model(&models.TestPanel{}).
		Where("test_id IN ?", uniqueIDs).
		Pluck("test_id", &existingIDs).Error; err != nil {
		tx.Rollback()
		return err
	}

	existingSet := make(map[string]struct{}, len(existingIDs))
	for _, id := range existingIDs {
		existingSet[id] = struct{}{}
	}

	for _, id := range uniqueIDs {
		if _, ok := existingSet[id]; !ok {
			tx.Rollback()
			return fmt.Errorf("test panel not found: %s", id)
		}
	}

	for _, item := range updates {
		result := tx.Model(&models.TestPanel{}).
			Where("test_id = ?", item.TestID).
			Updates(map[string]interface{}{
				"price":           item.Price,
				"corporate_price": item.CorporatePrice,
				"nhis_price":      item.NhisPrice,
				"phis_price":      item.PhisPrice,
				"staff_price":     item.StaffPrice,
				"insurance_price": item.InsurancePrice,
				"partner_price":   item.PartnerPrice,
			})

		if result.Error != nil {
			tx.Rollback()
			return result.Error
		}
	}

	return tx.Commit().Error
}

func (r *TestPanelRepository) GetDrugsByTestID(testID string) ([]models.Drug, error) {
	var drugs []models.Drug
	err := r.db.Table("drugs").
		Select("drugs.*").
		Joins("INNER JOIN test_panel_drugs ON test_panel_drugs.drug_id = drugs.drug_id").
		Where("test_panel_drugs.test_id = ?", testID).
		Order("drugs.name ASC").
		Find(&drugs).Error

	return drugs, err
}

func (r *TestPanelRepository) SetDrugsByTestID(testID string, drugIDs []string) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		var panel models.TestPanel
		if err := tx.Where("test_id = ?", testID).First(&panel).Error; err != nil {
			return err
		}

		if !panel.HasDrugs {
			return fmt.Errorf("test panel does not support drugs: %s", testID)
		}

		if err := tx.Where("test_id = ?", testID).Delete(&models.TestPanelDrug{}).Error; err != nil {
			return err
		}

		if len(drugIDs) == 0 {
			return nil
		}

		var foundDrugIDs []string
		if err := tx.Model(&models.Drug{}).Where("drug_id IN ?", drugIDs).Pluck("drug_id", &foundDrugIDs).Error; err != nil {
			return err
		}

		foundSet := make(map[string]struct{}, len(foundDrugIDs))
		for _, id := range foundDrugIDs {
			foundSet[id] = struct{}{}
		}

		for _, id := range drugIDs {
			if _, ok := foundSet[id]; !ok {
				return fmt.Errorf("drug not found: %s", id)
			}
		}

		links := make([]models.TestPanelDrug, 0, len(drugIDs))
		for _, drugID := range drugIDs {
			links = append(links, models.TestPanelDrug{
				TestID: testID,
				DrugID: drugID,
			})
		}

		return tx.Create(&links).Error
	})
}
