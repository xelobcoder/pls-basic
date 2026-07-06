package handlers

import (
	"github.com/gofiber/fiber/v2"
	"primebasic/repository"
	"primebasic/utils"
	"golang.org/x/crypto/bcrypt"
)

type AuthHandler struct {
	roleRepo *repository.RoleRepository
}

func NewAuthHandler(roleRepo *repository.RoleRepository) *AuthHandler {
	return &AuthHandler{roleRepo: roleRepo}
}

func (h *AuthHandler) Login(c *fiber.Ctx) error {
	var loginRequest struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}

	if err := c.BodyParser(&loginRequest); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid request body",
		})
	}

	// Get user from database
	user, err := h.roleRepo.FindByUsername(loginRequest.Username)
	if err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "Invalid credentials",
		})
	}

	// Check password
	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(loginRequest.Password)); err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "Invalid credentials",
		})
	}

	// Generate token
	token, err := utils.GenerateToken(user)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Error generating token",
		})
	}

	return c.JSON(fiber.Map{
		"token": token,
		"user": fiber.Map{
			"employeeId": user.EmployeeID,
			"username":   user.Username,
			"role":      user.Role,
			"email":     user.Email,
		},
	})
}

func (h *AuthHandler) RefreshToken(c *fiber.Ctx) error {
	// Get the current user from middleware context
	employeeId := c.Locals("employeeId").(uint)
	
	user, err := h.roleRepo.FindByID(employeeId)
	if err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "Invalid user",
		})
	}

	// Generate new token
	token, err := utils.GenerateToken(user)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Error generating token",
		})
	}

	return c.JSON(fiber.Map{
		"token": token,
	})
}