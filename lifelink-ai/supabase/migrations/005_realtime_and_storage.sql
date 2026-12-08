-- LifeLink AI - Migration 005: Realtime Publications & Storage Buckets
alter publication supabase_realtime add table public.blood_requests;
alter publication supabase_realtime add table public.donor_matches;
alter publication supabase_realtime add table public.blood_inventory;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.fraud_alerts;

insert into storage.buckets (id, name, public)
values ('medical-documents', 'medical-documents', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('certificates', 'certificates', false)
on conflict (id) do nothing;
