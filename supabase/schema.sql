-- ============================================================================
-- RizqRaah — Supabase Schema, RLS, Storage Bucket & Realtime Publication
-- Run FIRST in Supabase SQL Editor.
-- Auth strategy: Demo-scoped RLS (no auth.users FK on profiles.id,
-- no DELETE policies for anon/authenticated, safe public_dispatches_view).
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Unified user & organization directory (no hard FK to auth.users for demo switcher)
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  org_name text,
  role text not null check (role in ('donor', 'ngo', 'rider', 'admin')),
  phone text,
  area text not null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2. NGO / Dastarkhwan capacity & night-pickup metadata
create table if not exists public.ngo_profiles (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  total_capacity integer not null check (total_capacity >= 0),
  remaining_capacity integer not null check (remaining_capacity >= 0),
  accepted_categories text[] not null default array['Cooked', 'Bakery', 'Dry', 'Ration'] check (cardinality(accepted_categories) > 0),
  open_until_hour integer not null default 2 check (open_until_hour between 0 and 23),
  night_pickup_ok boolean not null default true,
  active boolean not null default true,
  constraint ngo_remaining_lte_total check (remaining_capacity <= total_capacity)
);

-- 3. Donor surplus food batches
create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  donor_id uuid not null references public.profiles(id),
  title text not null,
  description text,
  category text not null check (category in ('Cooked', 'Bakery', 'Dry', 'Ration')),
  storage_type text not null check (storage_type in ('Hot', 'Packed', 'Dry')),
  packaging_count integer not null default 1 check (packaging_count >= 1),
  servings_total integer not null check (servings_total >= 10),
  servings_remaining integer not null check (servings_remaining >= 0),
  area text not null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  photo_url text,
  expires_at timestamptz not null,
  hygiene_notes text,
  ai_assisted boolean not null default false,
  status text not null default 'listed' check (
    status in (
      'listed',
      'partially_matched',
      'matched',
      'in_progress',
      'delivered',
      'expired',
      'cancelled'
    )
  ),
  created_at timestamptz not null default now(),
  constraint donation_remaining_lte_total check (servings_remaining <= servings_total)
);

