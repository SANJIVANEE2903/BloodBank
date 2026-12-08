-- RaktSetu: Seed Data
-- Includes 5 sample blood banks with realistic 8x4 component inventory,
-- 2 sample hospitals, 1 pending registration for Super Admin review, and sample SOS requests.

-- Fixed UUIDs for deterministic seeding
-- Blood Banks:
--   11111111-1111-4111-8111-111111111101 : KEM Hospital Regional Blood Bank
--   11111111-1111-4111-8111-111111111102 : Red Cross Central Blood Centre
--   11111111-1111-4111-8111-111111111103 : Sahyadri Trauma & Blood Services
--   11111111-1111-4111-8111-111111111104 : Lifeline Metro Blood Bank
--   11111111-1111-4111-8111-111111111105 : Apollo Emergency Transfusion Hub
-- Hospitals:
--   22222222-2222-4222-8222-222222222201 : City General Emergency Hospital
--   22222222-2222-4222-8222-222222222202 : St. Jude Cardiac & Trauma Institute
-- Pending Registration (for Super Admin testing):
--   33333333-3333-4333-8333-333333333301 : Navjeevan Community Blood Bank

insert into public.organizations (
  id, name, type, license_number, verification_status,
  contact_phone, contact_email, address, city, latitude, longitude,
  operating_hours, last_verified_at
) values
  (
    '11111111-1111-4111-8111-111111111101',
    'KEM Regional Blood Bank',
    'blood_bank',
    'MH-BB-2024-1042',
    'approved',
    '+91 20 2612 5600',
    'dispatch@kembloodbank.org',
    '489 Sardar Moodliar Road, Rasta Peth, Pune 411011',
    'Pune',
    18.5204,
    73.8685,
    '24x7 Emergency',
    now() - interval '18 minutes'
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Indian Red Cross Central Blood Centre',
    'blood_bank',
    'MH-BB-2024-0881',
    'approved',
    '+91 20 2636 1122',
    'sos@redcrosspune.org',
    '593 Mahatma Gandhi Road, Camp, Pune 411001',
    'Pune',
    18.5158,
    73.8791,
    '24x7 Emergency',
    now() - interval '42 minutes'
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'Sahyadri Trauma & Blood Services',
    'blood_bank',
    'MH-BB-2023-2190',
    'approved',
    '+91 20 6721 5000',
    'bloodbank@sahyadrihealth.in',
    'Plot 30-C, Karve Road, Deccan Gymkhana, Pune 411004',
    'Pune',
    18.5109,
    73.8358,
    '24x7 Emergency',
    now() - interval '2 hours'
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'Lifeline Metro Blood Bank',
    'blood_bank',
    'MH-BB-2025-3314',
    'approved',
    '+91 20 2553 7788',
    'alerts@lifelinemetro.org',
    '1425 Shivajinagar, Fergusson College Road, Pune 411005',
    'Pune',
    18.5275,
    73.8419,
    '24x7 Emergency',
    now() - interval '12 minutes'
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    'Deenanath Emergency Transfusion Hub',
    'blood_bank',
    'MH-BB-2024-4410',
    'approved',
    '+91 20 4015 1000',
    'transfusion@dmhospital.org',
    'Near Mhatre Bridge, Erandwane, Pune 411004',
    'Pune',
    18.5018,
    73.8325,
    '24x7 Emergency',
    now() - interval '3 hours'
  ),
  (
    '22222222-2222-4222-8222-222222222201',
    'City General Emergency Hospital',
    'hospital',
    'MH-HSP-2024-7701',
    'approved',
    '+91 20 2610 9000',
    'er-desk@citygeneral.in',
    '212 Station Road, Near Sassoon Chowk, Pune 411001',
    'Pune',
    18.5256,
    73.8732,
    '24x7 Trauma & ICU',
    null
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    'St. Jude Cardiac & Trauma Institute',
    'hospital',
    'MH-HSP-2025-9104',
    'approved',
    '+91 20 2565 4400',
    'icu@stjudetrauma.org',
    '88 Senapati Bapat Road, Shivajinagar, Pune 411016',
    'Pune',
    18.5322,
    73.8295,
    '24x7 Cardiac ICU',
    null
  ),
  (
    '33333333-3333-4333-8333-333333333301',
    'Navjeevan Community Blood Bank',
    'blood_bank',
    'MH-BB-2026-5598',
    'pending',
    '+91 20 2448 3311',
    'admin@navjeevanblood.org',
    '74 Tilak Road, Sadashiv Peth, Pune 411030',
    'Pune',
    18.5082,
    73.8489,
    '24x7 Emergency',
    null
  )
