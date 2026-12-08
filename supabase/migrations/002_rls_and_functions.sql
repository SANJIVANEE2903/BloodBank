-- RaktSetu: Migration 002 - Row Level Security (RLS), Atomic RPCs & Realtime

-- Helper functions for RLS evaluation
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_org_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id from public.profiles where id = auth.uid();
$$;

create or replace function public.is_org_approved(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.organizations
    where id = p_org_id and verification_status = 'approved'
  );
$$;

-- Enable RLS across all tables
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.blood_inventory enable row level security;
alter table public.sos_requests enable row level security;
alter table public.reservations enable row level security;

-- ====================
-- PROFILES POLICIES
-- ====================
drop policy if exists "Users read own profile or admin reads all" on public.profiles;
create policy "Users read own profile or admin reads all"
  on public.profiles for select
  using (auth.uid() = id or public.current_user_role() = 'super_admin');

drop policy if exists "Users insert own non-admin profile" on public.profiles;
create policy "Users insert own non-admin profile"
  on public.profiles for insert
  with check (
    auth.uid() = id
    and role in ('blood_bank', 'doctor')
  );

drop policy if exists "Users update own profile details" on public.profiles;
create policy "Users update own profile details"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = public.current_user_role()
  );

-- ====================
-- ORGANIZATIONS POLICIES
-- ====================
drop policy if exists "Read approved orgs, own org, or all as super_admin" on public.organizations;
create policy "Read approved orgs, own org, or all as super_admin"
  on public.organizations for select
  using (
    verification_status = 'approved'
    or id = public.current_user_org_id()
    or public.current_user_role() = 'super_admin'
  );

drop policy if exists "Authenticated users can register new pending org" on public.organizations;
create policy "Authenticated users can register new pending org"
  on public.organizations for insert
  to authenticated
  with check (
    verification_status = 'pending'
    and type in ('blood_bank', 'hospital')
  );

drop policy if exists "Super admin can update org verification; blood bank can update own metadata" on public.organizations;
create policy "Super admin can update org verification; blood bank can update own metadata"
  on public.organizations for update
  using (
    public.current_user_role() = 'super_admin'
    or (
      public.current_user_role() = 'blood_bank'
      and id = public.current_user_org_id()
      and verification_status = 'approved'
    )
  )
  with check (
    public.current_user_role() = 'super_admin'
    or (
      public.current_user_role() = 'blood_bank'
      and id = public.current_user_org_id()
      and verification_status = 'approved'
    )
  );

-- ====================
-- BLOOD INVENTORY POLICIES
-- ====================
drop policy if exists "Authenticated users view approved blood bank inventory" on public.blood_inventory;
create policy "Authenticated users view approved blood bank inventory"
  on public.blood_inventory for select
  to authenticated
  using (
    public.is_org_approved(blood_bank_id)
    or blood_bank_id = public.current_user_org_id()
    or public.current_user_role() = 'super_admin'
  );

drop policy if exists "Approved blood bank staff manage own inventory" on public.blood_inventory;
create policy "Approved blood bank staff manage own inventory"
  on public.blood_inventory for all
  using (
    public.current_user_role() = 'blood_bank'
    and blood_bank_id = public.current_user_org_id()
    and public.is_org_approved(blood_bank_id)
  )
  with check (
    public.current_user_role() = 'blood_bank'
    and blood_bank_id = public.current_user_org_id()
    and public.is_org_approved(blood_bank_id)
  );

-- ====================
-- SOS REQUESTS POLICIES
-- ====================
drop policy if exists "Doctors see own hospital SOS; blood banks see pending or accepted; admin sees all" on public.sos_requests;
create policy "Doctors see own hospital SOS; blood banks see pending or accepted; admin sees all"
  on public.sos_requests for select
  to authenticated
  using (
    public.current_user_role() = 'super_admin'
    or hospital_id = public.current_user_org_id()
    or (
      public.current_user_role() = 'blood_bank'
      and public.is_org_approved(public.current_user_org_id())
      and (status = 'Pending' or accepted_by_bank_id = public.current_user_org_id())
    )
  );

