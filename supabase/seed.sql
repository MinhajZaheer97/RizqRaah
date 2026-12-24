-- ============================================================================
-- RizqRaah — Realistic Karachi Seed Data
-- Run THIRD in Supabase SQL Editor (after schema.sql & rpc.sql).
-- Fixed UUIDs match DEMO_PROFILES in src/lib/constants/karachi.ts.
-- Idempotent (ON CONFLICT DO NOTHING).
-- ============================================================================

-- 1. Profiles (4 Donors, 4 NGOs, 3 Riders, 1 Admin)
insert into public.profiles (id, full_name, org_name, role, phone, area, lat, lng, verified)
values
  -- Donors
  ('11111111-1111-4111-8111-111111111101', 'Tariq Mahmood', 'Royal Palm Shaadi Hall', 'donor', '+92-300-1110101', 'Gulshan-e-Iqbal', 24.9207, 67.0933, true),
  ('11111111-1111-4111-8111-111111111102', 'Sana Farooq', 'Pie in the Sky Bahadurabad', 'donor', '+92-300-1110102', 'Bahadurabad', 24.8825, 67.0694, true),
  ('11111111-1111-4111-8111-111111111103', 'Imran Qureshi', 'Al-Rehman Caterers', 'donor', '+92-300-1110103', 'Nazimabad', 24.9182, 67.0329, true),
  ('11111111-1111-4111-8111-111111111104', 'Kamran Shaikh', 'Boat Basin Grill', 'donor', '+92-300-1110104', 'Clifton', 24.8138, 67.0300, true),

  -- NGOs / Dastarkhwan Hubs
  ('22222222-2222-4222-8222-222222222201', 'Maulana Rashid', 'Saylani Dastarkhwan Gulshan', 'ngo', '+92-321-2220201', 'Gulshan-e-Iqbal', 24.9142, 67.0811, true),
  ('22222222-2222-4222-8222-222222222202', 'Nadia Hussain', 'Bahadurabad Night Kitchen', 'ngo', '+92-321-2220202', 'Bahadurabad', 24.8789, 67.0641, true),
  ('22222222-2222-4222-8222-222222222203', 'Faisal Memon', 'Saddar Welfare Center', 'ngo', '+92-321-2220203', 'Saddar', 24.8607, 67.0291, false),
  ('22222222-2222-4222-8222-222222222204', 'Ayesha Khan', 'Shahrah-e-Faisal Night Shelter', 'ngo', '+92-321-2220204', 'Shahrah-e-Faisal', 24.8644, 67.0715, true),

  -- Volunteer Riders
  ('33333333-3333-4333-8333-333333333301', 'Bilal Ahmed', 'RizqRaah Fleet', 'rider', '+92-333-3330301', 'Bahadurabad', 24.8830, 67.0660, true),
  ('33333333-3333-4333-8333-333333333302', 'Hamza Tariq', 'RizqRaah Fleet', 'rider', '+92-333-3330302', 'Gulshan-e-Iqbal', 24.9190, 67.0880, true),
  ('33333333-3333-4333-8333-333333333303', 'Usman Siddiqui', 'RizqRaah Fleet', 'rider', '+92-333-3330303', 'Saddar', 24.8620, 67.0320, true),

  -- Admin
  ('44444444-4444-4444-8444-444444444401', 'RizqRaah Ops Lead', 'RizqRaah Dispatch Ops', 'admin', '+92-300-4440401', 'Shahrah-e-Faisal', 24.8650, 67.0720, true)
on conflict (id) do nothing;

-- 2. NGO Capacities & Night Pickup Windows
-- Note: Saddar Welfare Center starts verified = false so Admin can demo live approval!
insert into public.ngo_profiles (profile_id, total_capacity, remaining_capacity, accepted_categories, open_until_hour, night_pickup_ok, active)
values
  ('22222222-2222-4222-8222-222222222201', 150, 150, array['Cooked', 'Bakery', 'Dry', 'Ration'], 2, true, true),
  ('22222222-2222-4222-8222-222222222202', 120, 120, array['Cooked', 'Bakery', 'Dry'], 1, true, true),
  ('22222222-2222-4222-8222-222222222203', 200, 200, array['Cooked', 'Bakery', 'Dry', 'Ration'], 0, true, true),
  ('22222222-2222-4222-8222-222222222204', 100, 0, array['Cooked', 'Dry', 'Ration'], 3, true, true)
on conflict (profile_id) do nothing;