on conflict (id) do nothing;

-- Populate all 8 blood groups x 4 components across the 5 approved blood banks
with banks as (
  select id, row_number() over (order by id) as b_idx
  from public.organizations
  where type = 'blood_bank' and verification_status = 'approved'
),
groups as (
  select unnest(array['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']) as bg,
         generate_series(1, 8) as g_idx
),
components as (
  select unnest(array['Whole Blood', 'PRBC', 'Platelets', 'FFP']) as comp,
         generate_series(1, 4) as c_idx
)
insert into public.blood_inventory (
  blood_bank_id, blood_group, component, units_available, units_reserved, nearest_expiry_date
)
select
  b.id,
  g.bg,
  c.comp,
  -- Realistic scarcity for Rh-negative & Platelets, higher for O+/B+/A+ PRBC & FFP
  case
    when g.bg in ('AB-', 'O-') and c.comp = 'Platelets' then ((b.b_idx + c.c_idx) % 4) + 1
    when g.bg like '%-' then ((b.b_idx * 3 + g.g_idx + c.c_idx) % 7) + 2
    when c.comp = 'Platelets' then ((b.b_idx * 2 + g.g_idx) % 9) + 3
    else ((b.b_idx * 5 + g.g_idx * 2 + c.c_idx) % 18) + 6
  end as units_available,
  0 as units_reserved,
  case
    when c.comp = 'Platelets' then (current_date + (((b.b_idx + g.g_idx) % 4) + 2))
    when c.comp = 'Whole Blood' then (current_date + (((b.b_idx * 3 + g.g_idx) % 20) + 10))
    when c.comp = 'PRBC' then (current_date + (((b.b_idx * 4 + g.g_idx) % 28) + 12))
    else (current_date + (((b.b_idx * 15 + g.g_idx * 7) % 180) + 60))
  end as nearest_expiry_date
from banks b
cross join groups g
cross join components c
on conflict (blood_bank_id, blood_group, component) do nothing;

-- Sample active SOS requests
insert into public.sos_requests (
  id, hospital_id, doctor_name, blood_group, component, units_needed, urgency,
  hospital_name, hospital_address, hospital_latitude, hospital_longitude,
  patient_note, status, created_at
) values
  (
    '44444444-4444-4444-8444-444444444401',
    '22222222-2222-4222-8222-222222222201',
    'Dr. Ananya Deshmukh',
    'O-',
    'PRBC',
    3,
    'Critical',
    'City General Emergency Hospital',
    '212 Station Road, Near Sassoon Chowk, Pune 411001',
    18.5256,
    73.8732,
    'Trauma Bay 2 - RTA active hemorrhage, crossmatch urgent',
    'Pending',
    now() - interval '6 minutes'
  ),
  (
    '44444444-4444-4444-8444-444444444402',
    '22222222-2222-4222-8222-222222222202',
    'Dr. Rohan Kulkarni',
    'B+',
    'Platelets',
    4,
    'Urgent',
    'St. Jude Cardiac & Trauma Institute',
    '88 Senapati Bapat Road, Shivajinagar, Pune 411016',
    18.5322,
    73.8295,
    'Post-CABG thrombocytopenia in Cardiac ICU Bed 7',
    'Pending',
    now() - interval '19 minutes'
  )
on conflict (id) do nothing;
