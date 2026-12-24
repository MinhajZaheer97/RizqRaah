# RizqRaah — Design System

## Concept & Surface Direction
RizqRaah reads like **civic dispatch infrastructure**—calm, bright, high-legibility, and built to work equally well on a judge's laptop and a rider's phone outdoors at night.

We deliberately avoid:
- Generic dark-mode neon control rooms (hard to read outdoors and overly theatrical for food rescue).
- Warm-cream + terracotta editorial clichés (looks templated rather than operational).
- Identical rounded SaaS card walls with drop shadows and gradient washes.
- Tracked-out ALL-CAPS eyebrows, middot metadata bloat, and decorative `→` appended to buttons.

## Surface Modes
- **Operate (`/`, `/donor`, `/ngo`, `/rider`, `/admin`):** Scanability, hairline hierarchy, tabular numerals, clear state transitions, and generous mobile touch targets (`>= 44px`).
- **Read (`ImpactCertificate`):** Clean archival receipt layout formatted for `@media print` and PDF export.

## Color Tokens
| Token | Hex | Role |
|---|---|---|
| `--bg-canvas` | `#F6F8F5` | Cool chalk-stone page background |
| `--bg-surface` | `#FFFFFF` | Primary cards, tables, panels |
| `--bg-subtle` | `#EEF2EC` | Nested metadata strips, table headers, quiet controls |
| `--border-hairline` | `#DDE3DC` | Structural 1px borders and dividers |
| `--border-strong` | `#C3CEC1` | Focused or emphasized structural edges |
| `--ink-primary` | `#132018` | Primary text (deep forest charcoal) |
| `--ink-secondary` | `#4A5A50` | Supporting descriptions and labels |
| `--ink-muted` | `#57675D` | Timestamps, secondary metadata (AA 4.5:1+ on `#EEF2EC`) |
| `--accent-brand` | `#0E6B47` | Verified emerald — brand mark, primary CTA, Delivered / Safe |
| `--accent-brand-soft` | `#E6F2EC` | Emerald tinted badge/surface fill |
| `--signal-route` | `#1D5B79` | Steel blue — In-Transit routes, Pickup → Drop-off polylines |
| `--signal-route-soft` | `#E8F1F5` | Steel blue tinted badge fill |
| `--signal-warn` | `#B45309` | Amber — 1–2h expiry, partial split, awaiting action |
| `--signal-warn-soft` | `#FEF3E2` | Amber tinted badge fill |
| `--signal-urgent` | `#B91C1C` | Crimson — `< 60 min` expiry, timeout escalation |
| `--signal-urgent-soft` | `#FDECEC` | Crimson tinted banner/badge fill |

## Typography
- **UI & Display (`--font-sans`):** `Plus Jakarta Sans` (weights 400, 500, 600, 700) — loaded via `next/font/google`. Sentence case throughout.
- **Data / Codes (`--font-mono`):** `JetBrains Mono` (weights 400, 500, 600) — reserved strictly for `HH:MM:SS` countdown timers, 4-digit OTPs, QR tokens, and CSR certificate codes. Always pair with `tabular-nums`.
- **Measure:** Keep prose descriptions under `72ch`.

## Layout & Spacing Rules
- Max container width: `1280px` (`max-w-7xl`), generous horizontal padding (`px-4 sm:px-6 lg:px-8`).
- Crisp 1px borders (`border-[var(--border-hairline)]`) define structure instead of heavy shadows. Only elevated modals/popovers use subtle shadow.
- Border radius scales with hierarchy: `6px` small badges/inputs, `8px` buttons, `12px` panels/cards, `9999px` status dots and active nav pills.
- **One memorable focal point on `/`:** The live Karachi dispatch map sits directly alongside the active dispatch feed below a single compact KPI row and conditional urgent-expiry strip.
- **Mobile `/rider` navigation:** Sticky bottom tab bar on `< md` viewports for one-handed thumb access. Main content uses `pb-20 md:pb-0` clearance so cards and handover buttons are never obscured behind the fixed bar.

## Motion
- Restraint by default. Use motion only to communicate state changes (role switch, modal open/close, live status pulse on active batches).
- Respect `prefers-reduced-motion: reduce`.
