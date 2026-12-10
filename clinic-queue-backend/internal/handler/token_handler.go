package handler

import (
"crypto/sha256"
"encoding/hex"
"encoding/json"
"errors"
"fmt"
"net/http"
"regexp"
"strings"
"time"

"clinic-queue-backend/internal/db"

"github.com/go-chi/chi/v5"
"github.com/golang-jwt/jwt/v5"
"github.com/jackc/pgx/v5"
"github.com/jackc/pgx/v5/pgxpool"
)

type TokenHandler struct {
Pool               *pgxpool.Pool
JWTSecret          []byte
PhoneEncryptionKey string
}

type BookTokenRequest struct {
DoctorID          string `json:"doctor_id"`
AppointmentTypeID string `json:"appointment_type_id"`
PatientName       string `json:"patient_name"`
PatientPhone      string `json:"patient_phone"`
}

type BookTokenResponse struct {
TokenID            string    `json:"token_id"`
TokenDisplayNumber int       `json:"token_display_number"`
DisplayCode        string    `json:"display_code"`
CurrentStatus      string    `json:"current_status"`
DoctorName         string    `json:"doctor_name"`
RoomNumber         *string   `json:"room_number,omitempty"`
EstimatedWaitMins  int       `json:"estimated_wait_mins"`
PatientsAhead      int       `json:"patients_ahead"`
PatientAccessToken string    `json:"patient_access_token"`
TimeBooked         time.Time `json:"time_booked"`
}

var nonDigitRegex = regexp.MustCompile(`\D+`)

func normalizePhone(raw string) string {
digits := nonDigitRegex.ReplaceAllString(strings.TrimSpace(raw), "")
if len(digits) == 10 {
return "+91" + digits
}
if strings.HasPrefix(digits, "91") && len(digits) == 12 {
return "+" + digits
}
return "+" + digits
}

func hashPhoneSHA256(normalizedPhone string) string {
sum := sha256.Sum256([]byte(normalizedPhone))
return hex.EncodeToString(sum[:])
}

func (h *TokenHandler) GetBookingOptions(w http.ResponseWriter, r *http.Request) {
slug := chi.URLParam(r, "slug")

var clinicID, clinicName string
err := h.Pool.QueryRow(r.Context(),
"SELECT id::text, name FROM clinics WHERE slug = $1 AND is_active = true LIMIT 1",
slug,
).Scan(&clinicID, &clinicName)
if errors.Is(err, pgx.ErrNoRows) {
writeJSON(w, http.StatusNotFound, map[string]string{"error": "clinic not found"})
return
}
if err != nil {
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to load clinic"})
return
}

docRows, err := h.Pool.Query(r.Context(), `
SELECT d.id::text, d.full_name, d.room_number, dep.name
FROM doctors d
JOIN departments dep ON dep.id = d.department_id
WHERE d.clinic_id = $1::uuid AND d.is_available = true AND dep.is_active = true
ORDER BY d.full_name ASC
`, clinicID)
if err != nil {
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to load doctors"})
return
}
defer docRows.Close()

doctors := make([]map[string]any, 0)
for docRows.Next() {
var id, fullName, deptName string
var roomNumber *string
if err := docRows.Scan(&id, &fullName, &roomNumber, &deptName); err == nil {
doctors = append(doctors, map[string]any{
"id":          id,
"full_name":   fullName,
"room_number": roomNumber,
"department":  deptName,
})
}
}

typeRows, err := h.Pool.Query(r.Context(), `
SELECT id::text, name, baseline_duration_minutes
FROM appointment_types
WHERE clinic_id = $1::uuid AND is_active = true
ORDER BY baseline_duration_minutes ASC, name ASC
`, clinicID)
if err != nil {
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to load appointment types"})
return
}
defer typeRows.Close()

appointmentTypes := make([]map[string]any, 0)
for typeRows.Next() {
var id, name string
var duration int
if err := typeRows.Scan(&id, &name, &duration); err == nil {
appointmentTypes = append(appointmentTypes, map[string]any{
"id":                        id,
"name":                      name,
"baseline_duration_minutes": duration,
})
}
}

writeJSON(w, http.StatusOK, map[string]any{
"clinic": map[string]any{
"id":   clinicID,
"name": clinicName,
"slug": slug,
},
"doctors":           doctors,
"appointment_types": appointmentTypes,
})
}

