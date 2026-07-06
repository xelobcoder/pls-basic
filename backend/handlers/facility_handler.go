package handlers

import (
	"errors"
	"primebasic/models"
	"primebasic/repository"
	"strconv"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

type FacilityHandler struct {
	repo *repository.FacilityRepository
}

func NewFacilityHandler(repo *repository.FacilityRepository) *FacilityHandler {
	return &FacilityHandler{repo: repo}
}

func (h *FacilityHandler) Create(c *fiber.Ctx) error {
	existing, err := h.repo.GetFirst()
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"status": "error",
			"error":  "Failed to check existing facility",
		})
	}

	var facility models.Facility

	form, err := c.MultipartForm()
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"status": "error",
			"error":  "Invalid form data",
		})
	}

	if err := c.BodyParser(&facility); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"status": "error",
			"error":  "Invalid request body",
		})
	}

	if files := form.File["image"]; len(files) > 0 {
		var id uint = 0
		if existing != nil {
			id = existing.ID
		}
		path, err := h.repo.UploadImage(files[0], id)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"status": "error",
				"error":  "Failed to upload image",
			})
		}
		facility.Image = path
	} else if existing != nil {
		facility.Image = existing.Image
	}

	if existing != nil {
		facility.ID = existing.ID
		if err := h.repo.Update(&facility); err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"status": "error",
				"error":  "Failed to update facility",
			})
		}
	} else {
		if err := h.repo.Create(&facility); err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"status": "error",
				"error":  "Failed to create facility",
			})
		}
	}

	return c.Status(fiber.StatusOK).JSON(fiber.Map{
		"status": "success",
		"data":   facility,
	})
}

func (h *FacilityHandler) GetByID(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid ID",
		})
	}

	facility, err := h.repo.GetByID(uint(id))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "Facility not found",
		})
	}

	return c.JSON(facility)
}

func (h *FacilityHandler) List(c *fiber.Ctx) error {
	facility, err := h.repo.GetFirst()
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"status": "error",
			"error":  "Failed to fetch facility",
		})
	}

	if facility == nil {
		return c.JSON(fiber.Map{
			"data": []models.Facility{},
			"meta": fiber.Map{
				"page":     1,
				"pageSize": 1,
				"total":    0,
			},
		})
	}

	return c.JSON(fiber.Map{
		"data": []models.Facility{*facility},
		"meta": fiber.Map{
			"page":     1,
			"pageSize": 1,
			"total":    1,
		},
	})
}

func (h *FacilityHandler) Update(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid ID",
		})
	}

	var facility models.Facility
	if err := c.BodyParser(&facility); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid request body",
		})
	}

	facility.ID = uint(id)
	if err := h.repo.Update(&facility); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to update facility",
		})
	}
	return c.JSON(facility)
}

func (h *FacilityHandler) Delete(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid ID",
		})
	}

	if err := h.repo.Delete(uint(id)); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to delete facility",
		})
	}

	return c.SendStatus(fiber.StatusNoContent)
}

func (h *FacilityHandler) UploadImage(c *fiber.Ctx) error {
	id, err := strconv.ParseUint(c.Params("id"), 10, 32)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid ID",
		})
	}

	file, err := c.FormFile("image")
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Image upload required",
		})
	}

	path, err := h.repo.UploadImage(file, uint(id))
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to upload image",
		})
	}

	facility, err := h.repo.GetByID(uint(id))
	if err != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "Facility not found",
		})
	}

	facility.Image = path
	if err := h.repo.Update(facility); err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Failed to update facility image",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"path":    path,
	})
}
