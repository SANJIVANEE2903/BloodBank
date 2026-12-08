-- LifeLink AI - Migration 002: Requests, Matching & Inventory Tables

-- 7. blood_components (Normalized clinical components)
create table if not exists public.blood_components (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code in ('WHOLE_BLOOD', 'PRBC', 'PLATELETS', 'FFP')),
  name text not null unique,
  shelf_life_days integer not null check (shelf_life_days > 0),
  storage_temp text not null
);

-- 8. blood_requests
create table if not exists public.blood_requests (
  id uuid primary key default gen_random_uuid(),
  requester_profile_id uuid not null references public.profiles (id) on delete cascade,
  hospital_id uuid references public.hospitals (id) on delete set null,
  component_id uuid not null references public.blood_components (id) on delete restrict,
  patient_name text not null,
  blood_group text not null check (blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  units_needed integer not null check (units_needed > 0 and units_needed <= 50),
  urgency text not null check (urgency in ('Critical', 'High', 'Moderate', 'Planned')),
  status text not null default 'Pending Verification'
    check (status in (
      'Pending Verification',
      'Verified',
      'Matching Donors',
      'Donors Notified',
      'Donor Accepted',
      'Blood Arranged',
      'Completed',
      'Cancelled'
    )),
  required_by timestamptz not null,
  hospital_name text not null,
  district text not null default 'Pune',
  latitude double precision not null,
  longitude double precision not null,
  is_sos boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_blood_requests_status_sos on public.blood_requests (status, is_sos, created_at desc);

-- 9. donor_availability
create table if not exists public.donor_availability (
  id uuid primary key default gen_random_uuid(),
  donor_id uuid not null references public.donor_profiles (id) on delete cascade,
  status text not null check (status in ('available', 'busy', 'cooldown', 'paused')),
  preferred_channel text not null default 'in_app' check (preferred_channel in ('in_app', 'email', 'push', 'all')),
  available_from timestamptz not null default now(),
  available_until timestamptz
);

-- 10. donor_matches
create table if not exists public.donor_matches (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.blood_requests (id) on delete cascade,
  donor_id uuid not null references public.donor_profiles (id) on delete cascade,
  match_score double precision not null check (match_score >= 0 and match_score <= 100),
  distance_km double precision not null check (distance_km >= 0),
  explanation jsonb not null default '{}'::jsonb,
  consent_status text not null default 'pending' check (consent_status in ('pending', 'accepted', 'declined', 'expired')),
  notified_at timestamptz,
  responded_at timestamptz,
  unique (request_id, donor_id)
);

create index if not exists idx_donor_matches_req_score on public.donor_matches (request_id, match_score desc);

-- 11. donation_history
create table if not exists public.donation_history (
  id uuid primary key default gen_random_uuid(),
  donor_id uuid not null references public.donor_profiles (id) on delete cascade,
  blood_bank_id uuid references public.blood_banks (id) on delete set null,
  component_id uuid not null references public.blood_components (id) on delete restrict,
  donation_date date not null,
  units_donated integer not null default 1 check (units_donated > 0),
  medically_cleared boolean not null default false,
  certificate_url text,
  created_at timestamptz not null default now()
);

-- 12. blood_inventory
create table if not exists public.blood_inventory (
  id uuid primary key default gen_random_uuid(),
  blood_bank_id uuid not null references public.blood_banks (id) on delete cascade,
  component_id uuid not null references public.blood_components (id) on delete restrict,
  blood_group text not null check (blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  units_available integer not null default 0 check (units_available >= 0),
  units_quarantined integer not null default 0 check (units_quarantined >= 0),
  units_reserved integer not null default 0 check (units_reserved >= 0),
  collection_date date not null default current_date,
  expiry_date date not null,
  updated_at timestamptz not null default now(),
  unique (blood_bank_id, component_id, blood_group, expiry_date)
);

create index if not exists idx_blood_inventory_lookup on public.blood_inventory (blood_bank_id, blood_group, component_id);

-- 13. inventory_movements
create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  inventory_id uuid not null references public.blood_inventory (id) on delete cascade,
  actor_profile_id uuid references public.profiles (id) on delete set null,
  movement_type text not null check (movement_type in ('collection_quarantine', 'release_to_available', 'dispatch_out', 'transfer_in', 'transfer_out', 'wastage_expired', 'reservation_hold')),
  delta_units integer not null,
  reason text,
  created_at timestamptz not null default now()
);
