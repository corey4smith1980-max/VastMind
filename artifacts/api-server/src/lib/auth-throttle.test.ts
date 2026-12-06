import { test } from "node:test";
import strict from "node:assert/strict";
import express from "express";
import type { AddressInfo } from "node:net";
import { AuthThrottle, SIGNIN_LOCK, hit, recordFailure } from "./auth-throttle";
import { limitRecovery, limitSignIn, limitSignup, limitUsername, noteSignInFailure } from "./auth-guard";
import { clerkEnabled } from "./clerk-flag";
import { isCrossSiteRequest } from "./request-origin";
import { expiredSessionCookies, revokesEverySession, sessionCookieAttributes } from "./session-cookies";

async function listen(app: express.Express): Promise<{ port: number; close: () => Promise<void> }> {
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  return {
    port: (server.address() as AddressInfo).port,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

test("clerk stays off unless the flag is explicitly enabled", () => {
  strict.equal(clerkEnabled({} as NodeJS.ProcessEnv), false);
  strict.equal(clerkEnabled({ CLERK_ENABLED: "false" } as NodeJS.ProcessEnv), false);
  strict.equal(clerkEnabled({ CLERK_ENABLED: "" } as NodeJS.ProcessEnv), false);
  strict.equal(clerkEnabled({ CLERK_ENABLED: "true" } as NodeJS.ProcessEnv), true);
  strict.equal(clerkEnabled({ CLERK_ENABLED: "1" } as NodeJS.ProcessEnv), true);
});

test("sign-up, sign-in, recovery, and username checks are rate limited", async () => {
  const throttle = new AuthThrottle();
  const now = 1_700_000_000_000;
  const app = express();
  app.use(express.json());
  app.post("/sign-up", (req, res) => {
    if (limitSignup(throttle, req, res, String(req.body.username ?? ""), now)) return;
    res.json({ ok: true });
  });
  app.post("/sign-in", (req, res) => {
    const username = String(req.body.username ?? "");
    if (limitSignIn(throttle, req, res, username, now)) return;
    if (req.body.password !== "correct") {
      noteSignInFailure(throttle, username, now);
      res.status(401).json({ error: "That username or password is incorrect." });
      return;
    }
    res.json({ ok: true });
  });
  app.post("/recovery", (req, res) => {
    if (limitRecovery(throttle, req, res, String(req.body.username ?? ""), now)) return;
    res.json({ ok: true });
  });
  app.get("/username", (req, res) => {
    if (limitUsername(throttle, req, res, String(req.query.u ?? ""), now)) return;
    res.json({ available: true });
  });
  const server = await listen(app);
  try {
    const base = `http://127.0.0.1:${server.port}`;
    for (let i = 0; i < 8; i += 1) {
      const response = await fetch(`${base}/sign-up`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: `name${i}` }),
      });
      strict.equal(response.status, 200);
    }
    const blockedSignup = await fetch(`${base}/sign-up`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "another" }),
    });
    strict.equal(blockedSignup.status, 429);
    strict.ok(Number(blockedSignup.headers.get("retry-after")) > 0);

    for (let i = 0; i < 5; i += 1) {
      const response = await fetch(`${base}/sign-in`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.10" },
        body: JSON.stringify({ username: "corey", password: "wrong" }),
      });
      strict.equal(response.status, 401);
    }
    const locked = await fetch(`${base}/sign-in`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.10" },
      body: JSON.stringify({ username: "corey", password: "correct" }),
    });
    strict.equal(locked.status, 429);

    for (let i = 0; i < 30; i += 1) {
      const response = await fetch(`${base}/username?u=taken${i}`);
      strict.equal(response.status, 200);
    }
    const blockedName = await fetch(`${base}/username?u=taken-extra`);
    strict.equal(blockedName.status, 429);

    for (let i = 0; i < 10; i += 1) {
      const response = await fetch(`${base}/recovery`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: `person${i}` }),
      });
      strict.equal(response.status, 200);
    }
    const blockedRecovery = await fetch(`${base}/recovery`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "person-extra" }),
    });
    strict.equal(blockedRecovery.status, 429);
  } finally {
    await server.close();
  }
});

test("sign-in lockout backs off and a success clears it", () => {
  const now = 1_000_000;
  let bucket = recordFailure(undefined, now, SIGNIN_LOCK);
  strict.equal(bucket.lockedUntil, 0);
  for (let i = 0; i < 4; i += 1) bucket = recordFailure(bucket, now, SIGNIN_LOCK);
  strict.ok(bucket.lockedUntil > now);
  const again = hit(bucket, now + 1000, { windowMs: 60_000, max: 100 });
  strict.equal(again.ok, false);
  const cleared = recordFailure({ ...bucket, failures: 0, lockedUntil: 0 }, now, SIGNIN_LOCK);
  strict.equal(cleared.lockedUntil, 0);
});

test("cross-site cookie writes are rejected and same-site writes are kept", () => {
  strict.equal(isCrossSiteRequest({
    method: "POST",
    origin: "https://evil.example",
    forwardedHost: "vastmind-gateway-production.up.railway.app",
  }), true);
  strict.equal(isCrossSiteRequest({
    method: "POST",
    origin: "https://vastmind-gateway-production.up.railway.app",
    forwardedHost: "vastmind-gateway-production.up.railway.app",
  }), false);
  strict.equal(isCrossSiteRequest({ method: "POST", fetchSite: "cross-site" }), true);
  strict.equal(isCrossSiteRequest({ method: "POST" }), false);
  strict.equal(isCrossSiteRequest({ method: "GET", origin: "https://evil.example", host: "vastmind.example" }), false);
});

test("password changes and recovery end every session and cookies are secure on https", () => {
  strict.equal(revokesEverySession("password-change"), true);
  strict.equal(revokesEverySession("password-reset"), true);
  strict.equal(revokesEverySession("account-recovery"), true);
  strict.equal(revokesEverySession("sign-out-one"), false);
  const cookies = expiredSessionCookies();
  strict.ok(cookies.some((cookie) => cookie.includes("HttpOnly") && cookie.includes("SameSite=Lax")));
  const secure = sessionCookieAttributes("https://vastmind-gateway-production.up.railway.app");
  strict.equal(secure.useSecureCookies, true);
  strict.equal(secure.httpOnly, true);
  strict.equal(secure.sameSite, "lax");
  strict.equal(sessionCookieAttributes("http://localhost:8080").secure, false);
});
