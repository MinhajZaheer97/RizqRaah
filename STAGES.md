# RizqRaah — Stage Tracker (Phases 1–7)

Track every manual human task and Antigravity task cleanly. Tick checkboxes (`- [x]`) as each step completes.

---

## Phase 1: Project Setup, Design Docs & UI Skeleton

### Your Tasks (Human)
- [x] Approve `PLAN.md` decisions (RizqRaah brand, demo-scoped RLS, Gemini REST `fetch`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
- [x] Review `PRODUCT.md` and `DESIGN.md` and flag any copy/brand tweaks before Phase 2.

### AI Tasks (Antigravity)
- [x] Create `PLAN.md` and `STAGES.md` in project root.
- [x] Create `PRODUCT.md` and `DESIGN.md` following Impeccable + `frontend-design`.
- [x] Initialize Next.js 16 project configs (`package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `.env.example`, `.gitignore`).
- [x] Install locked dependencies via `npm.cmd install` (no Redux Toolkit, no React Hook Form, no `@google/genai`).
- [x] Build `src/app/layout.tsx`, `src/app/globals.css`, `src/lib/types/database.ts`, `src/lib/constants/karachi.ts`, `src/lib/utils/format.ts`.
- [x] Build `src/contexts/DemoRoleContext.tsx`, `src/components/layout/AppShell.tsx`, `src/components/layout/RoleSwitcher.tsx`, and `src/components/ui/*` primitives.
- [x] Create responsive UI scaffolds for `/`, `/donor`, `/ngo`, `/rider`, `/admin` (no login wall).
- [x] Run `npm.cmd run build` and verify zero TypeScript/build errors.

### Definition of Done
- All 5 routes render cleanly on desktop and mobile widths with no login wall, working 1-click Demo Role Switcher, and clean `npm.cmd run build`.

---

## Phase 2: Supabase Setup, Schema, Atomic RPCs & Seed Data

### Your Tasks (Human)
- [x] Create a new Supabase project at [supabase.com](https://supabase.com/dashboard).
- [x] Copy **Project URL** and **anon/publishable key** from **Settings → API**.
- [x] Paste them into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. (Never put `service_role` in client env!)
- [x] Open **SQL Editor** in Supabase and run, in order:
  1. `supabase/schema.sql`
  2. `supabase/rpc.sql`
  3. `supabase/seed.sql`
- [x] Confirm in **Storage** that the `food-photos` bucket exists and is public-read.
- [x] Confirm in **Database → Publications → `supabase_realtime`** that `profiles`, `donations`, `dispatches`, `impact_logs`, and `ngo_profiles` are enabled.
- [x] Reply "Phase 2 SQL done" (do NOT paste secret keys in chat unless needed for local config).

### AI Tasks (Antigravity)
- [x] Read `supabase-postgres-best-practices` references and design normalized schema + indexes + RLS.
- [x] Write `supabase/schema.sql` (no `auth.users` FK, `public_dispatches_view`, `CHECK` constraints, demo-scoped RLS with NO `DELETE` for `anon`, `food-photos` bucket policies, `supabase_realtime` publication).
- [x] Write `supabase/rpc.sql` (`match_and_split_donation`, `escalate_and_rematch_dispatch`, `complete_dispatch_delivery` with `FOR UPDATE` locks, `ORDER BY profile_id`, midnight wrap-around in `Asia/Karachi`, Haversine clamp, partial capacity handling).
- [x] Write `supabase/seed.sql` (6–8 Karachi zones: Gulshan-e-Iqbal, Bahadurabad, Nazimabad, Clifton, Saddar, Shahrah-e-Faisal; 4 NGOs, 3–4 donors, 3 riders, 3–4 delivered + 1 active expiring donation).
- [x] Create `src/lib/supabase/client.ts` and `src/lib/supabase/server.ts`.
- [x] Verify build passes with Supabase client modules wired.

### Definition of Done
- Tables, `public_dispatches_view`, RPCs, Storage bucket, Realtime publication, and Karachi seed rows are live in Supabase.

---

## Phase 3: Core Donation & AI Intake (`/donor` + `/api/analyze`)

### Your Tasks (Human)
- [ ] Create a Gemini API key in **Google AI Studio** ([aistudio.google.com/apikey](https://aistudio.google.com/apikey)).
- [ ] Add `GEMINI_API_KEY=...` to `.env.local` (server-only — no `NEXT_PUBLIC_` prefix).
- [ ] Test posting a Roman Urdu line (`"3 deg biryani 150 log, raat 11 baje tak"`) and uploading a food photo on `/donor`.

### AI Tasks (Antigravity)
- [x] Create `src/lib/validation/schemas.ts` using Zod v4 (`z.coerce.number()`, `{ error: ... }`).
- [x] Create `src/app/api/analyze/route.ts` (built-in `fetch` to Gemini REST API, `responseMimeType: "application/json"`, timeout via `AbortController`, fence stripping, `safeParse`, clean manual fallback).
- [x] Create `src/components/domain/ExpiryCountdown.tsx` (Green `>2h`, Amber `1–2h`, Red `<60m`, expired state).
- [x] Create `src/components/domain/StatusTimeline.tsx` (5-step stepper with timestamps).
- [x] Build full `/donor` flow: AI intake → editable validated form → `food-photos` upload → DB insert → auto-trigger `match_and_split_donation` → live donation cards.
- [x] Run `npm.cmd run build` and verify `/api/analyze` fallback when `GEMINI_API_KEY` is missing.

### Definition of Done
- Donors can create validated donations with optional AI assist & photo upload, see ticking expiry timers and timeline steps, and gracefully fall back if Gemini fails.

---

## Phase 4: Smart Matching, Split-Dispatch & Handover (`/ngo` + `/rider`)

### Your Tasks (Human)
- [ ] Test the 250-serving split scenario (`150` NGO #1 + `100` NGO #2) on `/donor` → `/ngo`.
- [ ] Click **"Simulate Timeout & Rematch"** on `/ngo` and confirm capacity returns to the timed-out NGO and moves to the next best NGO.
- [ ] Test `/rider` 3-point safety check + OTP fallback locally (and QR camera scan once deployed on HTTPS).

### AI Tasks (Antigravity)
- [x] Create `src/components/domain/MatchScoreBadge.tsx` (score, distance km, free capacity, night hours).
- [x] Create `src/components/qr/QrDisplay.tsx` (`qrcode.react` + 4-digit OTP).
- [x] Create `src/components/qr/QrScannerModal.tsx` (dynamic client-only `html5-qrcode` + cleanup + manual OTP fallback).
- [x] Build full `/ngo` page: capacity editor, incoming match queue, Accept (Self-Pickup vs Volunteer Rider), Reject, "Simulate Timeout & Rematch" button, drop-off QR/OTP panel.
- [x] Build full `/rider` page: mobile-first queue, 3-point safety checklist (`safety_notes` JSONB), Donor pickup QR/OTP, NGO drop-off QR/OTP calling `complete_dispatch_delivery`.
- [x] Run `npm.cmd run build` and verify state transitions end-to-end.

### Definition of Done
- Full closed loop works: Listed → Matched (split) → Accepted → Picked Up (safety check + QR/OTP) → Delivered (impact log created).

---

## Phase 5: Live Dashboard, Map & CSR Certificate (`/` + `/admin`)

### Your Tasks (Human)
- [ ] Open `/` on laptop and verify live Karachi map pins & polylines render without SSR or console errors.
- [ ] Toggle a pending NGO's verification status on `/admin` and verify it updates live on `/`.
- [ ] Trigger Print / Save as PDF on a Delivered donation's CSR Impact Certificate on `/donor`.

### AI Tasks (Antigravity)
- [x] Create `src/components/map/KarachiMapLoader.tsx` (`'use client'` + `dynamic(..., { ssr: false })`).
- [x] Create `src/components/map/KarachiMap.tsx` (Leaflet + OSM + `leaflet-defaulticon-compatibility`, Donor/NGO pins, active Pickup → Drop-off polylines).
- [x] Create `src/components/domain/UrgentAlertBar.tsx` and `src/components/domain/KpiStrip.tsx`.
- [x] Create `src/components/domain/ImpactCertificate.tsx` + `src/lib/utils/certificate.ts` (`@media print` receipt layout).
- [x] Wire Realtime subscriptions on base tables in `/` and `/admin` to refetch `public_dispatches_view` and KPIs with zero reload.
- [x] Build `/admin` NGO verify toggle + complete dispatches table with `StatusTimeline` drill-down.
- [x] Wire CSR Impact Certificate button on Delivered cards in `/donor`.
- [x] Run final `npm.cmd run build`.

### Definition of Done
- `/` and `/admin` update live without page refresh, Leaflet map renders cleanly, and Delivered donations produce a printable CSR Impact Certificate.

---

## Phase 6: Bonus (Optional — Only After Phases 1–5 Are Deployed)

### Your Tasks (Human)
- [ ] Decide which bonus feature(s) to add if time remains before code freeze.

### AI Tasks (Antigravity)
- [ ] `/welfare` anti-duplicate dummy hashed ration token checker (NO real CNIC data).
- [ ] Pre-filled `wa.me` WhatsApp dispatch alert button on NGO/Rider cards.
- [ ] English / Roman Urdu label toggle on `/donor`.
- [ ] Area surplus vs shortage Recharts bar chart on `/admin`.

---

## Phase 7: Deploy, Test & Pitch Freeze

### Your Tasks (Human)
- [ ] Push repository to your personal GitHub repo (confirm `.env.local` is NOT committed).
- [ ] Deploy to **Vercel Hobby** (or Netlify with `@netlify/plugin-nextjs` + Builds/Functions scopes).
- [ ] Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `GEMINI_API_KEY` in hosting dashboard, then redeploy.
- [ ] Test camera QR scanning on mobile over **HTTPS** (live deployed URL).
- [ ] Run full dual-screen rehearsal (laptop `/` + `/admin`, mobile `/donor` + `/rider`) matching the 3-minute pitch flow.
- [ ] Freeze code 45 minutes before pitch.
- [ ] Record a 90-second backup screen recording in case venue Wi-Fi fails.

### AI Tasks (Antigravity)
- [ ] Run final production `npm.cmd run build` check and fix any warnings/errors reported during deploy.
- [ ] Review `.gitignore` and verify zero secrets or `service_role` keys appear in client code.