drop policy if exists "Approved doctors create SOS requests for their hospital" on public.sos_requests;
create policy "Approved doctors create SOS requests for their hospital"
  on public.sos_requests for insert
  to authenticated
  with check (
    public.current_user_role() = 'doctor'
    and hospital_id = public.current_user_org_id()
    and public.is_org_approved(hospital_id)
    and status = 'Pending'
  );

drop policy if exists "Doctors can cancel own pending SOS requests" on public.sos_requests;
create policy "Doctors can cancel own pending SOS requests"
  on public.sos_requests for update
  using (
    public.current_user_role() = 'doctor'
    and hospital_id = public.current_user_org_id()
    and status = 'Pending'
  )
  with check (
    status in ('Pending', 'Cancelled')
  );

-- ====================
-- RESERVATIONS POLICIES
-- ====================
drop policy if exists "Relevant hospital, blood bank, or admin can view reservations" on public.reservations;
create policy "Relevant hospital, blood bank, or admin can view reservations"
  on public.reservations for select
  to authenticated
  using (
    public.current_user_role() = 'super_admin'
    or blood_bank_id = public.current_user_org_id()
    or exists (
      select 1 from public.sos_requests s
      where s.id = sos_request_id
        and s.hospital_id = public.current_user_org_id()
    )
  );

-- ====================
-- ATOMIC RPC FUNCTIONS
-- ====================

-- 1. Super Admin approves or rejects an organization
create or replace function public.review_organization_registration(
  p_org_id uuid,
  p_status text,
  p_reason text default null
)
returns public.organizations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org public.organizations;
begin
  if public.current_user_role() <> 'super_admin' then
    raise exception 'Only Super Admin can review registrations';
  end if;

  if p_status not in ('approved', 'rejected') then
    raise exception 'Invalid verification status: %', p_status;
  end if;

  update public.organizations
  set
    verification_status = p_status,
    rejection_reason = case when p_status = 'rejected' then p_reason else null end,
    reviewed_by = auth.uid(),
    reviewed_at = now()
  where id = p_org_id
  returning * into v_org;

  if not found then
    raise exception 'Organization not found';
  end if;

  return v_org;
end;
$$;

