package handlers

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"
	"smart-pharmacy/apps/backend/internal/db"
	"smart-pharmacy/apps/backend/internal/fsclient"
	"smart-pharmacy/apps/backend/internal/geminiclient"
	"smart-pharmacy/apps/backend/internal/middleware"
	"smart-pharmacy/apps/backend/internal/models"
)

type PrescriptionsHandler struct {
	store        db.Store
	uploadDir    string
	geminiClient *geminiclient.Client
	fsClient     *fsclient.Client
}

func NewPrescriptionsHandler(store db.Store, uploadDir string, gemini *geminiclient.Client, fs *fsclient.Client) *PrescriptionsHandler {
	return &PrescriptionsHandler{
		store:        store,
		uploadDir:    uploadDir,
		geminiClient: gemini,
		fsClient:     fs,
	}
}

// 5 MB max file size
const maxUploadSize = 5 * 1024 * 1024

func (h *PrescriptionsHandler) Upload(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetUserFromContext(r.Context())
	if !ok || authUser == nil {
		JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxUploadSize+1024*1024)
	if err := r.ParseMultipartForm(maxUploadSize); err != nil {
		JSONError(w, http.StatusBadRequest, "File size exceeds 5MB limit or invalid form")
		return
	}

	file, handler, err := r.FormFile("file")
	if err != nil {
		JSONError(w, http.StatusBadRequest, "Prescription file is required (form field 'file')")
		return
	}
	defer file.Close()

	if handler.Size > maxUploadSize {
		JSONError(w, http.StatusBadRequest, "File size exceeds 5 MB limit")
		return
	}

	// Sniff first 512 bytes to verify real MIME type
	sniffBuffer := make([]byte, 512)
	n, err := file.Read(sniffBuffer)
	if err != nil && err != io.EOF {
		JSONError(w, http.StatusInternalServerError, "Failed to read uploaded file")
		return
	}
	sniffBuffer = sniffBuffer[:n]

	if seeker, ok := file.(io.Seeker); ok {
		if _, err := seeker.Seek(0, io.SeekStart); err != nil {
			JSONError(w, http.StatusInternalServerError, "Failed to process uploaded file")
			return
		}
	} else {
		JSONError(w, http.StatusInternalServerError, "Stream processing error")
		return
	}

	contentType := http.DetectContentType(sniffBuffer)
	ext := strings.ToLower(filepath.Ext(handler.Filename))

	var validExt string
	switch {
	case strings.HasPrefix(contentType, "image/jpeg"):
		validExt = ".jpg"
	case strings.HasPrefix(contentType, "image/png"):
		validExt = ".png"
	case strings.HasPrefix(contentType, "application/pdf") || (ext == ".pdf" && strings.Contains(string(sniffBuffer), "%PDF")):
		validExt = ".pdf"
	default:
		JSONError(w, http.StatusBadRequest, fmt.Sprintf("Unsupported file type: detected %s. Only JPEG, PNG, and PDF files are allowed", contentType))
		return
	}

	if err := os.MkdirAll(h.uploadDir, 0755); err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to prepare storage directory")
		return
	}

	destPath := filepath.Join(h.uploadDir, fmt.Sprintf("%s%s", uuid.NewString(), validExt))
	dst, err := os.Create(destPath)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to save prescription file")
		return
	}

	if _, err := io.Copy(dst, file); err != nil {
		_ = dst.Close()
		_ = os.Remove(destPath)
		JSONError(w, http.StatusInternalServerError, "Failed to write file to disk")
		return
	}
	_ = dst.Close()

	prescription := models.Prescription{
		PrescriptionID:      uuid.NewString(),
		UserID:              authUser.UserID,
		FilePath:            destPath,
		ExtractedText:       "",
		PrescriptionType:    "unknown",
		ValidationStatus:    models.ValidationPending,
		EthicalAlternatives: []models.EthicalAlternative{},
		CreatedAt:           time.Now().UTC(),
	}

	h.processWithGeminiAndFSharp(r.Context(), &prescription)

	if err := h.store.CreatePrescription(r.Context(), &prescription); err != nil {
		_ = os.Remove(destPath)
		JSONError(w, http.StatusInternalServerError, "Failed to record prescription")
		return
	}

	JSONResponse(w, http.StatusCreated, prescription)
}

