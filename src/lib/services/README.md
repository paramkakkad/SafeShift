# Server Service Adapters (Planned)

This directory will hold clean, server-only integration modules as features are built:

- `google-routes.ts` — Google Routes API client for night-commute route options
- `google-places.ts` — Google Places API client for nearby open pharmacies, police stations, and transit hubs
- `gemini.ts` — Gemini AI safety briefing and natural-language route guidance
- `db.ts` — PostgreSQL + PostGIS spatial queries and persistence

All modules placed here should run strictly on the server (Next.js Route Handlers or Server Components) and read credentials through `getServerEnv()` in `src/lib/env.ts`.
