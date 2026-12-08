# RaktSetu — Real-Time Emergency Blood Bank & Hospital Network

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
