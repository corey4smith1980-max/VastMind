import pg from "pg";
import { poolConfigFromUrl } from "../lib/db/pg-config.mjs";

const [action, ...rest] = process.argv.slice(2);
const args = new Map();
for (let i = 0; i < rest.length; i += 2) args.set(rest[i], rest[i + 1]);

const username = args.get("--username")?.replace(/^@/, "");
const userId = args.get("--user-id");
const days = Number(args.get("--days") ?? "30");
const tier = args.get("--tier") ?? "premium";
const source = args.get("--source") ?? "admin";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL must be set.");
  process.exit(1);
}
if ((action !== "grant" && action !== "revoke") || (!username && !userId)) {
  console.error("Usage: node scripts/grant-premium.mjs grant|revoke --username NAME [--days 30] [--tier premium] [--source admin]");
  process.exit(1);
}

const pool = new pg.Pool(poolConfigFromUrl(process.env.DATABASE_URL));
try {
  const { rows } = username
    ? await pool.query("SELECT id, username FROM users WHERE lower(username)=lower($1)", [username])
    : await pool.query("SELECT id, username FROM users WHERE id=$1", [userId]);
  if (!rows[0]) {
    console.error("Member not found.");
    process.exitCode = 1;
  } else if (action === "revoke") {
    await pool.query("UPDATE user_premium SET active=false, updated_at=now() WHERE user_id=$1", [rows[0].id]);
    console.log(`Revoked premium for ${rows[0].username ?? rows[0].id}`);
  } else {
    const expiresAt = Number.isFinite(days) && days > 0 ? new Date(Date.now() + days * 24 * 60 * 60 * 1000) : null;
    await pool.query(
      `INSERT INTO user_premium (user_id, active, tier, expires_at, source, updated_at)
       VALUES ($1, true, $2, $3, $4, now())
       ON CONFLICT (user_id) DO UPDATE
         SET active=true, tier=EXCLUDED.tier, expires_at=EXCLUDED.expires_at, source=EXCLUDED.source, updated_at=now()`,
      [rows[0].id, tier, expiresAt, source],
    );
    console.log(`Granted ${tier} to ${rows[0].username ?? rows[0].id} until ${expiresAt ? expiresAt.toISOString() : "no expiry"}`);
  }
} finally {
  await pool.end();
}
