package models

import "gorm.io/gorm"

type Facility struct {
	gorm.Model
	FacilityName string `gorm:"type:varchar(255);not null"`
	Address        string `gorm:"type:text;not null"`
	Street         string `gorm:"type:varchar(255)"`
	Phone          string `gorm:"type:varchar(20);not null"`
	Email          string `gorm:"type:varchar(255)"`
	Website        string `gorm:"type:varchar(255)"`
	AdditionalInfo string `gorm:"type:text"`
	Image          string `gorm:"type:varchar(255)"`
}

func (Facility) TableName() string {
	return "facillity"
}