-- 4. Atomic split-dispatch records & Dual QR/OTP handover proof
create table if not exists public.dispatches (
  id uuid primary key default gen_random_uuid(),
  donation_id uuid not null references public.donations(id),
  ngo_id uuid not null references public.profiles(id),
  rider_id uuid references public.profiles(id),
  assigned_servings integer not null check (assigned_servings > 0),
  pickup_mode text check (pickup_mode is null or pickup_mode in ('self', 'rider')),
  match_score integer not null check (match_score between 0 and 100),
  match_reason text not null,
  safety_checked boolean not null default false,
  safety_notes jsonb,
  pickup_qr_token text not null default ('RR-PU-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  pickup_otp text not null check (pickup_otp ~ '^[0-9]{4}$'),
  dropoff_qr_token text not null default ('RR-DO-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  dropoff_otp text not null check (dropoff_otp ~ '^[0-9]{4}$'),
  status text not null default 'matched' check (
    status in (
      'matched',
      'accepted',
      'picked_up',
      'delivered',
      'rejected',
      'timed_out',
      'cancelled'
    )
  ),
  matched_at timestamptz not null default now(),
  accepted_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  expires_at timestamptz not null
);

-- 5. Delivered impact logs & CSR certificate codes
create table if not exists public.impact_logs (
  id uuid primary key default gen_random_uuid(),
  dispatch_id uuid not null unique references public.dispatches(id),
  donor_id uuid not null references public.profiles(id),
  ngo_id uuid not null references public.profiles(id),
  meals_delivered integer not null check (meals_delivered > 0),
  rescue_minutes integer not null check (rescue_minutes >= 0),
  certificate_code text not null unique,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Performance & FK Indexes
-- ============================================================================
create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_ngo_profiles_active on public.ngo_profiles (active) where active = true;
create index if not exists idx_donations_donor_id on public.donations (donor_id);
create index if not exists idx_donations_status_expires on public.donations (status, expires_at);
create index if not exists idx_donations_active_expires on public.donations (expires_at)
  where status in ('listed', 'partially_matched', 'matched', 'in_progress');
create index if not exists idx_dispatches_donation_id on public.dispatches (donation_id);
create index if not exists idx_dispatches_donation_ngo_status on public.dispatches (donation_id, ngo_id, status);
create index if not exists idx_dispatches_active_status on public.dispatches (status, expires_at)
  where status in ('matched', 'accepted', 'picked_up');
create index if not exists idx_dispatches_ngo_status on public.dispatches (ngo_id, status);
create index if not exists idx_dispatches_rider_status on public.dispatches (rider_id, status);
create index if not exists idx_impact_logs_donor_id on public.impact_logs (donor_id);
create index if not exists idx_impact_logs_ngo_id on public.impact_logs (ngo_id);

-- ============================================================================
-- Public Transparency View (hides phone, pickup_otp, dropoff_otp, QR tokens)
-- `/` reads strictly from this view; Realtime subscribes to base tables
-- and triggers a refetch of this view.
-- ============================================================================
create or replace view public.public_dispatches_view
with (security_invoker = true) as
select
  disp.id as dispatch_id,
  disp.donation_id,
  don.title as donation_title,
  don.category,
  don.servings_total,
  disp.assigned_servings,
  coalesce(donor_p.org_name, donor_p.full_name) as donor_org_name,
  don.area as donor_area,
  don.lat as donor_lat,
  don.lng as donor_lng,
  disp.ngo_id,
  coalesce(ngo_p.org_name, ngo_p.full_name) as ngo_org_name,
  ngo_p.area as ngo_area,
  ngo_p.lat as ngo_lat,
  ngo_p.lng as ngo_lng,
  ngo_p.verified as ngo_verified,
  disp.match_score,
  disp.match_reason,
  disp.pickup_mode,
  disp.status,
  disp.matched_at,
  disp.accepted_at,
  disp.picked_up_at,
  disp.delivered_at,
  disp.expires_at
from public.dispatches disp
join public.donations don on don.id = disp.donation_id
join public.profiles donor_p on donor_p.id = don.donor_id
join public.profiles ngo_p on ngo_p.id = disp.ngo_id;

grant select on public.public_dispatches_view to anon, authenticated;

-- ============================================================================
-- Row Level Security (Demo-Scoped — NO DELETE policies for anon/authenticated)
-- Note: /donor, /ngo, and /rider read OTPs from `dispatches` for handover.
--       `/` strictly reads `public_dispatches_view`.
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.ngo_profiles enable row level security;
alter table public.donations enable row level security;
alter table public.dispatches enable row level security;
alter table public.impact_logs enable row level security;

-- profiles
drop policy if exists "profiles_demo_select" on public.profiles;
create policy "profiles_demo_select" on public.profiles
  for select to anon, authenticated using (true);

drop policy if exists "profiles_demo_update" on public.profiles;
create policy "profiles_demo_update" on public.profiles
  for update to anon, authenticated using (true) with check (true);

-- ngo_profiles
drop policy if exists "ngo_profiles_demo_select" on public.ngo_profiles;
create policy "ngo_profiles_demo_select" on public.ngo_profiles
  for select to anon, authenticated using (true);

drop policy if exists "ngo_profiles_demo_update" on public.ngo_profiles;
create policy "ngo_profiles_demo_update" on public.ngo_profiles
  for update to anon, authenticated using (true) with check (true);

-- donations
drop policy if exists "donations_demo_select" on public.donations;
create policy "donations_demo_select" on public.donations
  for select to anon, authenticated using (true);

drop policy if exists "donations_demo_insert" on public.donations;
create policy "donations_demo_insert" on public.donations
  for insert to anon, authenticated with check (servings_total >= 10 and servings_remaining = servings_total);

drop policy if exists "donations_demo_update" on public.donations;
create policy "donations_demo_update" on public.donations
  for update to anon, authenticated using (true) with check (true);

-- dispatches
drop policy if exists "dispatches_demo_select" on public.dispatches;
create policy "dispatches_demo_select" on public.dispatches
  for select to anon, authenticated using (true);

drop policy if exists "dispatches_demo_update" on public.dispatches;
create policy "dispatches_demo_update" on public.dispatches
  for update to anon, authenticated using (true) with check (true);

-- Explicit table-level least privilege (works even when Data API auto-grant is off)
grant usage on schema public to anon, authenticated;
grant select, update on public.profiles, public.ngo_profiles, public.dispatches to anon, authenticated;
grant select, insert, update on public.donations to anon, authenticated;
grant select on public.impact_logs to anon, authenticated;
revoke delete, truncate on public.profiles, public.ngo_profiles, public.donations, public.dispatches, public.impact_logs from anon, authenticated;
revoke insert, update on public.impact_logs from anon, authenticated;

-- impact_logs (read-only for client; inserted via complete_dispatch_delivery RPC)
drop policy if exists "impact_logs_demo_select" on public.impact_logs;
create policy "impact_logs_demo_select" on public.impact_logs
  for select to anon, authenticated using (true);

-- ============================================================================
-- Storage Bucket: food-photos (idempotent)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'food-photos',
  'food-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "food_photos_public_read" on storage.objects;
create policy "food_photos_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'food-photos');

drop policy if exists "food_photos_demo_upload" on storage.objects;
create policy "food_photos_demo_upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'food-photos');

-- Required so photo replacement (upsert: true) does not silently fail
drop policy if exists "food_photos_demo_update" on storage.objects;
create policy "food_photos_demo_update" on storage.objects
  for update to anon, authenticated
  using (bucket_id = 'food-photos')
  with check (bucket_id = 'food-photos');

-- ============================================================================
-- Supabase Realtime Publication (base tables trigger safe view refetches)
-- ============================================================================
do $$
declare
  tbl text;
begin
  foreach tbl in array array['profiles', 'donations', 'dispatches', 'impact_logs', 'ngo_profiles']
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
