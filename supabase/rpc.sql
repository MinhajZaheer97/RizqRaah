-- ============================================================================
-- RizqRaah — Atomic PostgreSQL RPC Functions (Hardened)
-- Run SECOND in Supabase SQL Editor (after schema.sql).
--
-- Best-practice hardening applied (supabase-postgres-best-practices):
--   - Fixed global lock hierarchy to eliminate deadlocks:
--       donations  ->  dispatches  ->  ngo_profiles (ORDER BY profile_id)
--   - `SET search_path = ''` with fully-qualified object names on SECURITY DEFINER
--   - `REVOKE EXECUTE ... FROM PUBLIC` before explicit role GRANTs
--   - Explicit status guards for idempotency & invalid transitions
--   - Clamped Haversine acos() & Asia/Karachi midnight wrap-around
-- ============================================================================

create or replace function public.haversine_km(
  lat1 double precision,
  lng1 double precision,
  lat2 double precision,
  lng2 double precision
)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select 6371.0 * pg_catalog.acos(
    least(
      1.0,
      greatest(
        -1.0,
        pg_catalog.cos(pg_catalog.radians(lat1))
          * pg_catalog.cos(pg_catalog.radians(lat2))
          * pg_catalog.cos(pg_catalog.radians(lng2) - pg_catalog.radians(lng1))
        + pg_catalog.sin(pg_catalog.radians(lat1))
          * pg_catalog.sin(pg_catalog.radians(lat2))
      )
    )
  );
$$;

