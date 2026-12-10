package handler

import (
"encoding/json"
"net/http"
"strings"
"time"

appmw "clinic-queue-backend/internal/middleware"

"github.com/go-chi/chi/v5"
"github.com/jackc/pgx/v5"
"github.com/jackc/pgx/v5/pgxpool"
)

type AdminHandler struct {
Pool *pgxpool.Pool
}

func (h *AdminHandler) GetOverview(w http.ResponseWriter, r *http.Request) {
claims, ok := appmw.GetStaffClaims(r.Context())
if !ok {
writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
return
}

var totalToday, waitingCount, inConsultCount, completedCount, noShowCount int
_ = h.Pool.QueryRow(r.Context(), `
SELECT
COUNT(*),
COUNT(*) FILTER (WHERE t.current_status IN ('BOOKED', 'ARRIVED_WAITING', 'CALLED_TO_CHAMBER', 'BUMPED_DELAYED')),
COUNT(*) FILTER (WHERE t.current_status = 'IN_CONSULTATION'),
COUNT(*) FILTER (WHERE t.current_status = 'COMPLETED'),
COUNT(*) FILTER (WHERE t.current_status = 'FORFEITED_NO_SHOW')
FROM tokens t
JOIN queue_sessions qs ON qs.id = t.session_id
WHERE t.clinic_id = $1::uuid AND qs.session_date = CURRENT_DATE
`, claims.ClinicID).Scan(&totalToday, &waitingCount, &inConsultCount, &completedCount, &noShowCount)

docRows, err := h.Pool.Query(r.Context(), `
SELECT d.id::text, d.full_name, d.room_number, d.is_available, dep.name,
       COALESCE(qs.session_status, 'NOT_STARTED'),
       COALESCE(qs.current_serving_token, 0),
       (SELECT COUNT(*) FROM tokens t WHERE t.session_id = qs.id AND t.current_status IN ('BOOKED', 'ARRIVED_WAITING', 'CALLED_TO_CHAMBER'))
FROM doctors d
JOIN departments dep ON dep.id = d.department_id
LEFT JOIN queue_sessions qs ON qs.doctor_id = d.id AND qs.session_date = CURRENT_DATE
WHERE d.clinic_id = $1::uuid
ORDER BY d.full_name ASC
`, claims.ClinicID)
if err != nil {
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to load doctors overview"})
return
}
defer docRows.Close()

doctors := make([]map[string]any, 0)
for docRows.Next() {
var id, name, dept, sessionStatus string
var room *string
var isAvail bool
var serving, waiting int
if err := docRows.Scan(&id, &name, &room, &isAvail, &dept, &sessionStatus, &serving, &waiting); err == nil {
doctors = append(doctors, map[string]any{
"doctor_id":             id,
"full_name":             name,
"room_number":           room,
"is_available":          isAvail,
"department":            dept,
"session_status":        sessionStatus,
"current_serving_token": serving,
"waiting_count":         waiting,
})
}
}

writeJSON(w, http.StatusOK, map[string]any{
"metrics": map[string]int{
"total_today":     totalToday,
"waiting":         waitingCount,
"in_consultation": inConsultCount,
"completed":       completedCount,
"no_shows":        noShowCount,
},
"doctors": doctors,
})
}

type CreateDoctorRequest struct {
DepartmentID string `json:"department_id"`
FullName     string `json:"full_name"`
RoomNumber   string `json:"room_number"`
Email        string `json:"email"`
Password     string `json:"password"`
}

func (h *AdminHandler) CreateDoctorWithAccount(w http.ResponseWriter, r *http.Request) {
claims, ok := appmw.GetStaffClaims(r.Context())
if !ok {
writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
return
}

var req CreateDoctorRequest
if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
return
}

req.FullName = strings.TrimSpace(req.FullName)
req.Email = strings.TrimSpace(strings.ToLower(req.Email))
if req.DepartmentID == "" || len(req.FullName) < 2 || req.Email == "" || len(req.Password) < 8 {
writeJSON(w, http.StatusBadRequest, map[string]string{"error": "department_id, full_name, email, and 8+ char password are required"})
return
}

