# RizqRaah — Approved Implementation Plan

CodeStorm Hack Day Karachi (Saylani) | Track: Food & Welfare | Brand: **RizqRaah**

---

## Locked Architectural Decisions

1. **Brand Name:** **RizqRaah** everywhere across UI, `PRODUCT.md`, `DESIGN.md`, `PLAN.md`, `STAGES.md`, and docs. (Replaces the draft name `RizqLink` inside the original PRD.)
2. **Demo Role Switcher Auth Strategy:** Demo-scoped RLS policies for fast, reliable hackathon execution:
   - NO SQL-seeded `auth.users` rows and NO hard FK from `profiles.id` to `auth.users(id)`.
   - `/` strictly reads from `public_dispatches_view` (hides `phone`, `pickup_otp`, and `dropoff_otp`).
   - NO `DELETE` policies for `anon`. State transitions are validated by DB `CHECK` constraints and atomic PL/pgSQL RPCs.
   - Supabase Realtime subscribes to base table events (`donations`, `dispatches`, `impact_logs`, `ngo_profiles`) as triggers to refetch safe public data (PostgreSQL views do not emit Realtime events directly).
   - Client environment variable standardized to `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. **Gemini Client in `/api/analyze`:** Built-in `fetch` to the Gemini REST API (no `@google/genai` package) with `responseMimeType: "application/json"`, a request timeout (`AbortController`), markdown-fence stripping, and Zod v4 `safeParse` fallback to manual input.
4. **Windows CLI Rule:** Always run `npm.cmd` and `npx.cmd` on this Windows machine (PowerShell execution policy blocks `.ps1` shims).
5. **Database Authoring Workflow:** Use the `supabase-postgres-best-practices` skill strictly for designing the PostgreSQL schema, RLS, indexes, and atomic RPCs. All SQL files (`supabase/schema.sql`, `supabase/rpc.sql`, `supabase/seed.sql`) are pasted manually into the Supabase SQL Editor by the project owner.

---

## 1. Next.js 16 App Router Folder Structure

No Redux Toolkit, no React Hook Form, no Phase 6 `/welfare` route yet.

```text
codestorm/
├── PLAN.md                            # Approved implementation plan (this file)
├── STAGES.md                          # Human + AI task tracker across Phases 1–7
├── PRODUCT.md                         # Impeccable product truth
├── DESIGN.md                          # Color, type, layout, and mode tokens
├── .env.local                         # Local env vars (gitignored)
├── .env.example                       # Template with required variable names
├── next.config.ts                     # Supabase Storage remotePatterns + config
├── tsconfig.json
├── package.json
├── postcss.config.mjs
├── supabase/
│   ├── schema.sql                     # Tables, checks, indexes, Realtime publication, Storage bucket, RLS
│   ├── rpc.sql                        # match_and_split_donation + escalate_and_rematch_dispatch + complete_dispatch_delivery
│   └── seed.sql                       # 6–8 Karachi zones, NGOs, donors, riders, sample history
└── src/
    ├── app/
    │   ├── layout.tsx                 # Root shell: fonts, DemoRoleProvider, AppShell
    │   ├── globals.css                # Tailwind v4 @theme tokens, Leaflet/print styles
    │   ├── page.tsx                   # / — Public Transparency Dashboard (NO login wall)
    │   ├── donor/
    │   │   └── page.tsx               # /donor — AI-assisted form, live countdowns, CSR certificate
    │   ├── ngo/
    │   │   └── page.tsx               # /ngo — Capacity panel, match queue, Accept/Reject, Simulate Timeout, drop-off QR/OTP
    │   ├── rider/
    │   │   └── page.tsx               # /rider — Mobile-first pickup queue, 3-point safety check, Dual QR + OTP
    │   ├── admin/
    │   │   └── page.tsx               # /admin — KPIs, Karachi map, NGO verify toggle, dispatch drill-down
    │   └── api/
    │       └── analyze/
    │           └── route.ts           # POST /api/analyze — Gemini REST call + Zod v4 safeParse + fallback
    ├── components/
    │   ├── layout/
    │   │   ├── AppShell.tsx           # Responsive header + mobile bottom nav for /rider
    │   │   └── RoleSwitcher.tsx       # 1-click Demo Role Switcher (Donor / NGO / Rider / Admin)
    │   ├── map/
    │   │   ├── KarachiMapLoader.tsx   # 'use client' dynamic(..., { ssr: false }) wrapper
    │   │   └── KarachiMap.tsx         # Leaflet + OSM pins & pickup → drop-off polylines
    │   ├── domain/
    │   │   ├── ExpiryCountdown.tsx    # Live HH:MM:SS ticking timer (Green/Amber/Red)
    │   │   ├── StatusTimeline.tsx     # Listed → Matched → Accepted → Picked Up → Delivered
    │   │   ├── MatchScoreBadge.tsx    # Transparent breakdown (score, km, free capacity, hours)
    │   │   ├── ImpactCertificate.tsx  # Printable/downloadable CSR receipt (@media print)
    │   │   ├── UrgentAlertBar.tsx     # Top strip for donations expiring < 60 min
    │   │   └── KpiStrip.tsx           # Realtime KPI counters (tabular-nums)
    │   ├── qr/
    │   │   ├── QrDisplay.tsx          # qrcode.react display + 4-digit OTP badge
    │   │   └── QrScannerModal.tsx     # html5-qrcode camera modal + manual OTP fallback
    │   └── ui/
    │       ├── Button.tsx
    │       ├── Badge.tsx
    │       ├── Card.tsx
    │       ├── Field.tsx
    │       └── Dialog.tsx
    ├── contexts/
    │   └── DemoRoleContext.tsx        # Active demo role + profile (React Context + useState)
    └── lib/
        ├── supabase/
        │   ├── client.ts              # createBrowserClient (@supabase/ssr)
        │   └── server.ts              # createServerClient (@supabase/ssr)
        ├── validation/
        │   └── schemas.ts             # Zod v4 schemas (donation, AI analyze, safety check, OTP, NGO profile)
        ├── constants/
        │   └── karachi.ts             # Karachi zone presets & lat/lng coordinates
        ├── types/
        │   └── database.ts            # TypeScript interfaces matching Supabase tables & RPC outputs
        └── utils/
            ├── format.ts              # Countdown math, rescue mins, Karachi time formatting
            └── certificate.ts         # Certificate code formatter & print trigger
