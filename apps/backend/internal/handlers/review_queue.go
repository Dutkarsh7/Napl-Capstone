package handlers

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"smart-pharmacy/apps/backend/internal/db"
	"smart-pharmacy/apps/backend/internal/fsclient"
	"smart-pharmacy/apps/backend/internal/middleware"
	"smart-pharmacy/apps/backend/internal/models"
)

type ReviewQueueHandler struct {
	store    db.Store
	fsClient *fsclient.Client
}

func NewReviewQueueHandler(store db.Store, fs *fsclient.Client) *ReviewQueueHandler {
	return &ReviewQueueHandler{store: store, fsClient: fs}
}

func (h *ReviewQueueHandler) Create(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetUserFromContext(r.Context())
	if !ok || authUser == nil {
		JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 512*1024)
	var req models.CreateReviewQueueRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid review queue payload")
		return
	}

	req.RawMedicineInput = strings.TrimSpace(req.RawMedicineInput)
	req.SuggestedSaltOrComposition = strings.TrimSpace(req.SuggestedSaltOrComposition)
	req.Strength = strings.TrimSpace(req.Strength)
	req.UserNotes = strings.TrimSpace(req.UserNotes)

	if req.RawMedicineInput == "" {
		JSONError(w, http.StatusBadRequest, "Medicine name or raw input is required")
		return
	}
	if req.Quantity <= 0 {
		req.Quantity = 10
	}

	// Run F# functional validation on the proposed medicine item
	fsharpStatus := models.ValidationManualReview
	var fsharpNotes []string

	if h.fsClient != nil {
		patient := authUser.Email
		doctor := "AI Assistant Proposal"
		regNo := "PENDING-PHARMACIST"
		today := time.Now().UTC().Format("2006-01-02")
		medName := req.SuggestedSaltOrComposition
		if medName == "" {
			medName = req.RawMedicineInput
		}
		dosage := req.Strength
		if dosage == "" {
			dosage = "As directed"
		}
		qty := req.Quantity

		parsed := models.ParsedRawPrescription{
			PatientName: &patient,
			DoctorName:  &doctor,
			DoctorRegNo: &regNo,
			Date:        &today,
			Medicines: []models.ParsedRawMedicine{
				{Name: &medName, Dosage: &dosage, Quantity: &qty},
			},
		}
		if valResp, err := h.fsClient.Validate(r.Context(), parsed); err == nil {
			switch strings.ToLower(valResp.Status) {
			case "valid":
				fsharpStatus = models.ValidationValid
			case "incomplete":
				fsharpStatus = models.ValidationIncomplete
				for _, m := range valResp.Missing {
					fsharpNotes = append(fsharpNotes, "Missing: "+m)
				}
			case "invalid":
				fsharpStatus = models.ValidationInvalid
				for _, issue := range valResp.Issues {
					fsharpNotes = append(fsharpNotes, fmt.Sprintf("%s: %s", issue.Field, issue.Reason))
				}
			}
		} else {
			fsharpNotes = append(fsharpNotes, "F# service unreachable; queued for manual pharmacist review")
		}
	}

	item := models.ReviewQueueItem{
		UserID:                     authUser.UserID,
		RawMedicineInput:           req.RawMedicineInput,
		SuggestedSaltOrComposition: req.SuggestedSaltOrComposition,
		Strength:                   req.Strength,
		Quantity:                   req.Quantity,
		UserNotes:                  req.UserNotes,
		Status:                     models.ReviewQueuePending,
		FSharpValidationStatus:     fsharpStatus,
		FSharpNotes:                fsharpNotes,
	}

	if err := h.store.CreateReviewQueueItem(r.Context(), &item); err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to queue medicine for review")
		return
	}

	JSONResponse(w, http.StatusCreated, item)
}

func (h *ReviewQueueHandler) Mine(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetUserFromContext(r.Context())
	if !ok || authUser == nil {
		JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	list, err := h.store.ListReviewQueueByUser(r.Context(), authUser.UserID)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to load pending review queue")
		return
	}
	if list == nil {
		list = []models.ReviewQueueItem{}
	}

	JSONResponse(w, http.StatusOK, list)
}

func (h *ReviewQueueHandler) ListAll(w http.ResponseWriter, r *http.Request) {
	statusFilter := strings.TrimSpace(r.URL.Query().Get("status"))
	list, err := h.store.ListAllReviewQueue(r.Context(), statusFilter)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to list review queue")
		return
	}
	if list == nil {
		list = []models.ReviewQueueItem{}
	}

	JSONResponse(w, http.StatusOK, list)
}

func (h *ReviewQueueHandler) Review(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if id == "" {
		JSONError(w, http.StatusBadRequest, "Item ID is required")
		return
	}

	authUser, ok := middleware.GetUserFromContext(r.Context())
	if !ok || authUser == nil {
		JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 512*1024)
	var req models.ReviewOrderRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	action := strings.ToUpper(strings.TrimSpace(req.Action))
	note := strings.TrimSpace(req.Note)
	var approve bool
	switch action {
	case "APPROVE":
		approve = true
	case "REJECT":
		approve = false
		if note == "" {
			JSONError(w, http.StatusBadRequest, "A review note is required when rejecting an item")
			return
		}
	default:
		JSONError(w, http.StatusBadRequest, "Action must be APPROVE or REJECT")
		return
	}

	reviewerName := authUser.Email
	if u, err := h.store.GetUserByID(r.Context(), authUser.UserID); err == nil && u.Name != "" {
		reviewerName = u.Name
	}

	updated, err := h.store.ReviewQueueAction(r.Context(), id, reviewerName, approve, note)
	if err != nil {
		switch {
		case errors.Is(err, db.ErrNotFound):
			JSONError(w, http.StatusNotFound, "Review item not found")
		case errors.Is(err, db.ErrAlreadyReviewed):
			JSONError(w, http.StatusConflict, err.Error())
		default:
			JSONError(w, http.StatusInternalServerError, "Failed to submit review")
		}
		return
	}

	JSONResponse(w, http.StatusOK, updated)
}
