# **RizqLink — Final Project Requirement Document (PRD)**

CodeStorm Hack Day Karachi (Saylani) \| Track: Food & Welfare \| Event Date: 24 December 2026 \| Version: Final v1.0  
\|---\|---\|

# **Section 1: Project Overview & Problem Statement**

* **Project Name:** RizqLink (Karachi Surplus Food Rescue & Transparent Welfare Dispatch)  
* **Event & Track:** CodeStorm Hack Day Karachi (Saylani) — Food and Welfare  
* **Core Problem:** Karachi ke shaadi halls, bakeries aur restaurants (Gulshan-e-Iqbal, Bahadurabad, Nazimabad, Shahrah-e-Faisal, Saddar, Clifton) mein har raat hazaron logon ka pakka hua khana 2 se 4 ghante ki expiry window mein zaya ho jata hai, jabke kareeb hi dastarkhwan aur shelters mein shortage hoti hai. Asal masla khana milne ka nahi — speed, coordination, capacity mismatch, pickup logistics, aur trust/fraud verification ka hai.  
* **Solution Summary:** RizqLink aik end-to-end digital dispatch aur transparency platform hai jo AI-assisted intake, capacity-aware Split-Dispatch matching, volunteer rider handover with Dual QR \+ OTP verification, aur real-time public transparency dashboard ko aik closed loop mein jorta hai.  
* **Core Value Proposition:** Har rescue donation ka end-to-end proof (Listed → Matched → Accepted → Picked Up → Delivered) with Verified CSR Impact Certificate for donors.

# **Section 2: Users & Demo Access Model**

| Role | Primary Goal | Route | Access Model |
| :---- | :---- | :---- | :---- |
| Donor (Shaadi Hall / Restaurant / Bakery) | Fast surplus food listing \+ AI intake \+ CSR Impact Certificate | /donor | Supabase Auth \+ 1-click Demo Donor switcher |
| NGO / Dastarkhwan Hub | Capacity management, match accept/reject, pickup mode select, drop-off verification | /ngo | Supabase Auth \+ 1-click Demo NGO switcher |
| Volunteer Rider | Mobile pickup queue, 3-point safety check, QR/OTP handover | /rider | Supabase Auth \+ 1-click Demo Rider switcher |
| Admin & Public Viewer | Live Karachi map, KPI counters, expiry alerts, NGO verify toggle, dispatch overview | / and /admin | Direct public read-only view (NO login wall) \+ 1-click Demo Admin switcher |

**Important UX Rule:** Root URL (/) par koi login wall nahi lagani. Judges live link kholte hi public transparency dashboard aur upar 1-click Demo Role Switcher (Donor / NGO / Rider / Admin) dekh sakein. Real Supabase Auth optional/parallel rakho (bina email verification wall ke).

# **Section 3: Locked Technology Stack & Architecture**

| Layer | Technology | Hackathon Rationale |
| :---- | :---- | :---- |
| Frontend & Routing | Next.js 16 (App Router) \+ Tailwind CSS \+ Lucide Icons | Fast role-based routes, built-in server API routes |
| State Management | React Context \+ useState (NO Redux Toolkit) | Server state Supabase Realtime se aata hai; client state minimal hai |
| Validation | Zod v4 (safeParse) — NO React Hook Form | Single schema for forms \+ Gemini AI JSON crash protection (note: use z.coerce.number(), z.email(), error instead of errorMap) |
| Database, Auth, Storage & Realtime | Supabase (PostgreSQL) | 15-min setup, atomic SQL RPC for Split-Dispatch, built-in Realtime sync & photo storage |
| AI Intake Layer | Gemini API via Next.js Route Handler (/api/analyze) | GEMINI\_API\_KEY server-side rehti hai; Roman Urdu/English text \+ photo parsing |
| Maps | Leaflet \+ React-Leaflet \+ OpenStreetMap \+ leaflet-defaulticon-compatibility | 100% free (no billing card); must be inside 'use client' wrapper with dynamic(..., { ssr: false }) |
| QR Handover | qrcode.react \+ html5-qrcode (client-only) \+ 4-digit OTP fallback | Camera scan \+ lighting fallback for live demo reliability |
| Charts (Bonus) | Recharts | Area-wise surplus vs shortage bar chart on Admin dashboard |
| Hosting | Vercel Hobby (personal GitHub repo) or Netlify (@netlify/plugin-nextjs) | Single deploy; redeploy after env changes (enable Builds \+ Functions scopes on Netlify) |

