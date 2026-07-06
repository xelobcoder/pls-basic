package handlers

import (
	"primebasic/models"
	"primebasic/repository"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

type PaymentItem struct {
	PaymentMode     string  `json:"paymentMode"`
	PaymentModeID   uint    `json:"paymentModeId"`
	Amount          float64 `json:"amount"`
	TransactionCode string  `json:"transactionCode,omitempty"`
}

type BillingHandler struct {
	repo *repository.BillingRepository
}

func NewBillingHandler(repo *repository.BillingRepository) *BillingHandler {
	return &BillingHandler{repo: repo}
}

func (h *BillingHandler) Create(c *fiber.Ctx) error {
	var billing models.Billing
	if err := c.BodyParser(&billing); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid request body",
		})
	}

	billing.BillingDate = time.Now()
	if err := h.repo.Create(&billing); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to create billing",
		})
	}

	return c.Status(fiber.StatusCreated).JSON(billing)
}

func (h *BillingHandler) GetByID(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid ID",
		})
	}

	billing, err := h.repo.GetByID(uint(id))
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"error": "Billing not found",
			})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to get billing",
		})
	}

	return c.JSON(billing)
}

func (h *BillingHandler) GetCommissions(c *fiber.Ctx) error {
	var startDate, endDate time.Time
	var err error

	if startDateStr := c.Query("startDate"); startDateStr != "" {
		startDate, err = time.Parse("2006-01-02", startDateStr)
		if err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Invalid start date format. Use YYYY-MM-DD",
			})
		}
		startDate = time.Date(startDate.Year(), startDate.Month(), startDate.Day(),
			0, 0, 0, 0, startDate.Location())
	}

	if endDateStr := c.Query("endDate"); endDateStr != "" {
		endDate, err = time.Parse("2006-01-02", endDateStr)
		if err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Invalid end date format. Use YYYY-MM-DD",
			})
		}
		endDate = time.Date(endDate.Year(), endDate.Month(), endDate.Day(),
			23, 59, 59, 999999999, endDate.Location())
	}

	commissions, err := h.repo.GetCommissions(startDate, endDate)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	return c.JSON(fiber.Map{
		"commissions": commissions,
	})
}

func (h *BillingHandler) GetByBillingID(c *fiber.Ctx) error {
	billingID := c.Params("billingId")
	status := c.Query("status", "")
	billing, err := h.repo.GetBillingDetailByID(billingID, status)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"error": "Billing not found",
			})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to get billing details",
		})
	}

	return c.JSON(billing)
}

func (h *BillingHandler) List(c *fiber.Ctx) error {
	page, _ := strconv.Atoi(c.Query("page", "1"))
	pageSize, _ := strconv.Atoi(c.Query("pageSize", c.Query("size", "10")))
	q := strings.TrimSpace(c.Query("q", ""))
	filterType := strings.TrimSpace(c.Query("filterType", ""))
	filterValue := strings.TrimSpace(c.Query("filterValue", ""))

	var startDate, endDate time.Time
	var err error

	if startDateStr := c.Query("startDate"); startDateStr != "" {
		startDate, err = time.Parse("2006-01-02", startDateStr)
		if err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Invalid start date format. Use YYYY-MM-DD",
			})
		}
		startDate = time.Date(startDate.Year(), startDate.Month(), startDate.Day(),
			0, 0, 0, 0, startDate.Location())
	}

	if endDateStr := c.Query("endDate"); endDateStr != "" {
		endDate, err = time.Parse("2006-01-02", endDateStr)
		if err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Invalid end date format. Use YYYY-MM-DD",
			})
		}
		endDate = time.Date(endDate.Year(), endDate.Month(), endDate.Day(),
			23, 59, 59, 999999999, endDate.Location())
	}

	billings, total, err := h.repo.List(page, pageSize, startDate, endDate, q, filterType, filterValue)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	return c.JSON(fiber.Map{
		"data":     billings,
		"total":    total,
		"page":     page,
		"pageSize": pageSize,
	})
}

