export type Limit = { windowMs: number; max: number };
export type Lockout = { maxFailures: number; baseMs: number; maxMs: number };

export type Bucket = {
  windowStart: number;
  hits: number;
  failures: number;
  lockedUntil: number;
};

export const SIGNUP_IP: Limit = { windowMs: 60 * 60_000, max: 8 };
export const SIGNUP_NAME: Limit = { windowMs: 60 * 60_000, max: 5 };
export const SIGNIN_IP: Limit = { windowMs: 15 * 60_000, max: 30 };
export const SIGNIN_LOCK: Lockout = { maxFailures: 5, baseMs: 15 * 60_000, maxMs: 60 * 60_000 };
export const RECOVERY_IP: Limit = { windowMs: 15 * 60_000, max: 10 };
export const RECOVERY_LOCK: Lockout = { maxFailures: 5, baseMs: 15 * 60_000, maxMs: 60 * 60_000 };
export const USERNAME_IP: Limit = { windowMs: 60_000, max: 30 };
export const USERNAME_NAME: Limit = { windowMs: 60_000, max: 20 };
export const AUTH_POST_IP: Limit = { windowMs: 15 * 60_000, max: 40 };

export type Decision = { ok: true; bucket: Bucket } | { ok: false; retryAfterSeconds: number; bucket: Bucket };

export function hit(bucket: Bucket | undefined, now: number, limit: Limit): Decision {
  const current: Bucket = bucket && now - bucket.windowStart < limit.windowMs
    ? bucket
    : { windowStart: now, hits: 0, failures: bucket?.failures ?? 0, lockedUntil: bucket?.lockedUntil ?? 0 };
  if (current.lockedUntil > now) {
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((current.lockedUntil - now) / 1000)), bucket: current };
  }
  if (current.hits >= limit.max) {
    return {
      ok: false,
      retryAfterSeconds: Math.max(1, Math.ceil((current.windowStart + limit.windowMs - now) / 1000)),
      bucket: current,
    };
  }
  return { ok: true, bucket: { ...current, hits: current.hits + 1 } };
}

export function lockStatus(bucket: Bucket | undefined, now: number): { ok: true } | { ok: false; retryAfterSeconds: number } {
  if (!bucket || bucket.lockedUntil <= now) return { ok: true };
  return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((bucket.lockedUntil - now) / 1000)) };
}

export function recordFailure(bucket: Bucket | undefined, now: number, lock: Lockout): Bucket {
  const failures = (bucket?.failures ?? 0) + 1;
  const exponent = Math.max(0, failures - lock.maxFailures);
  const lockedUntil = failures >= lock.maxFailures
    ? now + Math.min(lock.maxMs, lock.baseMs * 2 ** exponent)
    : 0;
  return {
    windowStart: bucket?.windowStart ?? now,
    hits: bucket?.hits ?? 0,
    failures,
    lockedUntil,
  };
}

export function recordSuccess(bucket: Bucket | undefined): Bucket | undefined {
  if (!bucket) return undefined;
  return { ...bucket, failures: 0, lockedUntil: 0 };
}

/** Process-local counters. The API service runs as one replica, so a restart
 * clears a lockout instead of sharing it across machines. */
export class AuthThrottle {
  private buckets = new Map<string, Bucket>();

  hit(key: string, now: number, limit: Limit): Decision {
    const decision = hit(this.buckets.get(key), now, limit);
    this.buckets.set(key, decision.bucket);
    return decision;
  }

  blocked(key: string, now: number): { ok: true } | { ok: false; retryAfterSeconds: number } {
    return lockStatus(this.buckets.get(key), now);
  }

  fail(key: string, now: number, lock: Lockout): { retryAfterSeconds: number } {
    const next = recordFailure(this.buckets.get(key), now, lock);
    this.buckets.set(key, next);
    return { retryAfterSeconds: next.lockedUntil > now ? Math.max(1, Math.ceil((next.lockedUntil - now) / 1000)) : 0 };
  }

  succeed(key: string): void {
    const next = recordSuccess(this.buckets.get(key));
    if (!next || (next.hits === 0 && next.failures === 0)) this.buckets.delete(key);
    else this.buckets.set(key, next);
  }
}

export const authThrottle = new AuthThrottle();
