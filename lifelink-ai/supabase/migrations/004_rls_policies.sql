-- LifeLink AI - Migration 004: Row Level Security (RLS) Policies

create or replace function public.has_role(p_role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where profile_id = auth.uid()
      and role = p_role
      and is_active = true
  );
$$;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.donor_profiles enable row level security;
alter table public.patient_profiles enable row level security;
alter table public.hospitals enable row level security;
alter table public.blood_banks enable row level security;
alter table public.blood_components enable row level security;
alter table public.blood_requests enable row level security;
alter table public.donor_availability enable row level security;
alter table public.donor_matches enable row level security;
alter table public.donation_history enable row level security;
alter table public.blood_inventory enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.donation_camps enable row level security;
alter table public.camp_registrations enable row level security;
alter table public.notifications enable row level security;
alter table public.emergency_assistant_sessions enable row level security;
alter table public.fraud_alerts enable row level security;
alter table public.demand_predictions enable row level security;
alter table public.uploaded_documents enable row level security;
alter table public.audit_logs enable row level security;

-- Profiles & Roles
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.has_role('admin'));
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);
create policy "roles_select_own_or_admin" on public.user_roles
  for select using (profile_id = auth.uid() or public.has_role('admin'));

-- Donor & Patient Profiles (Privacy Protected)
create policy "donor_own_or_admin" on public.donor_profiles
  for all using (profile_id = auth.uid() or public.has_role('admin'));
create policy "patient_own_or_admin" on public.patient_profiles
  for all using (profile_id = auth.uid() or public.has_role('admin'));

-- Facilities & Components (Public verified read)
create policy "components_read_all" on public.blood_components for select using (true);
create policy "hospitals_read_verified" on public.hospitals
  for select using (verification_status = 'verified' or admin_profile_id = auth.uid() or public.has_role('admin'));
create policy "blood_banks_read_verified" on public.blood_banks
  for select using (verification_status = 'verified' or manager_profile_id = auth.uid() or public.has_role('admin'));

-- Blood Requests & Matches
create policy "requests_scoped_read" on public.blood_requests
  for select using (
    requester_profile_id = auth.uid()
    or public.has_role('admin')
    or public.has_role('hospital')
    or public.has_role('blood_bank')
  );
create policy "requests_insert_auth" on public.blood_requests
  for insert to authenticated with check (requester_profile_id = auth.uid());

create policy "matches_donor_or_facility" on public.donor_matches
  for select using (
    exists (select 1 from public.donor_profiles dp where dp.id = donor_id and dp.profile_id = auth.uid())
    or public.has_role('hospital')
    or public.has_role('blood_bank')
    or public.has_role('admin')
  );

-- Inventory
create policy "inventory_read_verified" on public.blood_inventory for select to authenticated using (true);
create policy "inventory_manage_bank_or_admin" on public.blood_inventory
  for all using (
    public.has_role('admin')
    or exists (select 1 from public.blood_banks bb where bb.id = blood_bank_id and bb.manager_profile_id = auth.uid())
  );

-- Camps & Notifications
create policy "camps_read_published" on public.donation_camps
  for select using (status = 'published' or organizer_profile_id = auth.uid() or public.has_role('admin'));
create policy "notifications_own" on public.notifications
  for all using (recipient_profile_id = auth.uid() or public.has_role('admin'));

-- Fraud, Predictions, Documents & Audits
create policy "fraud_admin_only" on public.fraud_alerts for all using (public.has_role('admin'));
create policy "predictions_read_auth" on public.demand_predictions for select to authenticated using (true);
create policy "documents_own_or_admin" on public.uploaded_documents
  for select using (uploader_profile_id = auth.uid() or public.has_role('admin') or public.has_role('hospital'));
create policy "audit_logs_admin" on public.audit_logs for select using (public.has_role('admin'));
