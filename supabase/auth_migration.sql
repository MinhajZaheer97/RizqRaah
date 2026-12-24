-- ============================================================================
-- RizqRaah — Real Supabase Auth Migration (Zero Email Verification)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
--
-- Prerequisites:
--   1. Existing schema.sql, rpc.sql, and seed.sql have already been run.
--   2. In Supabase Dashboard -> Authentication -> Providers -> Email:
--      Turn OFF "Confirm email" and Save.
-- ============================================================================

-- 1. Link public.profiles to auth.users without wiping existing seeded rows
alter table public.profiles
  add column if not exists auth_user_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_auth_user_id_fkey'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_auth_user_id_fkey
      foreign key (auth_user_id) references auth.users(id) on delete set null;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_auth_user_id_key'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_auth_user_id_key unique (auth_user_id);
  end if;
end $$;

create index if not exists idx_profiles_auth_user_id
  on public.profiles (auth_user_id)
  where auth_user_id is not null;

-- ============================================================================
-- 2. Narrow SECURITY DEFINER helpers (SET search_path = '')
-- Prevents Postgres RLS infinite recursion (42P17) across related tables.
-- ============================================================================
create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from public.profiles p
  where p.auth_user_id = (select auth.uid())
  limit 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.auth_user_id = (select auth.uid())
      and p.role = 'admin'
  );
$$;

create or replace function public.is_donation_owner(p_donation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.donations d
    where d.id = p_donation_id
      and d.donor_id = public.current_profile_id()
  );
$$;

create or replace function public.has_dispatch_access_to_donation(p_donation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.dispatches disp
    where disp.donation_id = p_donation_id
      and (
        disp.ngo_id = public.current_profile_id()
        or disp.rider_id = public.current_profile_id()
      )
  );
$$;

