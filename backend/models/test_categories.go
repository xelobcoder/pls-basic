package models

type TestCategory struct {
	ID          uint   `json:"id" gorm:"column:ID;primaryKey;autoIncrement"`
	Category    string `json:"category" gorm:"column:CATEGORY;not null;unique;index"`
	Description string `json:"description" gorm:"column:DESCRIPTION;not null"`
}

func (TestCategory) TableName() string {
	return "test_categories"
}

func GetDefaultCategories() []TestCategory {
	return []TestCategory{
		{Category: "Hematology", Description: "Blood cell analysis and related tests"},
		{Category: "Chemistry", Description: "Blood chemistry and metabolic tests"},
		{Category: "Microbiology", Description: "Tests for infectious diseases and microorganisms"},
		{Category: "Immunology", Description: "Tests related to immune system function"},
		{Category: "Urinalysis", Description: "Urine analysis and related tests"},
		{Category: "Molecular", Description: "DNA/RNA based testing"},
		{Category: "Serology", Description: "Blood serum tests for antibodies and proteins"},
		{Category: "Cytology", Description: "Cell examination and analysis"},
		{Category: "Histopathology", Description: "Tissue examination and analysis"},
		{Category: "Toxicology", Description: "Drug and toxin testing"},
	}
}