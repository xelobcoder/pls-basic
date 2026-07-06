package utils

import (
	"github.com/golang-jwt/jwt/v4"
	"primebasic/models"
	"time"
)

func GenerateToken(employee *models.Role) (string, error) {
	claims := jwt.MapClaims{
		"employeeId": employee.EmployeeID,
		"username":   employee.Username,
		"role":      employee.Role,
		"exp":       time.Now().Add(time.Hour * 24).Unix(),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte("your-secret-key")) // TODO: Move to env
}