create or replace function public.can_view_profile(p_target_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_target_profile_id = public.current_profile_id()
    or public.is_admin()
    -- Donors and NGOs/Riders linked via an active or historical dispatch
    or exists (
      select 1
      from public.dispatches disp
      join public.donations don on don.id = disp.donation_id
      where (
        disp.ngo_id = p_target_profile_id
        or disp.rider_id = p_target_profile_id
        or don.donor_id = p_target_profile_id
      )
      and (
        disp.ngo_id = public.current_profile_id()
        or disp.rider_id = public.current_profile_id()
        or don.donor_id = public.current_profile_id()
      )
    )
    -- Authenticated donors need NGO directory metadata for transparency cards
    or exists (
      select 1
      from public.profiles target
      where target.id = p_target_profile_id
        and target.role = 'ngo'
        and (select auth.uid()) is not null
    );
$$;

revoke execute on function public.current_profile_id() from public;
revoke execute on function public.is_admin() from public;
revoke execute on function public.is_donation_owner(uuid) from public;
revoke execute on function public.has_dispatch_access_to_donation(uuid) from public;
revoke execute on function public.can_view_profile(uuid) from public;

grant execute on function public.current_profile_id() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_donation_owner(uuid) to authenticated;
grant execute on function public.has_dispatch_access_to_donation(uuid) to authenticated;
grant execute on function public.can_view_profile(uuid) to authenticated;

-- ============================================================================
-- 3. Trigger: Protect role, verified, and auth_user_id from self-escalation
-- Uses SECURITY INVOKER so manual SQL Editor updates still succeed cleanly.
-- ============================================================================
create or replace function public.protect_profile_sensitive_columns()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if coalesce((select auth.role()), '') in ('anon', 'authenticated')
     and not public.is_admin() then
    if new.role is distinct from old.role then
      raise exception 'Only administrators can change account roles.';
    end if;
    if new.verified is distinct from old.verified then
      raise exception 'Only administrators can change verification status.';
    end if;
    if new.auth_user_id is distinct from old.auth_user_id then
      raise exception 'Account auth binding cannot be modified.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_sensitive_columns on public.profiles;
create trigger trg_protect_profile_sensitive_columns
  before update on public.profiles
  for each row
  execute function public.protect_profile_sensitive_columns();

-- ============================================================================
-- 4. Trigger: Auto-create profiles (+ ngo_profiles) on auth.users signup
-- Strictly blocks 'admin' self-escalation & guards all numeric casts.
-- ============================================================================
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_raw_role text := pg_catalog.lower(pg_catalog.btrim(coalesce(v_meta->>'role', '')));
  v_role text;
  v_org_name text;
  v_full_name text;
  v_phone text;
  v_area text;
  v_lat double precision := 24.8934;
  v_lng double precision := 67.0641;
  v_capacity integer := 100;
  v_lat_text text;
  v_lng_text text;
  v_cap_text text;
  v_profile_id uuid;
begin
  -- Block admin self-escalation: only donor, ngo, or rider permitted on signup
  if v_raw_role in ('donor', 'ngo', 'rider') then
    v_role := v_raw_role;
  else
    v_role := 'donor';
  end if;

  v_org_name := nullif(pg_catalog.btrim(coalesce(v_meta->>'org_name', '')), '');
  v_full_name := coalesce(
    nullif(pg_catalog.btrim(coalesce(v_meta->>'full_name', '')), ''),
    v_org_name,
    nullif(pg_catalog.split_part(coalesce(new.email, ''), '@', 1), ''),
    'RizqRaah User'
  );
  v_phone := nullif(pg_catalog.btrim(coalesce(v_meta->>'phone', '')), '');
  v_area := coalesce(
    nullif(pg_catalog.btrim(coalesce(v_meta->>'area', '')), ''),
    'Gulshan-e-Iqbal'
  );

  -- Safe numeric casts for lat, lng, daily_capacity
  v_lat_text := pg_catalog.btrim(coalesce(v_meta->>'lat', ''));
  if v_lat_text ~ '^-?[0-9]+(\.[0-9]+)?$' then
    v_lat := least(90.0, greatest(-90.0, v_lat_text::double precision));
  end if;

  v_lng_text := pg_catalog.btrim(coalesce(v_meta->>'lng', ''));
  if v_lng_text ~ '^-?[0-9]+(\.[0-9]+)?$' then
    v_lng := least(180.0, greatest(-180.0, v_lng_text::double precision));
  end if;

  v_cap_text := pg_catalog.btrim(coalesce(v_meta->>'daily_capacity', ''));
  if v_cap_text ~ '^[0-9]+$' then
    v_capacity := least(5000, greatest(10, v_cap_text::integer));
  end if;

  insert into public.profiles (
    auth_user_id,
    full_name,
    org_name,
    role,
    phone,
    area,
    lat,
    lng,
    verified
  )
  values (
    new.id,
    v_full_name,
    v_org_name,
    v_role,
    v_phone,
    v_area,
    v_lat,
    v_lng,
    case when v_role = 'ngo' then false else true end
  )
  returning id into v_profile_id;

  if v_role = 'ngo' then
    insert into public.ngo_profiles (
      profile_id,
      total_capacity,
      remaining_capacity,
      accepted_categories,
      open_until_hour,
      night_pickup_ok,
      active
    )
    values (
      v_profile_id,
      v_capacity,
      v_capacity,
      array['Cooked', 'Bakery', 'Dry', 'Ration'],
      2,
      true,
      true
    )
    on conflict (profile_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_auth_user();

-- ============================================================================
-- 5. Least-Privilege Grants & Multi-Tenant RLS (Zero recursion)
-- ============================================================================
revoke all on public.profiles, public.ngo_profiles, public.donations, public.dispatches, public.impact_logs from anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, update on public.ngo_profiles to authenticated;
grant select, insert, update on public.donations to authenticated;
grant select, update on public.dispatches to authenticated;
grant select on public.impact_logs to authenticated;

-- Drop old demo policies
drop policy if exists "profiles_demo_select" on public.profiles;
drop policy if exists "profiles_demo_update" on public.profiles;
drop policy if exists "ngo_profiles_demo_select" on public.ngo_profiles;
drop policy if exists "ngo_profiles_demo_update" on public.ngo_profiles;
drop policy if exists "donations_demo_select" on public.donations;
drop policy if exists "donations_demo_insert" on public.donations;
drop policy if exists "donations_demo_update" on public.donations;
drop policy if exists "dispatches_demo_select" on public.dispatches;
drop policy if exists "dispatches_demo_update" on public.dispatches;
drop policy if exists "impact_logs_demo_select" on public.impact_logs;

-- Drop new policies if re-running
drop policy if exists "profiles_auth_select" on public.profiles;
drop policy if exists "profiles_auth_update" on public.profiles;
drop policy if exists "ngo_profiles_auth_select" on public.ngo_profiles;
drop policy if exists "ngo_profiles_auth_update" on public.ngo_profiles;
drop policy if exists "donations_auth_select" on public.donations;
drop policy if exists "donations_auth_insert" on public.donations;
drop policy if exists "donations_auth_update" on public.donations;
drop policy if exists "dispatches_auth_select" on public.dispatches;
drop policy if exists "dispatches_auth_update" on public.dispatches;
drop policy if exists "impact_logs_auth_select" on public.impact_logs;

-- profiles (uses can_view_profile SECURITY DEFINER helper -> no recursion)
create policy "profiles_auth_select" on public.profiles
  for select to authenticated
  using (public.can_view_profile(id));

create policy "profiles_auth_update" on public.profiles
  for update to authenticated
  using (auth_user_id = (select auth.uid()) or public.is_admin())
  with check (auth_user_id = (select auth.uid()) or public.is_admin());

-- ngo_profiles
create policy "ngo_profiles_auth_select" on public.ngo_profiles
  for select to authenticated
  using (true);

create policy "ngo_profiles_auth_update" on public.ngo_profiles
  for update to authenticated
  using (profile_id = public.current_profile_id() or public.is_admin())
  with check (profile_id = public.current_profile_id() or public.is_admin());

-- donations (uses has_dispatch_access_to_donation helper -> no recursion)
create policy "donations_auth_select" on public.donations
  for select to authenticated
  using (
    donor_id = public.current_profile_id()
    or public.is_admin()
    or public.has_dispatch_access_to_donation(id)
  );

create policy "donations_auth_insert" on public.donations
  for insert to authenticated
  with check (
    donor_id = public.current_profile_id()
    and servings_total >= 10
    and servings_remaining = servings_total
  );

create policy "donations_auth_update" on public.donations
  for update to authenticated
  using (donor_id = public.current_profile_id() or public.is_admin())
  with check (donor_id = public.current_profile_id() or public.is_admin());

-- dispatches (uses is_donation_owner helper -> no recursion)
create policy "dispatches_auth_select" on public.dispatches
  for select to authenticated
  using (
    public.is_admin()
    or ngo_id = public.current_profile_id()
    or rider_id = public.current_profile_id()
    or public.is_donation_owner(donation_id)
  );

create policy "dispatches_auth_update" on public.dispatches
  for update to authenticated
  using (
    public.is_admin()
    or ngo_id = public.current_profile_id()
    or rider_id = public.current_profile_id()
  )
  with check (
    public.is_admin()
    or ngo_id = public.current_profile_id()
    or rider_id = public.current_profile_id()
  );

-- impact_logs (read-only for clients; written via complete_dispatch_delivery RPC)
create policy "impact_logs_auth_select" on public.impact_logs
  for select to authenticated
  using (
    public.is_admin()
    or donor_id = public.current_profile_id()
    or ngo_id = public.current_profile_id()
  );

-- ============================================================================
-- 6. Storage Bucket Policies: food-photos (public read, authenticated upload)
-- ============================================================================
drop policy if exists "food_photos_public_read" on storage.objects;
create policy "food_photos_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'food-photos');

drop policy if exists "food_photos_demo_upload" on storage.objects;
drop policy if exists "food_photos_auth_upload" on storage.objects;
create policy "food_photos_auth_upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'food-photos');

drop policy if exists "food_photos_demo_update" on storage.objects;
drop policy if exists "food_photos_auth_update" on storage.objects;
create policy "food_photos_auth_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'food-photos')
  with check (bucket_id = 'food-photos');

-- ============================================================================
-- 7. Safe Public RPCs (no phone, OTP, or QR tokens leaked to anon)
-- ============================================================================
create or replace function public.get_public_transparency_snapshot()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with recent_dispatches as (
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
    join public.profiles ngo_p on ngo_p.id = disp.ngo_id
    order by disp.matched_at desc
    limit 30
  )
  select pg_catalog.jsonb_build_object(
    'dispatches', coalesce((select pg_catalog.jsonb_agg(r) from recent_dispatches r), '[]'::jsonb),
    'kpis', pg_catalog.jsonb_build_object(
      'meals_rescued', coalesce((select sum(meals_delivered) from public.impact_logs), 0),
      'active_dispatches', (select count(*) from public.dispatches where status in ('matched', 'accepted', 'picked_up')),
      'avg_rescue_minutes', coalesce((select pg_catalog.round(avg(rescue_minutes))::integer from public.impact_logs), 0),
      'verified_ngos', (select count(*) from public.profiles where role = 'ngo' and verified = true)
    )
  );
$$;

create or replace function public.get_public_certificate(p_cert_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'certificate_code', l.certificate_code,
    'meals_delivered', l.meals_delivered,
    'rescue_minutes', l.rescue_minutes,
    'delivered_at', disp.delivered_at,
    'donor_name', coalesce(donor_p.org_name, donor_p.full_name),
    'donor_area', donor_p.area,
    'ngo_name', coalesce(ngo_p.org_name, ngo_p.full_name),
    'ngo_area', ngo_p.area,
    'ngo_verified', ngo_p.verified,
    'donation_title', don.title
  )
  from public.impact_logs l
  join public.dispatches disp on disp.id = l.dispatch_id
  join public.donations don on don.id = disp.donation_id
  join public.profiles donor_p on donor_p.id = l.donor_id
  join public.profiles ngo_p on ngo_p.id = l.ngo_id
  where l.certificate_code = pg_catalog.btrim(coalesce(p_cert_code, ''))
  limit 1;
$$;

revoke execute on function public.get_public_transparency_snapshot() from public;
revoke execute on function public.get_public_certificate(text) from public;

grant execute on function public.get_public_transparency_snapshot() to anon, authenticated;
grant execute on function public.get_public_certificate(text) to anon, authenticated;

-- ============================================================================
-- 8. Safe Rider Open-Jobs Feed & Atomic Claim RPC (no PII/OTPs before claim)
-- ============================================================================
create or replace function public.get_available_rider_jobs()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select pg_catalog.jsonb_agg(job order by job.expires_at asc)
      from (
        select
          disp.id,
          disp.donation_id,
          don.title as donation_title,
          don.category,
          disp.assigned_servings,
          don.area as donor_area,
          coalesce(donor_p.org_name, donor_p.full_name) as donor_name,
          coalesce(ngo_p.org_name, ngo_p.full_name) as ngo_name,
          ngo_p.area as ngo_area,
          disp.expires_at,
          disp.matched_at
        from public.dispatches disp
        join public.donations don on don.id = disp.donation_id
        join public.profiles donor_p on donor_p.id = don.donor_id
        join public.profiles ngo_p on ngo_p.id = disp.ngo_id
        where disp.pickup_mode = 'rider'
          and disp.status = 'accepted'
          and disp.rider_id is null
          and disp.expires_at > pg_catalog.now()
          and exists (
            select 1
            from public.profiles me
            where me.auth_user_id = (select auth.uid())
              and me.role in ('rider', 'admin')
          )
      ) job
    ),
    '[]'::jsonb
  );