func (h *PrescriptionsHandler) processWithGeminiAndFSharp(ctx context.Context, rx *models.Prescription) {
	if h.geminiClient == nil || !h.geminiClient.IsConfigured() {
		rx.ExtractedText = "(Gemini API key not configured. Add GEMINI_API_KEY in smart-pharmacy/.env to read prescriptions and generate ethical medicines.)"
		rx.ValidationStatus = models.ValidationManualReview
		rx.ValidationNotes = []string{"GEMINI_API_KEY is missing in .env"}
		return
	}

	analysis, err := h.geminiClient.AnalyzePrescription(ctx, rx.FilePath)
	if err != nil {
		log.Printf("[Gemini] Prescription analysis failed for %s: %v", rx.PrescriptionID, err)
		safeMsg := sanitizeUserFacingError(err.Error())
		rx.ExtractedText = fmt.Sprintf("(Gemini prescription reading failed: %s)", safeMsg)
		rx.ValidationStatus = models.ValidationManualReview
		rx.ValidationNotes = []string{safeMsg}
		return
	}

	rx.ExtractedText = analysis.RawTranscription
	if analysis.PrescriptionType != "" {
		rx.PrescriptionType = analysis.PrescriptionType
	}
	if analysis.PatientName != nil {
		rx.PatientName = strings.TrimSpace(*analysis.PatientName)
	}
	if analysis.DoctorName != nil {
		rx.DoctorName = strings.TrimSpace(*analysis.DoctorName)
	}
	if analysis.Date != nil {
		rx.Date = strings.TrimSpace(*analysis.Date)
	}

	// Build F# validation payload and call F# Giraffe microservice
	parsed := models.ParsedRawPrescription{
		PatientName: analysis.PatientName,
		DoctorName:  analysis.DoctorName,
		DoctorRegNo: analysis.DoctorRegNo,
		Date:        analysis.Date,
	}
	for _, item := range analysis.Items {
		name := item.EthicalName
		if name == "" {
			name = item.PrescribedName
		}
		dosage := item.Dosage
		qty := item.Quantity
		if qty <= 0 {
			qty = 10
		}
		parsed.Medicines = append(parsed.Medicines, models.ParsedRawMedicine{
			Name:     &name,
			Dosage:   &dosage,
			Quantity: &qty,
		})
	}

	if h.fsClient != nil {
		valResp, valErr := h.fsClient.Validate(ctx, parsed)
		if valErr != nil {
			log.Printf("[F# Validation] Unreachable for %s: %v -> MANUAL_REVIEW", rx.PrescriptionID, valErr)
			rx.ValidationStatus = models.ValidationManualReview
			rx.ValidationNotes = []string{"F# validation service unavailable; check port 5005"}
		} else {
			switch strings.ToLower(valResp.Status) {
			case "valid":
				rx.ValidationStatus = models.ValidationValid
			case "incomplete":
				rx.ValidationStatus = models.ValidationIncomplete
				for _, m := range valResp.Missing {
					rx.ValidationNotes = append(rx.ValidationNotes, "Missing field: "+m)
				}
			case "invalid":
				rx.ValidationStatus = models.ValidationInvalid
				for _, issue := range valResp.Issues {
					rx.ValidationNotes = append(rx.ValidationNotes, fmt.Sprintf("%s: %s", issue.Field, issue.Reason))
				}
			default:
				rx.ValidationStatus = models.ValidationManualReview
			}
		}
	} else {
		rx.ValidationStatus = models.ValidationManualReview
	}

	// Generate and auto-add ethical medicines to the Medicines Catalogue
	for _, item := range analysis.Items {
		ethicalName := strings.TrimSpace(item.EthicalName)
		if ethicalName == "" {
			ethicalName = strings.TrimSpace(item.PrescribedName)
		}
		genericSalt := strings.TrimSpace(item.GenericSalt)
		if genericSalt == "" {
			genericSalt = ethicalName
		}
		ethicalPrice := item.EthicalPrice
		if ethicalPrice <= 0 {
			ethicalPrice = 15.00
		}
		qty := item.Quantity
		if qty <= 0 {
			qty = 10
		}

		isNRx := item.IsNRx || models.IsNRxSubstance(ethicalName, genericSalt) || models.IsNRxSubstance(item.PrescribedName, "")
		requiresRx := item.RequiresRx || isNRx

		alt := models.EthicalAlternative{
			PrescribedName:        item.PrescribedName,
			MedicineType:          item.MedicineType,
			EthicalName:           ethicalName,
			GenericSalt:           genericSalt,
			Dosage:                item.Dosage,
			Quantity:              qty,
			EstimatedBrandedPrice: item.EstimatedBrandedPrice,
			EthicalPrice:          ethicalPrice,
			RequiresRx:            requiresRx,
			IsNRx:                 isNRx,
			Description:           item.Description,
		}

		existing, findErr := h.store.FindMedicineByNameOrGeneric(ctx, ethicalName, genericSalt)
		if findErr == nil && existing != nil {
			alt.CatalogueMedicineID = existing.MedicineID
			alt.AddedToCatalogue = false
			if existing.IsNRx {
				alt.IsNRx = true
			}
		} else {
			desc := strings.TrimSpace(item.Description)
			if desc == "" {
				desc = fmt.Sprintf("Ethical generic equivalent for %s (%s)", item.PrescribedName, genericSalt)
			}
			newMed := models.Medicine{
				Name:        ethicalName,
				GenericName: genericSalt,
				Description: desc,
				Price:       ethicalPrice,
				StockQty:    50,
				RequiresRx:  requiresRx,
				IsNRx:       isNRx,
				IsEthical:   true,
				SourceBrand: item.PrescribedName,
				CreatedAt:   time.Now().UTC(),
			}
			if createErr := h.store.CreateMedicine(ctx, &newMed); createErr == nil {
				alt.CatalogueMedicineID = newMed.MedicineID
				alt.AddedToCatalogue = true
			}
		}

		rx.EthicalAlternatives = append(rx.EthicalAlternatives, alt)
	}
}

