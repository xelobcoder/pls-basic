package models

import "gorm.io/gorm"

type Facility struct {
	gorm.Model
	FacilityName      string `gorm:"type:varchar(255);not null" form:"facilityName"`
	Address           string `gorm:"type:text;not null" form:"address"`
	Street            string `gorm:"type:varchar(255)" form:"street"`
	Phone             string `gorm:"type:varchar(50);not null" form:"phone"`
	AlternativeNumber string `gorm:"column:alternative_number;type:varchar(100)" form:"alternativeNumber"`
	Email             string `gorm:"type:varchar(255)" form:"email"`
	Website           string `gorm:"type:varchar(255)" form:"website"`
	AdditionalInfo    string `gorm:"type:text" form:"additionalInfo"`
	Image             string `gorm:"type:varchar(255)" form:"image"`
}

func (Facility) TableName() string {
	return "facillity"
}
