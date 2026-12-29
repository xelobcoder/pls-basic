package models

import "time"

type RoleType string

const (
	Scientist  RoleType = "scientist"
	Admin      RoleType = "admin"
	Manager    RoleType = "manager"
	FrontDesk   RoleType = "frontdesk"
	Sonographer RoleType = "sonographer"
	SuperAdmin  RoleType = "superadmin"
	Developer  RoleType = "developer"
)

type ActionStatus int

const (
	Deactivated ActionStatus = 0
	Activated   ActionStatus = 1
)

type Role struct {
	EmployeeID  uint         `json:"employeeId" gorm:"primaryKey;autoIncrement;column:employeeid"`
	Username    string       `json:"username" gorm:"not null"`
	Role        RoleType     `json:"role" gorm:"type:varchar(20);not null"`
	Password    string       `json:"-" gorm:"not null"`
	DateCreated time.Time    `json:"dateCreated" gorm:"column:date_created;autoCreateTime"`
	Email       *string      `json:"email,omitempty" gorm:"size:200"`
	Mobile      string       `json:"mobile" gorm:"size:10;not null"`
	Status      ActionStatus `json:"status" gorm:"type:int;default:1;column:action_status"`
}

func (Role) TableName() string {
	return "roles"
}
