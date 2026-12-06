import type { Request } from "express";
import { getAuth } from "@clerk/express";
import { clerkEnabled } from "./clerk-flag";

export function legacyClerkUser(req: Request): { userId: string | null; sessionId: string | null } {
  if (!clerkEnabled()) return { userId: null, sessionId: null };
  try {
    const auth = getAuth(req);
    return { userId: auth.userId ?? null, sessionId: auth.sessionId ?? null };
  } catch {
    return { userId: null, sessionId: null };
  }
}
