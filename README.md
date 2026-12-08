# BloodBank Ecosystem — LifeLink AI & RaktSetu

This repository contains two complementary emergency blood bank and hospital coordination platforms:

1. **[`lifelink-ai/`](./lifelink-ai/README.md) — LifeLink AI**: Full-stack intelligent blood donation & emergency response ecosystem (**Next.js App Router + FastAPI + SQLAlchemy + scikit-learn + Supabase**).
2. **Root (`./`) — RaktSetu**: Mobile-first emergency blood bank inventory and 60-minute SOS reservation lock platform (**Next.js App Router + TypeScript + Tailwind CSS + Supabase**).

---

## Part 1: LifeLink AI (`lifelink-ai/`)

Full-stack blood donation, emergency SOS coordination, component-level blood bank inventory, camp management, cold-chain transport, and ML demand/fraud platform.

### Core & Advanced Features
- **8 Role-Based Portals**: Donor, Patient, Hospital, Blood Bank, Camp Organizer, Volunteer, Transport Partner, and Admin (`/dashboard/*`).
- **LifeLink Command Center (`/command-center`)**: Live emergency request monitoring, Leaflet regional map, blood bank & hospital status, shortage alerts, response-time telemetry, activity timeline, and regional supply/demand charts.
- **Blood Transportation Coordination (`/dashboard/transport`)**: Authorized transport partner registration, dispatch assignment, status tracking, QR delivery confirmation, and cold-chain temperature logging (`2°C–6°C`).
- **Family Emergency Control Room (`/family-control-room`)**: Consent-scoped care circles, family coordinator assignment, request progress tracking, and explicit permission-based document sharing.
- **Volunteer Network (`/dashboard/volunteer`)**: Volunteer profiles, emergency assistance & camp support tasks, task claiming, and verified contribution hours.
- **Life Impact & Recognition (`/impact`)**: Verified donation milestones, achievement badges, community impact reports, downloadable SVG certificates, and 90-day clinical cooldown safeguards.
- **Regional Blood Coverage Intelligence (`/regional-intelligence`)**: District-level supply/demand analytics, underserved area detection, donation camp location recommendations, and blood bank distribution maps.
- **Intelligent Document Processing (`/dashboard/admin`)**: Secure file persistence, SHA-256 duplicate detection, OCR text/field extraction, and mandatory human admin approval queue (never auto-approved by OCR/AI).
- **Emergency Accessibility Mode**: Global toolbar with Large 1-Tap SOS button, Web Speech voice navigation, English/Hindi/Marathi UI switching, High-Contrast mode, Low-Bandwidth mode, `Ctrl+K` Command Palette, and `sms:` fallback.
- **AI & ML Engines**: Multilingual (`EN`/`HI`/`MR`) emergency triage drawer, ABO/Rh component compatibility + Haversine smart donor matching, `RandomForestRegressor`/`HistGradientBoostingRegressor` demand forecasting, and `IsolationForest` hybrid fraud scoring.

### Running LifeLink AI Locally
```powershell
# 1. Start FastAPI Backend (:8000)
cd lifelink-ai/backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000

# 2. Start Next.js Frontend (:3000)
cd lifelink-ai/frontend
npm install
npm run dev
```
See [`lifelink-ai/README.md`](./lifelink-ai/README.md) for full test commands (`pytest`, `tsc`, `next build`) and Supabase migrations (`001`–`006`).

---

## Part 2: RaktSetu — Real-Time Emergency Blood Bank & Hospital Network (`./`)

Mobile-first emergency blood bank inventory and hospital SOS dispatch platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Supabase (PostgreSQL + Auth + Realtime)**.

## Key Workflows

1. **Super Admin**
   - Reviews pending Hospital and Blood Bank registrations and verifies official license numbers (`MH-BB-...`, `MH-HSP-...`).
   - Approves or rejects registrations with optional rejection notes.
2. **Blood Bank Dashboard**
   - Adjust unit counts (`+` / `-`) across **8 blood groups** (`A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`) and **4 components** (`Whole Blood`, `PRBC`, `Platelets`, `FFP`).
   - Log **nearest expiry dates** per blood group + component with automatic <= 3 day expiry warnings.
   - **"Confirm Stock Accuracy"** button updates `last_verified_at` in real time.
   - Live incoming feed of emergency SOS requests sorted by urgency.
3. **Doctor / Hospital Dashboard**
   - Search verified nearby blood banks sorted by Haversine distance (`km`), inspect `last_verified_at` timestamps, and view live component stock.
   - **1-Click Emergency SOS Broadcast** specifying blood group, component, units needed, urgency (`Critical` / `Urgent` / `Planned`), and hospital location.
4. **Real-Time 60-Minute Reservation Lock**
   - Accepting an SOS request atomically deducts `units_needed` from `units_available`, places a **60-minute reservation hold** (`units_reserved`), updates the doctor's screen in real time to **Accepted** with a live countdown, and reveals the blood bank's clickable phone number and **Google Maps navigation link**.

## Immediate Local Testing (Interactive Sandbox Mode)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`:
- Pre-seeded with **5 blood banks**, realistic **8x4 component inventory**, **2 hospitals**, **2 pending facility registrations**, and **2 active SOS requests**.
- Switch between **Doctor / Hospital**, **Blood Bank**, and **Super Admin** from the top bar, or open two browser tabs side by side to watch `BroadcastChannel` sync SOS broadcasts and 60-minute holds in real time.

## Connecting Live Supabase (PostgreSQL + Auth + Realtime)

1. Run the SQL files in order inside your Supabase SQL Editor:
   - `supabase/migrations/001_schema.sql`
   - `supabase/migrations/002_rls_and_functions.sql`
   - `supabase/seed.sql`
2. Copy `.env.local.example` to `.env.local` and set:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```
3. Restart `npm run dev`. RaktSetu automatically switches from Sandbox Mode to Live Supabase Auth, RLS-protected Postgres queries, atomic RPC locks, and `supabase_realtime` subscriptions.
