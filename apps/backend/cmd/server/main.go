package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"smart-pharmacy/apps/backend/internal/config"
	"smart-pharmacy/apps/backend/internal/db"
	"smart-pharmacy/apps/backend/internal/fsclient"
	"smart-pharmacy/apps/backend/internal/geminiclient"
	"smart-pharmacy/apps/backend/internal/handlers"
	"smart-pharmacy/apps/backend/internal/middleware"
	"smart-pharmacy/apps/backend/internal/models"
)

func main() {
	cfg := config.Load()
	log.Printf("Starting Smart Pharmacy Go Backend on port %s", cfg.Port)

	store := db.InitDB()
	defer store.Close()

	geminiClient := geminiclient.New(cfg.GeminiAPIKey, cfg.GeminiModel)
	if geminiClient.IsConfigured() {
		log.Printf("[Gemini] Configured with model %s", cfg.GeminiModel)
	} else {
		log.Println("[Gemini] WARNING: GEMINI_API_KEY is not set in .env")
	}

	fsClient := fsclient.New(cfg.ValidationServiceURL)

	authH := handlers.NewAuthHandler(store, cfg.JWTSecret)
	medH := handlers.NewMedicinesHandler(store)
	rxH := handlers.NewPrescriptionsHandler(store, cfg.UploadDir, geminiClient, fsClient)
	ordH := handlers.NewOrdersHandler(store)
	assistH := handlers.NewAssistantHandler(geminiClient)
	rqH := handlers.NewReviewQueueHandler(store, fsClient)

	mux := http.NewServeMux()

	// Health check
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		handlers.JSONResponse(w, http.StatusOK, map[string]interface{}{
			"status":            "healthy",
			"gemini_configured": geminiClient.IsConfigured(),
			"gemini_model":      cfg.GeminiModel,
			"timestamp":         time.Now().UTC(),
		})
	})

	// Auth
	mux.HandleFunc("POST /api/auth/register", authH.Register)
	mux.HandleFunc("POST /api/auth/login", authH.Login)
	mux.HandleFunc("GET /api/me", middleware.RequireAuth(authH.Me))

	// Medicines Catalogue (105+ pre-seeded + newly generated ethical medicines)
	mux.HandleFunc("GET /api/medicines", medH.List)
	mux.HandleFunc("GET /api/medicines/{id}", medH.GetByID)
	mux.HandleFunc("POST /api/medicines", middleware.RequireAuth(medH.Create))

	// Prescriptions & Ethical Medicine Generator (Gemini Vision + F# Validation)
	mux.HandleFunc("POST /api/prescriptions", middleware.RequireAuth(rxH.Upload))
	mux.HandleFunc("GET /api/prescriptions/mine", middleware.RequireAuth(rxH.Mine))
	mux.HandleFunc("GET /api/prescriptions/{id}", middleware.RequireAuth(rxH.GetByID))
	mux.HandleFunc("GET /api/prescriptions/{id}/file", middleware.RequireAuth(rxH.ServeFile))

	// Orders (Student Cart Checkout -> Pharmacist Review Mode)
	mux.HandleFunc("POST /api/orders", middleware.RequireAuth(ordH.Create))
	mux.HandleFunc("GET /api/orders/mine", middleware.RequireAuth(ordH.Mine))
	mux.HandleFunc("GET /api/orders", middleware.RequireRole(models.RolePharmacist)(ordH.ListAll))
	mux.HandleFunc("POST /api/orders/{id}/review", middleware.RequireRole(models.RolePharmacist)(ordH.Review))

	// AI Ethical Rx Assistant & Pending Review Queue
	mux.HandleFunc("POST /api/assistant/chat", assistH.Chat)
	mux.HandleFunc("POST /api/review-queue", middleware.RequireAuth(rqH.Create))
	mux.HandleFunc("GET /api/review-queue/mine", middleware.RequireAuth(rqH.Mine))
	mux.HandleFunc("GET /api/review-queue", middleware.RequireRole(models.RolePharmacist)(rqH.ListAll))
	mux.HandleFunc("POST /api/review-queue/{id}/review", middleware.RequireRole(models.RolePharmacist)(rqH.Review))

	handler := middleware.LoggerMiddleware(
		middleware.CORSMiddleware(cfg.AllowedOrigins)(
			middleware.AuthMiddleware(cfg.JWTSecret)(mux),
		),
	)

	server := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      handler,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 120 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	stopChan := make(chan os.Signal, 1)
	signal.Notify(stopChan, os.Interrupt, syscall.SIGTERM)

	go func() {
		fmt.Printf("🚀 Smart Pharmacy Go Backend listening at http://localhost:%s\n", cfg.Port)
		if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("Server ListenAndServe error: %v", err)
		}
	}()

	<-stopChan
	log.Println("Shutting down server gracefully...")

	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer shutdownCancel()

	if err := server.Shutdown(shutdownCtx); err != nil {
		log.Printf("Server forced to shutdown: %v", err)
	}

	log.Println("Server exiting successfully.")
}
