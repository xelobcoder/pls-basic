package handlers

import (
	"errors"
	"primebasic/models"
	"primebasic/repository"
	"primebasic/seeds"
	"primebasic/utils"
	"strings"

	"github.com/gofiber/fiber/v2"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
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
	if err != nil || user.Status != models.Activated {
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
			"role":       user.Role,
			"email":      user.Email,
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

func (h *AuthHandler) Session(c *fiber.Ctx) error {
	employeeID, ok := c.Locals("employeeId").(uint)
	if !ok {
		return c.SendStatus(fiber.StatusUnauthorized)
	}
	user, err := h.roleRepo.FindByID(employeeID)
	if err != nil {
		return c.SendStatus(fiber.StatusUnauthorized)
	}
	return c.JSON(fiber.Map{"employeeId": user.EmployeeID, "username": user.Username, "role": user.Role, "email": user.Email})
}

func (h *AuthHandler) SetupStatus(c *fiber.Ctx) error {
	var count int64
	if err := h.roleRepo.DB().Model(&models.Role{}).Count(&count).Error; err != nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{"error": "Unable to inspect setup status"})
	}
	return c.JSON(fiber.Map{"setupRequired": count == 0})
}

func (h *AuthHandler) Setup(c *fiber.Ctx) error {
	var request struct {
		Username       string `json:"username"`
		Password       string `json:"password"`
		LaboratoryName string `json:"laboratoryName"`
	}
	if err := c.BodyParser(&request); err != nil {
		return c.SendStatus(fiber.StatusBadRequest)
	}
	request.Username = strings.TrimSpace(request.Username)
	if len(request.Username) < 3 || len(request.Username) > 100 || len(request.Password) < 12 || len(request.Password) > 72 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Use a username of 3-100 characters and a password of 12-72 bytes"})
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(request.Password), bcrypt.DefaultCost)
	if err != nil {
		return c.SendStatus(fiber.StatusInternalServerError)
	}
	alreadyConfigured := errors.New("setup already completed")
	err = h.roleRepo.DB().Transaction(func(tx *gorm.DB) error {
		if err := tx.Exec("UPDATE schema_migrations SET version = version WHERE version = 0").Error; err != nil {
			return err
		}
		var count int64
		if err := tx.Model(&models.Role{}).Count(&count).Error; err != nil {
			return err
		}
		if count != 0 {
			return alreadyConfigured
		}
		admin := models.Role{Username: request.Username, Password: string(hash), Role: models.Admin, Status: models.Activated}
		if err := tx.Create(&admin).Error; err != nil {
			return err
		}
		if err := seeds.SeedPaymentModes(tx); err != nil {
			return err
		}
		if name := strings.TrimSpace(request.LaboratoryName); name != "" {
			return tx.Create(&models.Facility{FacilityName: name}).Error
		}
		return nil
	})
	if errors.Is(err, alreadyConfigured) {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "Setup is already complete; sign in"})
	}
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Setup failed; no account was created. Retry or restore a verified backup"})
	}
	return c.Status(fiber.StatusCreated).JSON(fiber.Map{"success": true})
}
