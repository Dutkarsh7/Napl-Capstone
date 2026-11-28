package db

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"smart-pharmacy/apps/backend/internal/models"
)

type MemoryStore struct {
	mu            sync.RWMutex
	users         map[string]*models.User
	usersByEmail  map[string]string
	medicines     map[string]*models.Medicine
	prescriptions map[string]*models.Prescription
	orders        map[string]*models.Order
	reviewQueue   map[string]*models.ReviewQueueItem
}

func NewMemoryStore() *MemoryStore {
	return &MemoryStore{
		users:         make(map[string]*models.User),
		usersByEmail:  make(map[string]string),
		medicines:     make(map[string]*models.Medicine),
		prescriptions: make(map[string]*models.Prescription),
		orders:        make(map[string]*models.Order),
		reviewQueue:   make(map[string]*models.ReviewQueueItem),
	}
}

func (m *MemoryStore) Close() {}

// Users

func (m *MemoryStore) CreateUser(ctx context.Context, u *models.User) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	email := strings.ToLower(strings.TrimSpace(u.Email))
	if _, exists := m.usersByEmail[email]; exists {
		return ErrConflict
	}
	if u.UserID == "" {
		u.UserID = uuid.NewString()
	}
	if u.Role == "" {
		u.Role = models.RoleCustomer
	}
	if u.CreatedAt.IsZero() {
		u.CreatedAt = time.Now().UTC()
	}
	cp := *u
	cp.Email = email
	m.users[u.UserID] = &cp
	m.usersByEmail[email] = u.UserID
	return nil
}

func (m *MemoryStore) GetUserByEmail(ctx context.Context, email string) (*models.User, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	id, exists := m.usersByEmail[strings.ToLower(strings.TrimSpace(email))]
	if !exists {
		return nil, ErrNotFound
	}
	u := *m.users[id]
	return &u, nil
}

func (m *MemoryStore) GetUserByID(ctx context.Context, id string) (*models.User, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	u, exists := m.users[id]
	if !exists {
		return nil, ErrNotFound
	}
	cp := *u
	return &cp, nil
}

// Medicines

func (m *MemoryStore) ListMedicines(ctx context.Context, query string, rxFilter *bool, ethicalOnly bool, page, limit int) ([]models.Medicine, int, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	var filtered []models.Medicine
	q := strings.ToLower(strings.TrimSpace(query))
	for _, med := range m.medicines {
		if rxFilter != nil && med.RequiresRx != *rxFilter {
			continue
		}
		if ethicalOnly && !med.IsEthical {
			continue
		}
		if q == "" ||
			strings.Contains(strings.ToLower(med.Name), q) ||
			strings.Contains(strings.ToLower(med.GenericName), q) ||
			strings.Contains(strings.ToLower(med.SourceBrand), q) {
			filtered = append(filtered, *med)
		}
	}

	sort.Slice(filtered, func(i, j int) bool {
		if filtered[i].IsEthical != filtered[j].IsEthical {
			return filtered[i].IsEthical
		}
		return filtered[i].Name < filtered[j].Name
	})

	total := len(filtered)
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}
	start := (page - 1) * limit
	if start >= total {
		return []models.Medicine{}, total, nil
	}
	end := start + limit
	if end > total {
		end = total
	}
	return filtered[start:end], total, nil
}

func (m *MemoryStore) GetMedicineByID(ctx context.Context, id string) (*models.Medicine, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	med, exists := m.medicines[id]
	if !exists {
		return nil, ErrNotFound
	}
	cp := *med
	return &cp, nil
}

func (m *MemoryStore) FindMedicineByNameOrGeneric(ctx context.Context, name, genericName string) (*models.Medicine, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	nLower := strings.ToLower(strings.TrimSpace(name))
	gLower := strings.ToLower(strings.TrimSpace(genericName))

	for _, med := range m.medicines {
		if nLower != "" && strings.EqualFold(strings.TrimSpace(med.Name), nLower) {
			cp := *med
			return &cp, nil
		}
	}
	if gLower != "" {
		for _, med := range m.medicines {
			if strings.EqualFold(strings.TrimSpace(med.GenericName), gLower) &&
				(nLower == "" || strings.Contains(strings.ToLower(med.Name), gLower)) {
				cp := *med
				return &cp, nil
			}
		}
	}
	return nil, ErrNotFound
}