$$;

create or replace function public.claim_rider_dispatch(p_dispatch_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_dispatch public.dispatches%rowtype;
begin
  select *
  into v_profile
  from public.profiles
  where auth_user_id = (select auth.uid())
  limit 1;

  if not found or v_profile.role <> 'rider' then
    return pg_catalog.jsonb_build_object(
      'ok', false,
      'error', 'Only authenticated volunteer riders can claim pickups.'
    );
  end if;

  select *
  into v_dispatch
  from public.dispatches
  where id = p_dispatch_id
  for update;

  if not found then
    return pg_catalog.jsonb_build_object('ok', false, 'error', 'Dispatch not found.');
  end if;

  if v_dispatch.pickup_mode <> 'rider' or v_dispatch.status <> 'accepted' or v_dispatch.rider_id is not null then
    return pg_catalog.jsonb_build_object(
      'ok', false,
      'error', 'This pickup job has already been claimed or is no longer available.'
    );
  end if;

  if v_dispatch.expires_at <= pg_catalog.now() then
    return pg_catalog.jsonb_build_object(
      'ok', false,
      'error', 'This batch has expired and cannot be claimed.'
    );
  end if;

  update public.dispatches
  set rider_id = v_profile.id
  where id = v_dispatch.id;

  return pg_catalog.jsonb_build_object(
    'ok', true,
    'dispatch_id', v_dispatch.id,
    'rider_id', v_profile.id
  );
end;
$$;

revoke execute on function public.get_available_rider_jobs() from public, anon;
revoke execute on function public.claim_rider_dispatch(uuid) from public, anon;

grant execute on function public.get_available_rider_jobs() to authenticated;
grant execute on function public.claim_rider_dispatch(uuid) to authenticated;

-- ============================================================================
-- 9. Tighten Existing Workflow RPCs to authenticated + ownership checks
-- (Keeps exact lock order & expiry guards from rpc.sql)
-- ============================================================================
revoke execute on function public.match_and_split_donation(uuid) from anon;
revoke execute on function public.escalate_and_rematch_dispatch(uuid, text) from anon;
revoke execute on function public.complete_dispatch_delivery(uuid, text) from anon;

create or replace function public.match_and_split_donation(p_donation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := public.current_profile_id();
  v_is_admin boolean := public.is_admin();
  v_donation public.donations%rowtype;
  v_remaining integer;
  v_allocated_total integer := 0;
  v_dispatches_created integer := 0;
  v_is_night boolean;
  v_rec record;
  v_alloc integer;
  v_score integer;
  v_reason text;
  v_pickup_otp text;
  v_dropoff_otp text;
begin
  select *
  into v_donation
  from public.donations
  where id = p_donation_id
  for update;

  if not found then
    raise exception 'Donation % not found', p_donation_id;
  end if;

  if not v_is_admin and (v_caller_id is null or v_donation.donor_id <> v_caller_id) then
    raise exception 'Not authorized to match this donation.';
  end if;

  if v_donation.servings_remaining <= 0 or v_donation.status not in ('listed', 'partially_matched') then
    return pg_catalog.jsonb_build_object(
      'donation_id', v_donation.id,
      'status', v_donation.status,
      'allocated_servings', 0,
      'servings_remaining', v_donation.servings_remaining,
      'dispatches_created', 0
    );
  end if;

  if v_donation.expires_at <= pg_catalog.now() then
    update public.donations
    set status = 'expired'
    where id = v_donation.id;

    return pg_catalog.jsonb_build_object(
      'donation_id', v_donation.id,
      'status', 'expired',
      'allocated_servings', 0,
      'servings_remaining', v_donation.servings_remaining,
      'dispatches_created', 0
    );
  end if;

  v_remaining := v_donation.servings_remaining;
  v_is_night := (
    extract(hour from (pg_catalog.now() at time zone 'Asia/Karachi'))::integer >= 20
    or extract(hour from (pg_catalog.now() at time zone 'Asia/Karachi'))::integer <= 4
  );

  perform 1
  from public.ngo_profiles np
  where np.active = true
    and np.remaining_capacity > 0
  order by np.profile_id
  for update;

  for v_rec in
    select
      p.id as ngo_id,
      coalesce(p.org_name, p.full_name) as ngo_name,
      p.verified,
      np.remaining_capacity,
      np.open_until_hour,
      np.night_pickup_ok,
      public.haversine_km(v_donation.lat, v_donation.lng, p.lat, p.lng) as dist_km,
      public.is_ngo_open_karachi(np.open_until_hour) as is_open_now
    from public.ngo_profiles np
    join public.profiles p on p.id = np.profile_id
    where np.active = true
      and np.remaining_capacity > 0
      and p.role = 'ngo'
      and v_donation.category = any(np.accepted_categories)
      and not exists (
        select 1
        from public.dispatches existing_d
        where existing_d.donation_id = v_donation.id
          and existing_d.ngo_id = p.id
          and existing_d.status in ('matched', 'accepted', 'picked_up', 'delivered', 'rejected', 'timed_out')
      )
    order by
      p.verified desc,
      public.is_ngo_open_karachi(np.open_until_hour) desc,
      (case when v_is_night then np.night_pickup_ok else true end) desc,
      public.haversine_km(v_donation.lat, v_donation.lng, p.lat, p.lng) asc,
      np.remaining_capacity desc
  loop
    exit when v_remaining <= 0;

    v_alloc := least(v_remaining, v_rec.remaining_capacity);
    v_score := least(
      100,
      greatest(
        10,
        40
        + greatest(0, 30 - pg_catalog.round(v_rec.dist_km * 3)::integer)
        + (case when v_rec.verified then 15 else 0 end)
        + (case when v_rec.is_open_now then 10 else 0 end)
        + (case when v_rec.remaining_capacity >= v_remaining then 5 else 3 end)
      )
    );
    v_reason := pg_catalog.format(
      '%s/100 • %s km • %s free capacity • open till %s',
      v_score,
      pg_catalog.to_char(pg_catalog.round(v_rec.dist_km::numeric, 1), 'FM990.0'),
      v_rec.remaining_capacity,
      public.format_hour_12(v_rec.open_until_hour)
    );
    v_pickup_otp := pg_catalog.lpad((pg_catalog.floor(pg_catalog.random() * 9000) + 1000)::integer::text, 4, '0');
    v_dropoff_otp := pg_catalog.lpad((pg_catalog.floor(pg_catalog.random() * 9000) + 1000)::integer::text, 4, '0');

    insert into public.dispatches (
      donation_id, ngo_id, assigned_servings, match_score, match_reason,
      pickup_otp, dropoff_otp, status, expires_at
    )
    values (
      v_donation.id, v_rec.ngo_id, v_alloc, v_score, v_reason,
      v_pickup_otp, v_dropoff_otp, 'matched', v_donation.expires_at
    );

    update public.ngo_profiles
    set remaining_capacity = remaining_capacity - v_alloc
    where profile_id = v_rec.ngo_id;

    v_remaining := v_remaining - v_alloc;
    v_allocated_total := v_allocated_total + v_alloc;
    v_dispatches_created := v_dispatches_created + 1;
  end loop;

  update public.donations
  set
    servings_remaining = v_remaining,
    status = case
      when v_remaining = 0 then 'matched'
      when v_allocated_total > 0 then 'partially_matched'
      else status
    end
  where id = v_donation.id;

  return pg_catalog.jsonb_build_object(
    'donation_id', v_donation.id,
    'status', case
      when v_remaining = 0 then 'matched'
      when v_allocated_total > 0 then 'partially_matched'
      else v_donation.status
    end,
    'allocated_servings', v_allocated_total,
    'servings_remaining', v_remaining,
    'dispatches_created', v_dispatches_created
  );
end;
$$;

create or replace function public.escalate_and_rematch_dispatch(
  p_dispatch_id uuid,
  p_reason text default 'timed_out'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := public.current_profile_id();
  v_is_admin boolean := public.is_admin();
  v_donation_id uuid;
  v_donation public.donations%rowtype;
  v_dispatch public.dispatches%rowtype;
  v_rematch jsonb;
begin
  if p_reason not in ('rejected', 'timed_out') then
    raise exception 'Invalid escalation reason: %', p_reason;
  end if;

  select donation_id into v_donation_id
  from public.dispatches
  where id = p_dispatch_id;

  if not found then
    raise exception 'Dispatch % not found', p_dispatch_id;
  end if;

  select * into v_donation
  from public.donations
  where id = v_donation_id
  for update;

  select * into v_dispatch
  from public.dispatches
  where id = p_dispatch_id
  for update;

  -- Allow assigned NGO, parent donation's Donor, or Admin
  if not v_is_admin
     and (v_caller_id is null or (v_dispatch.ngo_id <> v_caller_id and v_donation.donor_id <> v_caller_id)) then
    raise exception 'Not authorized to escalate this dispatch.';
  end if;

  if v_dispatch.status not in ('matched', 'accepted') then
    return pg_catalog.jsonb_build_object(
      'dispatch_id', p_dispatch_id,
      'escalated', false,
      'reason', 'Dispatch is already ' || v_dispatch.status
    );
  end if;

  perform 1
  from public.ngo_profiles
  where active = true or profile_id = v_dispatch.ngo_id
  order by profile_id
  for update;

  update public.dispatches
  set status = p_reason
  where id = v_dispatch.id;

  update public.ngo_profiles
  set remaining_capacity = least(total_capacity, remaining_capacity + v_dispatch.assigned_servings)
  where profile_id = v_dispatch.ngo_id;

  if v_donation.expires_at <= pg_catalog.now() then
    update public.donations
    set
      servings_remaining = least(servings_total, servings_remaining + v_dispatch.assigned_servings),
      status = 'expired'
    where id = v_dispatch.donation_id;

    return pg_catalog.jsonb_build_object(
      'dispatch_id', p_dispatch_id,
      'escalated', true,
      'previous_ngo_id', v_dispatch.ngo_id,
      'expired', true,
      'rematch', null
    );
  end if;

  update public.donations
  set
    servings_remaining = least(servings_total, servings_remaining + v_dispatch.assigned_servings),
    status = 'partially_matched'
  where id = v_dispatch.donation_id;

  v_rematch := public.match_and_split_donation(v_dispatch.donation_id);

  return pg_catalog.jsonb_build_object(
    'dispatch_id', p_dispatch_id,
    'escalated', true,
    'previous_ngo_id', v_dispatch.ngo_id,
    'expired', false,
    'rematch', v_rematch
  );
end;
$$;

create or replace function public.complete_dispatch_delivery(
  p_dispatch_id uuid,
  p_code text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_id uuid := public.current_profile_id();
  v_is_admin boolean := public.is_admin();
  v_donation_id uuid;
  v_dispatch public.dispatches%rowtype;
  v_donation public.donations%rowtype;
  v_rescue_minutes integer;
  v_cert_code text;
  v_open_count integer;
begin
  select donation_id into v_donation_id
  from public.dispatches
  where id = p_dispatch_id;

  if not found then
    raise exception 'Dispatch % not found', p_dispatch_id;
  end if;

  select * into v_donation
  from public.donations
  where id = v_donation_id
  for update;

  select * into v_dispatch
  from public.dispatches
  where id = p_dispatch_id
  for update;

  if not v_is_admin
     and (v_caller_id is null or (v_dispatch.ngo_id <> v_caller_id and coalesce(v_dispatch.rider_id, '00000000-0000-0000-0000-000000000000'::uuid) <> v_caller_id)) then
    return pg_catalog.jsonb_build_object(
      'ok', false,
      'error', 'Not authorized to verify this delivery.'
    );
  end if;

  if v_dispatch.status = 'delivered' then
    select certificate_code into v_cert_code
    from public.impact_logs
    where dispatch_id = v_dispatch.id;

    return pg_catalog.jsonb_build_object(
      'ok', true,
      'already_delivered', true,
      'certificate_code', v_cert_code
    );
  end if;

  if v_dispatch.status not in ('matched', 'accepted', 'picked_up') then
    return pg_catalog.jsonb_build_object(
      'ok', false,
      'error', 'Cannot complete delivery for a dispatch in status: ' || v_dispatch.status
    );
  end if;

  if pg_catalog.btrim(coalesce(p_code, '')) not in (v_dispatch.dropoff_otp, v_dispatch.dropoff_qr_token) then
    return pg_catalog.jsonb_build_object(
      'ok', false,
      'error', 'Invalid drop-off QR code or 4-digit OTP.'
    );
  end if;

  update public.dispatches
  set status = 'delivered', delivered_at = pg_catalog.now()
  where id = v_dispatch.id;

  v_rescue_minutes := greatest(
    0,
    pg_catalog.floor(extract(epoch from (v_donation.expires_at - pg_catalog.now())) / 60)::integer
  );
  v_cert_code := 'RR-CSR-'
    || pg_catalog.to_char(pg_catalog.now(), 'YYYY')
    || '-'
    || pg_catalog.upper(pg_catalog.substr(pg_catalog.replace(v_dispatch.id::text, '-', ''), 1, 6));

  insert into public.impact_logs (
    dispatch_id, donor_id, ngo_id, meals_delivered, rescue_minutes, certificate_code
  )
  values (
    v_dispatch.id, v_donation.donor_id, v_dispatch.ngo_id,
    v_dispatch.assigned_servings, v_rescue_minutes, v_cert_code
  )
  on conflict (dispatch_id) do nothing;

  select count(*) into v_open_count
  from public.dispatches
  where donation_id = v_donation.id
    and status in ('matched', 'accepted', 'picked_up');

  if v_donation.servings_remaining = 0 and v_open_count = 0 then
    update public.donations set status = 'delivered' where id = v_donation.id;
  else
    update public.donations set status = 'in_progress' where id = v_donation.id;
  end if;

  return pg_catalog.jsonb_build_object(
    'ok', true,
    'already_delivered', false,
    'dispatch_id', v_dispatch.id,
    'meals_delivered', v_dispatch.assigned_servings,
    'rescue_minutes', v_rescue_minutes,
    'certificate_code', v_cert_code
  );
end;
$$;

grant execute on function public.match_and_split_donation(uuid) to authenticated;
grant execute on function public.escalate_and_rematch_dispatch(uuid, text) to authenticated;
grant execute on function public.complete_dispatch_delivery(uuid, text) to authenticated;

-- ============================================================================
-- Manual Admin Promotion Snippet (run AFTER signing up your admin user):
--
--   update public.profiles
--   set role = 'admin', verified = true
--   where auth_user_id = (
--     select id from auth.users where email = 'YOUR_ADMIN_EMAIL_HERE'
--   );
-- ============================================================================
