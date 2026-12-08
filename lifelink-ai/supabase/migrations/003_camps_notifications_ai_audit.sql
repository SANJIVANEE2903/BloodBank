-- LifeLink AI - Migration 003: Camps, Notifications, AI, Fraud & Audit Tables

-- 14. donation_camps
create table if not exists public.donation_camps (
  id uuid primary key default gen_random_uuid(),
  organizer_profile_id uuid not null references public.profiles (id) on delete cascade,
  partner_bank_id uuid references public.blood_banks (id) on delete set null,
  title text not null,
  description text,
  district text not null,
  venue_address text not null,
  latitude double precision not null,
  longitude double precision not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  capacity integer not null check (capacity > 0),
  slots jsonb not null default '["09:00-11:00", "11:00-13:00", "14:00-16:00"]'::jsonb,
  status text not null default 'published' check (status in ('draft', 'published', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

-- 15. camp_registrations
create table if not exists public.camp_registrations (
  id uuid primary key default gen_random_uuid(),
  camp_id uuid not null references public.donation_camps (id) on delete cascade,
  donor_id uuid not null references public.donor_profiles (id) on delete cascade,
  time_slot text not null,
  qr_attendance_code text not null unique,
  attendance_status text not null default 'booked' check (attendance_status in ('booked', 'checked_in', 'donated', 'no_show')),
  certificate_url text,
  created_at timestamptz not null default now(),
  unique (camp_id, donor_id)
);

-- 16. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_profile_id uuid not null references public.profiles (id) on delete cascade,
  channel text not null check (channel in ('in_app', 'email', 'push')),
  category text not null check (category in ('emergency_alert', 'request_update', 'inventory_alert', 'donation_reminder', 'camp_reminder', 'fraud_review')),
  title text not null,
  body text not null,
  is_read boolean not null default false,
  sent_at timestamptz not null default now()
);

create index if not exists idx_notifications_recipient on public.notifications (recipient_profile_id, is_read, sent_at desc);

-- 17. emergency_assistant_sessions
create table if not exists public.emergency_assistant_sessions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id) on delete set null,
  language text not null default 'en' check (language in ('en', 'hi', 'mr')),
  messages jsonb not null default '[]'::jsonb,
  extracted_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 18. fraud_alerts
create table if not exists public.fraud_alerts (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.blood_requests (id) on delete cascade,
  risk_score double precision not null check (risk_score >= 0 and risk_score <= 100),
  reason_codes jsonb not null default '[]'::jsonb,
  review_status text not null default 'pending_review' check (review_status in ('pending_review', 'cleared_genuine', 'confirmed_fraud')),
  reviewed_by uuid references public.profiles (id) on delete set null,
  review_notes text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 19. demand_predictions
create table if not exists public.demand_predictions (
  id uuid primary key default gen_random_uuid(),
  component_id uuid not null references public.blood_components (id) on delete cascade,
  district text not null,
  blood_group text not null check (blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  horizon text not null check (horizon in ('daily', 'weekly', 'monthly')),
  target_date date not null,
  predicted_units double precision not null check (predicted_units >= 0),
  model_used text not null,
  is_synthetic_baseline boolean not null default true,
  generated_at timestamptz not null default now()
);

-- 20. uploaded_documents
create table if not exists public.uploaded_documents (
  id uuid primary key default gen_random_uuid(),
  uploader_profile_id uuid not null references public.profiles (id) on delete cascade,
  request_id uuid references public.blood_requests (id) on delete cascade,
  storage_path text not null,
  file_hash text not null,
  mime_type text not null,
  verified boolean not null default false,
  uploaded_at timestamptz not null default now()
);

create index if not exists idx_uploaded_documents_hash on public.uploaded_documents (file_hash);

-- 21. audit_logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_profile_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created on public.audit_logs (created_at desc);
