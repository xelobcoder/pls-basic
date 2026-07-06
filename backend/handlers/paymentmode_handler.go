package handlers

import (
	"primebasic/models"
	"primebasic/repository"
	"primebasic/types"
	"strconv"
	"github.com/gofiber/fiber/v2"
)

type PaymentModeHandler struct {
	repo *repository.PaymentModeRepository
}

func NewPaymentModeHandler(repo *repository.PaymentModeRepository) *PaymentModeHandler {
	return &PaymentModeHandler{repo: repo}
}

func (h *PaymentModeHandler) Create(c *fiber.Ctx) error {
	var paymentMode models.PaymentMode
	if err := c.BodyParser(&paymentMode); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid request body",
		})
	}

	if err := h.repo.Create(&paymentMode); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to create payment mode",
		})
	}

	return c.Status(fiber.StatusCreated).JSON(paymentMode)
}

func (h *PaymentModeHandler) GetByID(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid ID",
		})
	}

	paymentMode, err := h.repo.GetByID(uint(id))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "Payment mode not found",
		})
	}

	return c.JSON(paymentMode)
}

func (h *PaymentModeHandler) List(c *fiber.Ctx) error {
	paymentModes, err := h.repo.List()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to fetch payment modes",
		})
	}

	return c.JSON(paymentModes)
}

func (h *PaymentModeHandler) Update(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid ID",
		})
	}

	var paymentMode models.PaymentMode
	if err := c.BodyParser(&paymentMode); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid request body",
		})
	}

	paymentMode.ID = uint(id)
	if err := h.repo.Update(&paymentMode); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to update payment mode",
		})
	}

	return c.JSON(paymentMode)
}

func (h *PaymentModeHandler) Delete(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid ID",
		})
	}

	if err := h.repo.Delete(uint(id)); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to delete payment mode",
		})
	}

	return c.SendStatus(fiber.StatusNoContent)
}

func (h *PaymentModeHandler) ProcessRefund(c *fiber.Ctx) error {
	type RefundRequest struct {
		BillingID  string            `json:"billingId"`
		Refunds    []types.RefundItem `json:"refunds"`
		Comment    string            `json:"comment"`
		RefundedBy uint              `json:"refundedBy"`
	}

	var req RefundRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid request body",
		})
	}

	if err := h.repo.CheckAdminRole(req.RefundedBy); err != nil {
		return c.JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	if req.BillingID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Billing ID is required",
		})
	}

	processedRefunds := make([]types.RefundItem, len(req.Refunds))
	for i, refund := range req.Refunds {
		var paymentModeStr string
		switch v := refund.PaymentMode.(type) {
		case float64:
			paymentModeStr = strconv.Itoa(int(v))
		case string:
			paymentModeStr = v
		default:
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Invalid paymentMode type",
			})
		}

		processedRefunds[i] = types.RefundItem{
			ServiceID:   refund.ServiceID,
			Amount:      refund.Amount,
			RefundedBy:  refund.RefundedBy,
			PaymentMode: paymentModeStr,
		}
	}

	err := h.repo.ProcessRefundTransaction(req.BillingID, processedRefunds, req.Comment)
	if err != nil {
		return c.JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	return c.JSON(fiber.Map{
		"message": "Refund processed successfully",
		"status":  "success",
	})
}