func (h *TokenHandler) BookToken(w http.ResponseWriter, r *http.Request) {
slug := chi.URLParam(r, "slug")

var req BookTokenRequest
if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
return
}

req.PatientName = strings.TrimSpace(req.PatientName)
normalizedPhone := normalizePhone(req.PatientPhone)
if req.DoctorID == "" || req.AppointmentTypeID == "" || len(req.PatientName) < 2 || len(normalizedPhone) < 11 {
writeJSON(w, http.StatusBadRequest, map[string]string{"error": "valid doctor_id, appointment_type_id, patient_name, and patient_phone are required"})
return
}

phoneHash := hashPhoneSHA256(normalizedPhone)

var resp BookTokenResponse
err := db.WithAuditedTx(
r.Context(),
h.Pool,
"PATIENT_WEB_BOOKING",
"",
map[string]any{"source": "public_booking_portal", "clinic_slug": slug},
func(tx pgx.Tx) error {
var clinicID, doctorName string
var roomNumber *string
var speedModifier float64
err := tx.QueryRow(r.Context(), `
SELECT c.id::text, d.full_name, d.room_number, d.average_speed_modifier::float8
FROM clinics c
JOIN doctors d ON d.clinic_id = c.id
WHERE c.slug = $1 AND c.is_active = true AND d.id = $2::uuid AND d.is_available = true
LIMIT 1
`, slug, req.DoctorID).Scan(&clinicID, &doctorName, &roomNumber, &speedModifier)
if errors.Is(err, pgx.ErrNoRows) {
return fmt.Errorf("NOT_FOUND:clinic or available doctor not found")
}
if err != nil {
return err
}

var durationMins int
err = tx.QueryRow(r.Context(), `
SELECT baseline_duration_minutes
FROM appointment_types
WHERE id = $1::uuid AND clinic_id = $2::uuid AND is_active = true
`, req.AppointmentTypeID, clinicID).Scan(&durationMins)
if errors.Is(err, pgx.ErrNoRows) {
return fmt.Errorf("BAD_REQUEST:invalid appointment_type_id for this clinic")
}
if err != nil {
return err
}

var sessionID string
err = tx.QueryRow(r.Context(), `
SELECT id::text
FROM queue_sessions
WHERE clinic_id = $1::uuid AND doctor_id = $2::uuid AND session_date = CURRENT_DATE
FOR UPDATE
`, clinicID, req.DoctorID).Scan(&sessionID)

if errors.Is(err, pgx.ErrNoRows) {
err = tx.QueryRow(r.Context(), `
INSERT INTO queue_sessions (clinic_id, doctor_id, session_date, session_status, opened_at, totp_secret_seed)
VALUES ($1::uuid, $2::uuid, CURRENT_DATE, 'ACTIVE', CURRENT_TIMESTAMP, encode(gen_random_bytes(32), 'hex'))
RETURNING id::text
`, clinicID, req.DoctorID).Scan(&sessionID)
}
if err != nil {
return err
}

var nextDisplayNum int
if err := tx.QueryRow(r.Context(), `
SELECT COALESCE(MAX(token_display_number), 0) + 1
FROM tokens
WHERE session_id = $1::uuid
`, sessionID).Scan(&nextDisplayNum); err != nil {
return err
}

var aheadCount int
if err := tx.QueryRow(r.Context(), `
SELECT COUNT(*)
FROM tokens
WHERE session_id = $1::uuid
  AND current_status IN ('BOOKED', 'ARRIVED_WAITING', 'CALLED_TO_CHAMBER', 'IN_CONSULTATION')
`, sessionID).Scan(&aheadCount); err != nil {
return err
}

var tokenID, currentStatus string
var timeBooked time.Time
err = tx.QueryRow(r.Context(), `
INSERT INTO tokens (
clinic_id, session_id, appointment_type_id,
token_display_number, patient_full_name,
patient_phone_hash, patient_phone_encrypted,
current_status
)
VALUES (
$1::uuid, $2::uuid, $3::uuid,
$4, $5,
$6, pgp_sym_encrypt($7, $8),
'BOOKED'
)
RETURNING id::text, current_status, time_booked
`, clinicID, sessionID, req.AppointmentTypeID,
nextDisplayNum, req.PatientName,
phoneHash, normalizedPhone, h.PhoneEncryptionKey,
).Scan(&tokenID, &currentStatus, &timeBooked)
if err != nil {
return err
}

estWait := int(float64(aheadCount*durationMins) * speedModifier)

resp = BookTokenResponse{
TokenID:            tokenID,
TokenDisplayNumber: nextDisplayNum,
DisplayCode:        fmt.Sprintf("T-%03d", nextDisplayNum),
CurrentStatus:      currentStatus,
DoctorName:         doctorName,
RoomNumber:         roomNumber,
EstimatedWaitMins:  estWait,
PatientsAhead:      aheadCount,
TimeBooked:         timeBooked,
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
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to book token: " + msg})
}
return
}

patientClaims := jwt.MapClaims{
"sub":      resp.TokenID,
"role":     "PATIENT",
"token_id": resp.TokenID,
"exp":      time.Now().Add(18 * time.Hour).Unix(),
}
ptToken := jwt.NewWithClaims(jwt.SigningMethodHS256, patientClaims)
signedPtToken, err := ptToken.SignedString(h.JWTSecret)
if err != nil {
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to sign patient token"})
return
}
resp.PatientAccessToken = signedPtToken

writeJSON(w, http.StatusCreated, resp)
}

