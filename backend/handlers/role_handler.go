package handlers

import (
	"primebasic/models"
	"primebasic/repository"
	"strconv"
	"strings"

	"github.com/gofiber/fiber/v2"
)

type RoleHandler struct {
	repo *repository.RoleRepository
}

func NewRoleHandler(repo *repository.RoleRepository) *RoleHandler {
	return &RoleHandler{repo: repo}
}

func (h *RoleHandler) Create(c *fiber.Ctx) error {
	var request struct {
		models.Role
		Password string `json:"password"`
	}
	if err := c.BodyParser(&request); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}
	role := request.Role
	role.Password = request.Password
	if strings.EqualFold(string(role.Role), string(models.SuperAdmin)) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "Super Admin accounts cannot be created via user management"})
	}

	if err := h.repo.Create(&role); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.Status(fiber.StatusCreated).JSON(role)
}

func (h *RoleHandler) GetByID(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid ID"})
	}

	role, err := h.repo.GetByID(uint(id))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "Role not found"})
	}

	return c.JSON(role)
}

func (h *RoleHandler) List(c *fiber.Ctx) error {
	roles, err := h.repo.List()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(roles)
}

func (h *RoleHandler) Update(c *fiber.Ctx) error {
	var request struct {
		models.Role
		Password string `json:"password"`
	}
	if err := c.BodyParser(&request); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": err.Error()})
	}
	role := request.Role
	role.Password = request.Password
	if strings.EqualFold(string(role.Role), string(models.SuperAdmin)) {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{"error": "Super Admin role cannot be assigned via user management"})
	}
	identifier, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.SendStatus(fiber.StatusBadRequest)
	}
	role.EmployeeID = uint(identifier)

	if err := h.repo.Update(&role); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(role)
}

func (h *RoleHandler) DeactivateUser(c *fiber.Ctx) error {
	employeeID, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid employee ID"})
	}

	if err := h.repo.DeactivateUser(uint(employeeID)); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "User deactivated successfully"})
}

func (h *RoleHandler) ActivateUser(c *fiber.Ctx) error {
	employeeID, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "Invalid employee ID"})
	}

	if err := h.repo.ActivateUser(uint(employeeID)); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}

	return c.JSON(fiber.Map{"message": "User activated successfully"})
}

func (h *RoleHandler) GetActiveUsers(c *fiber.Ctx) error {
	roles, err := h.repo.GetActiveUsers()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": err.Error()})
	}
	return c.JSON(roles)
}

// Remove the Delete method entirely and keep the activation/deactivation methods
