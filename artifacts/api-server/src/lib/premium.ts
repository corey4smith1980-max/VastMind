export type PremiumRow = {
  active: boolean;
  tier: string;
  expiresAt: Date | string | null;
  source: string;
};

export type PremiumView = {
  active: boolean;
  tier: string;
  expiresAt: string | null;
  source: string;
};

/** Premium lapses as soon as the expiry instant is reached, even if the flag is still on. */
export function premiumIsEffective(row: Pick<PremiumRow, "active" | "expiresAt"> | null | undefined, now = Date.now()): boolean {
  if (!row?.active) return false;
  if (row.expiresAt == null) return true;
  const expires = new Date(row.expiresAt).getTime();
  return Number.isFinite(expires) && expires > now;
}

export function shouldLapse(row: Pick<PremiumRow, "active" | "expiresAt"> | null | undefined, now = Date.now()): boolean {
  if (!row?.active || row.expiresAt == null) return false;
  const expires = new Date(row.expiresAt).getTime();
  return Number.isFinite(expires) && expires <= now;
}

export function toPremiumView(row: PremiumRow | null | undefined, now = Date.now()): PremiumView | null {
  if (!row) return null;
  const expiresAt = row.expiresAt == null ? null : new Date(row.expiresAt).toISOString();
  return {
    active: premiumIsEffective(row, now),
    tier: row.tier,
    expiresAt,
    source: row.source,
  };
}

type Sql = (sql: string, values?: unknown[]) => Promise<Record<string, unknown>[]>;

const SELECT = `SELECT active, tier, expires_at, source FROM user_premium WHERE user_id=$1`;

function mapRow(row: Record<string, unknown> | undefined): PremiumRow | null {
  if (!row) return null;
  return {
    active: Boolean(row.active),
    tier: String(row.tier),
    expiresAt: (row.expires_at as Date | string | null) ?? null,
    source: String(row.source),
  };
}

export async function readPremium(q: Sql, userId: string, now = Date.now()): Promise<PremiumView | null> {
  const [row] = await q(SELECT, [userId]);
  const mapped = mapRow(row);
  if (shouldLapse(mapped, now)) {
    await q(`UPDATE user_premium SET active=false, updated_at=now() WHERE user_id=$1 AND active=true`, [userId]);
    return toPremiumView({ ...mapped!, active: false }, now);
  }
  return toPremiumView(mapped, now);
}

export async function userIsPremium(q: Sql, userId: string, now = Date.now()): Promise<boolean> {
  const view = await readPremium(q, userId, now);
  return view?.active === true;
}

export async function grantPremium(q: Sql, userId: string, input: {
  tier?: string;
  expiresAt?: Date | string | null;
  source?: string;
}): Promise<PremiumView> {
  const tier = (input.tier ?? "premium").trim() || "premium";
  const source = (input.source ?? "admin").trim() || "admin";
  const expiresAt = input.expiresAt == null ? null : new Date(input.expiresAt);
  if (expiresAt && Number.isNaN(expiresAt.getTime())) throw new Error("Invalid expiry");
  const [row] = await q(
    `INSERT INTO user_premium (user_id, active, tier, expires_at, source, updated_at)
     VALUES ($1, true, $2, $3, $4, now())
     ON CONFLICT (user_id) DO UPDATE
       SET active=true, tier=EXCLUDED.tier, expires_at=EXCLUDED.expires_at, source=EXCLUDED.source, updated_at=now()
     RETURNING active, tier, expires_at, source`,
    [userId, tier, expiresAt, source],
  );
  return toPremiumView(mapRow(row))!;
}

export async function revokePremium(q: Sql, userId: string): Promise<void> {
  await q(`UPDATE user_premium SET active=false, updated_at=now() WHERE user_id=$1`, [userId]);
}

export function platformAdminIds(env: NodeJS.ProcessEnv = process.env): Set<string> {
  return new Set((env.VASTMIND_PLATFORM_ADMIN_USER_IDS ?? "").split(",").map((id) => id.trim()).filter(Boolean));
}
