package handler

import (
"encoding/json"
"errors"
"fmt"
"net/http"
"strings"
"time"

"clinic-queue-backend/internal/db"
appmw "clinic-queue-backend/internal/middleware"
"clinic-queue-backend/internal/service"

"github.com/go-chi/chi/v5"
"github.com/jackc/pgx/v5"
"github.com/jackc/pgx/v5/pgxpool"
)

type DeskHandler struct {
Pool               *pgxpool.Pool
PhoneEncryptionKey string
Broker             *service.SSEBroker
}

func (h *DeskHandler) GetClinicQueue(w http.ResponseWriter, r *http.Request) {
claims, ok := appmw.GetStaffClaims(r.Context())
if !ok {
writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
return
}

rows, err := h.Pool.Query(r.Context(), `
SELECT t.id::text, t.token_display_number, t.patient_full_name,
       pgp_sym_decrypt(t.patient_phone_encrypted, $2),
       t.current_status, t.priority_weight, t.bump_count,
       d.full_name, d.room_number, at.name, t.time_booked
FROM tokens t
JOIN queue_sessions qs ON qs.id = t.session_id
JOIN doctors d ON d.id = qs.doctor_id
JOIN appointment_types at ON at.id = t.appointment_type_id
WHERE t.clinic_id = $1::uuid AND qs.session_date = CURRENT_DATE
ORDER BY d.full_name ASC, t.priority_weight DESC, t.token_display_number ASC
`, claims.ClinicID, h.PhoneEncryptionKey)
if err != nil {
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to load clinic queue"})
return
}
defer rows.Close()

items := make([]map[string]any, 0)
for rows.Next() {
var id, patientName, phone, status, doctorName, apptName string
var roomNumber *string
var num, priority, bumpCount int
var booked time.Time
if err := rows.Scan(&id, &num, &patientName, &phone, &status, &priority, &bumpCount, &doctorName, &roomNumber, &apptName, &booked); err == nil {
items = append(items, map[string]any{
"token_id":             id,
"token_display_number": num,
"display_code":         fmt.Sprintf("T-%03d", num),
"patient_full_name":    patientName,
"patient_phone":        phone,
"current_status":       status,
"priority_weight":      priority,
"bump_count":           bumpCount,
"doctor_name":          doctorName,
"room_number":          roomNumber,
"appointment_type":     apptName,
"time_booked":          booked,
})
}
}

writeJSON(w, http.StatusOK, map[string]any{
"date":   time.Now().Format("2006-01-02"),
"tokens": items,
})
}

type DeskTransitionRequest struct {
TargetStatus   string `json:"target_status"`
PriorityWeight *int   `json:"priority_weight,omitempty"`
Reason         string `json:"reason,omitempty"`
}

func (h *DeskHandler) TransitionToken(w http.ResponseWriter, r *http.Request) {
claims, ok := appmw.GetStaffClaims(r.Context())
if !ok {
writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
return
}

tokenID := chi.URLParam(r, "tokenId")
var req DeskTransitionRequest
if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
return
}

req.TargetStatus = strings.TrimSpace(strings.ToUpper(req.TargetStatus))
allowedStatuses := map[string]bool{
"ARRIVED_WAITING":   true,
"BUMPED_DELAYED":    true,
"FORFEITED_NO_SHOW": true,
"CANCELLED":         true,
}
if !allowedStatuses[req.TargetStatus] {
writeJSON(w, http.StatusBadRequest, map[string]string{"error": "target_status must be ARRIVED_WAITING, BUMPED_DELAYED, FORFEITED_NO_SHOW, or CANCELLED"})
return
}

if req.PriorityWeight != nil && (*req.PriorityWeight < 0 || *req.PriorityWeight > 10) {
writeJSON(w, http.StatusBadRequest, map[string]string{"error": "priority_weight must be between 0 and 10"})
return
}

var updated map[string]any
var clinicSlug string

err := db.WithAuditedTx(
r.Context(),
h.Pool,
"RECEPTION_DESK",
claims.UserID,
map[string]any{"reason": req.Reason, "target_status": req.TargetStatus},
func(tx pgx.Tx) error {
var displayNum, bumpCount, priority int
err := tx.QueryRow(r.Context(), `
SELECT t.token_display_number, t.bump_count, t.priority_weight, c.slug
FROM tokens t
JOIN clinics c ON c.id = t.clinic_id
WHERE t.id = $1::uuid AND t.clinic_id = $2::uuid
FOR UPDATE OF t
`, tokenID, claims.ClinicID).Scan(&displayNum, &bumpCount, &priority, &clinicSlug)
if errors.Is(err, pgx.ErrNoRows) {
return fmt.Errorf("NOT_FOUND:token not found in your clinic")
}
if err != nil {
return err
}

if req.TargetStatus == "BUMPED_DELAYED" {
if bumpCount >= 5 {
return fmt.Errorf("BAD_REQUEST:maximum bump limit (5) reached for this token")
}
bumpCount++
}
if req.PriorityWeight != nil {
priority = *req.PriorityWeight
}

if _, err := tx.Exec(r.Context(), `
UPDATE tokens
SET current_status = $1,
    bump_count = $2,
    priority_weight = $3,
    time_arrived = CASE WHEN $1 = 'ARRIVED_WAITING' THEN COALESCE(time_arrived, CURRENT_TIMESTAMP) ELSE time_arrived END
WHERE id = $4::uuid
`, req.TargetStatus, bumpCount, priority, tokenID); err != nil {
return err
}

updated = map[string]any{
"token_id":             tokenID,
"token_display_number": displayNum,
"display_code":         fmt.Sprintf("T-%03d", displayNum),
"current_status":       req.TargetStatus,
"bump_count":           bumpCount,
"priority_weight":      priority,
}
return nil
},
)

if err != nil {
msg := err.Error()
switch {
case strings.HasPrefix(msg, "NOT_FOUND:"):
writeJSON(w, http.StatusNotFound, map[string]string{"error": strings.TrimPrefix(msg, "NOT_FOUND:")})
case strings.HasPrefix(msg, "BAD_REQUEST:"):
writeJSON(w, http.StatusBadRequest, map[string]string{"error": strings.TrimPrefix(msg, "BAD_REQUEST:")})
default:
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to update token: " + msg})
}
return
}

if h.Broker != nil && clinicSlug != "" {
h.Broker.Broadcast(clinicSlug, "TOKEN_UPDATED", updated)
}

writeJSON(w, http.StatusOK, updated)
}