func (h *BillingHandler) GetByClientID(c *fiber.Ctx) error {
	clientID := c.Params("clientId")
	page, _ := strconv.Atoi(c.Query("page", "1"))
	pageSize, _ := strconv.Atoi(c.Query("pageSize", "10"))

	var startDate, endDate time.Time
	var err error

	if startDateStr := c.Query("startDate"); startDateStr != "" {
		startDate, err = time.Parse("2006-01-02", startDateStr)
		if err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Invalid start date format. Use YYYY-MM-DD",
			})
		}
		startDate = time.Date(startDate.Year(), startDate.Month(), startDate.Day(),
			0, 0, 0, 0, startDate.Location())
	}

	if endDateStr := c.Query("endDate"); endDateStr != "" {
		endDate, err = time.Parse("2006-01-02", endDateStr)
		if err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Invalid end date format. Use YYYY-MM-DD",
			})
		}
		endDate = time.Date(endDate.Year(), endDate.Month(), endDate.Day(),
			23, 59, 59, 999999999, endDate.Location())
	}

	billings, total, err := h.repo.GetByClientID(clientID, page, pageSize, startDate, endDate)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	return c.JSON(fiber.Map{
		"data":     billings,
		"total":    total,
		"page":     page,
		"pageSize": pageSize,
	})
}

func (h *BillingHandler) Update(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid ID",
		})
	}

	billing := new(models.Billing)
	if err := c.BodyParser(billing); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid request body",
		})
	}

	billing.ID = uint(id)
	if err := h.repo.Update(billing); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	return c.JSON(billing)
}

func (h *BillingHandler) Delete(c *fiber.Ctx) error {
	billingID := c.Params("billingId")
	if billingID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid billing ID",
		})
	}

	if err := h.repo.Delete(billingID); err != nil {
		if err == gorm.ErrRecordNotFound {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"error": "Billing not found",
			})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to delete billing",
		})
	}

	return c.SendStatus(fiber.StatusNoContent)
}

func (h *BillingHandler) CreateWithServices(c *fiber.Ctx, services []models.Service) (*models.Billing, error) {
	if len(services) == 0 {
		return nil, fiber.NewError(fiber.StatusBadRequest, "No services provided")
	}

	billing := &models.Billing{
		PatientID:    services[0].PatientID,
		BillingDate:  time.Now(),
		TotalPayable: 0,
	}

	if err := h.repo.Create(billing); err != nil {
		return nil, err
	}

	return billing, nil
}

func (h *BillingHandler) GetBillingDetailByID(c *fiber.Ctx) error {
	billingID := c.Params("billingId")
	status := c.Query("status", "full")

	billing, err := h.repo.GetBillingDetailByID(billingID, status)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"error": "Billing not found",
			})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to get billing details",
		})
	}

	return c.JSON(billing)
}

func (h *BillingHandler) VoidBilling(c *fiber.Ctx) error {
	billingID := c.Params("billingId")
	if billingID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Billing ID is required",
		})
	}

	billing, err := h.repo.GetByBillingID(billingID)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"error": "Billing not found",
			})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to fetch billing",
		})
	}

	if billing.TotalPaid > 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Cannot void a paid transaction. Process refund first.",
		})
	}

	billing.Status = models.BillingStatusTerminated
	if err := h.repo.Update(billing); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to void billing",
		})
	}

	return c.JSON(fiber.Map{
		"message":   "Billing voided successfully",
		"billingId": billingID,
	})
}

func (h *BillingHandler) GetBillingAuditTrail(c *fiber.Ctx) error {
	billingID := c.Params("billingId")
	if billingID == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Billing ID is required",
		})
	}

	var audits []models.BillingAudit
	if err := h.repo.DB().Where("billing_id = ?", billingID).Order("changed_at desc").Find(&audits).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to fetch audit trail",
		})
	}

	return c.JSON(fiber.Map{
		"billingId": billingID,
		"audits":    audits,
	})
}
