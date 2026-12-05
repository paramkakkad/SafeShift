import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..", "..");

function loadEnvLocal() {
  const envLocalPath = path.join(rootDir, ".env.local");
  if (!fs.existsSync(envLocalPath)) {
    return false;
  }

  const lines = fs.readFileSync(envLocalPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;

    const key = trimmed.slice(0, eqIndex).trim().replace(/^export\s+/, "");
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
  return true;
}

async function main() {
  const mode = process.argv[2] || "migrate";
  loadEnvLocal();

  const databaseUrl = (process.env.DATABASE_URL || "").trim();
  if (!databaseUrl) {
    console.error(
      "DATABASE_URL is not set. Configure DATABASE_URL in .env.local using KEY=VALUE format."
    );
    process.exit(1);
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const client = await pool.connect();

  try {
    if (mode === "seed") {
      const seedsDir = path.join(rootDir, "db", "seeds");
      const files = fs
        .readdirSync(seedsDir)
        .filter((f) => f.endsWith(".sql"))
        .sort();
      for (const file of files) {
        const sql = fs.readFileSync(path.join(seedsDir, file), "utf8");
        await client.query("BEGIN");
        await client.query(sql);
        await client.query("COMMIT");
        console.log(`Applied seed: ${file}`);
      }
      return;
    }

    const migrationsDir = path.join(rootDir, "db", "migrations");
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    if (mode === "status") {
      const tableCheck = await client.query(
        `SELECT to_regclass('public.schema_migrations') IS NOT NULL AS exists`
      );
      const applied = new Set();
      if (tableCheck.rows[0]?.exists) {
        const appliedRes = await client.query(
          "SELECT version FROM schema_migrations"
        );
        for (const row of appliedRes.rows) applied.add(row.version);
      }
      for (const file of files) {
        console.log(`${applied.has(file) ? "[APPLIED]" : "[PENDING]"} ${file}`);
      }
      return;
    }

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const appliedRes = await client.query(
      "SELECT version FROM schema_migrations"
    );
    const applied = new Set(appliedRes.rows.map((r) => r.version));

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`Skipping already applied migration: ${file}`);
        continue;
      }
      const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (version) VALUES ($1)",
        [file]
      );
      await client.query("COMMIT");
      console.log(`Applied migration: ${file}`);
    }
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error(
      "Database migration failed:",
      err instanceof Error ? err.message : "Unknown database error"
    );
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

void main();
