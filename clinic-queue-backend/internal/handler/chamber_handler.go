package handler

import (
"crypto/hmac"
"crypto/sha1"
"encoding/binary"
"encoding/hex"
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

type ChamberHandler struct {
Pool   *pgxpool.Pool
Broker *service.SSEBroker
}

// computeTOTP generates a standard 6-digit RFC 6238 code for a 30-second window.
func computeTOTP(hexSeed string, windowOffset int64) (string, int) {
key, err := hex.DecodeString(hexSeed)
if err != nil || len(key) == 0 {
key = []byte(hexSeed)
}

now := time.Now().Unix()
counter := (now / 30) + windowOffset
secondsRemaining := 30 - int(now%30)

var buf [8]byte
binary.BigEndian.PutUint64(buf[:], uint64(counter))

mac := hmac.New(sha1.New, key)
mac.Write(buf[:])
sum := mac.Sum(nil)

offset := sum[len(sum)-1] & 0x0f
binCode := (int(sum[offset])&0x7f)<<24 |
(int(sum[offset+1])&0xff)<<16 |
(int(sum[offset+2])&0xff)<<8 |
(int(sum[offset+3]) & 0xff)

return fmt.Sprintf("%06d", binCode%1000000), secondsRemaining
}

func (h *ChamberHandler) GetChamberState(w http.ResponseWriter, r *http.Request) {
claims, ok := appmw.GetStaffClaims(r.Context())
if !ok || claims.DoctorID == nil || *claims.DoctorID == "" {
writeJSON(w, http.StatusForbidden, map[string]string{"error": "doctor profile linkage required"})
return
}

var sessionID, sessionStatus, totpSeed, doctorName, clinicSlug string
var roomNumber *string
var currentServing int

err := h.Pool.QueryRow(r.Context(), `
SELECT qs.id::text, qs.session_status, qs.current_serving_token, qs.totp_secret_seed,
       d.full_name, d.room_number, c.slug
FROM queue_sessions qs
JOIN doctors d ON d.id = qs.doctor_id
JOIN clinics c ON c.id = qs.clinic_id
WHERE qs.clinic_id = $1::uuid AND qs.doctor_id = $2::uuid AND qs.session_date = CURRENT_DATE
LIMIT 1
`, claims.ClinicID, *claims.DoctorID).Scan(
&sessionID, &sessionStatus, &currentServing, &totpSeed, &doctorName, &roomNumber, &clinicSlug,
)

if errors.Is(err, pgx.ErrNoRows) {
// Initialize today's session on first chamber open
err = h.Pool.QueryRow(r.Context(), `
WITH ins AS (
INSERT INTO queue_sessions (clinic_id, doctor_id, session_date, session_status, opened_at, totp_secret_seed)
VALUES ($1::uuid, $2::uuid, CURRENT_DATE, 'ACTIVE', CURRENT_TIMESTAMP, encode(gen_random_bytes(32), 'hex'))
RETURNING id, session_status, current_serving_token, totp_secret_seed, doctor_id, clinic_id
)
SELECT ins.id::text, ins.session_status, ins.current_serving_token, ins.totp_secret_seed,
       d.full_name, d.room_number, c.slug
FROM ins
JOIN doctors d ON d.id = ins.doctor_id
JOIN clinics c ON c.id = ins.clinic_id
`, claims.ClinicID, *claims.DoctorID).Scan(
&sessionID, &sessionStatus, &currentServing, &totpSeed, &doctorName, &roomNumber, &clinicSlug,
)
}
if err != nil {
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to load chamber session"})
return
}

rows, err := h.Pool.Query(r.Context(), `
SELECT t.id::text, t.token_display_number, t.patient_full_name, t.current_status,
       t.priority_weight, at.name, at.baseline_duration_minutes, t.time_booked
FROM tokens t
JOIN appointment_types at ON at.id = t.appointment_type_id
WHERE t.session_id = $1::uuid
  AND t.current_status NOT IN ('COMPLETED', 'FORFEITED_NO_SHOW', 'CANCELLED')
ORDER BY
CASE t.current_status
WHEN 'IN_CONSULTATION' THEN 1
WHEN 'CALLED_TO_CHAMBER' THEN 2
ELSE 3
END,
t.priority_weight DESC,
t.token_display_number ASC
`, sessionID)
if err != nil {
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to load queue tokens"})
return
}
defer rows.Close()

var activeToken map[string]any
waitingQueue := make([]map[string]any, 0)

for rows.Next() {
var id, name, status, apptName string
var num, priority, duration int
var booked time.Time
if err := rows.Scan(&id, &num, &name, &status, &priority, &apptName, &duration, &booked); err == nil {
item := map[string]any{
"token_id":             id,
"token_display_number": num,
"display_code":         fmt.Sprintf("T-%03d", num),
"patient_full_name":    name,
"current_status":       status,
"priority_weight":      priority,
"appointment_type":     apptName,
"duration_mins":        duration,
"time_booked":          booked,
}
if (status == "IN_CONSULTATION" || status == "CALLED_TO_CHAMBER") && activeToken == nil {
activeToken = item
} else {
waitingQueue = append(waitingQueue, item)
}
}
}

totpCode, expiresIn := computeTOTP(totpSeed, 0)

writeJSON(w, http.StatusOK, map[string]any{
"session_id":            sessionID,
"session_status":        sessionStatus,
"current_serving_token": currentServing,
"doctor_name":           doctorName,
"room_number":           roomNumber,
"clinic_slug":           clinicSlug,
"active_token":          activeToken,
"waiting_queue":         waitingQueue,
"chamber_qr": map[string]any{
"session_id":         sessionID,
"totp_code":          totpCode,
"expires_in_seconds": expiresIn,
"qr_payload":         fmt.Sprintf("CITYCARE:%s:%s", sessionID, totpCode),
},
})
}

func (h *ChamberHandler) CallNext(w http.ResponseWriter, r *http.Request) {
claims, ok := appmw.GetStaffClaims(r.Context())
if !ok || claims.DoctorID == nil || *claims.DoctorID == "" {
writeJSON(w, http.StatusForbidden, map[string]string{"error": "doctor profile linkage required"})
return
}

var calledToken map[string]any
var clinicSlug string

err := db.WithAuditedTx(
r.Context(),
h.Pool,
"DOCTOR_DASHBOARD",
claims.UserID,
map[string]any{"action": "CALL_NEXT"},
func(tx pgx.Tx) error {
var sessionID string
err := tx.QueryRow(r.Context(), `
SELECT qs.id::text, c.slug
FROM queue_sessions qs
JOIN clinics c ON c.id = qs.clinic_id
WHERE qs.clinic_id = $1::uuid AND qs.doctor_id = $2::uuid AND qs.session_date = CURRENT_DATE
FOR UPDATE OF qs
`, claims.ClinicID, *claims.DoctorID).Scan(&sessionID, &clinicSlug)
if errors.Is(err, pgx.ErrNoRows) {
return fmt.Errorf("NOT_FOUND:no active session for today")
}
if err != nil {
return err
}

// Complete any token currently IN_CONSULTATION
_, err = tx.Exec(r.Context(), `
UPDATE tokens
SET current_status = 'COMPLETED',
    time_consultation_end = CURRENT_TIMESTAMP
WHERE session_id = $1::uuid AND current_status = 'IN_CONSULTATION'
`, sessionID)
if err != nil {
return err
}

// Pick next highest-priority waiting token
var nextID, nextName string
var nextNum int
err = tx.QueryRow(r.Context(), `
SELECT id::text, token_display_number, patient_full_name
FROM tokens
WHERE session_id = $1::uuid AND current_status IN ('ARRIVED_WAITING', 'BOOKED')
ORDER BY
CASE current_status WHEN 'ARRIVED_WAITING' THEN 1 ELSE 2 END,
priority_weight DESC,
token_display_number ASC
LIMIT 1
FOR UPDATE
`, sessionID).Scan(&nextID, &nextNum, &nextName)

if errors.Is(err, pgx.ErrNoRows) {
return fmt.Errorf("EMPTY_QUEUE:no patients waiting in queue")
}
if err != nil {
return err
}

if _, err := tx.Exec(r.Context(), `
UPDATE tokens
SET current_status = 'CALLED_TO_CHAMBER',
    time_called = CURRENT_TIMESTAMP
WHERE id = $1::uuid
`, nextID); err != nil {
return err
}

if _, err := tx.Exec(r.Context(), `
UPDATE queue_sessions
SET current_serving_token = $1, session_status = 'ACTIVE'
WHERE id = $2::uuid
`, nextNum, sessionID); err != nil {
return err
}

calledToken = map[string]any{
"token_id":             nextID,
"token_display_number": nextNum,
"display_code":         fmt.Sprintf("T-%03d", nextNum),
"patient_full_name":    nextName,
"current_status":       "CALLED_TO_CHAMBER",
}
return nil
},
)

if err != nil {
msg := err.Error()
switch {
case strings.HasPrefix(msg, "NOT_FOUND:"):
writeJSON(w, http.StatusNotFound, map[string]string{"error": strings.TrimPrefix(msg, "NOT_FOUND:")})
case strings.HasPrefix(msg, "EMPTY_QUEUE:"):
writeJSON(w, http.StatusConflict, map[string]string{"error": strings.TrimPrefix(msg, "EMPTY_QUEUE:")})
default:
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to call next patient: " + msg})
}
return
}

if h.Broker != nil && clinicSlug != "" {
h.Broker.Broadcast(clinicSlug, "TOKEN_CALLED", calledToken)
}

writeJSON(w, http.StatusOK, calledToken)
}

type VerifyQRRequest struct {
SessionID string `json:"session_id"`
TOTPCode  string `json:"totp_code"`
}

func (h *ChamberHandler) VerifyPatientQR(w http.ResponseWriter, r *http.Request) {
tokenID := chi.URLParam(r, "tokenId")

var req VerifyQRRequest
if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
return
}

req.TOTPCode = strings.TrimSpace(req.TOTPCode)
if len(req.TOTPCode) != 6 {
writeJSON(w, http.StatusBadRequest, map[string]string{"error": "6-digit totp_code is required"})
return
}

var verifiedPayload map[string]any
var clinicSlug string

err := db.WithAuditedTx(
r.Context(),
h.Pool,
"PATIENT_QR_SCAN",
tokenID,
map[string]any{"totp_verified": true},
func(tx pgx.Tx) error {
var sessionID, currentStatus, totpSeed string
var displayNum int
err := tx.QueryRow(r.Context(), `
SELECT t.session_id::text, t.current_status, t.token_display_number,
       qs.totp_secret_seed, c.slug
FROM tokens t
JOIN queue_sessions qs ON qs.id = t.session_id
JOIN clinics c ON c.id = t.clinic_id
WHERE t.id = $1::uuid
FOR UPDATE OF t
`, tokenID).Scan(&sessionID, &currentStatus, &displayNum, &totpSeed, &clinicSlug)
if errors.Is(err, pgx.ErrNoRows) {
return fmt.Errorf("NOT_FOUND:token not found")
}
if err != nil {
return err
}

if req.SessionID != "" && req.SessionID != sessionID {
return fmt.Errorf("BAD_REQUEST:qr code belongs to a different doctor chamber")
}
if currentStatus != "CALLED_TO_CHAMBER" && currentStatus != "ARRIVED_WAITING" && currentStatus != "BOOKED" {
return fmt.Errorf("BAD_REQUEST:token cannot be checked in from status %s", currentStatus)
}

currCode, _ := computeTOTP(totpSeed, 0)
prevCode, _ := computeTOTP(totpSeed, -1)
if req.TOTPCode != currCode && req.TOTPCode != prevCode {
return fmt.Errorf("UNAUTHORIZED:invalid or expired chamber QR code")
}

if _, err := tx.Exec(r.Context(), `
UPDATE tokens
SET current_status = 'IN_CONSULTATION',
    time_arrived = COALESCE(time_arrived, CURRENT_TIMESTAMP),
    time_consultation_start = CURRENT_TIMESTAMP
WHERE id = $1::uuid
`, tokenID); err != nil {
return err
}

verifiedPayload = map[string]any{
"token_id":             tokenID,
"token_display_number": displayNum,
"display_code":         fmt.Sprintf("T-%03d", displayNum),
"current_status":       "IN_CONSULTATION",
"verified":             true,
}
return nil
},
)

if err != nil {
msg := err.Error()
switch {
case strings.HasPrefix(msg, "NOT_FOUND:"):
writeJSON(w, http.StatusNotFound, map[string]string{"error": strings.TrimPrefix(msg, "NOT_FOUND:")})
case strings.HasPrefix(msg, "UNAUTHORIZED:"):
writeJSON(w, http.StatusUnauthorized, map[string]string{"error": strings.TrimPrefix(msg, "UNAUTHORIZED:")})
case strings.HasPrefix(msg, "BAD_REQUEST:"):
writeJSON(w, http.StatusBadRequest, map[string]string{"error": strings.TrimPrefix(msg, "BAD_REQUEST:")})
default:
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "qr verification failed: " + msg})
}
return
}

