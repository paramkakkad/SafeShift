import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  authenticateRequest,
  enforceResourceOwnership,
} from "@/lib/db/auth";
import {
  getDbPool,
  isDatabaseConfigured,
  withAuthenticatedUserDb,
} from "@/lib/db/pool";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(req: NextRequest) {
  const auth = authenticateRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const tripId = req.nextUrl.searchParams.get("tripId")?.trim() ?? "";
  if (tripId && !UUID_REGEX.test(tripId)) {
    return NextResponse.json({ error: "Invalid tripId format." }, { status: 400 });
  }

  const pool = isDatabaseConfigured() ? getDbPool() : null;
  if (!pool) {
    return NextResponse.json(
      {
        storageMode: "local_browser_only",
        databaseConfigured: false,
        trips: [],
        trustedContacts: [],
        privatePhotos: [],
      },
      { status: 200 }
    );
  }

  try {
    const data = await withAuthenticatedUserDb(
      pool,
      auth.user.userId,
      async (db) => {
        if (tripId) {
          const singleRes = await db.query<{
            id: string;
            user_id: string;
            status: string;
            origin_area: string;
            destination_area: string;
            vehicle_type: string | null;
            vehicle_plate_private: string | null;
            vehicle_notes_private: string | null;
            started_at: string | null;
            ended_at: string | null;
            created_at: string;
          }>(
            `SELECT id, user_id, status, origin_area, destination_area,
                    vehicle_type, vehicle_plate_private, vehicle_notes_private,
                    started_at, ended_at, created_at
             FROM trips
             WHERE id = $1`,
            [tripId]
          );

          const row = singleRes.rows[0];
          if (!row) {
            return { notFound: true as const };
          }

          const ownership = enforceResourceOwnership(
            row.user_id,
            auth.user.userId
          );
          if (!ownership.allowed) {
            return { forbidden: ownership };
          }

          return { notFound: false as const, trip: row };
        }

        const tripsRes = await db.query(
          `SELECT id, status, origin_area, destination_area, vehicle_type,
                  vehicle_plate_private, vehicle_notes_private,
                  started_at, ended_at, created_at
           FROM trips
           WHERE user_id = $1
           ORDER BY created_at DESC
           LIMIT 25`,
          [auth.user.userId]
        );

        const contactsRes = await db.query(
          `SELECT id, contact_name, relation, phone_e164, created_at
           FROM trusted_contacts
           WHERE user_id = $1
           ORDER BY created_at DESC`,
          [auth.user.userId]
        );

        const photosRes = await db.query(
          `SELECT id, trip_id, hazard_report_id, storage_key, mime_type, expires_at, created_at
           FROM user_private_photos
           WHERE user_id = $1
           ORDER BY created_at DESC`,
          [auth.user.userId]
        );

        return {
          notFound: false as const,
          trips: tripsRes.rows,
          trustedContacts: contactsRes.rows,
          privatePhotos: photosRes.rows,
        };
      }
    );

    if ("forbidden" in data && data.forbidden) {
      return NextResponse.json(
        { error: data.forbidden.error },
        { status: data.forbidden.status }
      );
    }

    if ("notFound" in data && data.notFound) {
      return NextResponse.json({ error: "Trip not found." }, { status: 404 });
    }

    return NextResponse.json(
      {
        storageMode: "postgres_postgis",
        databaseConfigured: true,
        ...data,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load private trip records." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = authenticateRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = (await req.json()) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 }
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const originArea =
    typeof body.originArea === "string" ? body.originArea.trim() : "";
  const destinationArea =
    typeof body.destinationArea === "string" ? body.destinationArea.trim() : "";
  if (!originArea || !destinationArea) {
    return NextResponse.json(
      { error: "'originArea' and 'destinationArea' are required." },
      { status: 400 }
    );
  }

  const pool = isDatabaseConfigured() ? getDbPool() : null;
  if (!pool) {
    return NextResponse.json(
      {
        storageMode: "local_browser_only",
        message: "Database not configured; use client SafeTrip local state.",
      },
      { status: 200 }
    );
  }

  const vehicleType =
    typeof body.vehicleType === "string" ? body.vehicleType.trim().slice(0, 60) : null;
  const vehiclePlatePrivate =
    typeof body.vehiclePlatePrivate === "string"
      ? body.vehiclePlatePrivate.trim().slice(0, 40)
      : null;
  const vehicleNotesPrivate =
    typeof body.vehicleNotesPrivate === "string"
      ? body.vehicleNotesPrivate.trim().slice(0, 240)
      : null;
  const shareHours =
    typeof body.shareHours === "number" &&
    body.shareHours > 0 &&
    body.shareHours <= 24
      ? body.shareHours
      : 4;

  try {
    const created = await withAuthenticatedUserDb(
      pool,
      auth.user.userId,
      async (db) => {
        const tripRes = await db.query<{
          id: string;
          status: string;
          origin_area: string;
          destination_area: string;
          created_at: string;
        }>(
          `INSERT INTO trips (
             user_id, status, origin_area, destination_area,
             vehicle_type, vehicle_plate_private, vehicle_notes_private, started_at
           ) VALUES ($1, 'active', $2, $3, $4, $5, $6, NOW())
           RETURNING id, status, origin_area, destination_area, created_at`,
          [
            auth.user.userId,
            originArea.slice(0, 140),
            destinationArea.slice(0, 140),
            vehicleType,
            vehiclePlatePrivate,
            vehicleNotesPrivate,
          ]
        );

        const trip = tripRes.rows[0];
        const rawShareToken = crypto.randomBytes(24).toString("hex");
        const tokenHash = crypto
          .createHash("sha256")
          .update(rawShareToken)
          .digest("hex");
        const tokenExpiresAt = new Date(
          Date.now() + shareHours * 60 * 60 * 1000
        ).toISOString();

        await db.query(
          `INSERT INTO trip_sharing_tokens (trip_id, user_id, token_hash, expires_at)
           VALUES ($1, $2, $3, $4)`,
          [trip.id, auth.user.userId, tokenHash, tokenExpiresAt]
        );

        return {
          trip,
          shareTokenExpiresAt: tokenExpiresAt,
        };
      }
    );

    return NextResponse.json(
      {
        storageMode: "postgres_postgis",
        ...created,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to create private trip record." },
      { status: 500 }
    );
  }
}
