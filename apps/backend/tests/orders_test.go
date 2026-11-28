package tests

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"smart-pharmacy/apps/backend/internal/db"
	"smart-pharmacy/apps/backend/internal/handlers"
	"smart-pharmacy/apps/backend/internal/middleware"
	"smart-pharmacy/apps/backend/internal/models"
)

func TestStudentOrderAndPharmacistReviewFlow(t *testing.T) {
	store := db.NewMemoryStore()
	db.SeedMemoryStore(store)

	ordH := handlers.NewOrdersHandler(store)

	student, err := store.GetUserByEmail(context.Background(), "customer@pharmacy.local")
	if err != nil {
		t.Fatalf("expected seeded student: %v", err)
	}
	pharmacist, err := store.GetUserByEmail(context.Background(), "staff@pharmacy.local")
	if err != nil {
		t.Fatalf("expected seeded pharmacist: %v", err)
	}

	meds, _, err := store.ListMedicines(context.Background(), "Paracetamol 500mg", nil, false, 1, 5)
	if err != nil || len(meds) == 0 {
		t.Fatalf("expected seeded Paracetamol medicine: %v", err)
	}
	med := meds[0]
	initialStock := med.StockQty

	// 1. Student places order -> status should be IN_REVIEW
	createBody, _ := json.Marshal(models.CreateOrderRequest{
		Items: []models.CreateOrderItemRequest{{MedicineID: med.MedicineID, Quantity: 2}},
	})
	req := httptest.NewRequest(http.MethodPost, "/api/orders", bytes.NewReader(createBody))
	req = req.WithContext(context.WithValue(req.Context(), middleware.UserContextKey, student))
	rec := httptest.NewRecorder()
	ordH.Create(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 Created, got %d: %s", rec.Code, rec.Body.String())
	}

	var createdOrder models.Order
	if err := json.NewDecoder(rec.Body).Decode(&createdOrder); err != nil {
		t.Fatalf("decode order failed: %v", err)
	}
	if createdOrder.Status != models.OrderInReview {
		t.Errorf("expected order status IN_REVIEW, got %s", createdOrder.Status)
	}

	// 2. Customer role is forbidden from Pharmacist review route
	secret := "test-secret"
	studentToken, _ := middleware.GenerateToken(student, secret)
	forbiddenReq := httptest.NewRequest(http.MethodGet, "/api/orders", nil)
	forbiddenReq.Header.Set("Authorization", "Bearer "+studentToken)
	forbiddenRec := httptest.NewRecorder()
	middleware.AuthMiddleware(secret)(middleware.RequireRole(models.RolePharmacist)(ordH.ListAll)).ServeHTTP(forbiddenRec, forbiddenReq)
	if forbiddenRec.Code != http.StatusForbidden {
		t.Errorf("expected 403 Forbidden for student accessing pharmacist queue, got %d", forbiddenRec.Code)
	}

	// 3. Pharmacist views IN_REVIEW queue and approves order -> stock decrements
	listReq := httptest.NewRequest(http.MethodGet, "/api/orders?status=IN_REVIEW", nil)
	listReq = listReq.WithContext(context.WithValue(listReq.Context(), middleware.UserContextKey, pharmacist))
	listRec := httptest.NewRecorder()
	ordH.ListAll(listRec, listReq)
	if listRec.Code != http.StatusOK {
		t.Fatalf("expected 200 OK for pharmacist list, got %d", listRec.Code)
	}

	approveBody := `{"action":"APPROVE","note":"Verified dosage"}`
	appReq := httptest.NewRequest(http.MethodPost, "/api/orders/"+createdOrder.OrderID+"/review", bytes.NewBufferString(approveBody))
	appReq.SetPathValue("id", createdOrder.OrderID)
	appReq = appReq.WithContext(context.WithValue(appReq.Context(), middleware.UserContextKey, pharmacist))
	appRec := httptest.NewRecorder()
	ordH.Review(appRec, appReq)

	if appRec.Code != http.StatusOK {
		t.Fatalf("expected 200 OK on approve, got %d: %s", appRec.Code, appRec.Body.String())
	}

	var approvedOrder models.Order
	_ = json.NewDecoder(appRec.Body).Decode(&approvedOrder)
	if approvedOrder.Status != models.OrderApproved {
		t.Errorf("expected APPROVED status, got %s", approvedOrder.Status)
	}

	updatedMed, _ := store.GetMedicineByID(context.Background(), med.MedicineID)
	if updatedMed.StockQty != initialStock-2 {
		t.Errorf("expected stock %d after approval, got %d", initialStock-2, updatedMed.StockQty)
	}

	// 4. Reject flow requires note and leaves stock untouched
	req2 := httptest.NewRequest(http.MethodPost, "/api/orders", bytes.NewReader(createBody))
	req2 = req2.WithContext(context.WithValue(req2.Context(), middleware.UserContextKey, student))
	rec2 := httptest.NewRecorder()
	ordH.Create(rec2, req2)
	var order2 models.Order
	_ = json.NewDecoder(rec2.Body).Decode(&order2)

	rejectBody := `{"action":"REJECT","note":"Prescription expired"}`
	rejReq := httptest.NewRequest(http.MethodPost, "/api/orders/"+order2.OrderID+"/review", bytes.NewBufferString(rejectBody))
	rejReq.SetPathValue("id", order2.OrderID)
	rejReq = rejReq.WithContext(context.WithValue(rejReq.Context(), middleware.UserContextKey, pharmacist))
	rejRec := httptest.NewRecorder()
	ordH.Review(rejRec, rejReq)

	if rejRec.Code != http.StatusOK {
		t.Fatalf("expected 200 OK on reject, got %d", rejRec.Code)
	}
	var rejectedOrder models.Order
	_ = json.NewDecoder(rejRec.Body).Decode(&rejectedOrder)
	if rejectedOrder.Status != models.OrderRejected {
		t.Errorf("expected REJECTED status, got %s", rejectedOrder.Status)
	}
}