func (h *PrescriptionsHandler) Mine(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetUserFromContext(r.Context())
	if !ok || authUser == nil {
		JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	prescriptions, err := h.store.ListPrescriptionsByUser(r.Context(), authUser.UserID)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to retrieve prescriptions")
		return
	}
	if prescriptions == nil {
		prescriptions = []models.Prescription{}
	}

	JSONResponse(w, http.StatusOK, prescriptions)
}

func (h *PrescriptionsHandler) GetByID(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if id == "" {
		JSONError(w, http.StatusBadRequest, "Prescription ID is required")
		return
	}

	rx, err := h.store.GetPrescriptionByID(r.Context(), id)
	if err != nil {
		if errors.Is(err, db.ErrNotFound) {
			JSONError(w, http.StatusNotFound, "Prescription not found")
			return
		}
		JSONError(w, http.StatusInternalServerError, "Failed to retrieve prescription")
		return
	}

	authUser, ok := middleware.GetUserFromContext(r.Context())
	if !ok || authUser == nil {
		JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	if rx.UserID != authUser.UserID && authUser.Role != models.RolePharmacist {
		JSONError(w, http.StatusForbidden, "Access denied")
		return
	}

	JSONResponse(w, http.StatusOK, rx)
}

func (h *PrescriptionsHandler) ServeFile(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if id == "" {
		JSONError(w, http.StatusBadRequest, "Prescription ID is required")
		return
	}

	rx, err := h.store.GetPrescriptionByID(r.Context(), id)
	if err != nil {
		if errors.Is(err, db.ErrNotFound) {
			JSONError(w, http.StatusNotFound, "Prescription not found")
			return
		}
		JSONError(w, http.StatusInternalServerError, "Failed to retrieve prescription")
		return
	}

	authUser, ok := middleware.GetUserFromContext(r.Context())
	if !ok || authUser == nil {
		JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	if rx.UserID != authUser.UserID && authUser.Role != models.RolePharmacist {
		JSONError(w, http.StatusForbidden, "Access denied")
		return
	}

	http.ServeFile(w, r, rx.FilePath)
}

var (
	rawURLRegex = regexp.MustCompile(`https?://[^\s"']+`)
	rawKeyRegex = regexp.MustCompile(`([?&]key=)[^\s&"']+`)
)

func sanitizeUserFacingError(msg string) string {
	msg = rawKeyRegex.ReplaceAllString(msg, "${1}[REDACTED]")
	msg = rawURLRegex.ReplaceAllString(msg, "[redacted-url]")
	return msg
}
