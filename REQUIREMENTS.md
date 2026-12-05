# SafeShift — Requirements & Implementation Status

**Project:** SafeShift — AI Night-Safety Companion for Women in Pune (Google Gemini Hackathon)

## 1. Core Principles & Safety Guardrails

- **No fabricated safety data:** Never invent verified crime stats, business verification, opening hours, cleanliness ratings, or sanitary pad stock. Missing values remain `null` or `"unknown"`.
- **No guaranteed-safe claims:** SafeShift never claims any route or location is guaranteed safe.
- **Privacy first:** Never expose individual women's identities or live locations.
- **Honest emergency handoff:** Never pretend to automatically contact police or confirm SMS/WhatsApp delivery. Official helpline `112` / `1091` and device apps are opened manually with user confirmation.
- **Clean separation:** Demo datasets live separately from production service adapters (`src/data/` vs. `src/lib/services/`).

---

## 2. Architecture & Tech Stack

- **Framework:** Next.js App Router + TypeScript
- **Styling:** Tailwind CSS (`#FAF9F7` warm background, `#FFFFFF` cards, `#202124` primary text, `#737373` secondary text, `#7955B5` accent, `#F5EAF2` soft pink, `#DC2626` emergency red, plus accessible dark mode for night travel)
- **Icons:** Lucide React
- **Planned External Integrations (Pending):**
  - Google Maps JavaScript API
  - Google Routes API
  - Google Places API
  - Google Gemini API
  - PostgreSQL / PostGIS (`pg` + versioned SQL migrations; demo fallback when `DATABASE_URL` is unset)
  - Google Cloud Run

---

## 3. Implemented Modules

### 3.1 Mobile-First Shell & Core Navigation
- Compact header with SafeShift wordmark + shield icon, Pune city chip, Profile button, and confirmation-gated `SOS` button accessible from every screen.
- 4-tab mobile bottom navigation (`Home`, `Journey`, `Copilot`, `Profile`) and clean desktop top navigation.
- Accessible Light (default) and Dark (night travel) theme support.

### 3.2 Women-Specific Safe Havens Module (Standalone Feature)
- **Categories Supported:**
  - `pharmacy_24_7` — 24/7 Pharmacies
  - `womens_hostel` — Women's Hostels
  - `hospital` — Hospitals
  - `police` — Police Stations
  - `metro` — Metro Stations
  - `eatery` — Late-Night Eateries
  - `womens_washroom` — Women's Public Washrooms
  - `menstrual_hygiene` — Menstrual Hygiene Facilities
- **Data Model (`SafeHaven` in `src/types/index.ts`):**
  - `id`, `name`, `category`, `area`, `address`, `latitude`, `longitude`, `openingHours`, `openingStatus`, `contactNumber`, `womenSpecificFacilities`, `sanitaryPadAvailability`, `washroomCleanliness`, `accessibilityInfo`, `entryRestrictions`, `verificationStatus` (`verified` | `community_reported` | `unknown` | `demo`), `dataSource`, `lastVerifiedAt`.
- **Sample Dataset (`src/data/demo-safe-havens.ts`):**
  - Clearly labelled Pune demo entries separated from provider logic; unverified fields remain `null` or `"unknown"`.
- **Backend API & Provider Abstraction:**
  - `GET /api/safe-havens` (`src/app/api/safe-havens/route.ts`) supporting `category`, `search`/`q`, `openNowVerified`, `facility`, and optional spatial `lat`, `lng`, `radius` (meters) parameters with validation.
  - `SafeHavenProvider` interface (`src/lib/services/safe-havens/provider.ts`) and `DemoSafeHavenProvider` (`src/lib/services/safe-havens/demo-provider.ts`) ready for swapping to Google Places + PostGIS without changing UI code.
- **UI Features (`src/components/safe-havens/` & `src/app/safe-havens/page.tsx`):**
  - Search by place name, category, or Pune area; 8 category filters; women's facility filters; `Open now (verified)` filter; optional 5 km device-location filter.
  - List, Map, and Saved (Offline) views with loading, error, and empty states.
  - Place detail modal showing full metadata, verification status, data source, and last verified timestamp.
- **Community Contributions (`src/components/safe-havens/SafeHavenContributionModal.tsx`, `/api/safe-havens/contributions`):**
  - Allows submitting sanitary pad availability, women's washroom availability, cleanliness observations, observed hours, and access restrictions.
  - Persists validated entries to PostgreSQL `facility_contributions` (as `community_reported` / `submitted`) when authenticated (`401` enforced otherwise) and saves unverified local drafts in `localStorage` when unauthenticated or offline; never automatically modifies verified facility facts.
