package config

import (
"fmt"
"os"

"github.com/joho/godotenv"
)

type Config struct {
Port               string
DatabaseURL        string
JWTSecretKey       string
PhoneEncryptionKey string
}

func Load() (*Config, error) {
_ = godotenv.Load()

cfg := &Config{
Port:               getEnv("PORT", "8080"),
DatabaseURL:        os.Getenv("DATABASE_URL"),
JWTSecretKey:       os.Getenv("JWT_SECRET_KEY"),
PhoneEncryptionKey: os.Getenv("PHONE_ENCRYPTION_KEY"),
}

if cfg.DatabaseURL == "" {
return nil, fmt.Errorf("DATABASE_URL is required")
}
if len(cfg.JWTSecretKey) < 16 {
return nil, fmt.Errorf("JWT_SECRET_KEY must be at least 16 characters")
}
if cfg.PhoneEncryptionKey == "" {
return nil, fmt.Errorf("PHONE_ENCRYPTION_KEY is required")
}

return cfg, nil
}

func getEnv(key, fallback string) string {
if val := os.Getenv(key); val != "" {
return val
}
return fallback
}
