package utils

import (
	"crypto/rand"
	"fmt"
	"primebasic/models"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v4"
	"gorm.io/gorm"
)

var signingKey []byte
var signingMutex sync.RWMutex

func InitializeSigningKey(db *gorm.DB) error {
	key := make([]byte, 32)
	if _, err := rand.Read(key); err != nil {
		return err
	}
	if err := db.Exec("CREATE TABLE IF NOT EXISTS application_secrets (name TEXT PRIMARY KEY, value BLOB NOT NULL)").Error; err != nil {
		return err
	}
	if err := db.Exec("INSERT OR IGNORE INTO application_secrets (name, value) VALUES (?, ?)", "jwt-signing-key", key).Error; err != nil {
		return err
	}
	var stored struct{ Value []byte }
	if err := db.Raw("SELECT value FROM application_secrets WHERE name = ?", "jwt-signing-key").Scan(&stored).Error; err != nil {
		return err
	}
	if len(stored.Value) != 32 {
		return fmt.Errorf("invalid application signing key; restore a verified backup")
	}
	signingMutex.Lock()
	signingKey = append([]byte(nil), stored.Value...)
	signingMutex.Unlock()
	return nil
}

func TokenSigningKey() ([]byte, error) {
	signingMutex.RLock()
	defer signingMutex.RUnlock()
	if len(signingKey) != 32 {
		return nil, fmt.Errorf("token signing is not initialized")
	}
	return append([]byte(nil), signingKey...), nil
}

func GenerateToken(employee *models.Role) (string, error) {
	claims := jwt.MapClaims{
		"employeeId": employee.EmployeeID,
		"username":   employee.Username,
		"role":       employee.Role,
		"email":      employee.Email,
		"iat":        time.Now().Unix(),
		"exp":        time.Now().Add(time.Hour * 24).Unix(),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	key, err := TokenSigningKey()
	if err != nil {
		return "", err
	}
	return token.SignedString(key)
}
