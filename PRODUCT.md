# RizqRaah — Product Context

## Product Identity
- **Name:** RizqRaah
- **Event / Track:** CodeStorm Hack Day Karachi (Saylani) — Food & Welfare
- **Region:** Karachi, Pakistan (Gulshan-e-Iqbal, Bahadurabad, Nazimabad, Clifton, Saddar, Shahrah-e-Faisal)

## Problem
Every night in Karachi, shaadi halls, bakeries, and restaurants discard thousands of servings of cooked food within a 2–4 hour expiry window while nearby dastarkhwans and shelters run short. The bottleneck is not generosity—it is coordination speed, capacity mismatch, pickup logistics, and verification trust.

## Solution
RizqRaah connects surplus food donors, NGO/dastarkhwan hubs, volunteer riders, and public transparency viewers in a single closed loop:
**Listed → Matched (atomic Split-Dispatch) → Accepted → Picked Up (3-point safety check + QR/OTP) → Delivered (CSR Impact Certificate)**.

## Users & Routes
| Role | Route | Access | Primary Job |
|---|---|---|---|
| Public Viewer | `/` | Open (NO login wall) | Verify live Karachi rescues, KPIs, expiring alerts, and active dispatch routes |
| Donor (Shaadi Hall / Restaurant / Bakery) | `/donor` | 1-click Demo Switcher | Post surplus food with optional Roman Urdu/English AI intake, track expiry, print CSR Impact Certificate |
| NGO / Dastarkhwan Hub | `/ngo` | 1-click Demo Switcher | Manage capacity & night pickup hours, accept/reject matches, trigger timeout rematch, confirm drop-off |
| Volunteer Rider | `/rider` | 1-click Demo Switcher | Mobile-first pickup queue, 3-point food safety check, Dual QR + 4-digit OTP handover |
| Admin | `/admin` | 1-click Demo Switcher | Verify pending NGOs, inspect all donations & dispatches, monitor urgent expiry alerts |

## Guardrails
- No login wall on `/`.
- No payment gateways, in-app chat, fake moving GPS dots, or real CNIC/PII storage.
- Every QR camera flow ships with a 4-digit OTP manual fallback.
- Every AI call falls back cleanly to manual form entry.
- Client code uses only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. `GEMINI_API_KEY` stays strictly server-side in `/api/analyze`.
