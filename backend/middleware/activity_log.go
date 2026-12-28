package middleware

import (
	"primebasic/models"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

func ActivityLogger(db *gorm.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		method := c.Method()
		if method != fiber.MethodPost && method != fiber.MethodPut && method != fiber.MethodPatch && method != fiber.MethodDelete {
			return c.Next()
		}

		start := time.Now()
		err := c.Next()
		duration := time.Since(start).Milliseconds()

		path := c.Path()
		if strings.HasPrefix(path, "/internal/") {
			return err
		}

		employeeID, _ := c.Locals("employeeId").(uint)
		role, _ := c.Locals("role").(string)
		username, _ := c.Locals("username").(string)
		if employeeID == 0 {
			return err
		}
		if username == "" {
			var user models.Role
			if dbErr := db.Select("username").Where("employeeid = ?", employeeID).First(&user).Error; dbErr == nil {
				username = user.Username
			} else {
				username = "unknown"
			}
		}

		entry := models.ActivityLog{
			EmployeeID: employeeID,
			Username:   username,
			Role:       role,
			Method:     method,
			Path:       path,
			Action:     describeActivity(method, path),
			Status:     c.Response().StatusCode(),
			IP:         c.IP(),
			DurationMs: duration,
			CreatedAt:  time.Now().UTC(),
		}
		_ = db.Create(&entry).Error
		return err
	}
}

func describeActivity(method, path string) string {
	clean := strings.TrimPrefix(path, "/api/v1/")
	clean = strings.Trim(clean, "/")
	parts := strings.Split(clean, "/")
	resource := "resource"
	if len(parts) > 0 && parts[0] != "" {
		resource = strings.ReplaceAll(parts[0], "-", " ")
	}
	switch method {
	case fiber.MethodPost:
		return "Created / submitted " + resource
	case fiber.MethodPut, fiber.MethodPatch:
		return "Updated " + resource
	case fiber.MethodDelete:
		return "Deleted " + resource
	default:
		return method + " " + resource
	}
}