func (h *TokenHandler) GetTokenStatus(w http.ResponseWriter, r *http.Request) {
tokenID := chi.URLParam(r, "tokenId")

var (
sessionID, clinicName, clinicSlug, doctorName, apptName, patientName, currentStatus string
roomNumber                                                                          *string
displayNum, priorityWeight, currentServing, durationMins                            int
speedModifier                                                                       float64
timeBooked                                                                          time.Time
)

err := h.Pool.QueryRow(r.Context(), `
SELECT t.session_id::text, c.name, c.slug, d.full_name, d.room_number,
       d.average_speed_modifier::float8, at.name, at.baseline_duration_minutes,
       t.token_display_number, t.patient_full_name, t.current_status,
       t.priority_weight, qs.current_serving_token, t.time_booked
FROM tokens t
JOIN clinics c ON c.id = t.clinic_id
JOIN queue_sessions qs ON qs.id = t.session_id
JOIN doctors d ON d.id = qs.doctor_id
JOIN appointment_types at ON at.id = t.appointment_type_id
WHERE t.id = $1::uuid
LIMIT 1
`, tokenID).Scan(
&sessionID, &clinicName, &clinicSlug, &doctorName, &roomNumber,
&speedModifier, &apptName, &durationMins,
&displayNum, &patientName, &currentStatus,
&priorityWeight, &currentServing, &timeBooked,
)
if errors.Is(err, pgx.ErrNoRows) {
writeJSON(w, http.StatusNotFound, map[string]string{"error": "token not found"})
return
}
if err != nil {
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to fetch token status"})
return
}

var aheadCount int
if currentStatus == "BOOKED" || currentStatus == "ARRIVED_WAITING" || currentStatus == "BUMPED_DELAYED" {
_ = h.Pool.QueryRow(r.Context(), `
SELECT COUNT(*)
FROM tokens
WHERE session_id = $1::uuid
  AND id <> $2::uuid
  AND current_status IN ('IN_CONSULTATION', 'CALLED_TO_CHAMBER', 'ARRIVED_WAITING', 'BOOKED')
  AND (
      current_status IN ('IN_CONSULTATION', 'CALLED_TO_CHAMBER')
      OR priority_weight > $3
      OR (priority_weight = $3 AND token_display_number < $4)
  )
`, sessionID, tokenID, priorityWeight, displayNum).Scan(&aheadCount)
}

writeJSON(w, http.StatusOK, map[string]any{
"token_id":              tokenID,
"session_id":            sessionID,
"clinic_name":           clinicName,
"clinic_slug":           clinicSlug,
"doctor_name":           doctorName,
"room_number":           roomNumber,
"appointment_type":      apptName,
"token_display_number":  displayNum,
"display_code":          fmt.Sprintf("T-%03d", displayNum),
"patient_full_name":     patientName,
"current_status":        currentStatus,
"current_serving_token": currentServing,
"patients_ahead":        aheadCount,
"estimated_wait_mins":   int(float64(aheadCount*durationMins) * speedModifier),
"time_booked":           timeBooked,
})
}
