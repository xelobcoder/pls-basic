package models

import (
	"fmt"
	"time"
)

type Client struct {
	ID                  uint   `json:"id" gorm:"primaryKey;index"`
	PatientID           string `json:"patientId" gorm:"uniqueIndex;type:varchar(255)"`
	FirstName           string `json:"firstname" binding:"required"`
	LastName            string `json:"lastname" binding:"required"`
	MiddleName          string `json:"middlename"`
	DateOfBirth         string `json:"dateOfBirth"`
	Age                 int    `json:"age"`
	AgeType             string `json:"ageType"`
	Gender              string `json:"gender" binding:"required"`
	Mobile              string `json:"mobile" gorm:"index:idx_clients_mobile;type:varchar(20)"`
	WhatsAppContact     string `json:"whatAppcontact"`
	Email               string `json:"email" gorm:"index:idx_clients_email;type:varchar(255)"`
	Occupation          string `json:"occupation"`
	PatientOrganization string `json:"patientOrganization"`
	MaritalStatus       string `json:"maritalstatus"`
	ReferredBy          string `json:"refered"`
	ContactBelongsTo    string `json:"contactBelongsTo" gorm:"type:varchar(20);default:'self"` // Values: 'self', 'relative', 'friend', 'other'
}

func GeneratePatientID(lastID uint) string {
	now := time.Now()
	return fmt.Sprintf("PLS-%02d-%02d%d-%d",
		now.Month(),
		now.Day(),
		now.Year(),
		lastID+1,
	)
}
