package db

import (
	"context"
	"errors"

	"smart-pharmacy/apps/backend/internal/models"
)

var (
	ErrNotFound          = errors.New("record not found")
	ErrConflict          = errors.New("record already exists")
	ErrInsufficientStock = errors.New("insufficient stock for medicine")
	ErrAlreadyReviewed   = errors.New("order has already been reviewed")
)

type Store interface {
	// Users
	CreateUser(ctx context.Context, u *models.User) error
	GetUserByEmail(ctx context.Context, email string) (*models.User, error)
	GetUserByID(ctx context.Context, id string) (*models.User, error)

	// Medicines
	ListMedicines(ctx context.Context, query string, rxFilter *bool, ethicalOnly bool, page, limit int) ([]models.Medicine, int, error)
	GetMedicineByID(ctx context.Context, id string) (*models.Medicine, error)
	FindMedicineByNameOrGeneric(ctx context.Context, name, genericName string) (*models.Medicine, error)
	CreateMedicine(ctx context.Context, m *models.Medicine) error

	// Prescriptions
	CreatePrescription(ctx context.Context, p *models.Prescription) error
	GetPrescriptionByID(ctx context.Context, id string) (*models.Prescription, error)
	ListPrescriptionsByUser(ctx context.Context, userID string) ([]models.Prescription, error)
	UpdatePrescription(ctx context.Context, p *models.Prescription) error

	// Orders (Student Checkout -> Pharmacist Review)
	CreateOrder(ctx context.Context, userID string, prescriptionID *string, items []models.CreateOrderItemRequest) (*models.Order, error)
	GetOrderByID(ctx context.Context, id string) (*models.Order, error)
	ListOrdersByUser(ctx context.Context, userID string) ([]models.Order, error)
	ListAllOrders(ctx context.Context, statusFilter string) ([]models.Order, error)
	ReviewOrder(ctx context.Context, orderID string, pharmacistName string, approve bool, note string) (*models.Order, error)

	// AI Proposed Medicines Pending Review Queue
	CreateReviewQueueItem(ctx context.Context, item *models.ReviewQueueItem) error
	ListReviewQueueByUser(ctx context.Context, userID string) ([]models.ReviewQueueItem, error)
	ListAllReviewQueue(ctx context.Context, statusFilter string) ([]models.ReviewQueueItem, error)
	ReviewQueueAction(ctx context.Context, itemID string, pharmacistName string, approve bool, note string) (*models.ReviewQueueItem, error)

	Close()
}