tx, err := h.Pool.BeginTx(r.Context(), pgx.TxOptions{})
if err != nil {
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to begin transaction"})
return
}
defer func() { _ = tx.Rollback(r.Context()) }()

var doctorID, staffID string
err = tx.QueryRow(r.Context(), `
INSERT INTO doctors (clinic_id, department_id, full_name, room_number)
VALUES ($1::uuid, $2::uuid, $3, NULLIF($4, ''))
RETURNING id::text
`, claims.ClinicID, req.DepartmentID, req.FullName, strings.TrimSpace(req.RoomNumber)).Scan(&doctorID)
if err != nil {
writeJSON(w, http.StatusBadRequest, map[string]string{"error": "failed to create doctor: " + err.Error()})
return
}

err = tx.QueryRow(r.Context(), `
INSERT INTO staff_users (clinic_id, doctor_id, email, password_hash, full_name, role)
VALUES ($1::uuid, $2::uuid, $3, crypt($4, gen_salt('bf', 12)), $5, 'DOCTOR')
RETURNING id::text
`, claims.ClinicID, doctorID, req.Email, req.Password, req.FullName).Scan(&staffID)
if err != nil {
writeJSON(w, http.StatusBadRequest, map[string]string{"error": "failed to create doctor login: " + err.Error()})
return
}

if err := tx.Commit(r.Context()); err != nil {
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "commit failed"})
return
}

writeJSON(w, http.StatusCreated, map[string]any{
"doctor_id": doctorID,
"staff_id":  staffID,
"full_name": req.FullName,
"email":     req.Email,
"role":      "DOCTOR",
})
}

func (h *AdminHandler) ToggleDoctorAvailability(w http.ResponseWriter, r *http.Request) {
claims, ok := appmw.GetStaffClaims(r.Context())
if !ok {
writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
return
}

doctorID := chi.URLParam(r, "doctorId")
var isAvailable bool
err := h.Pool.QueryRow(r.Context(), `
UPDATE doctors
SET is_available = NOT is_available
WHERE id = $1::uuid AND clinic_id = $2::uuid
RETURNING is_available
`, doctorID, claims.ClinicID).Scan(&isAvailable)
if err != nil {
writeJSON(w, http.StatusNotFound, map[string]string{"error": "doctor not found"})
return
}

writeJSON(w, http.StatusOK, map[string]any{
"doctor_id":    doctorID,
"is_available": isAvailable,
})
}

func (h *AdminHandler) GetAuditLogs(w http.ResponseWriter, r *http.Request) {
claims, ok := appmw.GetStaffClaims(r.Context())
if !ok {
writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
return
}

rows, err := h.Pool.Query(r.Context(), `
SELECT e.id, e.token_id::text, t.token_display_number, t.patient_full_name,
       e.previous_state, e.subsequent_state, e.source_actor, e.actor_id,
       e.verification_payload, e.event_timestamp
FROM queue_audit_events e
JOIN tokens t ON t.id = e.token_id
WHERE e.clinic_id = $1::uuid
ORDER BY e.event_timestamp DESC, e.id DESC
LIMIT 50
`, claims.ClinicID)
if err != nil {
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to load audit logs"})
return
}
defer rows.Close()

events := make([]map[string]any, 0)
for rows.Next() {
var id int64
var displayNum int
var tokenID, patientName, nextState, actor string
var prevState, actorID *string
var payload json.RawMessage
var ts time.Time
if err := rows.Scan(&id, &tokenID, &displayNum, &patientName, &prevState, &nextState, &actor, &actorID, &payload, &ts); err == nil {
events = append(events, map[string]any{
"id":                   id,
"token_id":             tokenID,
"token_display_number": displayNum,
"patient_full_name":    patientName,
"previous_state":       prevState,
"subsequent_state":     nextState,
"source_actor":         actor,
"actor_id":             actorID,
"verification_payload": json.RawMessage(payload),
"event_timestamp":      ts,
})
}
}

writeJSON(w, http.StatusOK, map[string]any{"events": events})
}
