package repository

import (
    "errors"
    "fmt"
    "io"
    "mime/multipart"
    "os"
    "path/filepath"
    "primebasic/models"
    "gorm.io/gorm"
    "strings"
    "time"
)

type FacilityRepository struct {
    db *gorm.DB
}

func NewFacilityRepository(db *gorm.DB) *FacilityRepository {
    return &FacilityRepository{db: db}
}

func (r *FacilityRepository) Create(facility *models.Facility) error {
    return r.db.Create(facility).Error
}

func (r *FacilityRepository) GetByID(id uint) (*models.Facility, error) {
    var facility models.Facility
    err := r.db.First(&facility, id).Error
    return &facility, err
}

func (r *FacilityRepository) GetFirst() (*models.Facility, error) {
    var facility models.Facility
    err := r.db.First(&facility).Error
    if errors.Is(err, gorm.ErrRecordNotFound) {
        return nil, nil
    }
    return &facility, err
}

func (r *FacilityRepository) List(page, pageSize int) ([]models.Facility, int64, error) {
    var facilities []models.Facility
    var total int64

    query := r.db.Model(&models.Facility{})
    query.Count(&total)

    err := query.Offset((page - 1) * pageSize).
        Limit(pageSize).
        Order("created_at desc").
        Find(&facilities).Error

    return facilities, total, err
}

func (r *FacilityRepository) Update(facility *models.Facility) error {
    return r.db.Save(facility).Error
}

func (r *FacilityRepository) Delete(id uint) error {
    return r.db.Delete(&models.Facility{}, id).Error
}

func (r *FacilityRepository) DB() *gorm.DB {
    return r.db
}

func (r *FacilityRepository) UploadImage(file *multipart.FileHeader, facilityID uint) (string, error) {
    uploadDir := filepath.Join("uploads", "facilities")
    if err := os.MkdirAll(uploadDir, os.ModePerm); err != nil {
        return "", err
    }

    ext := filepath.Ext(file.Filename)
    filename := strings.ReplaceAll(strings.ToLower(file.Filename), ext, "")
    filename = strings.ReplaceAll(filename, " ", "-")
    newFilename := fmt.Sprintf("%d-%s-%d%s", facilityID, filename, time.Now().Unix(), ext)

    filePath := filepath.Join(uploadDir, newFilename)
    if err := r.saveUploadedFile(file, filePath); err != nil {
        return "", err
    }

    return newFilename, nil
}

func (r *FacilityRepository) saveUploadedFile(file *multipart.FileHeader, dst string) error {
    src, err := file.Open()
    if err != nil {
        return err
    }
    defer src.Close()

    out, err := os.Create(dst)
    if err != nil {
        return err
    }
    defer out.Close()

    _, err = io.Copy(out, src)
    return err
}