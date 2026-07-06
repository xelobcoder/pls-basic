package models

type Plan string

const (
	Input              Plan = "input"
	TextReference      Plan = "textReference"
	Options            Plan = "options"
	Plain              Plan = "plain"
	Limits             Plan = "limits"
	FetalBiometry      Plan = "fetalBiometry"
	GreaterLess        Plan = "greaterLess"
	GreaterLessEqualTo Plan = "greaterLessEqualTo"
	Time               Plan = "time"
	UltrasoundFields   Plan = "ultrasoundFields"
	DateTime           Plan = "datetime"
	Date               Plan = "date"
)

type TestCreationRule struct {
	ID                 uint   `json:"id" gorm:"primaryKey;autoIncrement"`
	TestID             string `json:"testId" gorm:"column:testid;not null;index;type:varchar(10);uniqueIndex:idx_testid_name"`
	Name               string `json:"name" gorm:"not null;type:varchar(255);uniqueIndex:idx_testid_name"`
	Value              string `json:"value" gorm:"type:text"`
	HasUnits           bool   `json:"hasUnits" gorm:"column:hasunits;default:0"`
	Units              string `json:"units" gorm:"size:50"`
	Plan               Plan   `json:"plan" gorm:"type:varchar(50);not null"`
	Plain              string `json:"plain" gorm:"type:text"`
	Ordering           int    `json:"ordering"`
	TextReference      string `json:"textReference" gorm:"type:text"`
	UpperLimit         string `json:"upperLimit" gorm:"column:upperlimit;size:50"`
	LowerLimit         string `json:"lowerLimit" gorm:"column:lowerlimit;size:50"`
	UpperLimitMale     string `json:"upperLimitMale" gorm:"column:upperlimitmale;size:50"`
	LowerLimitMale     string `json:"lowerLimitMale" gorm:"column:lowerlimitmale;size:50"`
	UpperLimitFemale   string `json:"upperLimitFemale" gorm:"column:upperlimitfemale;size:50"`
	LowerLimitFemale   string `json:"lowerLimitFemale" gorm:"column:lowerlimitfemale;size:50"`
	UpperLimitChildren string `json:"upperLimitChildren" gorm:"column:upperlimitchildren;size:50"`
	LowerLimitChildren string `json:"lowerLimitChildren" gorm:"column:lowerlimitchildren;size:50"`
	UpperLimitNeonates string `json:"upperLimitNeonates" gorm:"column:upperlimitneonates;size:50"`
	LowerLimitNeonates string `json:"lowerLimitNeonates" gorm:"column:lowerlimitneonates;size:50"`
	UnderCategory      bool   `json:"underCategory" gorm:"column:undercategory;default:0"`
	CategoryID         *uint  `json:"categoryId" gorm:"column:categoryid;foreignKey:ID;references:testcreationrulecategories"`
	Options            string `json:"options" gorm:"type:text;not null"`
}

func (TestCreationRule) TableName() string {
	return "testcreationrules"
}