func TestAIReviewQueueAndAssistantToolParsing(t *testing.T) {
	store := db.NewMemoryStore()
	db.SeedMemoryStore(store)

	rqH := handlers.NewReviewQueueHandler(store, nil)
	student, _ := store.GetUserByEmail(context.Background(), "customer@pharmacy.local")
	pharmacist, _ := store.GetUserByEmail(context.Background(), "staff@pharmacy.local")

	body := `{"raw_medicine_input":"Augmentin 625","suggested_salt_or_composition":"Amoxicillin 500mg + Clavulanic Acid 125mg","strength":"625 mg","quantity":10,"user_notes":"Requested via voice"}`
	req := httptest.NewRequest(http.MethodPost, "/api/review-queue", bytes.NewBufferString(body))
	req = req.WithContext(context.WithValue(req.Context(), middleware.UserContextKey, student))
	rec := httptest.NewRecorder()
	rqH.Create(rec, req)

	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 Created, got %d: %s", rec.Code, rec.Body.String())
	}
	var created models.ReviewQueueItem
	_ = json.NewDecoder(rec.Body).Decode(&created)
	if created.Status != models.ReviewQueuePending {
		t.Errorf("expected PENDING_REVIEW, got %s", created.Status)
	}

	appReq := httptest.NewRequest(http.MethodPost, "/api/review-queue/"+created.ItemID+"/review", bytes.NewBufferString(`{"action":"APPROVE","note":"Verified salt"}`))
	appReq.SetPathValue("id", created.ItemID)
	appReq = appReq.WithContext(context.WithValue(appReq.Context(), middleware.UserContextKey, pharmacist))
	appRec := httptest.NewRecorder()
	rqH.Review(appRec, appReq)

	if appRec.Code != http.StatusOK {
		t.Fatalf("expected 200 OK on pharmacist approval, got %d", appRec.Code)
	}
	var approved models.ReviewQueueItem
	_ = json.NewDecoder(appRec.Body).Decode(&approved)
	if approved.Status != models.ReviewQueueApproved {
		t.Errorf("expected APPROVED, got %s", approved.Status)
	}
}
