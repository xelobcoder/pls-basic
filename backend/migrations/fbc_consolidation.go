package migrations

import (
	"log"
	"primebasic/models"

	"gorm.io/gorm"
)

// MigrateConsolidateFBC removes the three separate FBC test panels
// (Adult Male, Adult Female, Children) and replaces them with a single
// "Full Blood Count" panel whose parameters carry demographic-specific
// reference ranges (male / female / children) via the new limit columns.
//
// The migration is idempotent: it only runs when any of the old panels
// still exist and the unified panel does not yet exist.
func MigrateConsolidateFBC(db *gorm.DB) error {
	oldNames := []string{
		"Full Blood Count Adult Male",
		"Full Blood Count Adult Female",
		"Full Blood Count(Children)",
	}

	// Check if any old panels still exist
	var count int64
	db.Model(&models.TestPanel{}).Where("name IN ?", oldNames).Count(&count)
	if count == 0 {
		// Nothing to do
		return nil
	}

	// Check if unified panel already exists
	var existing models.TestPanel
	if err := db.Where("name = ?", "Full Blood Count").First(&existing).Error; err == nil {
		// Unified panel already there — just clean up old ones
		return deleteOldFBCPanels(db, oldNames)
	}

	log.Println("[migration] Consolidating Full Blood Count test panels...")

	// Delete old panels and their rules
	if err := deleteOldFBCPanels(db, oldNames); err != nil {
		return err
	}

	// Create new unified test panel
	var lastPanel models.TestPanel
	db.Order("prim_key DESC").First(&lastPanel)
	panel := models.TestPanel{
		TestID:         models.GenerateTestID(lastPanel.PrimKey),
		Name:           "Full Blood Count",
		Category:       1,
		Price:          0,
		CorporatePrice: 0,
		NhisPrice:      0,
		PhisPrice:      0,
		StaffPrice:     0,
		InsurancePrice: 0,
		PartnerPrice:   0,
	}
	if err := db.Create(&panel).Error; err != nil {
		return err
	}

	testID := panel.TestID

	rules := []models.TestCreationRule{
		{
			Name: "White Blood Cells (WBC)", HasUnits: true, Units: "x10^9/L", Plan: models.Limits, Ordering: 1,
			UpperLimit: "11.0", LowerLimit: "4.0",
			UpperLimitMale: "11.0", LowerLimitMale: "4.0",
			UpperLimitFemale: "11.0", LowerLimitFemale: "4.0",
			UpperLimitChildren: "15.0", LowerLimitChildren: "5.0",
		},
		{
			Name: "Red Blood Cells (RBC)", HasUnits: true, Units: "x10^12/L", Plan: models.Limits, Ordering: 2,
			UpperLimit: "6.1", LowerLimit: "4.7",
			UpperLimitMale: "6.1", LowerLimitMale: "4.7",
			UpperLimitFemale: "5.4", LowerLimitFemale: "4.2",
			UpperLimitChildren: "5.5", LowerLimitChildren: "4.0",
		},
		{
			Name: "Hemoglobin (Hb)", HasUnits: true, Units: "g/dL", Plan: models.Limits, Ordering: 3,
			UpperLimit: "17.5", LowerLimit: "13.5",
			UpperLimitMale: "17.5", LowerLimitMale: "13.5",
			UpperLimitFemale: "15.5", LowerLimitFemale: "12.0",
			UpperLimitChildren: "16.0", LowerLimitChildren: "11.0",
		},
		{
			Name: "Hematocrit (Hct)", HasUnits: true, Units: "%", Plan: models.Limits, Ordering: 4,
			UpperLimit: "50.0", LowerLimit: "38.8",
			UpperLimitMale: "50.0", LowerLimitMale: "38.8",
			UpperLimitFemale: "46.0", LowerLimitFemale: "36.0",
			UpperLimitChildren: "45.0", LowerLimitChildren: "33.0",
		},
		{
			Name: "Mean Corpuscular Volume (MCV)", HasUnits: true, Units: "fL", Plan: models.Limits, Ordering: 5,
			UpperLimit: "100", LowerLimit: "80",
			UpperLimitMale: "100", LowerLimitMale: "80",
			UpperLimitFemale: "100", LowerLimitFemale: "80",
			UpperLimitChildren: "90", LowerLimitChildren: "70",
		},
		{
			Name: "Mean Corpuscular Hemoglobin (MCH)", HasUnits: true, Units: "pg", Plan: models.Limits, Ordering: 6,
			UpperLimit: "34", LowerLimit: "27",
			UpperLimitMale: "34", LowerLimitMale: "27",
			UpperLimitFemale: "32", LowerLimitFemale: "27",
			UpperLimitChildren: "31", LowerLimitChildren: "23",
		},
		{
			Name: "Mean Corpuscular Hemoglobin Concentration (MCHC)", HasUnits: true, Units: "g/dL", Plan: models.Limits, Ordering: 7,
			UpperLimit: "36", LowerLimit: "31",
			UpperLimitMale: "36", LowerLimitMale: "31",
			UpperLimitFemale: "36", LowerLimitFemale: "32",
			UpperLimitChildren: "36", LowerLimitChildren: "30",
		},
		{
			Name: "Red Cell Distribution Width (RDW)", HasUnits: true, Units: "%", Plan: models.Limits, Ordering: 8,
			UpperLimit: "15.0", LowerLimit: "11.5",
			UpperLimitMale: "15.0", LowerLimitMale: "11.5",
			UpperLimitFemale: "15.0", LowerLimitFemale: "11.5",
			UpperLimitChildren: "14.5", LowerLimitChildren: "11.5",
		},
		{
			Name: "Platelet Count", HasUnits: true, Units: "x10^9/L", Plan: models.Limits, Ordering: 9,
			UpperLimit: "450", LowerLimit: "150",
			UpperLimitMale: "450", LowerLimitMale: "150",
			UpperLimitFemale: "450", LowerLimitFemale: "150",
			UpperLimitChildren: "450", LowerLimitChildren: "150",
		},
		{
			Name: "Mean Platelet Volume (MPV)", HasUnits: true, Units: "fL", Plan: models.Limits, Ordering: 10,
			UpperLimit: "12.0", LowerLimit: "7.5",
			UpperLimitMale: "12.0", LowerLimitMale: "7.5",
			UpperLimitFemale: "12.0", LowerLimitFemale: "7.5",
			UpperLimitChildren: "12.0", LowerLimitChildren: "7.5",
		},
		{
			Name: "Neutrophils (%)", HasUnits: true, Units: "%", Plan: models.Limits, Ordering: 11,
			UpperLimit: "70", LowerLimit: "40",
			UpperLimitMale: "70", LowerLimitMale: "40",
			UpperLimitFemale: "70", LowerLimitFemale: "40",
			UpperLimitChildren: "60", LowerLimitChildren: "30",
		},
		{
			Name: "Lymphocytes (%)", HasUnits: true, Units: "%", Plan: models.Limits, Ordering: 12,
			UpperLimit: "45", LowerLimit: "20",
			UpperLimitMale: "45", LowerLimitMale: "20",
			UpperLimitFemale: "45", LowerLimitFemale: "20",
			UpperLimitChildren: "60", LowerLimitChildren: "30",
		},
		{
			Name: "Monocytes (%)", HasUnits: true, Units: "%", Plan: models.Limits, Ordering: 13,
			UpperLimit: "10", LowerLimit: "2",
			UpperLimitMale: "10", LowerLimitMale: "2",
			UpperLimitFemale: "10", LowerLimitFemale: "2",
			UpperLimitChildren: "10", LowerLimitChildren: "2",
		},
		{
			Name: "Eosinophils (%)", HasUnits: true, Units: "%", Plan: models.Limits, Ordering: 14,
			UpperLimit: "6", LowerLimit: "1",
			UpperLimitMale: "6", LowerLimitMale: "1",
			UpperLimitFemale: "6", LowerLimitFemale: "1",
			UpperLimitChildren: "4", LowerLimitChildren: "1",
		},
		{
			Name: "Basophils (%)", HasUnits: true, Units: "%", Plan: models.Limits, Ordering: 15,
			UpperLimit: "1", LowerLimit: "0",
			UpperLimitMale: "1", LowerLimitMale: "0",
			UpperLimitFemale: "1", LowerLimitFemale: "0",
			UpperLimitChildren: "1", LowerLimitChildren: "0",
		},
		{
			Name: "Neutrophils (Absolute)", HasUnits: true, Units: "x10^9/L", Plan: models.Limits, Ordering: 16,
			UpperLimit: "7.5", LowerLimit: "1.8",
			UpperLimitMale: "7.5", LowerLimitMale: "1.8",
			UpperLimitFemale: "7.5", LowerLimitFemale: "1.8",
			UpperLimitChildren: "8.0", LowerLimitChildren: "1.5",
		},
		{
			Name: "Lymphocytes (Absolute)", HasUnits: true, Units: "x10^9/L", Plan: models.Limits, Ordering: 17,
			UpperLimit: "4.5", LowerLimit: "1.0",
			UpperLimitMale: "4.5", LowerLimitMale: "1.0",
			UpperLimitFemale: "4.5", LowerLimitFemale: "1.0",
			UpperLimitChildren: "8.0", LowerLimitChildren: "2.0",
		},
		{
			Name: "Monocytes (Absolute)", HasUnits: true, Units: "x10^9/L", Plan: models.Limits, Ordering: 18,
			UpperLimit: "0.8", LowerLimit: "0.2",
			UpperLimitMale: "0.8", LowerLimitMale: "0.2",
			UpperLimitFemale: "0.8", LowerLimitFemale: "0.2",
			UpperLimitChildren: "1.0", LowerLimitChildren: "0.2",
		},
		{
			Name: "Eosinophils (Absolute)", HasUnits: true, Units: "x10^9/L", Plan: models.Limits, Ordering: 19,
			UpperLimit: "0.5", LowerLimit: "0.0",
			UpperLimitMale: "0.5", LowerLimitMale: "0.0",
			UpperLimitFemale: "0.5", LowerLimitFemale: "0.0",
			UpperLimitChildren: "0.5", LowerLimitChildren: "0.1",
		},
		{
			Name: "Basophils (Absolute)", HasUnits: true, Units: "x10^9/L", Plan: models.Limits, Ordering: 20,
			UpperLimit: "0.2", LowerLimit: "0.0",
			UpperLimitMale: "0.2", LowerLimitMale: "0.0",
			UpperLimitFemale: "0.2", LowerLimitFemale: "0.0",
			UpperLimitChildren: "0.2", LowerLimitChildren: "0.0",
		},
		{
			Name: "Nucleated Red Blood Cells (NRBC)", HasUnits: true, Units: "/100 WBC", Plan: models.Limits, Ordering: 21,
			UpperLimit: "0.0", LowerLimit: "0.0",
			UpperLimitMale: "0.0", LowerLimitMale: "0.0",
			UpperLimitFemale: "0.0", LowerLimitFemale: "0.0",
			UpperLimitChildren: "0.0", LowerLimitChildren: "0.0",
		},
		{
			Name: "Immature Granulocytes (%)", HasUnits: true, Units: "%", Plan: models.Limits, Ordering: 22,
			UpperLimit: "0.4", LowerLimit: "0.0",
			UpperLimitMale: "0.4", LowerLimitMale: "0.0",
			UpperLimitFemale: "0.4", LowerLimitFemale: "0.0",
			UpperLimitChildren: "0.4", LowerLimitChildren: "0.0",
		},
		{
			Name: "Immature Granulocytes (Absolute)", HasUnits: true, Units: "x10^9/L", Plan: models.Limits, Ordering: 23,
			UpperLimit: "0.3", LowerLimit: "0.0",
			UpperLimitMale: "0.3", LowerLimitMale: "0.0",
			UpperLimitFemale: "0.3", LowerLimitFemale: "0.0",
			UpperLimitChildren: "0.3", LowerLimitChildren: "0.0",
		},
	}

	for i := range rules {
		rules[i].TestID = testID
		if err := db.Create(&rules[i]).Error; err != nil {
			return err
		}
	}

	log.Printf("[migration] Full Blood Count consolidated (testId=%s, %d rules)\n", testID, len(rules))
	return nil
}

func deleteOldFBCPanels(db *gorm.DB, names []string) error {
	var panels []models.TestPanel
	if err := db.Where("name IN ?", names).Find(&panels).Error; err != nil {
		return err
	}
	for _, p := range panels {
		if err := db.Where("testid = ?", p.TestID).Delete(&models.TestCreationRule{}).Error; err != nil {
			return err
		}
		if err := db.Delete(&p).Error; err != nil {
			return err
		}
		log.Printf("[migration] Deleted old FBC panel: %s (testId=%s)\n", p.Name, p.TestID)
	}
	return nil
}
