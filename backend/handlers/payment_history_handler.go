package handlers

import (
    "primebasic/repository"
    "github.com/gofiber/fiber/v2"
    "fmt"
    "strconv"
    "gorm.io/gorm"
)

type PaymentHistoryHandler struct {
    repo *repository.PaymentHistoryRepository
}

func NewPaymentHistoryHandler(repo *repository.PaymentHistoryRepository) *PaymentHistoryHandler {
    return &PaymentHistoryHandler{repo: repo}
}

func (h *PaymentHistoryHandler) CreateBulkPayments(c *fiber.Ctx) error {
    var req repository.PaymentUpdateRequest
    if err := c.BodyParser(&req); err != nil {
        return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
            "error": "Invalid request body",
        })
    }

    // Validate and transform payments
    for i, payment := range req.Payments {
        if payment.PaymentModeID == 0 && payment.PaymentMode != "" {
            modeID, err := strconv.ParseUint(payment.PaymentMode, 10, 32)
            if err != nil {
                return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
                    "error": fmt.Sprintf("Invalid payment mode at index %d", i),
                })
            }
            req.Payments[i].PaymentModeID = uint(modeID)
        }
    }

    if err := h.repo.CreateBulkPayments(&req); err != nil {
        return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
            "error": err.Error(),
            "details": "Failed to create payments. Please check payment mode IDs.",
        })
    }

    return c.Status(fiber.StatusCreated).JSON(fiber.Map{
        "message": "Payments created successfully",
    })
}

func (h *PaymentHistoryHandler) GetByBillingID(c *fiber.Ctx) error {
    billingID := c.Params("billingId")
    determine := c.QueryBool("determine", false)

    if billingID == "" {
        return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
            "error": "Billing ID is required",
        })
    }

    payments, err := h.repo.GetByBillingID(billingID)
    if err != nil {
        return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
            "error": err.Error(),
        })
    }

    if !determine {
        return c.JSON(payments)
    }

 
    billing, err := h.repo.GetBillingByID(billingID)
    if err != nil {
        if err == gorm.ErrRecordNotFound {
            return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
                "error": "Billing not found",
            })
        }
        return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
            "error": "Failed to fetch billing details",
        })
    }

    var totalPaid float64
    for _, payment := range payments {
        if payment.TransactionType == "DEBIT" {
            totalPaid -= payment.Amount
        } else {
            totalPaid += payment.Amount
        }
    }

    remainingAmount := billing.TotalPayable - totalPaid
    isFullyPaid := remainingAmount <= 0

    return c.JSON(fiber.Map{
        "payments": payments,
        "paymentStatus": map[string]interface{}{
            "totalPayable": billing.TotalPayable,
            "totalPaid": totalPaid,
            "remainingAmount": remainingAmount,
            "isFullyPaid": isFullyPaid,
        },
    })
}