## **Environment Variables & Security Rules**

* **Client-safe env:** NEXT\_PUBLIC\_SUPABASE\_URL, NEXT\_PUBLIC\_SUPABASE\_PUBLISHABLE\_KEY (or anon key).  
* **Server-only env:** GEMINI\_API\_KEY (sirf /api/analyze route handler mein use ho).  
* **Security Rule:** Supabase service\_role key kabhi client/browser bundle mein mat dalna. Har table par clean Row Level Security (RLS) policies create script ke saath hi lagao.

# **Section 4: Core Functional Requirements (MVP \+ Must-Add)**

## **4.1 Donor Portal (/donor)**

* **Create Food Donation Form (Zod v4 validated):** title, category (Cooked / Bakery / Dry / Ration), servings\_total (min 10), storage\_type (Hot / Packed / Dry), packaging\_count, expires\_at (best-before), area \+ Karachi map pin (lat/lng), optional food photo upload (Supabase Storage).  
* **AI-Assisted Listing (/api/analyze):** Donor Roman Urdu/English mein 1 line likhe (e.g., "3 deg biryani 150 log, raat 11 baje tak") ya khane ki photo upload kare. Gemini structured JSON return kare (title, category, estimated servings, expiry risk, packaging/hygiene checklist). Response Zod safeParse se validate ho aur submit se pehle manually editable ho.  
* **Live Donation Cards:** Har listing par ticking expiry countdown timer (HH:MM:SS) color-coded (Green \> 2h, Amber 1–2h, Red \< 60 min) aur visual Status Timeline Stepper (Listed → Matched → Accepted → Picked Up → Delivered with timestamps).  
* **Verified CSR Impact Certificate:** Status Delivered hote hi printable/downloadable receipt generate ho with donor name, verified NGO name, meals delivered, rescue time (mins before expiry), aur unique certificate code.

## **4.2 Smart NGO Matching & Split-Dispatch Engine (Supabase PostgreSQL RPC)**

* **Matching Factors:** Haversine distance (lat/lng), NGO verified status, accepted\_categories match, night\_pickup\_ok (shaadi hall night events ke liye), aur live remaining\_capacity.  
* **Transparent Match Score Breakdown:** UI par black-box match nahi — exact reason dikhao (e.g., "92/100 • 2.1 km • 180 free capacity • open till 2 AM").  
* **Atomic Split-Dispatch:** PostgreSQL RPC function transaction-safe tarike se run ho taake race condition ya negative servings na hon. Example: 250 servings shaadi hall donation agar NGO \#1 ki capacity 150 hai, to automatically 150 servings (NGO \#1) \+ 100 servings (NGO \#2) mein split ho.

## **4.3 NGO Portal (/ngo)**

* **NGO Profile & Capacity:** org name, Karachi area, coordinates, total\_capacity, live remaining\_capacity, accepted\_categories, open\_until\_hour, night\_pickup\_ok, verified status (Admin-controlled).  
* **Incoming Match Queue:** Match score breakdown, expiry countdown, packaging details, aur food photo preview.  
* **Accept / Reject Flow:** Accept karte waqt pickup mode toggle: NGO Self-Pickup ya Assign Volunteer Rider.  
* **Timeout & Escalation Fallback:** Agar NGO reject kare ya timeout ho jaye, donation automatically next best NGO ko re-match ho. Live demo ke liye aik "Simulate Timeout → Auto-Rematch" button shamil karo.  
* **Drop-off Verification:** NGO drop-off QR display/scan aur 4-digit OTP fallback.

## **4.4 Volunteer Rider Portal (/rider)**

* **Mobile-First Task Queue:** Assigned aur open rider dispatches (pickup area, drop-off NGO, servings, expiry timer).  
* **Mandatory 3-Point Food Safety Check:** Covered containers, fresh smell, safe temperature (checkboxes saved as JSON before pickup confirm).  
* **Dual QR Handover \+ OTP Fallback:** Pickup par Donor QR scan (ya 4-digit Pickup OTP), Drop-off par NGO QR scan (ya 4-digit Drop-off OTP). Timestamps automatically save hon.

## **4.5 Public Transparency & Admin Dashboard (/ & /admin)**

