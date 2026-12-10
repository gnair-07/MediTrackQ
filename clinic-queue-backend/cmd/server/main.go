package main

import (
"context"
"encoding/json"
"log"
"net/http"
"time"

"clinic-queue-backend/internal/config"
"clinic-queue-backend/internal/db"
"clinic-queue-backend/internal/handler"
appmw "clinic-queue-backend/internal/middleware"
"clinic-queue-backend/internal/service"

"github.com/go-chi/chi/v5"
"github.com/go-chi/chi/v5/middleware"
"github.com/go-chi/cors"
)

func main() {
cfg, err := config.Load()
if err != nil {
log.Fatalf("Config error: %v", err)
}

ctx := context.Background()
pool, err := db.NewPool(ctx, cfg.DatabaseURL)
if err != nil {
log.Fatalf("Database connection error: %v", err)
}
defer pool.Close()

jwtSecret := []byte(cfg.JWTSecretKey)
sseBroker := service.NewSSEBroker()

authHandler := &handler.AuthHandler{
Pool:      pool,
JWTSecret: jwtSecret,
}

tokenHandler := &handler.TokenHandler{
Pool:               pool,
JWTSecret:          jwtSecret,
PhoneEncryptionKey: cfg.PhoneEncryptionKey,
}

chamberHandler := &handler.ChamberHandler{
Pool:   pool,
Broker: sseBroker,
}

deskHandler := &handler.DeskHandler{
Pool:               pool,
PhoneEncryptionKey: cfg.PhoneEncryptionKey,
Broker:             sseBroker,
}

adminHandler := &handler.AdminHandler{
Pool: pool,
}

r := chi.NewRouter()
r.Use(middleware.Logger)
r.Use(middleware.Recoverer)
r.Use(cors.Handler(cors.Options{
AllowedOrigins:   []string{"http://localhost:5173", "http://localhost:3000"},
AllowedMethods:   []string{"GET", "POST", "PATCH", "DELETE", "OPTIONS"},
AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type"},
AllowCredentials: true,
}))

// Public Health & Auth
r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
var dbName string
var serverTime time.Time
if err := pool.QueryRow(r.Context(), "SELECT current_database(), now()").Scan(&dbName, &serverTime); err != nil {
http.Error(w, `{"status":"db_error"}`, http.StatusServiceUnavailable)
return
}
w.Header().Set("Content-Type", "application/json")
_ = json.NewEncoder(w).Encode(map[string]any{
"status":      "ok",
"database":    dbName,
"server_time": serverTime,
})
})

r.Post("/auth/login", authHandler.Login)

// 1. Public Patient Booking, Live Tracker, QR Check-In & SSE Stream
r.Route("/api/public", func(r chi.Router) {
r.Get("/clinics/{slug}/booking-options", tokenHandler.GetBookingOptions)
r.Post("/clinics/{slug}/tokens", tokenHandler.BookToken)
r.Get("/clinics/{slug}/live-stream", chamberHandler.StreamLiveQueue)
r.Get("/tokens/{tokenId}", tokenHandler.GetTokenStatus)
r.Post("/tokens/{tokenId}/verify-qr", chamberHandler.VerifyPatientQR)
})

// Shared Staff Identity
r.Route("/api/staff", func(r chi.Router) {
r.Use(appmw.RequireAuth(jwtSecret))

r.Get("/me", func(w http.ResponseWriter, r *http.Request) {
claims, _ := appmw.GetStaffClaims(r.Context())
w.Header().Set("Content-Type", "application/json")
_ = json.NewEncoder(w).Encode(claims)
})
})

// 2. Doctor Chamber Controls
r.Route("/api/doctor", func(r chi.Router) {
r.Use(appmw.RequireAuth(jwtSecret))
r.Use(appmw.RequireRoles("DOCTOR", "CLINIC_ADMIN"))

r.Get("/chamber", chamberHandler.GetChamberState)
r.Post("/chamber/call-next", chamberHandler.CallNext)
})

// 3. Receptionist Front Desk Operations
r.Route("/api/desk", func(r chi.Router) {
r.Use(appmw.RequireAuth(jwtSecret))
r.Use(appmw.RequireRoles("RECEPTIONIST", "CLINIC_ADMIN"))

r.Get("/queue", deskHandler.GetClinicQueue)
r.Patch("/tokens/{tokenId}/transition", deskHandler.TransitionToken)
})

// 4. Clinic Admin Operations & Immutable Audit Ledger
r.Route("/api/admin", func(r chi.Router) {
r.Use(appmw.RequireAuth(jwtSecret))
r.Use(appmw.RequireRoles("CLINIC_ADMIN"))

r.Get("/overview", adminHandler.GetOverview)
r.Post("/doctors", adminHandler.CreateDoctorWithAccount)
r.Patch("/doctors/{doctorId}/availability", adminHandler.ToggleDoctorAvailability)
r.Get("/audit-logs", adminHandler.GetAuditLogs)
})

log.Printf("Go Clinic Queue Server (All 4 Roles Active) running on http://localhost:%s", cfg.Port)
if err := http.ListenAndServe(":"+cfg.Port, r); err != nil {
log.Fatalf("Server failed: %v", err)
}
}
