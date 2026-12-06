/** Clerk stays in the repo for members who have not moved to a passkey yet.
 * It is off unless CLERK_ENABLED is explicitly turned on, so a public launch
 * does not depend on Clerk and does not delete any existing account. */
export function clerkEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const value = (env.CLERK_ENABLED ?? "").trim().toLowerCase();
  return value === "1" || value === "true" || value === "yes" || value === "on";
}