- **Offline Foundation (`src/lib/storage/safe-havens-storage.ts`):**
  - Allows saving/removing Safe Havens in `localStorage` with exact `savedAt` timestamps, displayed in both `/safe-havens` (`Saved` tab) and `/emergency` (`Cached Safe Havens`) with explicit stale/non-real-time warnings.

### 3.3 Gemini-Powered Women's Safety Copilot (`@google/genai`)
- **Server-Side AI Service (`src/lib/services/copilot/`):**
  - Uses the official `@google/genai` SDK (`GEMINI_API_KEY` + configurable `GEMINI_MODEL`, defaulting to `gemini-3.5-flash-lite`) strictly on the server via `getServerEnv()`.
  - SafeShift system instructions enforce Pune women's safety scope (harassment/stalking, night travel, Safe Havens, women's washrooms, menstrual hygiene, cab/vehicle checks, hazard reporting, emergency options), English/Hindi/Marathi responses, non-victim-blaming tone, zero fabricated facts or proximity distances, and `<untrusted_context>` isolation.
- **Backend Route (`POST /api/copilot` in `src/app/api/copilot/route.ts`):**
  - Accepts `message`, `language`, limited `history`, retrieved Safe Haven records (via `getSafeHavenProvider()`), user-approved coarse area label, non-personal trip context, and local unverified community notes.
  - Enforces payload size limit (`16 KB`), input validation, per-IP rate limiting (`20` req/min), `25s` timeout, and privacy-safe handling (no logging of conversations or coordinates; coordinates stripped before sending to Gemini).
  - Returns explicit `available: false` fallback status on missing credentials, timeout, or upstream failure without fabricating AI responses.
- **Copilot UI & Multilingual Voice (`src/app/copilot/page.tsx`, `src/lib/voice/speech.ts`):**
  - Minimal conversation bubbles, English/Hindi/Marathi selector, suggested prompts, Clear Conversation button, and integrated structured Hazard Reporting tab.
  - **Speech Input (`en-IN`, `hi-IN`, `mr-IN`):** Tap-to-speak browser `SpeechRecognition` (requests mic permission only on tap), listening indicator, stop recording, editable transcript preview with confirm-before-send, online speech service disclosure, text input fallback, and zero raw audio retention. Handles `not-allowed`, `no-speech`, `network`, and unsupported-browser errors gracefully.
  - **Speech Output (`speechSynthesis`):** Read response aloud, stop playback, mute/unmute, language-matched voice selection (`en-IN`, `hi-IN`, `mr-IN`) with graceful missing-voice notices, and strict consent gating so sensitive safety/harassment/emergency replies never auto-play aloud without user tap consent.
  - Persistent `Dial 112` and Emergency Screen links plus instant client-side immediate-danger guidance never wait on Gemini.

### 3.4 AI-Powered Community Hazard Reporting System
- **8 Supported Categories (`HazardCategory` in `src/types/index.ts`):**
  - `poor_lighting` (Poor street lighting), `harassment` (Harassment), `stalking_or_following` (Stalking or following), `isolated_streets` (Isolated streets), `unsafe_transit` (Unsafe transit experiences), `broken_infrastructure` (Broken public infrastructure), `suspicious_activity` (Suspicious activity), and `other_safety` (Other safety concerns).
- **Gemini Structured Extraction & Privacy Redaction (`POST /api/reports/parse`):**
  - Accepts text or voice transcription (`en`, `hi`, `mr`), optional user-confirmed coordinates, and optional observation timestamp.
  - Uses `@google/genai` JSON `responseSchema` (with deterministic fallback when Gemini is unavailable) plus server-side redaction (`src/lib/services/reports/redact.ts`) to strip personal names, phone numbers, emails, home addresses, vehicle registration plates, raw coordinates, and public accusations naming individuals.
  - Never invents coordinates or observation times; rejects invalid coordinates (`400`).
- **Draft Preview, Confirmation & Lifecycle Separation (`src/lib/services/reports/lifecycle.ts`, `src/lib/services/reports/repository.ts`):**
  - Users review, edit, confirm, or discard the structured draft before submission (`POST /api/reports`).
  - Separates lifecycle states (`draft`, `submitted`, `under_review`, `verified`, `rejected`, `expired`); user-confirmed reports remain `unverified` (`submitted`) until reviewed.
  - `GET /api/reports` queries moderated approved/demo entries from `public_hazard_feed` (never returning pending/unverified reports from other users) plus a safe pending review count, falling back cleanly to `DEMO_HAZARD_REPORTS` when offline or unconfigured.
