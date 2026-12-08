-- LifeLink AI - Seed Data (Clearly labeled DEMO / SYNTHETIC data for development)
insert into public.blood_components (code, name, shelf_life_days, storage_temp) values
  ('WHOLE_BLOOD', 'Whole Blood', 35, '2°C to 6°C'),
  ('PRBC', 'Packed Red Blood Cells (PRBC)', 42, '2°C to 6°C'),
  ('PLATELETS', 'Platelet Concentrate', 5, '20°C to 24°C (Agitated)'),
  ('FFP', 'Fresh Frozen Plasma (FFP)', 365, '-18°C or colder')
on conflict (code) do nothing;

insert into public.hospitals (id, name, license_number, verification_status, district, address, latitude, longitude, phone) values
  ('20000000-0000-4000-8000-000000000001', 'City General Trauma Hospital', 'MH-HSP-2026-101', 'verified', 'Pune', '212 Station Road, Sassoon Chowk, Pune', 18.5256, 73.8732, '+91 20 2610 9000'),
  ('20000000-0000-4000-8000-000000000002', 'St. Jude Cardiac & Emergency Institute', 'MH-HSP-2026-204', 'verified', 'Pune', '88 Senapati Bapat Road, Shivajinagar, Pune', 18.5322, 73.8295, '+91 20 2565 4400'),
  ('20000000-0000-4000-8000-000000000003', 'Sahyadri Neuro & ICU Center', 'MH-HSP-2026-309', 'pending', 'Pune', 'Plot 30-C, Karve Road, Deccan, Pune', 18.5109, 73.8358, '+91 20 6721 5000')
on conflict (id) do nothing;

insert into public.blood_banks (id, name, license_number, verification_status, district, address, latitude, longitude, phone, last_verified_at) values
  ('10000000-0000-4000-8000-000000000001', 'KEM Regional Blood Bank', 'MH-BB-2026-1042', 'verified', 'Pune', '489 Sardar Moodliar Road, Rasta Peth, Pune', 18.5204, 73.8685, '+91 20 2612 5600', now() - interval '15 minutes'),
  ('10000000-0000-4000-8000-000000000002', 'Red Cross Central Blood Centre', 'MH-BB-2026-0881', 'verified', 'Pune', '593 MG Road, Camp, Pune', 18.5158, 73.8791, '+91 20 2636 1122', now() - interval '35 minutes'),
  ('10000000-0000-4000-8000-000000000003', 'Lifeline Metro Blood Hub', 'MH-BB-2026-3314', 'verified', 'Pune', '1425 FC Road, Shivajinagar, Pune', 18.5275, 73.8419, '+91 20 2553 7788', now() - interval '10 minutes'),
  ('10000000-0000-4000-8000-000000000004', 'Navjeevan Community Blood Bank', 'MH-BB-2026-5598', 'pending', 'Pune', '74 Tilak Road, Sadashiv Peth, Pune', 18.5082, 73.8489, '+91 20 2448 3311', null)
on conflict (id) do nothing;