* **Live KPI Cards:** Total Meals Rescued, Active Dispatches, Avg. Rescue Time (mins before expiry), Verified NGOs — powered by Supabase Realtime (zero page refresh).  
* **Urgent Expiry Alert Bar:** Top banner showing active donations expiring in less than 60 minutes.  
* **Live Karachi Leaflet Map:** OpenStreetMap pins for Donors, NGOs, and active Pickup → Drop-off polylines.  
* **Admin Verification Control:** Pending NGOs approve/verify toggle \+ complete donations & dispatches table with Timeline Stepper drill-down.

# **Section 5: Bonus Features (Only After Core Loop Is 100% Deployed)**

* **Welfare Anti-Duplicate Ration Token (/welfare):** Dummy hashed token/ID check (NO real CNIC data\!) taake aik hi family duplicate weekly ration claim na kar sake. Directly covers the "Welfare" half of the track.  
* **Pre-Filled WhatsApp Dispatch Alert:** Zero-cost wa.me link button on NGO/Rider cards pre-filled with area, servings, expiry, and tracking URL.  
* **Kitchen-Friendly Roman Urdu UI Toggle:** Simple English / Roman Urdu label switch on Donor form.  
* **Area Waste vs Shortage Chart:** Recharts bar chart on /admin highlighting top surplus vs shortage Karachi zones.

# **Section 6: Explicit Out-of-Scope (Hackathon Guardrails)**

Strictly avoid these during the 1-day sprint:

* Payment gateways or monetary donations (JazzCash / Stripe / Razor)  
* Live moving fake GPS rider dots on map (use static Pickup → Drop-off polylines \+ QR timestamps)  
* Real-time in-app chat (use wa.me link instead)  
* Email verification or forgot-password flows  
* Generic AI chatbot widget ("Ask RizqBot")  
* Real CNIC storage or real beneficiary PII (dummy hashed IDs only)  
* Redux Toolkit or React Hook Form

# **Section 7: Database Schema (Supabase PostgreSQL)**

| Table Name | Key Columns | Purpose |
| :---- | :---- | :---- |
| profiles | id (PK), full\_name, org\_name, role (donor/ngo/rider/admin), phone, area, lat, lng, verified, created\_at | Unified user & organization directory |
| ngo\_profiles | profile\_id (PK/FK), total\_capacity, remaining\_capacity, accepted\_categories (text\[\]), open\_until\_hour, night\_pickup\_ok (bool), active (bool) | Capacity & night-pickup matching metadata |
| donations | id (PK), donor\_id (FK), title, description, category, storage\_type, packaging\_count, servings\_total, servings\_remaining, area, lat, lng, photo\_url, expires\_at, hygiene\_notes, ai\_assisted (bool), status, created\_at | Donor food batches & expiry tracking |
| dispatches | id (PK), donation\_id (FK), ngo\_id (FK), rider\_id (FK nullable), assigned\_servings, pickup\_mode (self/rider), match\_score, match\_reason, safety\_checked (bool), safety\_notes (jsonb), pickup\_qr\_token, pickup\_otp, dropoff\_qr\_token, dropoff\_otp, status, matched\_at, accepted\_at, picked\_up\_at, delivered\_at, expires\_at | Split-dispatch records, handover proof & timestamps |
| impact\_logs | id (PK), dispatch\_id (FK), donor\_id (FK), ngo\_id (FK), meals\_delivered, rescue\_minutes, certificate\_code (unique), created\_at | Delivered impact stats & CSR certificate codes |
| welfare\_tokens (Bonus) | id (PK), token\_hash (unique), family\_label (dummy), area, last\_claimed\_at, week\_key | Anti-duplicate weekly ration claim check |

## **Storage & Atomic Functions**

* **Storage Bucket:** food-photos (public read for demo, validated image upload limit).  
* **Atomic RPC Function:** match\_and\_split\_donation(p\_donation\_id uuid) — calculates match scores, splits servings across eligible NGOs, inserts dispatch rows, decrements remaining\_capacity and servings\_remaining atomically.

# **Section 8: Karachi Seed Data Plan**

Pre-load 6 to 8 realistic Karachi zones so the map and matching work immediately on launch:

* **Donors (Shaadi Halls / Bakeries / Restaurants):** Gulshan-e-Iqbal, Bahadurabad, Nazimabad, Clifton  
* **NGOs / Dastarkhwan Hubs (varied capacities & night hours):** Gulshan-e-Iqbal (capacity 150, open till 2 AM), Bahadurabad (capacity 120, open till 1 AM), Saddar (capacity 200, open till 12 AM), Shahrah-e-Faisal (capacity 100, open till 3 AM)  
* **Volunteer Riders:** 2–3 mock riders active across Gulshan / Bahadurabad / Saddar  
* **Sample History:** 3–4 already delivered donations \+ 1 active expiring donation for instant live KPI visuals on /

