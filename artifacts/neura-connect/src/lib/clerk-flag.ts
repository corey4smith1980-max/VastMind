/** Mirrors the API flag. Only an explicit on-value enables the legacy provider. */
export function clerkEnabled(): boolean {
  const value = (process.env.NEXT_PUBLIC_CLERK_ENABLED ?? "").trim().toLowerCase();
  return value === "1" || value === "true" || value === "yes" || value === "on";
}
