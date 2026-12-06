import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { poolConfigFromUrl } from "./pg-config.mjs";
import { shouldBaseline } from "./migration-baseline.mjs";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL must be set before migrating.");
  process.exit(1);
}

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsFolder = path.join(here, "drizzle");
const pool = new pg.Pool(poolConfigFromUrl(connectionString));
const db = drizzle(pool);

async function baselineExistingSchema() {
  const journal = JSON.parse(fs.readFileSync(path.join(migrationsFolder, "meta", "_journal.json"), "utf8"));
  const initial = journal.entries[0];
  if (!initial) return;
  const sqlText = fs.readFileSync(path.join(migrationsFolder, `${initial.tag}.sql`), "utf8");
  const hash = createHash("sha256").update(sqlText).digest("hex");
  const { rows } = await pool.query(
    `SELECT to_regclass('public.users') AS users, to_regclass('public.session') AS session`,
  );
  await pool.query("CREATE SCHEMA IF NOT EXISTS drizzle");
  await pool.query(`CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (
    id SERIAL PRIMARY KEY,
    hash text NOT NULL,
    created_at bigint
  )`);
  const applied = await pool.query(
    "SELECT created_at FROM drizzle.__drizzle_migrations ORDER BY created_at DESC LIMIT 1",
  );
  const appliedCreatedAt = applied.rows[0] ? Number(applied.rows[0].created_at) : null;
  if (!shouldBaseline({
    hasUsers: Boolean(rows[0]?.users),
    hasSession: Boolean(rows[0]?.session),
    appliedCreatedAt,
    baselineMillis: initial.when,
  })) return;
  await pool.query(
    "INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ($1, $2)",
    [hash, initial.when],
  );
  console.log("Recorded the existing schema as the baseline migration.");
}

try {
  await baselineExistingSchema();
  await migrate(db, { migrationsFolder });
  console.log("Database migrations applied.");
} catch (error) {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "migration_failed";
  console.error(`Database migration failed (${code}).`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