- **Community Feed, Moderation & Route Integration (`src/components/hazard/CommunityHazardFeed.tsx`, `src/context/AppContext.tsx`):**
  - Hydrates moderated public hazards from `GET /api/reports` on load and refreshes after submission, keeping the user's own pending local submissions separated under `Your Pending / Unverified` vs `Moderated Public Feed`.
  - Supports duplicate detection hints, expiration filtering, abuse flagging (`Report Abuse`), local moderation preview controls (explicitly marked browser-only), and exposes moderated approved/demo reports via `getApprovedRouteHazards()` to the Safety Navigation and Home preview panels.

### 3.5 PostgreSQL & PostGIS Spatial Database Layer
- **Configuration & Versioned Migrations (`db/`):**
  - Server-only `DATABASE_URL` and `AUTH_SESSION_SECRET` (never prefixed with `NEXT_PUBLIC_`).
  - `db/migrations/001_enable_postgis_and_core_schema.sql`, `002_row_level_security_and_lifecycle.sql`, and `003_authenticated_anonymization_grants.sql` enable `pgcrypto` + `postgis`, track versions in `schema_migrations`, enforce `FORCE ROW LEVEL SECURITY` on all 6 private tables (`app.current_user_id`), configure least-privilege `authenticated` / `anon` role grants (with column-scoped anonymization updates), create `public_hazard_feed` (excluding `reporter_user_id` and raw coordinates), and install `run_safeshift_lifecycle_cleanup()`.
  - `db/seeds/001_pune_demo_seed.sql`: Seeds 6 Pune demo Safe Havens, 2 demo hazard reports, and 1 demo presence cell explicitly labeled `is_demo = TRUE` and `verification_status = 'demo'`.
  - Transactional migration/seed CLI runner (`db/scripts/migrate.mjs`, `npm run db:migrate`, `npm run db:seed`, `node db/scripts/migrate.mjs status`) loading `.env.local` automatically.
- **Verified Hosted Supabase Integration Results:**
  - **Engine & Extension:** Connected via TLS to hosted Supabase (`PostgreSQL 17.12`, `postgis 3.3.7`, `pgcrypto 1.3`); applied migrations `001`–`003` and seeded `001_pune_demo_seed.sql`.
  - **Live PostGIS Spatial Queries Verified:** `findSafeHavensWithinRadius` (5 havens within 3 km), `findHazardsNearRoute` (2 demo hazards along Law College/Karve route, no `reporter_user_id`), `findSafeHavensAlongRoute` (3 havens along JM Rd–Pune Station corridor), `queryGeographicGridAggregation` (1 cell meeting min threshold 5), and `calculateGeographyDistanceMeters` (2,848 m between Shivajinagar & Pune Station).
  - **Live Provider & Access Control Verified:** `PostgresSafeHavenProvider` (`provider: "postgis"`) and `listPublicHazardReports` (`storageMode: "postgres_postgis"`, `confirmedCoordinates: null`); PostgreSQL RLS verified cross-user isolation (`User B` saw 0 rows and could not delete `User A` trips/contacts/photos/locations/tokens under `SET LOCAL ROLE authenticated`), `anon` denied access on all 7 restricted tables while allowed on `public_hazard_feed`, and `deleteUserPersonalData` cleaned up all user-owned records while anonymizing contributions.
- **Parameterized PostGIS Spatial Queries (`src/lib/db/spatial-queries.ts`):**
  - `findSafeHavensWithinRadius` (`ST_DWithin` + `ST_Distance`), `findHazardsNearRoute` (queries public columns only), `findSafeHavensAlongRoute`, `queryGeographicGridAggregation` (`ST_SnapToGrid` with minimum participant threshold), and `calculateGeographyDistanceMeters` using parameterized `$1..$n` SQL.