func (m *MemoryStore) CreateMedicine(ctx context.Context, med *models.Medicine) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	if med.MedicineID == "" {
		med.MedicineID = uuid.NewString()
	}
	if med.CreatedAt.IsZero() {
		med.CreatedAt = time.Now().UTC()
	}
	cp := *med
	m.medicines[med.MedicineID] = &cp
	return nil
}

// Prescriptions

func (m *MemoryStore) CreatePrescription(ctx context.Context, p *models.Prescription) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	if p.PrescriptionID == "" {
		p.PrescriptionID = uuid.NewString()
	}
	if p.CreatedAt.IsZero() {
		p.CreatedAt = time.Now().UTC()
	}
	cp := *p
	m.prescriptions[p.PrescriptionID] = &cp
	return nil
}

func (m *MemoryStore) GetPrescriptionByID(ctx context.Context, id string) (*models.Prescription, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	p, exists := m.prescriptions[id]
	if !exists {
		return nil, ErrNotFound
	}
	cp := *p
	return &cp, nil
}

func (m *MemoryStore) ListPrescriptionsByUser(ctx context.Context, userID string) ([]models.Prescription, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	var list []models.Prescription
	for _, p := range m.prescriptions {
		if p.UserID == userID {
			list = append(list, *p)
		}
	}
	sort.Slice(list, func(i, j int) bool {
		return list[i].CreatedAt.After(list[j].CreatedAt)
	})
	return list, nil
}

func (m *MemoryStore) UpdatePrescription(ctx context.Context, p *models.Prescription) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	if _, exists := m.prescriptions[p.PrescriptionID]; !exists {
		return ErrNotFound
	}
	cp := *p
	m.prescriptions[p.PrescriptionID] = &cp
	return nil
}

// Orders

func (m *MemoryStore) CreateOrder(ctx context.Context, userID string, prescriptionID *string, items []models.CreateOrderItemRequest) (*models.Order, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	if len(items) == 0 {
		return nil, errors.New("cart cannot be empty")
	}

	// Consolidate duplicate medicine IDs
	qtyByMed := make(map[string]int)
	var medOrder []string
	for _, it := range items {
		if it.Quantity <= 0 {
			return nil, errors.New("quantity must be greater than zero")
		}
		if _, seen := qtyByMed[it.MedicineID]; !seen {
			medOrder = append(medOrder, it.MedicineID)
		}
		qtyByMed[it.MedicineID] += it.Quantity
	}

	var orderItems []models.OrderItem
	var total float64
	for _, medID := range medOrder {
		qty := qtyByMed[medID]
		med, exists := m.medicines[medID]
		if !exists {
			return nil, fmt.Errorf("%w: medicine %s", ErrNotFound, medID)
		}
		if med.StockQty < qty {
			return nil, fmt.Errorf("%w: %s (available %d, requested %d)", ErrInsufficientStock, med.Name, med.StockQty, qty)
		}
		total += med.Price * float64(qty)
		orderItems = append(orderItems, models.OrderItem{
			MedicineID:   med.MedicineID,
			MedicineName: med.Name,
			GenericName:  med.GenericName,
			IsEthical:    med.IsEthical,
			RequiresRx:   med.RequiresRx,
			Quantity:     qty,
			UnitPrice:    med.Price,
		})
	}

	if prescriptionID != nil && *prescriptionID != "" {
		rx, exists := m.prescriptions[*prescriptionID]
		if !exists || rx.UserID != userID {
			return nil, fmt.Errorf("%w: attached prescription not found", ErrNotFound)
		}
	}

	studentName := "Student"
	studentEmail := ""
	if u, ok := m.users[userID]; ok {
		studentName = u.Name
		studentEmail = u.Email
	}

	now := time.Now().UTC()
	ord := &models.Order{
		OrderID:        uuid.NewString(),
		UserID:         userID,
		StudentName:    studentName,
		StudentEmail:   studentEmail,
		PrescriptionID: prescriptionID,
		Items:          orderItems,
		Total:          total,
		Status:         models.OrderInReview,
		CreatedAt:      now,
		UpdatedAt:      now,
	}

	m.orders[ord.OrderID] = ord
	cp := *ord
	return &cp, nil
}

func (m *MemoryStore) GetOrderByID(ctx context.Context, id string) (*models.Order, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	ord, exists := m.orders[id]
	if !exists {
		return nil, ErrNotFound
	}
	cp := *ord
	return &cp, nil
}

