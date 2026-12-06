/** Cookie-authenticated writes must come from this site. Native clients omit
 * Origin and send a bearer token, so a missing Origin is allowed. */
export function isCrossSiteRequest(input: {
  method: string;
  origin?: string | null;
  host?: string | null;
  forwardedHost?: string | null;
  fetchSite?: string | null;
}): boolean {
  if (input.method === "GET" || input.method === "HEAD" || input.method === "OPTIONS") return false;
  if (input.fetchSite === "cross-site") return true;
  if (!input.origin) return false;
  const host = (input.forwardedHost || input.host || "").split(",")[0].trim();
  try {
    return new URL(input.origin).host !== host;
  } catch {
    return true;
  }
}