- **Provider & API Integration with Working Demo Fallbacks:**
  - `PostgresSafeHavenProvider` (`src/lib/services/safe-havens/postgres-provider.ts`) selected behind `getSafeHavenProvider()` when `DATABASE_URL` is set, falling back cleanly to `DemoSafeHavenProvider` when unset or unreachable.
  - Hazard reporting (`src/lib/services/reports/repository.ts`, `GET/POST /api/reports`) persists sanitized reports and `moderation_records` in PostgreSQL while querying `public_hazard_feed` so raw user coordinates and `reporter_user_id` are never exposed on public community feeds; falls back to local demo/browser mode when `DATABASE_URL` is unset.
- **Access Control, Ownership & Lifecycle (`src/lib/db/auth.ts`, `src/lib/db/lifecycle.ts`):**
  - `authenticateRequest()` (HMAC-signed `AUTH_SESSION_SECRET` Bearer/cookie auth failing closed with `401`) and `enforceResourceOwnership()` (`403` on cross-user access) protect `/api/trips` and `/api/user/data`, paired with `withAuthenticatedUserDb()` setting `SET LOCAL app.current_user_id` for RLS.
  - Lifecycle helpers expire old reports and sharing tokens, delete short-lived `trip_location_updates` and expired presence cells, and support user-controlled deletion via `DELETE /api/user/data` and the Profile settings `"Delete My Personal Data"` action.

### 3.6 Supporting Screens (Frontend Prototype)
- **Home (`/`):** Journey search (`Where are you going?`), voice & GPS location support, map preview with Safe Haven & hazard markers, 4 quick actions, `Start a SafeTrip` card.
- **Safety Navigation (`/journey`, `/plan-journey`):** Map-first planning, alternative route bottom sheet, lighting/hazard/Safe Haven summaries, offline Gemini route explanation preview.
- **Pink Network (`/pink-network`):** Opt-in anonymous presence preview with coarse aggregated zone circles and privacy disclosures.
- **SafeTrip (`/safetrip`):** Pre-trip checklist, vehicle & number-plate capture, trusted contact selection, live share confirmation, and simulated route deviation alert preview.
- **Emergency (`/emergency`):** Confirmation-gated SOS (`112`), `1091`, SMS & WhatsApp fallback handoffs with explicit delivery-status disclosure, and cached Safe Havens.
- **Profile & Settings (`/profile`, `/settings`):** Light/Dark theme switcher, language preferences, GPS permission status, privacy controls, and `localStorage`-persisted trusted contacts management (`src/lib/storage/trusted-contacts-storage.ts`, supporting add, edit, and delete without uploading automatically).

### 3.7 Sprint 1 Integration & Verification Results (December 5, 2026)
- **TypeScript (`npx.cmd tsc --noEmit`):** Passed (`exit code 0`).
- **ESLint (`npm.cmd run lint`):** Passed (`0` errors, `0` warnings).
- **Production Build (`npm.cmd run build`):** Passed (`exit code 0`; compiled `22/22` static/dynamic routes including `/api/safe-havens/contributions`).
- **DB & Live Supabase Checks (`verify-db-layer.cjs`, `test-supabase-live.cjs`):** Passed (`exit code 0`; all 5 PostGIS queries, RLS cross-user isolation, `anon` restrictions, and user data deletion verified).
- **Live Gemini Connectivity (`test-gemini-live.cjs` + `/report-hazard` preview):** Verified live `gemini-3.5-flash-lite` Copilot reply (`138` chars) and structured hazard extraction (`"Streetlight out near Deccan metro"` -> `Poor street lighting`, `Deccan`, `parserProvider: "gemini"` without publishing test hazards).
- **Browser E2E Verification (`http://localhost:3000`):** Verified `/` updated disclaimers, `/journey` simulated route & `2` moderated route hazards, `/report-hazard` live `GET /api/reports` (`storageMode: "postgres_postgis"`) and tab separation, `/safe-havens` `GET /api/safe-havens/contributions` (`200`) + auth-gated `POST` (`401` local draft fallback), and `/profile` Trusted Contacts add/edit/reload-persistence/delete (`0` console errors).

---

## 4. Remaining Limitations & Next Steps

1. Connect `GooglePlacesSafeHavenProvider` alongside `PostgresSafeHavenProvider` for live venue verification (currently seeded with explicitly marked Pune demo data).
2. Connect Google Maps JS API and Google Routes API for live route geometry, route corridor spatial queries (`findHazardsNearRoute` / `findSafeHavensAlongRoute`), and distances.
3. Connect user authentication / sign-in UI to issue signed sessions (`safeshift_session`) for `/api/trips` and `/api/user/data`.
4. Deploy containerized Next.js app to Google Cloud Run with `/api/health` readiness checks.