func (m *MemoryStore) ListOrdersByUser(ctx context.Context, userID string) ([]models.Order, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	var list []models.Order
	for _, ord := range m.orders {
		if ord.UserID == userID {
			list = append(list, *ord)
		}
	}
	sort.Slice(list, func(i, j int) bool {
		return list[i].CreatedAt.After(list[j].CreatedAt)
	})
	return list, nil
}

func (m *MemoryStore) ListAllOrders(ctx context.Context, statusFilter string) ([]models.Order, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	filter := strings.ToUpper(strings.TrimSpace(statusFilter))
	var list []models.Order
	for _, ord := range m.orders {
		if filter != "" && string(ord.Status) != filter {
			continue
		}
		list = append(list, *ord)
	}
	sort.Slice(list, func(i, j int) bool {
		return list[i].CreatedAt.After(list[j].CreatedAt)
	})
	return list, nil
}

func (m *MemoryStore) ReviewOrder(ctx context.Context, orderID string, pharmacistName string, approve bool, note string) (*models.Order, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	ord, exists := m.orders[orderID]
	if !exists {
		return nil, ErrNotFound
	}
	if ord.Status != models.OrderInReview {
		return nil, ErrAlreadyReviewed
	}

	if approve {
		for _, it := range ord.Items {
			med, ok := m.medicines[it.MedicineID]
			if !ok {
				return nil, fmt.Errorf("%w: medicine %s", ErrNotFound, it.MedicineID)
			}
			if med.StockQty < it.Quantity {
				return nil, fmt.Errorf("%w: %s (available %d, requested %d)", ErrInsufficientStock, med.Name, med.StockQty, it.Quantity)
			}
		}
		for _, it := range ord.Items {
			m.medicines[it.MedicineID].StockQty -= it.Quantity
		}
		ord.Status = models.OrderApproved
		if note == "" {
			note = "Approved by pharmacist"
		}
	} else {
		ord.Status = models.OrderRejected
	}

	ord.ReviewedBy = pharmacistName
	ord.ReviewNote = note
	ord.UpdatedAt = time.Now().UTC()

	cp := *ord
	return &cp, nil
}

// Review Queue (AI Assistant Proposed Medicines)

func (m *MemoryStore) CreateReviewQueueItem(ctx context.Context, item *models.ReviewQueueItem) error {
	m.mu.Lock()
	defer m.mu.Unlock()

	if item.ItemID == "" {
		item.ItemID = uuid.NewString()
	}
	if item.CreatedAt.IsZero() {
		item.CreatedAt = time.Now().UTC()
	}
	if item.Status == "" {
		item.Status = models.ReviewQueuePending
	}
	if u, ok := m.users[item.UserID]; ok {
		item.StudentName = u.Name
		item.StudentEmail = u.Email
	}
	cp := *item
	m.reviewQueue[item.ItemID] = &cp
	return nil
}

func (m *MemoryStore) ListReviewQueueByUser(ctx context.Context, userID string) ([]models.ReviewQueueItem, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	var list []models.ReviewQueueItem
	for _, it := range m.reviewQueue {
		if it.UserID == userID {
			list = append(list, *it)
		}
	}
	sort.Slice(list, func(i, j int) bool {
		return list[i].CreatedAt.After(list[j].CreatedAt)
	})
	return list, nil
}

func (m *MemoryStore) ListAllReviewQueue(ctx context.Context, statusFilter string) ([]models.ReviewQueueItem, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()

	filter := strings.ToUpper(strings.TrimSpace(statusFilter))
	var list []models.ReviewQueueItem
	for _, it := range m.reviewQueue {
		if filter != "" && string(it.Status) != filter {
			continue
		}
		list = append(list, *it)
	}
	sort.Slice(list, func(i, j int) bool {
		return list[i].CreatedAt.After(list[j].CreatedAt)
	})
	return list, nil
}

func (m *MemoryStore) ReviewQueueAction(ctx context.Context, itemID string, pharmacistName string, approve bool, note string) (*models.ReviewQueueItem, error) {
	m.mu.Lock()
	defer m.mu.Unlock()

	it, exists := m.reviewQueue[itemID]
	if !exists {
		return nil, ErrNotFound
	}
	if it.Status != models.ReviewQueuePending {
		return nil, ErrAlreadyReviewed
	}
	if approve {
		it.Status = models.ReviewQueueApproved
		if note == "" {
			note = "Approved by pharmacist"
		}
	} else {
		it.Status = models.ReviewQueueRejected
	}
	it.ReviewedBy = pharmacistName
	it.ReviewNote = note
	cp := *it
	return &cp, nil
}
