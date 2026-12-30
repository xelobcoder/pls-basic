package models

import (
	"encoding/json"
	"time"

	"gorm.io/datatypes"
)

// ReportSettingsRecord is the single tenant-wide laboratory report configuration.
type ReportSettingsRecord struct {
	ID                  uint           `json:"-" gorm:"primaryKey"`
	Settings            datatypes.JSON `json:"-" gorm:"column:settings;type:text;not null"`
	ResultEntrySettings datatypes.JSON `json:"-" gorm:"column:result_entry_settings;type:text"`
	UpdatedAt           time.Time      `json:"updatedAt"`
}

func (ReportSettingsRecord) TableName() string { return "report_settings" }

// DefaultReportSettings mirrors the Prime Laboratory System Enterprise report defaults.
func DefaultReportSettings() map[string]interface{} {
	const defaultFont = `Candara, Calibri, Segoe, "Segoe UI", Optima, Arial, sans-serif`
	return map[string]interface{}{
		"fontfamily":                     defaultFont,
		"testnameColor":                  "#4169e1",
		"testnameBackgroundColor":        "white",
		"testnameFontSize":               15,
		"mainReportHeaderBgColor":        "#4169e1",
		"mainReportHeaderColor":          "#ffffff",
		"testTableHeaderBackgroundColor": "#4169e1",
		"testTableHeaderTextColor":       "#ffffff",
		"testTableHeaderFontSize":        13,
		"comments": map[string]interface{}{
			"fontFamily":      defaultFont,
			"fontSize":        13,
			"color":           "black",
			"backgroundColor": "transparent",
			"fontStyle":       "normal",
			"fontWeight":      "normal",
			"textAlign":       "left",
			"showHeading":     true,
			"headingColor":    "black",
		},
		"companyInfo": map[string]interface{}{
			"namefontsize":    25,
			"color":           "#4169e1",
			"breakname":       false,
			"subnameFontSize": 13,
			"subnameColor":    "#1e293b",
			"headerType":      "default",
			"fontFamily":      defaultFont,
		},
		"patientInfo": map[string]interface{}{
			"fontFamily": defaultFont,
		},
		"testBody": map[string]interface{}{
			"fontSize":           15,
			"fontFamily":         defaultFont,
			"color":              "black",
			"highlightFlags":     true,
			"hightFlagColor":     "#b91c1c",
			"hasColorsForFlags":  true,
			"lowFlagColor":       "#1d4ed8",
			"boldenParameter":    true,
			"boldenValue":        false,
			"boldenUnits":        false,
			"trFirstColumnName":  "Investigation",
			"trSecondColumnName": "Observed Value",
			"trThirdColumnName":  "Units",
			"trFourthColumnName": "Range",
			"trFifthColumnName":  "Flag",
		},
		"includeSignature":           true,
		"includeLimitations":         true,
		"limitations":                "A definitive clinical diagnosis requires careful consideration of all relevant clinical and diagnostic data.",
		"showEndOfResult":            true,
		"template":                   1,
		"includeWatermark":           true,
		"includeBarcode":             true,
		"useGeneraralValidation":     true,
		"useIndividualValidations":   true,
		"showMethod":                 true,
		"useReportTitle":             true,
		"useInstrumentation":         false,
	}
}

func DefaultReportSettingsJSON() []byte {
	data, _ := json.Marshal(DefaultReportSettings())
	return data
}

// DefaultResultEntrySettings mirrors the supported Lobnos result-entry defaults.
func DefaultResultEntrySettings() map[string]interface{} {
	return map[string]interface{}{
		"resultLockAfter24Hours":           1,
		"isPinOnResultEntry":               0,
		"isPinOnResultViewAfter24Hours":    0,
		"maximumResultValidation":          10,
		"minimumResultValidation":          1,
		"staffQualifiedToValidationResult": []interface{}{},
		"showPastTestResult":               1,
		"showTaTAnalysis":                  0,
	}
}
