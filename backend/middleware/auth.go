package middleware

import (
	"primebasic/models"
	"primebasic/utils"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/golang-jwt/jwt/v4"
	"gorm.io/gorm"
)

func AuthMiddleware(db *gorm.DB) fiber.Handler {
	return func(c *fiber.Ctx) error {
		authHeader := c.Get("Authorization")
		if authHeader == "" {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"error": "Missing authorization header",
			})
		}

		if !strings.HasPrefix(authHeader, "Bearer ") {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "Invalid authorization header"})
		}
		tokenString := strings.TrimPrefix(authHeader, "Bearer ")
		token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
			return utils.TokenSigningKey()
		}, jwt.WithValidMethods([]string{"HS256"}))

		if err != nil || !token.Valid {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
				"error": "Invalid token",
			})
		}

		claims, ok := token.Claims.(jwt.MapClaims)
		if !ok {
			return c.SendStatus(fiber.StatusUnauthorized)
		}
		employeeID, ok := claims["employeeId"].(float64)
		if !ok || employeeID < 1 || employeeID != float64(uint(employeeID)) {
			return c.SendStatus(fiber.StatusUnauthorized)
		}
		var user models.Role
		if err := db.Where("employeeid = ? AND action_status = ?", uint(employeeID), models.Activated).First(&user).Error; err != nil {
			return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "Session is no longer authorized"})
		}
		c.Locals("employeeId", user.EmployeeID)
		c.Locals("username", user.Username)
		c.Locals("role", string(user.Role))

		return c.Next()
	}
}

func RoleAuth(allowedRoles ...models.RoleType) fiber.Handler {
	return func(c *fiber.Ctx) error {
		role, _ := c.Locals("role").(string)
		isAllowed := false
		includesAdmin := false

		for _, allowedRole := range allowedRoles {
			if allowedRole == models.Admin {
				includesAdmin = true
			}
			if string(allowedRole) == role {
				isAllowed = true
				break
			}
		}

		// SuperAdmin and Developer inherit Admin-gated capabilities, while routes
		// explicitly restricted to SuperAdmin/Developer do not include Admin.
		if !isAllowed && includesAdmin && (role == string(models.SuperAdmin) || role == string(models.Developer)) {
			isAllowed = true
		}

		if !isAllowed {
			return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
				"error": "Unauthorized access",
			})
		}

		return c.Next()
	}
}
