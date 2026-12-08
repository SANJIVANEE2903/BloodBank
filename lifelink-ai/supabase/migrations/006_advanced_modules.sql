-- LifeLink AI Migration 006: Advanced Modules & Schema Parity Fixes

-- 1. Parity fixes for existing tables
alter table public.donor_profiles
  add column if not exists response_rate double precision not null default 0.85;

alter table public.user_roles drop constraint if exists user_roles_role_check;
alter table public.user_roles
  add constraint user_roles_role_check
  check (role in ('donor', 'patient', 'hospital', 'blood_bank', 'organizer', 'admin', 'volunteer', 'transport'));

-- 2. Missing RLS policies for 5 existing tables
create policy "donor_availability_own_or_admin" on public.donor_availability
  for all using (
    exists (select 1 from public.donor_profiles d where d.id = donor_id and d.profile_id = auth.uid())
    or public.has_role('admin')
  );

create policy "donation_history_own_or_staff" on public.donation_history
  for select using (
    exists (select 1 from public.donor_profiles d where d.id = donor_id and d.profile_id = auth.uid())
    or public.has_role('blood_bank') or public.has_role('admin')
  );

create policy "inventory_movements_bank_or_admin" on public.inventory_movements
  for all using (public.has_role('blood_bank') or public.has_role('admin'));

create policy "camp_registrations_own_or_org" on public.camp_registrations
  for all using (
    exists (select 1 from public.donor_profiles d where d.id = donor_id and d.profile_id = auth.uid())
    or public.has_role('organizer') or public.has_role('admin')
  );

create policy "assistant_sessions_own" on public.emergency_assistant_sessions
  for all using (profile_id = auth.uid() or public.has_role('admin'));

-- 3. Blood Transportation Coordination
create table if not exists public.transport_partners (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  organization_name text not null,
  vehicle_number text not null,
  license_number text not null unique,
  cold_chain_capable boolean not null default true,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  district text not null default 'Pune',
  phone text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.transport_dispatches (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.blood_requests (id) on delete cascade,
  blood_bank_id uuid not null references public.blood_banks (id),
  partner_id uuid references public.transport_partners (id),
  assigned_by uuid not null references public.profiles (id),
  status text not null default 'assigned' check (status in ('assigned', 'picked_up', 'in_transit', 'delivered', 'cancelled')),
  qr_delivery_code text not null unique,
  pickup_time timestamptz,
  delivery_time timestamptz,
  temperature_c double precision,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.cold_chain_logs (
  id uuid primary key default gen_random_uuid(),
  dispatch_id uuid not null references public.transport_dispatches (id) on delete cascade,
  recorded_by uuid not null references public.profiles (id),
  temperature_c double precision not null,
  status text not null default 'normal' check (status in ('normal', 'warning', 'breach')),
  notes text,
  recorded_at timestamptz not null default now()
);

-- 4. Family Emergency Control Room
create table if not exists public.family_circles (
  id uuid primary key default gen_random_uuid(),
  patient_profile_id uuid not null references public.profiles (id) on delete cascade,
  request_id uuid references public.blood_requests (id) on delete set null,
  name text not null,
  coordinator_profile_id uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.family_circles (id) on delete cascade,
  member_profile_id uuid references public.profiles (id),
  invited_email text not null,
  member_name text not null,
  relationship text not null default 'Family',
  is_coordinator boolean not null default false,
  consent_status text not null default 'invited' check (consent_status in ('invited', 'accepted', 'revoked')),
  can_view_documents boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.family_document_permissions (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.family_circles (id) on delete cascade,
  document_id uuid not null references public.uploaded_documents (id) on delete cascade,
  member_id uuid not null references public.family_members (id) on delete cascade,
  granted_by uuid not null references public.profiles (id),
  is_active boolean not null default true,
  granted_at timestamptz not null default now()
);

-- 5. Volunteer Network
create table if not exists public.volunteer_profiles (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  skills jsonb not null default '[]'::jsonb,
  district text not null default 'Pune',
  availability_status text not null default 'available',
  verified_hours double precision not null default 0,
  tasks_completed integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.volunteer_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  task_type text not null default 'emergency_assist',
  district text not null default 'Pune',
  camp_id uuid references public.donation_camps (id),
  request_id uuid references public.blood_requests (id),
  assigned_volunteer_id uuid references public.volunteer_profiles (id),
  created_by uuid not null references public.profiles (id),
  status text not null default 'open' check (status in ('open', 'assigned', 'in_progress', 'completed', 'cancelled')),
  verified_hours double precision not null default 0,
  verified_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- 6. Life Impact & Certificates
create table if not exists public.impact_badges (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  badge_code text not null,
  title text not null,
  description text not null default '',
  awarded_at timestamptz not null default now()
);

create table if not exists public.donation_certificates (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  certificate_code text not null unique,
  category text not null default 'donation',
  reference_id uuid,
  title text not null,
  issued_at timestamptz not null default now()
);

-- 7. Intelligent Document Processing (OCR + Human Approval Queue)
create table if not exists public.document_ocr_records (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null unique references public.uploaded_documents (id) on delete cascade,
  extracted_text text not null default '',
  extracted_fields jsonb not null default '{}'::jsonb,
  ocr_confidence double precision not null default 0,
  ocr_engine text not null default 'heuristic_fallback',
  review_status text not null default 'pending_review' check (review_status in ('pending_review', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles (id),
  review_notes text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Enable RLS on all new tables
alter table public.transport_partners enable row level security;
alter table public.transport_dispatches enable row level security;
alter table public.cold_chain_logs enable row level security;
alter table public.family_circles enable row level security;
alter table public.family_members enable row level security;
alter table public.family_document_permissions enable row level security;
alter table public.volunteer_profiles enable row level security;
alter table public.volunteer_tasks enable row level security;
alter table public.impact_badges enable row level security;
alter table public.donation_certificates enable row level security;
alter table public.document_ocr_records enable row level security;

create policy "transport_partners_read_verified_or_own" on public.transport_partners
  for select using (verification_status = 'verified' or profile_id = auth.uid() or public.has_role('admin'));

create policy "transport_dispatches_authorized" on public.transport_dispatches
  for all using (
    public.has_role('admin') or public.has_role('hospital') or public.has_role('blood_bank') or public.has_role('transport')
  );

create policy "cold_chain_logs_authorized" on public.cold_chain_logs
  for all using (
    public.has_role('admin') or public.has_role('blood_bank') or public.has_role('transport')
  );

create policy "family_circles_patient_or_member" on public.family_circles
  for all using (
    patient_profile_id = auth.uid()
    or coordinator_profile_id = auth.uid()
    or exists (select 1 from public.family_members m where m.circle_id = id and m.member_profile_id = auth.uid() and m.consent_status = 'accepted')
    or public.has_role('admin')
  );

create policy "volunteer_profiles_own_or_admin" on public.volunteer_profiles
  for all using (profile_id = auth.uid() or public.has_role('admin') or public.has_role('organizer'));

create policy "volunteer_tasks_read_auth" on public.volunteer_tasks
  for select to authenticated using (true);

create policy "impact_badges_own_or_admin" on public.impact_badges
  for select using (profile_id = auth.uid() or public.has_role('admin'));

create policy "certificates_own_or_admin" on public.donation_certificates
  for select using (profile_id = auth.uid() or public.has_role('admin'));

create policy "document_ocr_admin_or_uploader" on public.document_ocr_records
  for select using (
    public.has_role('admin')
    or exists (select 1 from public.uploaded_documents d where d.id = document_id and d.uploader_profile_id = auth.uid())
  );
