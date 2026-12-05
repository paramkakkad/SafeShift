# SafeShift PostgreSQL & PostGIS Database Layer

SafeShift uses **PostgreSQL + PostGIS** for persistent geospatial Safe Havens, facility contributions, moderated public hazard reporting, expiring private trips/location telemetry, trusted contacts, private photos, and aggregate community presence.

When `DATABASE_URL` is **not set**, the application automatically runs in **Demo / Local Browser Fallback Mode** without failing.

## Directory Structure

- `db/migrations/001_enable_postgis_and_core_schema.sql`: Enables `pgcrypto` and `postgis`, creates version tracking (`schema_migrations`), creates all 11 core tables, check constraints, and `GIST`/B-tree spatial & lifecycle indexes.
- `db/migrations/002_row_level_security_and_lifecycle.sql`: Enables PostgreSQL Row-Level Security (`app.current_user_id`) on all private tables (`user_profiles`, `trusted_contacts`, `trips`, `trip_location_updates`, `trip_sharing_tokens`, `user_private_photos`), defines the sanitized `public_hazard_feed` view, and installs `run_safeshift_lifecycle_cleanup()`.
- `db/seeds/001_pune_demo_seed.sql`: Explicit Pune demo seed dataset (`is_demo = TRUE`, `verification_status = 'demo'`), kept strictly separated from verified production rows.
- `db/scripts/migrate.mjs`: Transactional CLI runner (`npm run db:migrate`, `npm run db:seed`).

## Setup Instructions

### 1. Provision PostgreSQL + PostGIS

Using Docker locally (example):

```bash
docker run -d --name safeshift-postgis \
  -e POSTGRES_USER=safeshift \
  -e POSTGRES_PASSWORD=replace_me \
  -e POSTGRES_DB=safeshift \
  -p 5432:5432 \
  postgis/postgis:16-3.4
```

Or provision **Google Cloud SQL for PostgreSQL** with the `postgis` extension enabled.

### 2. Configure Server Secrets (`.env.local`)

Set `DATABASE_URL` and `AUTH_SESSION_SECRET` inside `.env.local` (never commit `.env.local` or expose these via `NEXT_PUBLIC_`):

```env
DATABASE_URL="postgresql://safeshift:replace_me@localhost:5432/safeshift"
AUTH_SESSION_SECRET="replace-with-random-32-byte-hex-secret"
```

### 3. Run Migrations & Optional Pune Demo Seed

```bash
npm run db:migrate
npm run db:seed
```

### 4. Security & Privacy Architecture

- **Parameterized SQL**: Every PostGIS spatial query in `src/lib/db/spatial-queries.ts` uses `$1..$n` bind parameters—no string interpolation of user inputs or coordinates.
- **Public vs. Private Separation**:
  - Public endpoints (`GET /api/reports`) read from `public_hazard_feed`, omitting `reporter_user_id` and raw `area_point` coordinates.
  - Private resources (`GET/POST /api/trips`, `DELETE /api/user/data`) enforce `authenticateRequest()`, `enforceResourceOwnership()` (`401`/`403`), and PostgreSQL RLS via `SET LOCAL app.current_user_id`.
  - Private vehicle records (`vehicle_plate_private`, `vehicle_notes_private`), `trusted_contacts`, and `user_private_photos` are strictly owner-only.
- **Data Lifecycle**: `src/lib/db/lifecycle.ts` and `run_safeshift_lifecycle_cleanup()` expire old hazard reports, revoke expired `trip_sharing_tokens`, delete short-lived `trip_location_updates` and expired `aggregate_community_presence`, and support user-controlled deletion via `DELETE /api/user/data`.

> [!WARNING]
> Do **not** commit `.sql` database dumps, credentials, or production connection strings to this directory.
