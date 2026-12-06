/** A database created before drizzle's migration table existed already has the
 * application tables. Recording the initial migration as applied lets later
 * deploys run `migrate` without replaying CREATE TABLE, and a second run is a
 * no-op because the hash is already stored. */
export function shouldBaseline({ hasUsers, hasSession, appliedCreatedAt, baselineMillis }) {
  if (!hasUsers || !hasSession) return false;
  if (typeof appliedCreatedAt === "number" && appliedCreatedAt >= baselineMillis) return false;
  return true;
}
