-- LifeLink AI - Migration 001: Core Identity & Facility Tables
create extension if not exists "pgcrypto";

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null,
  phone text,
  city text not null default 'Pune',
  district text not null default 'Pune',
  email_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. user_roles
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('donor', 'patient', 'hospital', 'blood_bank', 'organizer', 'admin')),
  is_active boolean not null default true,
  assigned_at timestamptz not null default now(),
  unique (profile_id, role)
);

create index if not exists idx_user_roles_profile on public.user_roles (profile_id, role);

-- 3. donor_profiles
create table if not exists public.donor_profiles (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  blood_group text not null check (blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  last_donation_date date,
  is_available boolean not null default true,
  medical_eligibility_confirmed boolean not null default false,
  qr_token text not null unique,
  total_donations integer not null default 0 check (total_donations >= 0),
  points integer not null default 0 check (points >= 0),
  privacy_settings jsonb not null default '{"show_on_leaderboard": true, "share_district": true, "consent_before_contact": true}'::jsonb,
  latitude double precision not null default 18.5204,
  longitude double precision not null default 73.8567,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_donor_profiles_group_avail
  on public.donor_profiles (blood_group, is_available);

-- 4. patient_profiles
create table if not exists public.patient_profiles (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  emergency_contact_name text,
  emergency_contact_phone text,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'hi', 'mr')),
  created_at timestamptz not null default now()
);

-- 5. hospitals
create table if not exists public.hospitals (
  id uuid primary key default gen_random_uuid(),
  admin_profile_id uuid references public.profiles (id) on delete set null,
  name text not null,
  license_number text not null unique,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  district text not null,
  address text not null,
  latitude double precision not null,
  longitude double precision not null,
  phone text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_hospitals_status_district on public.hospitals (verification_status, district);

-- 6. blood_banks
create table if not exists public.blood_banks (
  id uuid primary key default gen_random_uuid(),
  manager_profile_id uuid references public.profiles (id) on delete set null,
  name text not null,
  license_number text not null unique,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  district text not null,
  address text not null,
  latitude double precision not null,
  longitude double precision not null,
  phone text not null,
  last_verified_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_blood_banks_status_district on public.blood_banks (verification_status, district);
