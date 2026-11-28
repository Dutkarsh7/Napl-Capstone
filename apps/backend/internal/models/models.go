package models

import (
	"time"
)

type UserRole string

const (
	RoleCustomer   UserRole = "customer"
	RolePharmacist UserRole = "pharmacist"
)

type User struct {
	UserID       string    `json:"user_id"`
	Name         string    `json:"name"`
	Email        string    `json:"email"`
	PasswordHash string    `json:"-"`
	Role         UserRole  `json:"role"`
	CreatedAt    time.Time `json:"created_at"`
}

type Medicine struct {
	MedicineID  string    `json:"medicine_id"`
	Name        string    `json:"name"`
	GenericName string    `json:"generic_name"`
	Description string    `json:"description"`
	Price       float64   `json:"price"`
	StockQty    int       `json:"stock_qty"`
	RequiresRx  bool      `json:"requires_rx"`
	IsEthical   bool      `json:"is_ethical"`
	SourceBrand string    `json:"source_brand,omitempty"`
	CreatedAt   time.Time `json:"created_at"`
}

type ValidationStatus string

const (
	ValidationPending      ValidationStatus = "PENDING"
	ValidationValid        ValidationStatus = "VALID"
	ValidationIncomplete   ValidationStatus = "INCOMPLETE"
	ValidationInvalid      ValidationStatus = "INVALID"
	ValidationManualReview ValidationStatus = "MANUAL_REVIEW"
)

type EthicalAlternative struct {
	PrescribedName        string  `json:"prescribed_name"`
	MedicineType          string  `json:"medicine_type"`
	EthicalName           string  `json:"ethical_name"`
	GenericSalt           string  `json:"generic_salt"`
	Dosage                string  `json:"dosage"`
	Quantity              int     `json:"quantity"`
	EstimatedBrandedPrice float64 `json:"estimated_branded_price"`
	EthicalPrice          float64 `json:"ethical_price"`
	RequiresRx            bool    `json:"requires_rx"`
	Description           string  `json:"description"`
	CatalogueMedicineID   string  `json:"catalogue_medicine_id"`
	AddedToCatalogue      bool    `json:"added_to_catalogue"`
}

type Prescription struct {
	PrescriptionID      string               `json:"prescription_id"`
	UserID              string               `json:"user_id"`
	FilePath            string               `json:"file_path"`
	ExtractedText       string               `json:"extracted_text"`
	PrescriptionType    string               `json:"prescription_type"`
	PatientName         string               `json:"patient_name,omitempty"`
	DoctorName          string               `json:"doctor_name,omitempty"`
	Date                string               `json:"date,omitempty"`
	ValidationStatus    ValidationStatus     `json:"validation_status"`
	ValidationNotes     []string             `json:"validation_notes,omitempty"`
	EthicalAlternatives []EthicalAlternative `json:"ethical_alternatives"`
	CreatedAt           time.Time            `json:"created_at"`
}

type OrderStatus string

const (
	OrderInReview OrderStatus = "IN_REVIEW"
	OrderApproved OrderStatus = "APPROVED"
	OrderRejected OrderStatus = "REJECTED"
)

type OrderItem struct {
	MedicineID   string  `json:"medicine_id"`
	MedicineName string  `json:"medicine_name"`
	GenericName  string  `json:"generic_name"`
	IsEthical    bool    `json:"is_ethical"`
	RequiresRx   bool    `json:"requires_rx"`
	Quantity     int     `json:"quantity"`
	UnitPrice    float64 `json:"unit_price"`
}

type Order struct {
	OrderID        string      `json:"order_id"`
	UserID         string      `json:"user_id"`
	StudentName    string      `json:"student_name"`
	StudentEmail   string      `json:"student_email"`
	PrescriptionID *string     `json:"prescription_id,omitempty"`
	Items          []OrderItem `json:"items"`
	Total          float64     `json:"total"`
	Status         OrderStatus `json:"status"`
	ReviewedBy     string      `json:"reviewed_by,omitempty"`
	ReviewNote     string      `json:"review_note,omitempty"`
	CreatedAt      time.Time   `json:"created_at"`
	UpdatedAt      time.Time   `json:"updated_at"`
}

type CreateOrderItemRequest struct {
	MedicineID string `json:"medicine_id"`
	Quantity   int    `json:"quantity"`
}

type CreateOrderRequest struct {
	PrescriptionID *string                  `json:"prescription_id,omitempty"`
	Items          []CreateOrderItemRequest `json:"items"`
}

type ReviewOrderRequest struct {
	Action string `json:"action"` // "APPROVE" or "REJECT"
	Note   string `json:"note"`
}

type ReviewQueueStatus string

const (
	ReviewQueuePending  ReviewQueueStatus = "PENDING_REVIEW"
	ReviewQueueApproved ReviewQueueStatus = "APPROVED"
	ReviewQueueRejected ReviewQueueStatus = "REJECTED"
)

type ReviewQueueItem struct {
	ItemID                   string            `json:"item_id"`
	UserID                   string            `json:"user_id"`
	StudentName              string            `json:"student_name"`
	StudentEmail             string            `json:"student_email"`
	RawMedicineInput         string            `json:"raw_medicine_input"`
	SuggestedSaltOrComposition string          `json:"suggested_salt_or_composition"`
	Strength                 string            `json:"strength"`
	Quantity                 int               `json:"quantity"`
	UserNotes                string            `json:"user_notes"`
	Status                   ReviewQueueStatus `json:"status"`
	FSharpValidationStatus   ValidationStatus  `json:"fsharp_validation_status"`
	FSharpNotes              []string          `json:"fsharp_notes,omitempty"`
	ReviewedBy               string            `json:"reviewed_by,omitempty"`
	ReviewNote               string            `json:"review_note,omitempty"`
	CreatedAt                time.Time         `json:"created_at"`
}

type CreateReviewQueueRequest struct {
	RawMedicineInput           string `json:"raw_medicine_input"`
	SuggestedSaltOrComposition string `json:"suggested_salt_or_composition"`
	Strength                   string `json:"strength"`
	Quantity                   int    `json:"quantity"`
	UserNotes                  string `json:"user_notes"`
}

type RegisterRequest struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type AuthResponse struct {
	Token string `json:"token"`
	User  User   `json:"user"`
}
