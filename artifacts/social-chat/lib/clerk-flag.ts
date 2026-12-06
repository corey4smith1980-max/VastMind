/** Mirrors the API flag. The native app signs in through VastMind passkeys
 * unless a build explicitly turns the legacy provider back on. */
export function clerkEnabled(): boolean {
  const value = (process.env.EXPO_PUBLIC_CLERK_ENABLED ?? "").trim().toLowerCase();
  return value === "1" || value === "true" || value === "yes" || value === "on";
}
