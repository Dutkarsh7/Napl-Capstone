package tests

import (
	"bytes"
	"context"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"smart-pharmacy/apps/backend/internal/db"
	"smart-pharmacy/apps/backend/internal/fsclient"
	"smart-pharmacy/apps/backend/internal/geminiclient"
	"smart-pharmacy/apps/backend/internal/handlers"
	"smart-pharmacy/apps/backend/internal/middleware"
	"smart-pharmacy/apps/backend/internal/models"
)

func TestPrescriptionUploadAndEthicalGeneration(t *testing.T) {
	tempUploadDir, err := os.MkdirTemp("", "rx_test_uploads_*")
	if err != nil {
		t.Fatalf("failed to create temp dir: %v", err)
	}
	defer os.RemoveAll(tempUploadDir)

	store := db.NewMemoryStore()
	handler := handlers.NewPrescriptionsHandler(store, tempUploadDir, nil, nil)

	user := &models.User{
		UserID: "user-upload-test",
		Email:  "uploader@test.local",
		Role:   models.RoleCustomer,
	}

	sendUpload := func(h *handlers.PrescriptionsHandler, filename string, content []byte) *httptest.ResponseRecorder {
		body := &bytes.Buffer{}
		writer := multipart.NewWriter(body)
		part, _ := writer.CreateFormFile("file", filename)
		_, _ = part.Write(content)
		_ = writer.Close()

		req := httptest.NewRequest(http.MethodPost, "/api/prescriptions", body)
		req.Header.Set("Content-Type", writer.FormDataContentType())
		ctx := context.WithValue(req.Context(), middleware.UserContextKey, user)
		req = req.WithContext(ctx)

		rec := httptest.NewRecorder()
		h.Upload(rec, req)
		return rec
	}

	pngBytes := []byte{
		0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D,
		0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
		0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4, 0x89, 0x00, 0x00, 0x00,
		0x0A, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
		0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00, 0x00, 0x00, 0x00, 0x49,
		0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82,
	}

	t.Run("Rejects plain text file disguised with .jpg extension", func(t *testing.T) {
		fakeJpg := []byte("This is plain text and not a genuine image.")
		rec := sendUpload(handler, "fake_rx.jpg", fakeJpg)

		if rec.Code != http.StatusBadRequest {
			t.Errorf("expected 400 Bad Request for text content with .jpg extension, got %d", rec.Code)
		}
	})

	t.Run("Accepts genuine PNG file by content sniffing", func(t *testing.T) {
		rec := sendUpload(handler, "prescription.png", pngBytes)
		if rec.Code != http.StatusCreated {
			t.Errorf("expected 201 Created for genuine PNG, got %d. Body: %s", rec.Code, rec.Body.String())
		}
	})

	t.Run("Accepts genuine PDF file", func(t *testing.T) {
		pdfBytes := []byte("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF")
		rec := sendUpload(handler, "doctor_prescription.pdf", pdfBytes)

		if rec.Code != http.StatusCreated {
			t.Errorf("expected 201 Created for PDF, got %d. Body: %s", rec.Code, rec.Body.String())
		}
	})

	t.Run("Rejects file exceeding 5MB size limit", func(t *testing.T) {
		oversized := make([]byte, 6*1024*1024)
		copy(oversized, []byte("%PDF-1.4\n"))

		rec := sendUpload(handler, "oversized.pdf", oversized)
		if rec.Code != http.StatusBadRequest {
			t.Errorf("expected 400 Bad Request for file > 5MB, got %d", rec.Code)
		}
	})

	t.Run("Gemini + F# pipeline generates and adds ethical medicines to catalogue", func(t *testing.T) {
		mockGeminiServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			analysis := `{
				"raw_transcription": "Patient: Rahul Verma\nDr. Mehta (Reg: MCI-4412)\nDate: 2026-11-20\nRx: Augmentin 625 Duo - 1 tab BD x 5 days",
				"prescription_type": "branded",
				"patient_name": "Rahul Verma",
				"doctor_name": "Dr. Mehta",
				"doctor_reg_no": "MCI-4412",
				"date": "2026-11-20",
				"items": [
					{
						"prescribed_name": "Augmentin 625 Duo",
						"medicine_type": "branded",
						"ethical_name": "Amoxicillin + Clavulanic Acid 625mg Tablet",
						"generic_salt": "Amoxicillin 500mg + Clavulanic Acid 125mg",
						"dosage": "625mg 1 tab twice daily",
						"quantity": 10,
						"estimated_branded_price": 220.0,
						"ethical_price": 48.0,
						"requires_rx": true,
						"description": "Broad-spectrum antibiotic ethical generic equivalent"
					}
				]
			}`
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"candidates": []map[string]interface{}{
					{
						"content": map[string]interface{}{
							"parts": []map[string]string{
								{"text": analysis},
							},
						},
					},
				},
			})
		}))
		defer mockGeminiServer.Close()

		mockFSharpServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]interface{}{
				"status":  "valid",
				"missing": []string{},
				"issues":  []interface{}{},
			})
		}))
		defer mockFSharpServer.Close()

		geminiClient := geminiclient.NewWithBaseURL("fake-key", "gemini-2.5-flash", mockGeminiServer.URL)
		fsClient := fsclient.New(mockFSharpServer.URL)
		aiHandler := handlers.NewPrescriptionsHandler(store, tempUploadDir, geminiClient, fsClient)

		rec := sendUpload(aiHandler, "branded_rx.png", pngBytes)
		if rec.Code != http.StatusCreated {
			t.Fatalf("expected 201 Created, got %d. Body: %s", rec.Code, rec.Body.String())
		}

		var rx models.Prescription
		if err := json.NewDecoder(rec.Body).Decode(&rx); err != nil {
			t.Fatalf("failed decoding response: %v", err)
		}

		if rx.ValidationStatus != models.ValidationValid {
			t.Errorf("expected VALID status from F#, got %s", rx.ValidationStatus)
		}
		if len(rx.EthicalAlternatives) != 1 {
			t.Fatalf("expected 1 ethical alternative, got %d", len(rx.EthicalAlternatives))
		}
		alt := rx.EthicalAlternatives[0]
		if !alt.AddedToCatalogue {
			t.Error("expected newly generated ethical medicine to be added to catalogue")
		}

		meds, total, err := store.ListMedicines(context.Background(), "Amoxicillin + Clavulanic Acid", nil, true, 1, 10)
		if err != nil || total != 1 || len(meds) != 1 {
			t.Fatalf("expected ethical medicine in store, got total=%d err=%v", total, err)
		}
		if !meds[0].IsEthical || meds[0].SourceBrand != "Augmentin 625 Duo" {
			t.Errorf("unexpected medicine metadata: %+v", meds[0])
		}
	})

	t.Run("Sanitizes Gemini error so raw URL and API key never leak in ValidationNotes", func(t *testing.T) {
		secretKey := "super-secret-gemini-api-key-999"
		failingServer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.WriteHeader(http.StatusBadRequest)
			_, _ = w.Write([]byte(`{"error":{"code":400,"message":"Failed calling https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash?key=` + secretKey + `"}}`))
		}))
		defer failingServer.Close()

		geminiClient := geminiclient.NewWithBaseURL(secretKey, "gemini-3.8-flash", failingServer.URL)
		aiHandler := handlers.NewPrescriptionsHandler(store, tempUploadDir, geminiClient, nil)

		rec := sendUpload(aiHandler, "error_rx.png", pngBytes)
		if rec.Code != http.StatusCreated {
			t.Fatalf("expected 201 Created, got %d", rec.Code)
		}

		var rx models.Prescription
		if err := json.NewDecoder(rec.Body).Decode(&rx); err != nil {
			t.Fatalf("failed decoding response: %v", err)
		}

		if rx.ValidationStatus != models.ValidationManualReview {
			t.Errorf("expected MANUAL_REVIEW, got %s", rx.ValidationStatus)
		}
		joined := rx.ExtractedText + " " + strings.Join(rx.ValidationNotes, " ")
		if strings.Contains(joined, secretKey) || strings.Contains(joined, "https://") || strings.Contains(joined, "http://") {
			t.Errorf("expected raw URL and API key to be sanitized, got: %s", joined)
		}
	})
}
