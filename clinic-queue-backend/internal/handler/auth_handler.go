package handler

import (
"encoding/json"
"errors"
"net/http"
"strings"
"time"

"github.com/golang-jwt/jwt/v5"
"github.com/jackc/pgx/v5"
"github.com/jackc/pgx/v5/pgxpool"
)

type AuthHandler struct {
Pool      *pgxpool.Pool
JWTSecret []byte
}

type LoginRequest struct {
Email    string `json:"email"`
Password string `json:"password"`
}

type LoginResponse struct {
AccessToken string  `json:"access_token"`
TokenType   string  `json:"token_type"`
Role        string  `json:"role"`
FullName    string  `json:"full_name"`
ClinicID    string  `json:"clinic_id"`
DoctorID    *string `json:"doctor_id,omitempty"`
RedirectTo  string  `json:"redirect_to"`
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
var req LoginRequest
if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
return
}

req.Email = strings.TrimSpace(req.Email)
if req.Email == "" || req.Password == "" {
writeJSON(w, http.StatusBadRequest, map[string]string{"error": "email and password are required"})
return
}

const query = `
SELECT 
id::text,
clinic_id::text,
doctor_id::text,
full_name,
role::text,
(password_hash = crypt($1, password_hash)) AS is_valid
FROM staff_users
WHERE lower(email) = lower($2) AND is_active = true
LIMIT 1;
`

var (
userID   string
clinicID string
doctorID *string
fullName string
role     string
isValid  bool
)

err := h.Pool.QueryRow(r.Context(), query, req.Password, req.Email).Scan(
&userID, &clinicID, &doctorID, &fullName, &role, &isValid,
)
if errors.Is(err, pgx.ErrNoRows) || !isValid {
writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid email or password"})
return
}
if err != nil {
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "authentication query failed"})
return
}

_, _ = h.Pool.Exec(r.Context(), "UPDATE staff_users SET last_login_at = CURRENT_TIMESTAMP WHERE id = $1::uuid", userID)

claims := jwt.MapClaims{
"sub":       userID,
"clinic_id": clinicID,
"doctor_id": doctorID,
"role":      role,
"exp":       time.Now().Add(12 * time.Hour).Unix(),
}

token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
signedToken, err := token.SignedString(h.JWTSecret)
if err != nil {
writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to sign token"})
return
}

redirectMap := map[string]string{
"CLINIC_ADMIN": "/admin",
"DOCTOR":       "/doctor/chamber",
"RECEPTIONIST": "/desk",
}

writeJSON(w, http.StatusOK, LoginResponse{
AccessToken: signedToken,
TokenType:   "bearer",
Role:        role,
FullName:    fullName,
ClinicID:    clinicID,
DoctorID:    doctorID,
RedirectTo:  redirectMap[role],
})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
w.Header().Set("Content-Type", "application/json")
w.WriteHeader(status)
_ = json.NewEncoder(w).Encode(payload)
}