```

---

## 2. Locked Stack & Exact `npm.cmd install` Command

Verified compatible versions against npm registry:
- `next@16.5.3` / `react@19.3.1` / `tailwindcss@4.3.5`
- `zod@4.6.7` / `lucide-react@1.96.0`
- `@supabase/supabase-js@2.121.0` / `@supabase/ssr@0.12.7`
- `leaflet@1.9.4` / `@types/leaflet@1.9.23` / `react-leaflet@5.0.0` (peer: `react@^19.0.0`) / `leaflet-defaulticon-compatibility@0.1.2`
- `qrcode.react@4.2.0` / `html5-qrcode@2.3.9`

```powershell
# Runtime dependencies (Next.js 16 + Tailwind v4 + Lucide + Zod v4 + Supabase + Leaflet + QR)
npm.cmd install next@16 react@19 react-dom@19 tailwindcss@4 @tailwindcss/postcss lucide-react zod@^4 @supabase/supabase-js @supabase/ssr leaflet react-leaflet leaflet-defaulticon-compatibility qrcode.react html5-qrcode

# Dev dependencies
npm.cmd install -D typescript @types/node @types/react @types/react-dom @types/leaflet
```

Explicitly excluded: Redux Toolkit, React Hook Form, `@google/genai`, Recharts (bonus only), payment gateways, in-app chat, fake GPS moving dots, real CNIC storage.

---

## 3. UI/UX Design Plan

- **Surface Modes:** `/` Public Transparency (**Operate** with compact live-proof header, no login wall), `/donor` `/ngo` `/rider` `/admin` (**Operate**), `ImpactCertificate` (**Read** archival receipt).
- **Color Palette:**
  - `--bg-canvas`: `#F6F8F5` (cool chalk-stone)
  - `--bg-surface`: `#FFFFFF` with `#DDE3DC` structural borders
  - `--ink-primary`: `#132018` (deep forest charcoal)
  - `--ink-muted`: `#4E5E54`
  - `--accent-brand`: `#0E6B47` (verified emerald)
  - `--signal-route`: `#1D5B79` (steel blue — in-transit polylines)
  - `--signal-warn`: `#B45309` (amber — 1–2h expiry / partial split)
  - `--signal-urgent`: `#B91C1C` (crimson — `< 60 min` expiry / escalation)
- **Typography:**
  - `Plus Jakarta Sans` (display + UI body, sentence case)
  - `JetBrains Mono` (strictly for `HH:MM:SS` timers, 4-digit OTPs, QR tokens, certificate codes)
- **Focal Point (`/`):** Live Karachi Leaflet dispatch map above the fold paired with real-time KPI counters and an urgent expiry banner. Quiet hairline-bordered surfaces around it.

```text
+-----------------------------------------------------------------------+
| [Urgent Expiry Bar: 2 batches expiring < 60 min]                      |
+-----------------------------------------------------------------------+
| RizqRaah   Live Map   Donor   NGO   Rider   Admin   [Role: Public v] |
+-----------------------------------------------------------------------+
| Meals Rescued | Active Dispatches | Avg. Rescue Time | Verified NGOs  |
+-----------------------------------------------+-----------------------+
|                                               | Active Dispatch Feed  |
|   Live Karachi OpenStreetMap (Leaflet)        | - Biryani (150+100)   |
|   Donor pins -> Polylines -> NGO hubs         |   Split matched 92/100|
|                                               |   00:42:18 remaining  |
+-----------------------------------------------+-----------------------+
```

