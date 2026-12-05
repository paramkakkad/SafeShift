import { Pool } from "pg";
import { getServerEnv } from "@/lib/env";

export interface QueryResultLike<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number | null;
}

export interface QueryExecutor {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
  ): Promise<QueryResultLike<T>>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const globalForPg = globalThis as unknown as {
  safeshiftPgPool?: Pool | null;
  safeshiftPgPoolUrl?: string;
};

export function isDatabaseConfigured(): boolean {
  if (typeof window !== "undefined") return false;
  return Boolean(getServerEnv().databaseUrl);
}

/**
 * Returns a shared server-side PostgreSQL connection pool when DATABASE_URL is configured,
 * or null when running in demo/local-only mode.
 */
export function getDbPool(): Pool | null {
  if (typeof window !== "undefined") {
    throw new Error("getDbPool() must only be called on the server.");
  }

  const { databaseUrl } = getServerEnv();
  if (!databaseUrl) {
    return null;
  }

  if (
    globalForPg.safeshiftPgPool &&
    globalForPg.safeshiftPgPoolUrl === databaseUrl
  ) {
    return globalForPg.safeshiftPgPool;
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
  });

  globalForPg.safeshiftPgPool = pool;
  globalForPg.safeshiftPgPoolUrl = databaseUrl;
  return pool;
}

export async function withDbTransaction<T>(
  pool: Pool,
  fn: (client: QueryExecutor) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Executes queries inside a transaction with PostgreSQL RLS session variable
 * `app.current_user_id` bound to the authenticated user's UUID.
 */
export async function withAuthenticatedUserDb<T>(
  pool: Pool,
  userId: string,
  fn: (client: QueryExecutor) => Promise<T>
): Promise<T> {
  if (!UUID_REGEX.test(userId)) {
    throw new Error("Invalid authenticated user UUID.");
  }

  return withDbTransaction(pool, async (client) => {
    await client.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
           AND pg_has_role(current_user, 'authenticated', 'MEMBER') THEN
          EXECUTE 'SET LOCAL ROLE authenticated';
        END IF;
      END
      $$;
    `);
    await client.query("SELECT set_config('app.current_user_id', $1, true)", [
      userId,
    ]);
    return fn(client);
  });
}
