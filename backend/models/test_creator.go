package models

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strconv"

	"gorm.io/gorm"
)

type TestMetadata struct {
	Tests []struct {
		TestInformation struct {
			TestName       string `json:"testname"`
			Price          string `json:"price"`
			ActualPrice    string `json:"actualPrice"`
			SellingPrice   string `json:"sellingPrice"`
			CorporatePrice string `json:"corporatePrice"`
			NhisPrice      string `json:"nhisPrice"`
			PhisPrice      string `json:"phisPrice"`
			StaffPrice     string `json:"staffPrice"`
			InsurancePrice string `json:"insurancePrice"`
			PartnerPrice   string `json:"partnerPrice"`
		} `json:"testInformation"`
		Filename string `json:"filename"`
	} `json:"tests"`
}

type TestCreationRuleFile struct {
	TestCreationRule []TestCreationRule `json:"testcreationrule"`
}

func CreateTestFromMetadata(db *gorm.DB, metadataPath string, migrationSeedsPath string) error {
	// Read metadata file
	metadataContent, err := os.ReadFile(metadataPath)
	if err != nil {
		return fmt.Errorf("error reading metadata file: %v", err)
	}

	var metadata TestMetadata
	if err := json.Unmarshal(metadataContent, &metadata); err != nil {
		return fmt.Errorf("error unmarshaling metadata: %v", err)
	}

	// Process each test
	for _, test := range metadata.Tests {
		// Create test panel
		price, _ := strconv.ParseFloat(test.TestInformation.Price, 64)
		actualPrice, _ := strconv.ParseFloat(test.TestInformation.ActualPrice, 64)
		sellingPrice, _ := strconv.ParseFloat(test.TestInformation.SellingPrice, 64)
		corporatePrice, _ := strconv.ParseFloat(test.TestInformation.CorporatePrice, 64)
		nhisPrice, _ := strconv.ParseFloat(test.TestInformation.NhisPrice, 64)
		phisPrice, _ := strconv.ParseFloat(test.TestInformation.PhisPrice, 64)
		staffPrice, _ := strconv.ParseFloat(test.TestInformation.StaffPrice, 64)
		insurancePrice, _ := strconv.ParseFloat(test.TestInformation.InsurancePrice, 64)
		partnerPrice, _ := strconv.ParseFloat(test.TestInformation.PartnerPrice, 64)

		// Backward compatibility for legacy metadata files.
		if price == 0 {
			if sellingPrice > 0 {
				price = sellingPrice
			} else if actualPrice > 0 {
				price = actualPrice
			}
		}

		// Get last test ID
		var lastTestPanel TestPanel
		result := db.Order("prim_key DESC").First(&lastTestPanel)
		var lastID uint
		if result.Error == nil {
			lastID = lastTestPanel.PrimKey
		}

		testPanel := TestPanel{
			TestID:         GenerateTestID(lastID),
			Name:           test.TestInformation.TestName,
			Category:       1, // Default category, adjust as needed
			Price:          price,
			CorporatePrice: corporatePrice,
			NhisPrice:      nhisPrice,
			PhisPrice:      phisPrice,
			StaffPrice:     staffPrice,
			InsurancePrice: insurancePrice,
			PartnerPrice:   partnerPrice,
		}

		if err := db.Create(&testPanel).Error; err != nil {
			return fmt.Errorf("error creating test panel %s: %v", test.TestInformation.TestName, err)
		}

		// Read and process test creation rules
		ruleFilePath := filepath.Join(migrationSeedsPath, test.Filename)
		ruleContent, err := os.ReadFile(ruleFilePath)
		if err != nil {
			return fmt.Errorf("error reading rule file %s: %v", test.Filename, err)
		}

		var ruleFile TestCreationRuleFile
		if err := json.Unmarshal(ruleContent, &ruleFile); err != nil {
			return fmt.Errorf("error unmarshaling rule file %s: %v", test.Filename, err)
		}

		// Create test creation rules
		for _, rule := range ruleFile.TestCreationRule {
			rule.TestID = testPanel.TestID
			if err := db.Create(&rule).Error; err != nil {
				return fmt.Errorf("error creating test rule for %s: %v", test.TestInformation.TestName, err)
			}
		}
	}

	return nil
}
