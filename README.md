# MediTrackQ (SQ Care)

**MediTrackQ (SQ Care)** is a smart clinic queue and token management system for outpatient departments. It helps clinics digitize walk-in/appointment token booking, manage live queue flow across staff roles, and keep patients informed with real-time status updates.

## Overview

SQ Care is built as a full-stack application with:

- a **Go (Chi) backend** for booking, queue operations, authentication, and audit logging,
- a **PostgreSQL** database for clinic/queue data and integrity constraints,
- a **React + TypeScript + Vite** frontend for patient booking/tracking and staff dashboards.

The default clinic slug used by the frontend is `city-care-opd`.

## Key Features

- **Digital token booking**: Patients can book a clinic token by selecting a doctor and appointment type from live booking options.
- **Dynamic wait-time estimation**: Estimated wait time is calculated from patients ahead, appointment baseline duration, and doctor speed modifier.
- **Single-use QR code check-in verification**: The doctor chamber generates a time-based QR/TOTP payload for session check-in; patients can verify via the QR check-in endpoint.
- **Live token status tracking**: Patients can track their token status, queue position, and estimated wait time in real time.
- **Live queue stream (SSE)**: Public live queue updates are streamed via Server-Sent Events (`/api/public/clinics/{slug}/live-stream`).
- **Staff queue management**: Role-based dashboards for doctors, reception/front desk, and clinic admins.
- **Secure patient phone handling**: Backend is designed to work with encrypted phone storage (`pgp_sym_encrypt`/`pgp_sym_decrypt`) and phone hashing.
- **Audit-friendly operations**: Queue actions are recorded through audited transaction flows (including queue lifecycle audit events).

## Tech Stack

### Backend (`clinic-queue-backend`)
- **Language:** Go (`go 1.27.4` as declared in `go.mod`)
- **HTTP Router:** Chi (`github.com/go-chi/chi/v5`)
- **CORS:** `github.com/go-chi/cors`
- **Database Driver/Pool:** `pgx/v5` + `pgxpool`
- **Auth:** JWT (`github.com/golang-jwt/jwt/v5`)
- **Env Loading:** `github.com/joho/godotenv`
- **Database:** PostgreSQL (local development database: `clinic_queue_db`)

### Frontend (`clinic-queue-frontend`)
- **Framework:** React 19 + TypeScript
- **Build Tool:** Vite 8
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Routing:** React Router DOM
- **UI Icons:** Lucide React
- **QR Rendering:** `qrcode.react`
- **Linting:** Oxlint

## Project Structure

```text
sq-care/
├── .gitignore
├── README.md
├── clinic-queue-backend/
│   ├── .env                 # Local environment file (NOT committed)
│   ├── go.mod
│   ├── go.sum
│   ├── cmd/
│   │   └── server/
│   │       └── main.go      # Server entrypoint, routes, middleware wiring
│   └── internal/
│       ├── config/          # Env config loading/validation
│       ├── db/              # PostgreSQL pool + audited transaction helpers
│       ├── handler/         # HTTP handlers (auth, token, chamber, desk, admin)
│       ├── middleware/      # JWT auth and role-based access control
│       └── service/         # SSE broker for live updates
└── clinic-queue-frontend/
    ├── package.json
    ├── vite.config.ts       # Dev server + proxy to backend
    └── src/
        ├── components/      # Shared UI (preloader/logo)
        ├── context/         # Auth context
        ├── pages/           # Patient and staff pages
        ├── services/        # API client
        ├── types/           # Shared TypeScript types
        ├── App.tsx          # App routes/layout
        └── main.tsx         # Frontend entrypoint
```

## Core API Surface (Backend)

### Public
- `GET /health`
- `GET /api/public/clinics/{slug}/booking-options`
- `POST /api/public/clinics/{slug}/tokens`
- `GET /api/public/clinics/{slug}/live-stream` (SSE)
- `GET /api/public/tokens/{tokenId}`
- `POST /api/public/tokens/{tokenId}/verify-qr`

