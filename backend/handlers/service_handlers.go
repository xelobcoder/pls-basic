package handlers

import (
	"primebasic/models"
	"primebasic/repository"
	"strconv"
	"time"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

type ServiceRequest struct {
	PatientID   string           `json:"patientId"`
	BillingID   string           `json:"billingId"`
	Services    []models.Service `json:"services"`
	Discount    float64          `json:"discount"`
	Total       float64          `json:"total"`
	PricingTier string           `json:"pricingTier"`
}

func HandleCreateService(c *fiber.Ctx, repo *repository.ServiceRepository, billingHandler *BillingHandler) error {
	var request ServiceRequest
	if err := c.BodyParser(&request); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error":   "Invalid request body",
			"message": "Expected service request",
			"example": map[string]interface{}{
				"patientId": "PLS-04-122025-3",
				"services": []map[string]interface{}{
					{
						"testId":      "10006",
						"patientId":   "PLS-04-122025-3",
						"price":       650.00,
						"refererType": "organization",
						"refererId":   1,
						"billedby":    10,
					},
					{
						"testId":      "10010",
						"patientId":   "PLS-04-122025-3",
						"price":       300.00,
						"refererType": "organization",
						"refererId":   1,
						"billedby":    10,
					},
				},
				"discount": 1,
				"total":    940.50,
			},
		})
	}

	if len(request.Services) == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error":   "Empty service array",
			"message": "At least one service is required",
		})
	}

	for i := range request.Services {
		request.Services[i].PatientID = request.PatientID
		if request.Services[i].Time.IsZero() {
			now := time.Now()
			request.Services[i].Time = now
			request.Services[i].Year = now.Year()
			request.Services[i].Month = int(now.Month())
			request.Services[i].Day = now.Day()
		}
	}

	tx := repo.DB().Begin()
	if tx.Error != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "Unable to start billing transaction"})
	}
	defer tx.Rollback()
	var (
		billing *models.Billing
		err     error
	)

	if request.BillingID != "" {
		billing = &models.Billing{}
		err = tx.Where("billing_id = ?", request.BillingID).First(billing).Error
		if err != nil {
			if err == gorm.ErrRecordNotFound {
				return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
					"error": "Billing not found",
				})
			}
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"error":   "Failed to fetch billing",
				"details": err.Error(),
			})
		}

		if request.PatientID == "" {
			request.PatientID = billing.PatientID
		}

		if request.PatientID != billing.PatientID {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Patient mismatch for billing",
			})
		}
	} else {
		billing = &models.Billing{PatientID: request.PatientID, BillingDate: time.Now().UTC()}
		err = tx.Create(billing).Error
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"error":   "Failed to create billing",
				"details": err.Error(),
			})
		}
	}

	createdServices := make([]models.Service, 0)
	for i := range request.Services {
		request.Services[i].BillingID = billing.BillingID
		if request.Services[i].Time.IsZero() {
			now := time.Now()
			request.Services[i].Time = now
			request.Services[i].Year = now.Year()
			request.Services[i].Month = int(now.Month())
			request.Services[i].Day = now.Day()
		}
		if err := tx.Create(&request.Services[i]).Error; err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"error":   "Failed to create service",
				"details": err.Error(),
			})
		}
		createdServices = append(createdServices, request.Services[i])
	}

	// Update billing discount/tier and recompute authoritative totals from all services & payments.
	if request.BillingID != "" {
		billing.TotalDiscount += request.Discount
	} else {
		billing.TotalDiscount = request.Discount
	}
	if request.PricingTier != "" {
		billing.PricingTier = request.PricingTier
	}
	if err := billing.LoadTotals(tx); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error":   "Failed to compute billing totals",
			"details": err.Error(),
		})
	}
	if billing.TotalPayable < 0 {
		billing.TotalPayable = 0
	}
	if err := tx.Model(billing).Updates(map[string]interface{}{
		"total_discount": billing.TotalDiscount,
		"total_payable":  billing.TotalPayable,
		"total_paid":     billing.TotalPaid,
		"total_refunded": billing.TotalRefunded,
		"pricing_tier":   billing.PricingTier,
	}).Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error":   "Failed to update billing",
			"details": err.Error(),
		})
	}

	if err := tx.Commit().Error; err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error":   "Failed to commit transaction",
			"details": err.Error(),
		})
	}

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"billingId": billing.BillingID,
		"patientId": request.PatientID,
		"services":  createdServices,
		"discount":  request.Discount,
		"total":     request.Total,
		"count":     len(createdServices),
	})
}

