# LifeLink AI — Intelligent Blood Donation & Emergency Response Ecosystem

Full-stack blood donation, emergency SOS coordination, component-level blood bank inventory, camp management, and ML demand/fraud platform built with **Next.js (App Router + TypeScript + Tailwind CSS)**, **FastAPI + SQLAlchemy + scikit-learn**, and **Supabase (PostgreSQL + Auth + Realtime + Storage)**.

## Features

### Core Platform
- **Donor, Patient, Hospital, Blood Bank, Camp Organizer & Admin Portals**: Role-based workflows with Supabase Auth, RLS policies, and local Dev Quick-Login.
- **Emergency Blood Requests & Smart Donor Matching**: Component-specific ABO/Rh compatibility (`Whole Blood`, `PRBC`, `Platelets`, `FFP`), Haversine distance ranking, and privacy-first contact masking until explicit donor consent.
- **AI Emergency Assistant**: Multilingual (`EN` / `HI` / `MR`) triage drawer with Web Speech API voice input and 1-click Emergency SOS pre-fill.
- **Blood Inventory & Donation Camps**: Quarantine-before-release stock ledgers, expiry alerts, QR camp slot registration, and duplicate-guarded attendance check-in.
- **ML Demand Forecasting & Hybrid Fraud Detection**: `RandomForestRegressor` / `HistGradientBoostingRegressor` demand forecasting with benchmark metrics, plus `IsolationForest` + SHA-256 duplicate-document fraud scoring (never auto-rejects).

### Advanced Modules
1. **LifeLink Command Center (`/command-center`)**: Live emergency request monitoring, Leaflet regional map, blood bank & hospital status, shortage alerts, response-time telemetry, activity timeline, and regional supply/demand charts.
2. **Blood Transportation Coordination (`/dashboard/transport`)**: Authorized transport partner registration, dispatch assignment, status tracking, QR delivery confirmation, and cold-chain temperature logging (`2°C–6°C`).
3. **Family Emergency Control Room (`/family-control-room`)**: Consent-scoped care circles, family coordinator assignment, request progress tracking, and explicit permission-based document sharing.
4. **Volunteer Network (`/dashboard/volunteer`)**: Volunteer profiles, emergency assistance & camp support tasks, task claiming, and verified contribution hours.
5. **Life Impact & Recognition (`/impact`)**: Verified donation milestones, achievement badges, community impact reports, downloadable SVG certificates, and 90-day clinical cooldown safeguards.
6. **Regional Blood Coverage Intelligence (`/regional-intelligence`)**: District-level supply/demand analytics, underserved area detection, donation camp location recommendations, and blood bank distribution maps.
7. **Intelligent Document Processing (`/dashboard/admin`)**: Secure file persistence, SHA-256 duplicate detection, OCR text/field extraction, and mandatory human admin approval queue (never auto-approved by OCR/AI).
8. **Emergency Accessibility Mode**: Global toolbar with Large 1-Tap SOS button, Web Speech voice navigation, English/Hindi/Marathi UI switching, High-Contrast mode, Low-Bandwidth mode, keyboard shortcuts (`Ctrl+K` command palette), and `sms:` fallback.

## Project Structure

- `backend/` — FastAPI REST API (`/api/v1`), SQLAlchemy ORM models, ML engines (ABO/Rh component compatibility + Haversine matching, EN/HI/MR assistant NLP, Random Forest & HistGradientBoosting demand forecaster, Isolation Forest fraud detector), Command Center, Cold-Chain Transport, Family Control Room, Volunteer Network, Life Impact & Certificates, Regional Coverage Intelligence, Document OCR review queue, and pytest suite.
- `frontend/` — Next.js App Router frontend with live-stats landing page, auth pages, Emergency SOS console (`/emergency/sos`), Donation Camps (`/camps`), Command Center (`/command-center`), Family Emergency Control Room (`/family-control-room`), Regional Coverage Intelligence (`/regional-intelligence`), Life Impact & Certificates (`/impact`), AI Emergency Assistant drawer, Emergency Accessibility Toolbar (EN/HI/MR, High-Contrast, Low-Bandwidth, Voice Nav, Large SOS, SMS fallback), `Ctrl+K` Command Palette, and **8 role portals** (`/dashboard/donor`, `/dashboard/patient`, `/dashboard/hospital`, `/dashboard/blood-bank`, `/dashboard/organizer`, `/dashboard/volunteer`, `/dashboard/transport`, `/dashboard/admin`).
- `supabase/` — Ordered PostgreSQL migrations (`001`–`006`) with RLS policies, realtime publications, storage buckets, and `seed.sql`.

## Local Development Setup

### 1. Start the FastAPI Backend (`:8000`)

```bash
cd lifelink-ai/backend
.venv\Scripts\activate  # or source .venv/bin/activate
uvicorn app.main:app --reload --port 8000
```

By default (`backend/.env.example`), the backend uses SQLite (`sqlite:///./lifelink_dev.db`), seeds demo accounts/hospitals/blood banks/inventory/camps on startup, and enables `ALLOW_DEV_AUTH_HEADER=true` for local testing.

### 2. Start the Next.js Frontend (`:3000`)

```bash
cd lifelink-ai/frontend
npm install
npm run dev
```

Open `http://localhost:3000`.

### 3. Demo Role Portals (Local Dev Mode)

Use the top-bar / sidebar **Dev Role Quick-Login** or `/auth/login` to switch between:
- **Donor**: `donor@lifelink.demo` (`/dashboard/donor`)
- **Patient**: `patient@lifelink.demo` (`/dashboard/patient`)
- **Hospital**: `hospital@lifelink.demo` (`/dashboard/hospital`)
- **Blood Bank**: `bank@lifelink.demo` (`/dashboard/blood-bank`)
- **Camp Organizer**: `organizer@lifelink.demo` (`/dashboard/organizer`)
- **Volunteer**: `volunteer@lifelink.demo` (`/dashboard/volunteer`)
- **Transport Partner**: `transport@lifelink.demo` (`/dashboard/transport`)
- **Admin**: `admin@lifelink.demo` (`/dashboard/admin`)

## Running Tests & Type Checks

```bash
# Backend tests
cd lifelink-ai/backend
.venv\Scripts\python.exe -m pytest -v

# Frontend typecheck & production build
cd lifelink-ai/frontend
npm run typecheck
npm run build
```

## Connecting Live Supabase

1. Run `supabase/migrations/001_core_identity_facilities.sql` through `006_advanced_modules.sql` and `supabase/seed.sql` in your Supabase SQL editor.
2. Configure `lifelink-ai/backend/.env` (from `.env.example`) with your Supabase PostgreSQL `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET`, and set `ALLOW_DEV_AUTH_HEADER=false` in production.
3. Configure `lifelink-ai/frontend/.env.local` (from `.env.local.example`) with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
