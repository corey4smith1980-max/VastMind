export const DELETE_ALL_SESSIONS = `DELETE FROM "session" WHERE user_id=$1`;
export const DELETE_PASSWORD_SESSIONS = `DELETE FROM identity_password_session WHERE user_id=$1`;

/** Events that must end every session, including the one that made the change. */
export function revokesEverySession(event: "password-change" | "password-reset" | "account-recovery" | "sign-out-one"): boolean {
  return event === "password-change" || event === "password-reset" || event === "account-recovery";
}

export function expiredSessionCookies(): string[] {
  return [
    "better-auth.session_token=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax",
    "__Secure-better-auth.session_token=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax",
  ];
}

export function sessionCookieAttributes(origin: string): {
  useSecureCookies: boolean;
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
} {
  const secure = origin.startsWith("https://");
  return { useSecureCookies: secure, httpOnly: true, secure, sameSite: "lax" };
}
