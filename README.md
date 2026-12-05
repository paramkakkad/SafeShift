# SafeShift

AI-powered night-safety companion for women traveling in Pune, built with Next.js App Router, Leaflet + OpenStreetMap, OSRM routing, Google Gemini (`@google/genai`), and PostgreSQL + PostGIS (hosted on Supabase).

## Working MVP Functionality

- **Live OpenStreetMap + Leaflet Map (`/` & `/journey` & `/safe-havens`):** Client-only SSR-safe Leaflet map rendering Pune OpenStreetMap tiles with zoom, pan, browser GPS recentering, seeded Safe Haven markers, and approximate corridor markers for moderated hazard notices.
- **OSRM Real Routing + PostGIS Corridor Analysis (`POST /api/routes`, `/journey`):** Computes live Pune routes via the public OSRM router (`auto_cab`, `two_wheeler`, `walking`, `metro_walk`) with Nominatim/landmark resolution, runs PostGIS spatial corridor queries (`findSafeHavensAlongRoute` within 500 m and `findHazardsNearRoute` within 400 m), and generates grounded context summaries via **Gemini (`gemini-3.5-flash-lite`)**. Handles OSRM/geocoding errors cleanly without fabricating routes.
- **Women-Specific Safe Havens (`/safe-havens`, `GET /api/safe-havens`):** Search and filter Pune support locations (24/7 pharmacies, women's hostels, hospitals, police stations, metro stations, eateries, women's washrooms, menstrual hygiene facilities) backed by **Supabase PostgreSQL + PostGIS** (`ST_DWithin` 5 km radius queries) with offline saving (`localStorage`), plus validated facility observation submissions (`GET`/`POST /api/safe-havens/contributions`, restricted to local drafts unless signed in).
- **Gemini Safety Copilot (`/copilot`, `POST /api/copilot`):** Multilingual guidance in English, Hindi, and Marathi using `@google/genai` (`gemini-3.5-flash-lite`) with rate limiting, `<untrusted_context>` isolation, immediate-danger rule detection, and Web Speech API voice input/output (`en-IN`, `hi-IN`, `mr-IN`).
- **AI Hazard Reporting & Moderated Feed (`/report-hazard`, `POST /api/reports/parse`, `GET`/`POST /api/reports`):** Gemini `responseSchema` extraction + deterministic PII redaction (`redactPersonalInfo`) stripping personal names, phones, emails, home addresses, vehicle plates, and named accusations. Hydrates moderated approved/demo reports from Supabase `public_hazard_feed` while separating unverified local drafts.
- **Trusted Contacts & Emergency Assistance (`/profile`, `/emergency`):** Private browser `localStorage` persistence for trusted contacts (add, edit, delete without automatic server upload), confirmation-gated `112` / `1091` manual dialer links, `sms:` / `wa.me` device handoffs, and cached offline Safe Havens.

## Seeded Demo Data & Known Limitations

- **Seeded Demo Records:** Current Safe Haven records (`6` rows in Supabase `safe_havens`, `10` items in offline demo fallback) and `2` sample hazard reports in `public_hazard_feed` are explicitly labelled **Seeded Demo / Sample** records (`is_demo = TRUE`). They are **not** verified real-world business hours, cleanliness ratings, or sanitary pad stock; missing facts remain `null` or `"unknown"`.
- **OSRM Public Demo Router:** `/api/routes` uses `router.project-osrm.org` subject to public fair-use limits and does not include street-lighting or real-time traffic feeds. SafeShift never claims any route or location is guaranteed safe.
- **Hidden / Deferred Prototypes:** Incomplete modules (`/pink-network`, `/safetrip` vehicle tracking/simulated location sharing, camera number-plate OCR, full PWA Service Worker, and sign-in session UI for `/api/trips` & `DELETE /api/user/data`) are hidden from active navigation and deferred post-hackathon while preserving source code for future work.
- **Emergency Handoffs:** SafeShift does not automatically contact police or verify SMS/WhatsApp delivery; all emergency buttons open the user's device dialer or messaging app manually.
- **Voice Audio Testing:** Web Speech API integration is implemented in `src/lib/voice/speech.ts` and compiled cleanly, but live microphone/speaker hardware audio was not run in the automated test suite.

## Environment Configuration & Deployment (Vercel)

Copy `.env.example` to `.env.local` for local development (`.env.local` is ignored by Git; never commit secrets or credentials). **No Google Maps API keys are required**—the MVP uses OpenStreetMap, Leaflet, and OSRM.

| Variable | Required | Scope | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes (for AI) | Server-only | Google Gemini Developer API key (`gemini-3.5-flash-lite` default) |
| `DATABASE_URL` | Optional (demo fallback if unset) | Server-only | PostgreSQL + PostGIS connection string (e.g., Supabase) |
| `AUTH_SESSION_SECRET` | Yes (for authenticated routes) | Server-only | HMAC secret for signing session tokens (`/api/trips`, `/api/user/data`, DB facility contributions) |
| `GEMINI_MODEL` | Optional | Server-only | Overrides default `gemini-3.5-flash-lite` |

### Database Migrations & Demo Seed (Supabase / PostGIS)

```bash
npm run db:migrate   # Applies db/migrations/001–003 cleanly
npm run db:seed      # Seeds explicitly labelled Pune demo Safe Havens & hazard samples
```

### Vercel Deployment Notes

- Next.js 16 (`cacheComponents: true`) runs all Route Handlers on the Node.js runtime cleanly without incompatible edge/runtime overrides (`next.config.ts` applies `turbopackPluginRuntimeStrategy: "forceWorkerThreads"` on Windows only).
- Set `GEMINI_API_KEY`, `DATABASE_URL`, and `AUTH_SESSION_SECRET` in **Vercel Project Environment Variables** before deploying.

## Verification & Production Build Results (December 5, 2026)

- **`npx tsc --noEmit`:** Passed (`exit code 0`).
- **`npm run lint`:** Passed (`0` errors, `0` warnings).
- **`verify-db-layer.cjs` & `test-supabase-live.cjs`:** Passed (`exit code 0`), verifying all 5 parameterized PostGIS queries, RLS isolation, and lifecycle cleanup.
- **`test-osrm-live.cjs`:** Passed (`exit code 0`), verifying live OSRM Pune route (`6.8 km`, `~7 min`, `268` geometry points), PostGIS corridor query (`4` Safe Havens within 500 m), and live `gemini-3.5-flash-lite` explanation.
- **`npm run build`:** Passed (`exit code 0`, `23/23` static/dynamic pages and all 9 API routes including `/api/routes` and `/api/safe-havens/contributions`).
- **Browser Verification (`http://localhost:3000`):** Verified `/`, `/journey` (OSRM + PostGIS + Gemini + Leaflet map), `/safe-havens`, `/copilot`, `/report-hazard`, `/emergency`, and `/profile` (`200 OK`, `0` console errors).