create or replace function public.format_hour_12(p_hour integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when (p_hour % 24) = 0 then '12 AM'
    when (p_hour % 24) = 12 then '12 PM'
    when (p_hour % 24) < 12 then (p_hour % 24)::text || ' AM'
    else ((p_hour % 24) - 12)::text || ' PM'
  end;
$$;

create or replace function public.is_ngo_open_karachi(p_open_until_hour integer)
returns boolean
language sql
stable
set search_path = ''
as $$
  -- Assumes hubs open at 08:00 PKT and may stay open past midnight (0..6 AM).
  with local_clock as (
    select extract(hour from (pg_catalog.now() at time zone 'Asia/Karachi'))::integer as pkt_hour
  )
  select case
    when p_open_until_hour <= 6 then
      (select pkt_hour >= 8 or pkt_hour <= p_open_until_hour from local_clock)
    else
      (select pkt_hour >= 8 and pkt_hour <= p_open_until_hour from local_clock)
  end;
$$;

create or replace function public.match_and_split_donation(p_donation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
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
  -- Lock order step 1: donations row
  select *
  into v_donation
  from public.donations
  where id = p_donation_id
  for update;

  if not found then
    raise exception 'Donation % not found', p_donation_id;
  end if;

  -- Idempotency guard
  if v_donation.servings_remaining <= 0 or v_donation.status not in ('listed', 'partially_matched') then
    return pg_catalog.jsonb_build_object(
      'donation_id', v_donation.id,
      'status', v_donation.status,
      'allocated_servings', 0,
      'servings_remaining', v_donation.servings_remaining,
      'dispatches_created', 0
    );
  end if;

  -- Expiry guard: never match or create dispatches for an expired donation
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

  -- Lock order step 3: eligible ngo_profiles sorted deterministically by profile_id
  perform 1
  from public.ngo_profiles np
  where np.active = true
    and np.remaining_capacity > 0
  order by np.profile_id
  for update;

  -- Greedy split allocation in descending match quality order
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

    -- Transparent match score breakdown (0..100)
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
      donation_id,
      ngo_id,
      assigned_servings,
      match_score,
      match_reason,
      pickup_otp,
      dropoff_otp,
      status,
      expires_at
    )
    values (
      v_donation.id,
      v_rec.ngo_id,
      v_alloc,
      v_score,
      v_reason,
      v_pickup_otp,
      v_dropoff_otp,
      'matched',
      v_donation.expires_at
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
  v_donation_id uuid;
  v_donation public.donations%rowtype;
  v_dispatch public.dispatches%rowtype;
  v_rematch jsonb;
begin
  if p_reason not in ('rejected', 'timed_out') then
    raise exception 'Invalid escalation reason: %', p_reason;
  end if;

  -- Lookup parent donation_id first (unlocked) to enforce global lock order:
  -- donations -> dispatches -> ngo_profiles (sorted by profile_id)
  select donation_id
  into v_donation_id
  from public.dispatches
  where id = p_dispatch_id;

  if not found then
    raise exception 'Dispatch % not found', p_dispatch_id;
  end if;

  -- Lock order step 1: donations
  select *
  into v_donation
  from public.donations
  where id = v_donation_id
  for update;

  -- Lock order step 2: dispatches
  select *
  into v_dispatch
  from public.dispatches
  where id = p_dispatch_id
  for update;

  if v_dispatch.status not in ('matched', 'accepted') then
    return pg_catalog.jsonb_build_object(
      'dispatch_id', p_dispatch_id,
      'escalated', false,
      'reason', 'Dispatch is already ' || v_dispatch.status
    );
  end if;

  -- Lock order step 3: ngo_profiles (old NGO first, then all candidates in order inside rematch)
  perform 1
  from public.ngo_profiles
  where active = true
     or profile_id = v_dispatch.ngo_id
  order by profile_id
  for update;

  -- Mark old dispatch rejected/timed_out
  update public.dispatches
  set status = p_reason
  where id = v_dispatch.id;

  -- Restore capacity to old NGO (clamped <= total_capacity)
  update public.ngo_profiles
  set remaining_capacity = least(total_capacity, remaining_capacity + v_dispatch.assigned_servings)
  where profile_id = v_dispatch.ngo_id;

  -- Only rematch if the donation has not expired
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

  -- Return servings back to donation
  update public.donations
  set
    servings_remaining = least(servings_total, servings_remaining + v_dispatch.assigned_servings),
    status = 'partially_matched'
  where id = v_dispatch.donation_id;

  -- Immediately rematch to next best eligible NGO (old NGO is excluded)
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
  v_donation_id uuid;
  v_dispatch public.dispatches%rowtype;
  v_donation public.donations%rowtype;
  v_rescue_minutes integer;
  v_cert_code text;
  v_open_count integer;
begin
  -- Lookup donation_id first to enforce global lock order: donations -> dispatches
  select donation_id
  into v_donation_id
  from public.dispatches
  where id = p_dispatch_id;

  if not found then
    raise exception 'Dispatch % not found', p_dispatch_id;
  end if;

  -- Lock order step 1: donations
  select *
  into v_donation
  from public.donations
  where id = v_donation_id
  for update;

  -- Lock order step 2: dispatches
  select *
  into v_dispatch
  from public.dispatches
  where id = p_dispatch_id
  for update;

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
  set
    status = 'delivered',
    delivered_at = pg_catalog.now()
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
    dispatch_id,
    donor_id,
    ngo_id,
    meals_delivered,
    rescue_minutes,
    certificate_code
  )
  values (
    v_dispatch.id,
    v_donation.donor_id,
    v_dispatch.ngo_id,
    v_dispatch.assigned_servings,
    v_rescue_minutes,
    v_cert_code
  )
  on conflict (dispatch_id) do nothing;

  select count(*)
  into v_open_count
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

-- Least-privilege execution grants: revoke PUBLIC first
revoke execute on function public.haversine_km(double precision, double precision, double precision, double precision) from public;
revoke execute on function public.format_hour_12(integer) from public;
revoke execute on function public.is_ngo_open_karachi(integer) from public;
revoke execute on function public.match_and_split_donation(uuid) from public;
revoke execute on function public.escalate_and_rematch_dispatch(uuid, text) from public;
revoke execute on function public.complete_dispatch_delivery(uuid, text) from public;

grant execute on function public.haversine_km(double precision, double precision, double precision, double precision) to anon, authenticated;
grant execute on function public.format_hour_12(integer) to anon, authenticated;
grant execute on function public.is_ngo_open_karachi(integer) to anon, authenticated;
grant execute on function public.match_and_split_donation(uuid) to anon, authenticated;
grant execute on function public.escalate_and_rematch_dispatch(uuid, text) to anon, authenticated;
grant execute on function public.complete_dispatch_delivery(uuid, text) to anon, authenticated;
