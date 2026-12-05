import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/db/auth";
import { deleteUserPersonalData } from "@/lib/db/lifecycle";
import {
  getDbPool,
  isDatabaseConfigured,
  withAuthenticatedUserDb,
} from "@/lib/db/pool";

export async function DELETE(req: NextRequest) {
  const auth = authenticateRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const pool = isDatabaseConfigured() ? getDbPool() : null;
  if (!pool) {
    return NextResponse.json(
      {
        storageMode: "local_browser_only",
        deleted: false,
        message:
          "Server database is not configured. Clear local browser data from Profile settings.",
      },
      { status: 200 }
    );
  }

  try {
    const summary = await withAuthenticatedUserDb(
      pool,
      auth.user.userId,
      async (db) => deleteUserPersonalData(db, auth.user.userId)
    );

    return NextResponse.json(
      {
        storageMode: "postgres_postgis",
        deleted: true,
        summary,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to complete personal data deletion." },
      { status: 500 }
    );
  }
}
