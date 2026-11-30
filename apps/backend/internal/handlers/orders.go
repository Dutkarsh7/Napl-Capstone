package handlers

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"smart-pharmacy/apps/backend/internal/db"
	"smart-pharmacy/apps/backend/internal/middleware"
	"smart-pharmacy/apps/backend/internal/models"
)

type OrdersHandler struct {
	store db.Store
}

func NewOrdersHandler(store db.Store) *OrdersHandler {
	return &OrdersHandler{store: store}
}

func (h *OrdersHandler) Create(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetUserFromContext(r.Context())
	if !ok || authUser == nil {
		JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 1024*1024)
	var req models.CreateOrderRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		JSONError(w, http.StatusBadRequest, "Invalid request payload")
		return
	}

	if len(req.Items) == 0 {
		JSONError(w, http.StatusBadRequest, "Cart is empty. Add at least one medicine to place an order")
		return
	}

	order, err := h.store.CreateOrder(r.Context(), authUser.UserID, req.PrescriptionID, req.Items)
	if err != nil {
		switch {
		case errors.Is(err, db.ErrNRxNotSoldOnline):
			JSONError(w, http.StatusForbidden, err.Error())
		case errors.Is(err, db.ErrNotFound), errors.Is(err, db.ErrInsufficientStock):
			JSONError(w, http.StatusBadRequest, err.Error())
		default:
			JSONError(w, http.StatusBadRequest, err.Error())
		}
		return
	}

	JSONResponse(w, http.StatusCreated, order)
}

func (h *OrdersHandler) Mine(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetUserFromContext(r.Context())
	if !ok || authUser == nil {
		JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	orders, err := h.store.ListOrdersByUser(r.Context(), authUser.UserID)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to retrieve orders")
		return
	}
	if orders == nil {
		orders = []models.Order{}
	}

	JSONResponse(w, http.StatusOK, orders)
}

func (h *OrdersHandler) ListAll(w http.ResponseWriter, r *http.Request) {
	statusFilter := strings.TrimSpace(r.URL.Query().Get("status"))
	orders, err := h.store.ListAllOrders(r.Context(), statusFilter)
	if err != nil {
		JSONError(w, http.StatusInternalServerError, "Failed to list orders for review")
		return
	}
	if orders == nil {
		orders = []models.Order{}
	}

	JSONResponse(w, http.StatusOK, orders)
}

func (h *OrdersHandler) Review(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if id == "" {
		JSONError(w, http.StatusBadRequest, "Order ID is required")
		return
	}

	authUser, ok := middleware.GetUserFromContext(r.Context())
	if !ok || authUser == nil {
		JSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 1024*1024)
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
			JSONError(w, http.StatusBadRequest, "A review note is required when rejecting an order")
			return
		}
	default:
		JSONError(w, http.StatusBadRequest, "Action must be APPROVE or REJECT")
		return
	}

	reviewerName := authUser.Email
	if userObj, err := h.store.GetUserByID(r.Context(), authUser.UserID); err == nil && userObj.Name != "" {
		reviewerName = userObj.Name
	}

	updated, err := h.store.ReviewOrder(r.Context(), id, reviewerName, approve, note)
	if err != nil {
		switch {
		case errors.Is(err, db.ErrNotFound):
			JSONError(w, http.StatusNotFound, "Order not found")
		case errors.Is(err, db.ErrAlreadyReviewed), errors.Is(err, db.ErrInsufficientStock):
			JSONError(w, http.StatusConflict, err.Error())
		default:
			JSONError(w, http.StatusInternalServerError, "Failed to review order")
		}
		return
	}

	JSONResponse(w, http.StatusOK, updated)
}