if h.Broker != nil && clinicSlug != "" {
h.Broker.Broadcast(clinicSlug, "CONSULTATION_STARTED", verifiedPayload)
}

writeJSON(w, http.StatusOK, verifiedPayload)
}

func (h *ChamberHandler) StreamLiveQueue(w http.ResponseWriter, r *http.Request) {
slug := chi.URLParam(r, "slug")

flusher, ok := w.(http.Flusher)
if !ok {
http.Error(w, "streaming unsupported", http.StatusInternalServerError)
return
}

w.Header().Set("Content-Type", "text/event-stream")
w.Header().Set("Cache-Control", "no-cache")
w.Header().Set("Connection", "keep-alive")

ch := h.Broker.Subscribe(slug)
defer h.Broker.Unsubscribe(slug, ch)

_, _ = fmt.Fprintf(w, "data: {\"event\":\"CONNECTED\",\"clinic\":\"%s\"}\n\n", slug)
flusher.Flush()

heartbeat := time.NewTicker(20 * time.Second)
defer heartbeat.Stop()

for {
select {
case <-r.Context().Done():
return
case msg := <-ch:
_, _ = fmt.Fprintf(w, "data: %s\n\n", msg)
flusher.Flush()
case <-heartbeat.C:
_, _ = fmt.Fprintf(w, ": heartbeat\n\n")
flusher.Flush()
}
}
}
