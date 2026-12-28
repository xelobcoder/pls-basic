package handlers

import (
	"fmt"
	"primebasic/models"
	"primebasic/repository"
	"strconv"
	"strings"
	"github.com/gofiber/fiber/v2"
)

type ErrorResponse struct {
	Error       string `json:"error"`
	Code        string `json:"code"`
	Description string `json:"description,omitempty"`
}

func sendError(c *fiber.Ctx, status int, code, message, description string) error {
	return c.Status(status).JSON(ErrorResponse{
		Error:       message,
		Code:        code,
		Description: description,
	})
}

func HandleRegisterClient(c *fiber.Ctx, repo *repository.PatientRepository, orgRepo *repository.OrganizationRepository) error {
	var client models.Client
	if err := c.BodyParser(&client); err != nil {
		return sendError(c, fiber.StatusBadRequest, "INVALID_REQUEST",
			"Invalid request body", "The provided request body is not in the correct format")
	}

	if err := repo.Create(&client); err != nil {
		return sendError(c, fiber.StatusInternalServerError, "CREATE_FAILED",
			"Failed to create client", err.Error())
	}

	return c.Status(fiber.StatusCreated).JSON(client)
}

func HandleGetClients(c *fiber.Ctx, repo *repository.PatientRepository) error {
	page := c.QueryInt("page", 1)
	limit := c.QueryInt("limit", 10)
	filter := c.Query("filter", "")

	if page < 1 {
		return sendError(c, fiber.StatusBadRequest, "INVALID_PAGE",
			"Invalid page number", "Page number must be greater than 0")
	}

	if limit < 1 || limit > 100 {
		return sendError(c, fiber.StatusBadRequest, "INVALID_LIMIT",
			"Invalid limit value", "Limit must be between 1 and 100")
	}

	clients, total, err := repo.GetAll(page, limit, filter)
	if err != nil {
		return sendError(c, fiber.StatusInternalServerError, "FETCH_FAILED",
			"Failed to fetch clients", err.Error())
	}

	registeredToday, _ := repo.CountRegisteredToday()

	return c.JSON(fiber.Map{
		"data":            clients,
		"total":           total,
		"registeredToday": registeredToday,
		"page":            page,
		"limit":           limit,
	})
}

func HandleGetClient(c *fiber.Ctx, repo *repository.PatientRepository) error {
	patientID := c.Params("id")
	if patientID == "" {
		return sendError(c, fiber.StatusBadRequest, "INVALID_ID",
			"Invalid patient ID", "The patient ID cannot be empty")
	}

	client, err := repo.GetByPatientID(patientID)
	if err != nil {
		if err.Error() == "patient not found" {
			return sendError(c, fiber.StatusNotFound, "CLIENT_NOT_FOUND",
				"Client not found", fmt.Sprintf("No client found with Patient ID %s", patientID))
		}
		return sendError(c, fiber.StatusInternalServerError, "FETCH_FAILED",
			"Failed to fetch client", err.Error())
	}

	return c.JSON(client)
}

func HandleUpdateClient(c *fiber.Ctx, repo *repository.PatientRepository, orgRepo *repository.OrganizationRepository) error {

	idParam := c.Params("id")
	idParts := strings.Split(idParam, "-")
	current_sliced_digit := idParts[len(idParts)-1]
	id, err := strconv.ParseUint(current_sliced_digit, 10, 32)
	if err != nil {
		return sendError(c, fiber.StatusBadRequest, "INVALID_ID",
			"Invalid client ID", "The provided ID is not a valid number")
	}

	existingClient, err := repo.GetByID(uint(id))
	if err != nil {
		if err.Error() == "patient not found" {
			return sendError(c, fiber.StatusNotFound, "CLIENT_NOT_FOUND",
				"Client not found", fmt.Sprintf("No client found with ID %d", id))
		}
		return sendError(c, fiber.StatusInternalServerError, "FETCH_FAILED",
			"Failed to fetch client", err.Error())
	}

	var updates models.Client
	if err := c.BodyParser(&updates); err != nil {
		return sendError(c, fiber.StatusBadRequest, "INVALID_REQUEST",
			"Invalid request body", "The provided request body is not in the correct format")
	}

	updates.PatientID = existingClient.PatientID
	updates.ID = uint(id)

	if updates.Email != existingClient.Email {
		clientWithEmail, err := repo.GetByEmail(updates.Email)
		if err != nil {
			return sendError(c, fiber.StatusInternalServerError, "EMAIL_CHECK_FAILED",
				"Failed to verify email uniqueness", err.Error())
		}
		if clientWithEmail != nil && clientWithEmail.ID != uint(id) {
			return sendError(c, fiber.StatusConflict, "EMAIL_CONFLICT",
				"Email already in use", "The provided email is already registered to another client")
		}
	}

	if err := repo.Update(&updates); err != nil {
		return sendError(c, fiber.StatusInternalServerError, "UPDATE_FAILED",
			"Failed to update client", err.Error())
	}

	return c.JSON(updates)
}

func HandleDeleteClient(c *fiber.Ctx, repo *repository.PatientRepository) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return sendError(c, fiber.StatusBadRequest, "INVALID_ID",
			"Invalid client ID", "The provided ID is not a valid number")
	}

	if err := repo.Delete(uint(id)); err != nil {
		if err.Error() == "patient not found" {
			return sendError(c, fiber.StatusNotFound, "CLIENT_NOT_FOUND",
				"Client not found", fmt.Sprintf("No client found with ID %d", id))
		}
		return sendError(c, fiber.StatusInternalServerError, "DELETE_FAILED",
			"Failed to delete client", err.Error())
	}

	return c.SendStatus(fiber.StatusNoContent)
}