-- 2. Blood Bank confirms stock accuracy
create or replace function public.confirm_stock_accuracy(p_bank_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_verified_at timestamptz := now();
begin
  if not (
    public.current_user_role() = 'super_admin'
    or (
      public.current_user_role() = 'blood_bank'
      and public.current_user_org_id() = p_bank_id
      and public.is_org_approved(p_bank_id)
    )
  ) then
    raise exception 'Unauthorized to confirm stock accuracy for this blood bank';
  end if;

  update public.organizations
  set last_verified_at = v_verified_at
  where id = p_bank_id and type = 'blood_bank';

  if not found then
    raise exception 'Blood bank not found';
  end if;

  return v_verified_at;
end;
$$;

-- 3. Release expired 60-minute reservation locks back into inventory
create or replace function public.release_expired_reservations()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res record;
  v_count integer := 0;
begin
  for v_res in
    select *
    from public.reservations
    where status = 'Active' and expires_at <= now()
    for update
  loop
    update public.blood_inventory
    set
      units_available = units_available + v_res.units_held,
      units_reserved = greatest(0, units_reserved - v_res.units_held)
    where blood_bank_id = v_res.blood_bank_id
      and blood_group = v_res.blood_group
      and component = v_res.component;

    update public.reservations
    set status = 'Expired'
    where id = v_res.id;

    update public.sos_requests
    set status = 'Expired'
    where id = v_res.sos_request_id and status = 'Accepted';

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- 4. Atomic 60-Minute Real-Time Reservation Lock on SOS Acceptance
create or replace function public.accept_sos_request(
  p_request_id uuid,
  p_bank_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.sos_requests;
  v_inv public.blood_inventory;
  v_bank public.organizations;
  v_expires_at timestamptz := now() + interval '60 minutes';
begin
  -- Release any expired holds first
  perform public.release_expired_reservations();

  if not (
    public.current_user_role() = 'blood_bank'
    and public.current_user_org_id() = p_bank_id
    and public.is_org_approved(p_bank_id)
  ) then
    raise exception 'Only approved blood bank staff can accept SOS requests';
  end if;

  select * into v_bank
  from public.organizations
  where id = p_bank_id and type = 'blood_bank' and verification_status = 'approved';

  if not found then
    raise exception 'Blood bank not found or not approved';
  end if;

  -- Lock SOS request row
  select * into v_req
  from public.sos_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'SOS request not found';
  end if;

  if v_req.status <> 'Pending' then
    raise exception 'SOS request has already been %', v_req.status;
  end if;

  -- Lock matching inventory row
  select * into v_inv
  from public.blood_inventory
  where blood_bank_id = p_bank_id
    and blood_group = v_req.blood_group
    and component = v_req.component
  for update;

  if not found or v_inv.units_available < v_req.units_needed then
    raise exception 'Insufficient available units of % % at %',
      v_req.blood_group, v_req.component, v_bank.name;
  end if;

  -- Deduct available units and place 60-minute hold
  update public.blood_inventory
  set
    units_available = units_available - v_req.units_needed,
    units_reserved = units_reserved + v_req.units_needed
  where id = v_inv.id;

  update public.sos_requests
  set
    status = 'Accepted',
    accepted_by_bank_id = p_bank_id,
    accepted_at = now(),
    reservation_expires_at = v_expires_at
  where id = p_request_id
  returning * into v_req;

  insert into public.reservations (
    sos_request_id,
    blood_bank_id,
    blood_group,
    component,
    units_held,
    status,
    expires_at
  ) values (
    p_request_id,
    p_bank_id,
    v_req.blood_group,
    v_req.component,
    v_req.units_needed,
    'Active',
    v_expires_at
  );

  return jsonb_build_object(
    'request', to_jsonb(v_req),
    'blood_bank', jsonb_build_object(
      'id', v_bank.id,
      'name', v_bank.name,
      'contact_phone', v_bank.contact_phone,
      'address', v_bank.address,
      'latitude', v_bank.latitude,
      'longitude', v_bank.longitude
    )
  );
end;
$$;

-- 5. Fulfill an accepted reservation (blood dispatched/picked up)
create or replace function public.fulfill_sos_reservation(
  p_request_id uuid,
  p_bank_id uuid
)
returns public.sos_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.sos_requests;
  v_res public.reservations;
begin
  if not (
    public.current_user_role() = 'blood_bank'
    and public.current_user_org_id() = p_bank_id
  ) then
    raise exception 'Unauthorized';
  end if;

  select * into v_res
  from public.reservations
  where sos_request_id = p_request_id
    and blood_bank_id = p_bank_id
    and status = 'Active'
  for update;

  if not found then
    raise exception 'Active reservation not found';
  end if;

  update public.blood_inventory
  set units_reserved = greatest(0, units_reserved - v_res.units_held)
  where blood_bank_id = v_res.blood_bank_id
    and blood_group = v_res.blood_group
    and component = v_res.component;

  update public.reservations
  set status = 'Fulfilled'
  where id = v_res.id;

  update public.sos_requests
  set status = 'Fulfilled'
  where id = p_request_id
  returning * into v_req;

  return v_req;
end;
$$;

-- Enable Supabase Realtime publications
alter publication supabase_realtime add table public.organizations;
alter publication supabase_realtime add table public.blood_inventory;
alter publication supabase_realtime add table public.sos_requests;
alter publication supabase_realtime add table public.reservations;