### Staff (JWT-protected)
- `POST /auth/login`
- `GET /api/staff/me`
- `GET /api/doctor/chamber` (Doctor / Clinic Admin)
- `POST /api/doctor/chamber/call-next` (Doctor / Clinic Admin)
- `GET /api/desk/queue` (Receptionist / Clinic Admin)
- `PATCH /api/desk/tokens/{tokenId}/transition` (Receptionist / Clinic Admin)
- `GET /api/admin/overview` (Clinic Admin)
- `POST /api/admin/doctors` (Clinic Admin)
- `PATCH /api/admin/doctors/{doctorId}/availability` (Clinic Admin)
- `GET /api/admin/audit-logs` (Clinic Admin)

## Environment Variables

Create a local environment file at `clinic-queue-backend/.env` (this file is ignored by Git).

> **Important:** Never commit real secrets, passwords, JWT keys, or encryption keys.

### `clinic-queue-backend/.env.example` (template)

```env
# Server
PORT=8080

# PostgreSQL connection string (replace placeholders)
DATABASE_URL=postgres://<db_user>:<db_password>@localhost:5432/<db_name>?sslmode=disable

# Auth / security (use strong secrets in real environments)
JWT_SECRET_KEY=replace-with-a-long-random-secret
PHONE_ENCRYPTION_KEY=replace-with-a-strong-encryption-key
```

### Notes
- `PORT` defaults to `8080` if not set.
- `DATABASE_URL` is required.
- `JWT_SECRET_KEY` is required (minimum 16 characters).
- `PHONE_ENCRYPTION_KEY` is required.

## Local Setup & Run Instructions

### Prerequisites
- **Go** (compatible with the version declared in `go.mod`)
- **Node.js + npm** (for the Vite frontend)
- **PostgreSQL** (local instance)

### 1) Clone the repository

```bash
git clone https://github.com/gnair-07/MediTrackQ.git
cd MediTrackQ
```

### 2) Set up PostgreSQL

1. Create a PostgreSQL database (example name: `clinic_queue_db`).
2. Create/apply your schema and seed data for clinics, departments, doctors, appointment types, staff users, and queue tables.
3. Ensure required PostgreSQL extensions/functions used by your schema are available (for example `pgcrypto` for encryption/random bytes, if used).

> This repository contains the application code. If your local workflow depends on SQL migration/seed scripts, keep them in your local setup process or add them to the repository as needed.

### 3) Configure backend environment

Create `clinic-queue-backend/.env` using the template above and fill in your local values.

### 4) Run the Go backend

```bash
cd clinic-queue-backend
go mod download
go run ./cmd/server
```

The backend starts on `http://localhost:8080` by default.

Quick health check:

```bash
curl http://localhost:8080/health
```

### 5) Run the frontend (Vite dev server)

Open a second terminal:

```bash
cd clinic-queue-frontend
npm install
npm run dev
```

The frontend starts on `http://localhost:5173`.

The Vite dev server proxies `/api`, `/auth`, and `/health` to `http://localhost:8080` (see `clinic-queue-frontend/vite.config.ts`), so the frontend can call the backend locally without extra CORS setup.

## Frontend Routes

- `/` — Patient booking page
- `/track/:tokenId` — Patient live token tracker
- `/staff/login` — Staff login
- `/doctor/chamber` — Doctor chamber dashboard
- `/desk` — Reception/front desk queue management
- `/admin` — Clinic admin dashboard

## Security & Safety Notes

- `.env` files are ignored by Git (`.gitignore` includes `.env` and `.env.*`).
- Do not hardcode or commit credentials, JWT secrets, or encryption keys.
- The frontend API client stores the staff auth token in `localStorage` for session persistence (local development behavior).

## Development Notes

- Backend and frontend are decoupled but designed to run together locally.
- The live queue experience uses SSE for real-time updates.
- Queue operations use transactional backend logic to preserve consistency (including token sequencing and status transitions).

## License

No license file is currently included in this repository. Add a `LICENSE` file if you plan to distribute or open-source the project.
