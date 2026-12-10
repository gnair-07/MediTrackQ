package middleware

import (
"context"
"encoding/json"
"net/http"
"strings"

"github.com/golang-jwt/jwt/v5"
)

type contextKey string

const UserClaimsKey contextKey = "user_claims"

type StaffClaims struct {
UserID   string  `json:"sub"`
ClinicID string  `json:"clinic_id"`
DoctorID *string `json:"doctor_id,omitempty"`
Role     string  `json:"role"`
jwt.RegisteredClaims
}

func RequireAuth(jwtSecret []byte) func(http.Handler) http.Handler {
return func(next http.Handler) http.Handler {
return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
authHeader := r.Header.Get("Authorization")
if !strings.HasPrefix(authHeader, "Bearer ") {
writeError(w, http.StatusUnauthorized, "missing or invalid authorization header")
return
}

tokenStr := strings.TrimPrefix(authHeader, "Bearer ")
claims := &StaffClaims{}

token, err := jwt.ParseWithClaims(tokenStr, claims, func(t *jwt.Token) (any, error) {
if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
return nil, jwt.ErrSignatureInvalid
}
return jwtSecret, nil
})
if err != nil || !token.Valid {
writeError(w, http.StatusUnauthorized, "invalid or expired token")
return
}

ctx := context.WithValue(r.Context(), UserClaimsKey, claims)
next.ServeHTTP(w, r.WithContext(ctx))
})
}
}

func RequireRoles(allowedRoles ...string) func(http.Handler) http.Handler {
allowed := make(map[string]struct{}, len(allowedRoles))
for _, role := range allowedRoles {
allowed[role] = struct{}{}
}

return func(next http.Handler) http.Handler {
return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
claims, ok := GetStaffClaims(r.Context())
if !ok {
writeError(w, http.StatusUnauthorized, "unauthorized")
return
}

if _, exists := allowed[claims.Role]; !exists {
writeError(w, http.StatusForbidden, "insufficient permissions for this role")
return
}

next.ServeHTTP(w, r)
})
}
}

func GetStaffClaims(ctx context.Context) (*StaffClaims, bool) {
claims, ok := ctx.Value(UserClaimsKey).(*StaffClaims)
return claims, ok
}

func writeError(w http.ResponseWriter, status int, msg string) {
w.Header().Set("Content-Type", "application/json")
w.WriteHeader(status)
_ = json.NewEncoder(w).Encode(map[string]string{"error": msg})
}