-- 3. Sample Donations (3 Delivered + 1 Active Expiring < 60 min for live demo urgency)
insert into public.donations (
  id, donor_id, title, description, category, storage_type, packaging_count,
  servings_total, servings_remaining, area, lat, lng, hygiene_notes, ai_assisted, status, expires_at, created_at
)
values
  (
    '55555555-5555-4555-8555-555555555501',
    '11111111-1111-4111-8111-111111111101',
    'Valima chicken biryani degs',
    '3 large sealed steel degs freshly cooked for evening reception.',
    'Cooked', 'Hot', 3, 150, 0,
    'Gulshan-e-Iqbal', 24.9207, 67.0933,
    'Sealed foil lids, kept in insulated hot boxes.', true, 'delivered',
    now() - interval '2 hours', now() - interval '5 hours'
  ),
  (
    '55555555-5555-4555-8555-555555555502',
    '11111111-1111-4111-8111-111111111102',
    'Assorted evening bakery trays',
    'Fresh buns, patties, and plain cakes from daily closing batch.',
    'Bakery', 'Packed', 8, 90, 0,
    'Bahadurabad', 24.8825, 67.0694,
    'Individually wrapped in food-grade cartons.', false, 'delivered',
    now() - interval '1 hour', now() - interval '4 hours'
  ),
  (
    '55555555-5555-4555-8555-555555555503',
    '11111111-1111-4111-8111-111111111103',
    'Packed beef pulao meal boxes',
    'Leftover corporate dinner boxes sealed immediately after service.',
    'Cooked', 'Packed', 10, 100, 0,
    'Nazimabad', 24.9182, 67.0329,
    'Tamper-sealed kraft containers.', true, 'delivered',
    now() - interval '30 minutes', now() - interval '3 hours'
  ),
  (
    '55555555-5555-4555-8555-555555555504',
    '11111111-1111-4111-8111-111111111104',
    'BBQ platter and naan crates',
    'Surplus seekh kabab, chicken tikka, and fresh naan from dinner rush.',
    'Cooked', 'Hot', 5, 100, 0,
    'Clifton', 24.8138, 67.0300,
    'Keep covered; prioritize immediate dispatch.', true, 'matched',
    now() + interval '48 minutes', now() - interval '15 minutes'
  )
on conflict (id) do nothing;

-- 4. Sample Dispatches
insert into public.dispatches (
  id, donation_id, ngo_id, rider_id, assigned_servings, pickup_mode,
  match_score, match_reason, safety_checked, safety_notes,
  pickup_otp, dropoff_otp, status,
  matched_at, accepted_at, picked_up_at, delivered_at, expires_at
)
values
  (
    '66666666-6666-4666-8666-666666666601',
    '55555555-5555-4555-8555-555555555501',
    '22222222-2222-4222-8222-222222222201',
    '33333333-3333-4333-8333-333333333302',
    150, 'rider', 96,
    '96/100 • 1.4 km • 150 free capacity • open till 2 AM',
    true,
    '{"containers_covered": true, "fresh_smell": true, "safe_temperature": true}'::jsonb,
    '4821', '7319', 'delivered',
    now() - interval '4 hours 50 minutes',
    now() - interval '4 hours 45 minutes',
    now() - interval '4 hours 25 minutes',
    now() - interval '3 hours 40 minutes',
    now() - interval '2 hours'
  ),
  (
    '66666666-6666-4666-8666-666666666602',
    '55555555-5555-4555-8555-555555555502',
    '22222222-2222-4222-8222-222222222202',
    null,
    90, 'self', 94,
    '94/100 • 0.7 km • 120 free capacity • open till 1 AM',
    true,
    '{"containers_covered": true, "fresh_smell": true, "safe_temperature": true}'::jsonb,
    '2194', '8842', 'delivered',
    now() - interval '3 hours 50 minutes',
    now() - interval '3 hours 40 minutes',
    now() - interval '3 hours 15 minutes',
    now() - interval '2 hours 40 minutes',
    now() - interval '1 hour'
  ),
  (
    '66666666-6666-4666-8666-666666666603',
    '55555555-5555-4555-8555-555555555503',
    '22222222-2222-4222-8222-222222222204',
    '33333333-3333-4333-8333-333333333301',
    100, 'rider', 88,
    '88/100 • 7.1 km • 100 free capacity • open till 3 AM',
    true,
    '{"containers_covered": true, "fresh_smell": true, "safe_temperature": true}'::jsonb,
    '5530', '6402', 'delivered',
    now() - interval '2 hours 50 minutes',
    now() - interval '2 hours 42 minutes',
    now() - interval '2 hours 18 minutes',
    now() - interval '1 hour 25 minutes',
    now() - interval '30 minutes'
  ),
  (
    '66666666-6666-4666-8666-666666666604',
    '55555555-5555-4555-8555-555555555504',
    '22222222-2222-4222-8222-222222222204',
    '33333333-3333-4333-8333-333333333303',
    100, 'rider', 91,
    '91/100 • 7.0 km • 100 free capacity • open till 3 AM',
    false, null,
    '3914', '9047', 'accepted',
    now() - interval '14 minutes',
    now() - interval '10 minutes',
    null, null,
    now() + interval '48 minutes'
  )
on conflict (id) do nothing;

-- 5. Delivered Impact Logs (powers initial KPIs & CSR certificates)
insert into public.impact_logs (
  id, dispatch_id, donor_id, ngo_id, meals_delivered, rescue_minutes, certificate_code, created_at
)
values
  (
    '77777777-7777-4777-8777-777777777701',
    '66666666-6666-4666-8666-666666666601',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222201',
    150, 100, 'RR-CSR-2026-VALIMA', now() - interval '3 hours 40 minutes'
  ),
  (
    '77777777-7777-4777-8777-777777777702',
    '66666666-6666-4666-8666-666666666602',
    '11111111-1111-4111-8111-111111111102',
    '22222222-2222-4222-8222-222222222202',
    90, 100, 'RR-CSR-2026-BAKERY', now() - interval '2 hours 40 minutes'
  ),
  (
    '77777777-7777-4777-8777-777777777703',
    '66666666-6666-4666-8666-666666666603',
    '11111111-1111-4111-8111-111111111103',
    '22222222-2222-4222-8222-222222222204',
    100, 55, 'RR-CSR-2026-PULAO1', now() - interval '1 hour 25 minutes'
  )
on conflict (id) do nothing;
