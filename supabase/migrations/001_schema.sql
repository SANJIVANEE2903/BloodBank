-- RaktSetu: Real-Time Emergency Blood Bank Inventory & Hospital Request Platform
-- Migration 001: Core Relational Schema

create extension if not exists "pgcrypto";

-- 1. Organizations (Blood Banks & Hospitals)
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('blood_bank', 'hospital')),
  license_number text not null unique,
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  contact_phone text not null,
  contact_email text,
  address text not null,
  city text not null,
  latitude double precision not null,
  longitude double precision not null,
  operating_hours text not null default '24x7 Emergency',
  last_verified_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_organizations_type_status
  on public.organizations (type, verification_status);

-- 2. User Profiles (linked to Supabase auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null check (role in ('super_admin', 'blood_bank', 'doctor')),
  organization_id uuid references public.organizations (id) on delete set null,
  phone text,
  created_at timestamptz not null default now()
);

alter table public.organizations
  drop constraint if exists fk_organizations_reviewed_by;
alter table public.organizations
  add constraint fk_organizations_reviewed_by
  foreign key (reviewed_by) references public.profiles (id) on delete set null;

-- 3. Blood Inventory (8 Blood Groups x 4 Components per Blood Bank)
create table if not exists public.blood_inventory (
  id uuid primary key default gen_random_uuid(),
  blood_bank_id uuid not null references public.organizations (id) on delete cascade,
  blood_group text not null check (blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  component text not null check (component in ('Whole Blood', 'PRBC', 'Platelets', 'FFP')),
  units_available integer not null default 0 check (units_available >= 0),
  units_reserved integer not null default 0 check (units_reserved >= 0),
  nearest_expiry_date date,
  updated_at timestamptz not null default now(),
  unique (blood_bank_id, blood_group, component)
);

create index if not exists idx_blood_inventory_lookup
  on public.blood_inventory (blood_group, component, units_available);

-- 4. Emergency SOS Broadcast Requests
create table if not exists public.sos_requests (
  id uuid primary key default gen_random_uuid(),
  hospital_id uuid not null references public.organizations (id) on delete cascade,
  requested_by uuid references public.profiles (id) on delete set null,
  doctor_name text not null,
  blood_group text not null check (blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  component text not null check (component in ('Whole Blood', 'PRBC', 'Platelets', 'FFP')),
  units_needed integer not null check (units_needed > 0 and units_needed <= 50),
  urgency text not null check (urgency in ('Critical', 'Urgent', 'Planned')),
  hospital_name text not null,
  hospital_address text not null,
  hospital_latitude double precision not null,
  hospital_longitude double precision not null,
  patient_note text,
  status text not null default 'Pending'
    check (status in ('Pending', 'Accepted', 'Fulfilled', 'Expired', 'Cancelled')),
  accepted_by_bank_id uuid references public.organizations (id) on delete set null,
  accepted_at timestamptz,
  reservation_expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_sos_requests_status_created
  on public.sos_requests (status, created_at desc);

create index if not exists idx_sos_requests_hospital
  on public.sos_requests (hospital_id, created_at desc);

-- 5. 60-Minute Reservation Locks
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  sos_request_id uuid not null unique references public.sos_requests (id) on delete cascade,
  blood_bank_id uuid not null references public.organizations (id) on delete cascade,
  blood_group text not null check (blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  component text not null check (component in ('Whole Blood', 'PRBC', 'Platelets', 'FFP')),
  units_held integer not null check (units_held > 0),
  status text not null default 'Active'
    check (status in ('Active', 'Fulfilled', 'Expired', 'Released')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists idx_reservations_active_expiry
  on public.reservations (status, expires_at);

-- Automatically maintain blood_inventory.updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_blood_inventory_updated_at on public.blood_inventory;
create trigger trg_blood_inventory_updated_at
  before update on public.blood_inventory
  for each row
  execute function public.set_updated_at();