func HandleGetServices(c *fiber.Ctx, repo *repository.ServiceRepository) error {
	page, _ := strconv.Atoi(c.Query("page", "1"))
	limit, _ := strconv.Atoi(c.Query("limit", "10"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 10
	}
	excludeRefunds, _ := strconv.ParseBool(c.Query("excludeRefunds", "false"))

	startDateStr := c.Query("startDate")
	endDateStr := c.Query("endDate")

	var startDate, endDate *time.Time
	if startDateStr != "" {
		parsedStart, err := time.Parse("2006-01-02", startDateStr)
		if err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Invalid start date format. Use YYYY-MM-DD",
			})
		}
		startDate = &parsedStart
	}

	if endDateStr != "" {
		parsedEnd, err := time.Parse("2006-01-02", endDateStr)
		if err != nil {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Invalid end date format. Use YYYY-MM-DD",
			})
		}
		endDate = &parsedEnd
	}

	status := c.Query("status")

	services, total, err := repo.GetAll(page, limit, repository.ServiceFilter{
		ExcludeRefunds:   excludeRefunds,
		StartDate:        startDate,
		EndDate:          endDate,
		IncludePanelName: true,
		Status:           status,
		Query:            c.Query("q"),
	})

	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error":   "Failed to fetch services",
			"details": err.Error(),
		})
	}

	return c.JSON(fiber.Map{
		"data":  services,
		"total": total,
		"page":  page,
		"limit": limit,
		"filters": fiber.Map{
			"excludeRefunds": excludeRefunds,
			"startDate":      startDateStr,
			"endDate":        endDateStr,
			"status":         status,
		},
	})
}

func HandleGetService(c *fiber.Ctx, repo *repository.ServiceRepository) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid ID",
		})
	}

	service, err := repo.GetByID(uint(id))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "Service not found",
		})
	}

	return c.JSON(service)
}

func HandleUpdateService(c *fiber.Ctx, repo *repository.ServiceRepository) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid ID",
		})
	}

	var service models.Service
	if err := c.BodyParser(&service); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid request body",
		})
	}

	service.ID = uint(id)
	if err := repo.Update(&service); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to update service",
		})
	}

	return c.JSON(service)
}

func HandleDeleteService(c *fiber.Ctx, repo *repository.ServiceRepository) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid ID",
		})
	}

	if err := repo.Delete(uint(id)); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to delete service",
		})
	}

	return c.Status(fiber.StatusNoContent).Send(nil)
}

func HandleGetPatientServices(c *fiber.Ctx, repo *repository.ServiceRepository) error {
	patientID := c.Params("patientId")
	page, _ := strconv.Atoi(c.Query("page", "1"))
	limit, _ := strconv.Atoi(c.Query("limit", "10"))

	services, total, err := repo.GetPatientServices(patientID, page, limit)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to fetch patient services",
		})
	}

	return c.JSON(fiber.Map{
		"data":  services,
		"total": total,
		"page":  page,
		"limit": limit,
	})
}

func HandleGetPatientServicesByDateRange(c *fiber.Ctx, repo *repository.ServiceRepository) error {
	patientID := c.Params("patientId")
	startDate, err := time.Parse(time.RFC3339, c.Query("startDate"))
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid start date format",
		})
	}

	endDate, err := time.Parse(time.RFC3339, c.Query("endDate"))
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid end date format",
		})
	}

	services, err := repo.GetPatientServicesByDateRange(patientID, startDate, endDate)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to fetch patient services",
		})
	}

	return c.JSON(fiber.Map{
		"data": services,
	})
}

func HandleGetServicesByBillingID(c *fiber.Ctx, repo *repository.ServiceRepository) error {
	billingID := c.Params("billingId")
	page, _ := strconv.Atoi(c.Query("page", "1"))
	limit, _ := strconv.Atoi(c.Query("limit", "10"))

	services, total, err := repo.GetByBillingID(billingID, page, limit)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to fetch services",
		})
	}

	return c.JSON(fiber.Map{
		"data":  services,
		"total": total,
		"page":  page,
		"limit": limit,
	})
}
