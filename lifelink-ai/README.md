# LifeLink AI — Intelligent Blood Donation & Emergency Response Ecosystem

Full-stack blood donation, emergency SOS coordination, component-level blood bank inventory, camp management, and ML demand/fraud platform built with **Next.js (App Router + TypeScript + Tailwind CSS)**, **FastAPI + SQLAlchemy + scikit-learn**, and **Supabase (PostgreSQL + Auth + Realtime + Storage)**.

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