# **Section 9: API & Non-Functional Requirements**

* **API Route:** POST /api/analyze (accepts Roman Urdu/English text and/or base64 image → calls Gemini API → validates JSON via Zod v4 safeParse → returns structured fields or safe manual fallback error).  
* **Real-Time Latency:** Dashboard KPIs, map pins, and dispatch statuses update live via Supabase Realtime without page reload.  
* **Mobile Responsiveness:** /donor and /rider must work smoothly on mobile screens (camera QR \+ quick form taps).  
* **Resilience:** Every QR camera scanner must have a 4-digit OTP manual fallback button; every AI call must gracefully fall back to manual input if rate-limited or offline.  
* **Code Freeze:** Stop feature changes 45 minutes before pitch; keep a 90-second backup screen recording ready in case venue Wi-Fi fails.

# **Section 10: 3-Minute Winning Pitch Flow**

* **0:00–0:30 (Problem Hook):** Karachi shaadi hall food waste vs 2–4 hr expiry window — problem niyat nahi, speed aur proof hai.  
* **0:30–2:00 (Live Dual-Screen Demo):** Laptop par Admin Map \+ KPIs, phone par Donor ban kar 250 servings biryani post karo (AI intake) → live atomic split-dispatch (150 \+ 100\) across 2 NGOs → Simulate Timeout ya Rider safety check \+ QR/OTP handover → live counter jump \+ CSR Impact Certificate.  
* **2:00–2:30 (Sustainability / Business Model):** NGOs ke liye free; bade restaurants & caterers ke liye Verified Zero-Waste Badges aur CSR Impact Reports.  
* **2:30–3:00 (Future Scale):** Offline SMS fallback, Saylani Dastarkhwan POS integration, Karachi-wide hashed anti-duplication welfare network.

# **Section 11: Concise Phase Checklist (Build Roadmap)**

## **Phase 1: Project Setup & UI Skeleton**

- [ ] Next.js 16 \+ Tailwind \+ Lucide \+ Zod v4 \+ Leaflet \+ QR packages install karo  
- [ ] Layout, navigation, aur 1-click Demo Role Switcher banao (no login wall)  
- [ ] Pages ka responsive UI scaffold ready karo (/, /donor, /ngo, /rider, /admin)

## **Phase 2: Supabase Setup & Seed Data**

- [ ] Supabase project banao aur env keys .env.local mein dalo (service\_role kabhi client mein nahi)  
- [ ] SQL tables, Storage bucket (food-photos), aur RLS policies run karo  
- [ ] Karachi ke 6–8 zones ka realistic seed data insert karo

## **Phase 3: Core Donation & AI Intake**

- [ ] Zod v4 schemas banao aur Donor form \+ photo upload connect karo  
- [ ] /api/analyze Route Handler banao (Gemini API \+ safeParse fallback)  
- [ ] Expiry countdown timer aur Status Timeline Stepper component joro

## **Phase 4: Smart Matching, Split-Dispatch & Handover**

- [ ] PostgreSQL RPC function (match\_and\_split\_donation) aur Match Score breakdown wire karo  
- [ ] NGO Accept/Reject, Self-Pickup vs Rider toggle, aur "Simulate Timeout" button lagao  
- [ ] Rider 3-point safety check \+ Dual QR code \+ 4-digit OTP fallback complete karo

## **Phase 5: Live Dashboard, Map & Certificate**

- [ ] Client-only Leaflet Karachi Map (ssr: false) pins aur polylines ke sath lagao  
- [ ] Supabase Realtime subscriptions KPI cards aur urgent alert bar se connect karo  
- [ ] Delivered status par Verified CSR Impact Certificate generate karo

## **Phase 6: Bonus (Sirf Time Bache To)**

- [ ] /welfare anti-duplicate dummy token checker add karo  
- [ ] WhatsApp pre-filled alert (wa.me), Roman Urdu toggle, ya Recharts chart joro

## **Phase 7: Deploy, Test & Pitch Freeze**

- [ ] Vercel (ya Netlify) par deploy karo aur env variables double-check karo  
- [ ] Laptop \+ Mobile dual-screen full closed-loop demo test karo  
- [ ] Pitch se 45 min pehle code freeze karo aur backup screen-recording save karo