---

## 4. Phases 1–5 Execution Scope

- **Phase 1: Project Setup, Design Docs & UI Skeleton** — `PRODUCT.md`, `DESIGN.md`, Next.js 16 config, `DemoRoleContext`, `AppShell` + `RoleSwitcher`, UI primitives, responsive scaffolds for `/`, `/donor`, `/ngo`, `/rider`, `/admin`.
- **Phase 2: Supabase Schema, Atomic RPCs, RLS & Seed Data** — `supabase/schema.sql`, `supabase/rpc.sql`, `supabase/seed.sql` (authored with `supabase-postgres-best-practices`), `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `.env.local`.
- **Phase 3: Core Donation & AI Intake** — Zod v4 schemas, `POST /api/analyze` (Gemini REST + timeout + fence strip + `safeParse` fallback), `ExpiryCountdown`, `StatusTimeline`, full `/donor` form + photo upload.
- **Phase 4: Smart Matching, Split-Dispatch & Handover** — `MatchScoreBadge`, `QrDisplay`, `QrScannerModal`, full `/ngo` queue + Accept/Reject + Simulate Timeout (`escalate_and_rematch_dispatch`), full `/rider` 3-point safety check + Dual QR/OTP handover.
- **Phase 5: Live Dashboard, Map & CSR Certificate** — `KarachiMapLoader` (`ssr: false`) + `KarachiMap`, `UrgentAlertBar`, `KpiStrip`, `ImpactCertificate` (`@media print`), Realtime subscriptions on `/` and `/admin`, Admin NGO verify toggle.

*(Phase 6 bonus features — `/welfare`, `wa.me` links, Roman Urdu toggle, Recharts — remain out of scope until Phases 1–5 are verified.)*

---

## 5. Architectural Edge Cases & Fixes

1. **Leaflet `ssr: false` & React 19 Strict Mode:** Wrap `dynamic(() => import('./KarachiMap'), { ssr: false })` inside `'use client'` `KarachiMapLoader.tsx`. Use `react-leaflet@5.0.0` with a mount guard and import both Leaflet + `leaflet-defaulticon-compatibility` CSS client-side.
2. **Demo-Scoped RLS Guardrails:** No `auth.users` FK on `profiles.id`; no `DELETE` policies for `anon`; `/` reads `public_dispatches_view` (excluding `phone`, `pickup_otp`, `dropoff_otp`). Realtime listens to base table events and refetches the safe view.
3. **Atomic Split-Dispatch RPC (`match_and_split_donation`):** Lock `donations` and candidate `ngo_profiles` rows with `FOR UPDATE` in deterministic `ORDER BY profile_id` order to prevent deadlocks. Enforce `CHECK (remaining_capacity >= 0)`, `CHECK (remaining_capacity <= total_capacity)`, and `CHECK (servings_remaining >= 0)`.
4. **Partial Capacity & Idempotency:** If free capacity < `servings_total`, allocate what is available, leave `servings_remaining`, and set status `'partially_matched'`. Guard double-submits by checking `servings_remaining > 0`.
5. **Timeout / Escalation RPC (`escalate_and_rematch_dispatch`):** Atomically marks the timed-out dispatch, restores old NGO capacity, excludes previously rejected/timed-out NGOs for that donation, and dispatches those `assigned_servings` to the next best NGO.
6. **Midnight Hour Wrap-Around (`open_until_hour`):** Normalize `now()` to `Asia/Karachi` (`UTC+5`) and handle post-midnight hours (`0`, `1`, `2`, `3`) accurately instead of naive `hour <= open_until_hour`.
7. **Haversine Clamp:** Wrap `acos(...)` argument in `LEAST(1.0, GREATEST(-1.0, ...))` so identical coordinates never error in PostgreSQL.
8. **QR Camera HTTPS Requirement:** Mobile `getUserMedia` requires `localhost` or HTTPS. The 4-digit OTP fallback handles plain HTTP LAN testing and bad venue lighting. Clean up `scanner.clear()` on unmount for React 19 Strict Mode.
9. **Zod v4 & Gemini Parsing:** Use `z.coerce.number()`, `z.email()`, and `{ error: ... }` instead of `errorMap`. Request `responseMimeType: "application/json"`, strip markdown fences if returned, enforce a timeout, and fall back gracefully on error.
10. **Realtime Publication & Storage RLS:** Add tables to `supabase_realtime` publication explicitly in `schema.sql`, configure `food-photos` bucket policies (public `SELECT`, validated image `INSERT`), and add Supabase hostname to `next.config.ts` `images.remotePatterns`.
