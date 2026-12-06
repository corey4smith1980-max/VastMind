import type { Request, Response } from "express";
import {
  AUTH_POST_IP,
  RECOVERY_IP,
  RECOVERY_LOCK,
  SIGNIN_IP,
  SIGNIN_LOCK,
  SIGNUP_IP,
  SIGNUP_NAME,
  USERNAME_IP,
  USERNAME_NAME,
  type AuthThrottle,
} from "./auth-throttle";

export function clientAddress(req: Request): string {
  return req.ip || req.socket.remoteAddress || "unknown";
}

function reject(res: Response, retryAfterSeconds: number): true {
  res.set("Retry-After", String(retryAfterSeconds));
  res.status(429).json({ error: "Too many attempts. Wait and try again." });
  return true;
}

/** Returns true when the response has already been sent. */
export function limitSignup(throttle: AuthThrottle, req: Request, res: Response, username: string, now = Date.now()): boolean {
  const ip = throttle.hit(`signup:ip:${clientAddress(req)}`, now, SIGNUP_IP);
  if (!ip.ok) return reject(res, ip.retryAfterSeconds);
  const name = throttle.hit(`signup:name:${username}`, now, SIGNUP_NAME);
  if (!name.ok) return reject(res, name.retryAfterSeconds);
  return false;
}

export function limitSignIn(throttle: AuthThrottle, req: Request, res: Response, username: string, now = Date.now()): boolean {
  const ip = throttle.hit(`signin:ip:${clientAddress(req)}`, now, SIGNIN_IP);
  if (!ip.ok) return reject(res, ip.retryAfterSeconds);
  const account = throttle.blocked(`signin:account:${username}`, now);
  if (!account.ok) return reject(res, account.retryAfterSeconds);
  return false;
}

export function noteSignInFailure(throttle: AuthThrottle, username: string, now = Date.now()): void {
  throttle.fail(`signin:account:${username}`, now, SIGNIN_LOCK);
}

export function noteSignInSuccess(throttle: AuthThrottle, username: string): void {
  throttle.succeed(`signin:account:${username}`);
}

export function limitRecovery(throttle: AuthThrottle, req: Request, res: Response, username: string, now = Date.now()): boolean {
  const ip = throttle.hit(`recovery:ip:${clientAddress(req)}`, now, RECOVERY_IP);
  if (!ip.ok) return reject(res, ip.retryAfterSeconds);
  const account = throttle.blocked(`recovery:account:${username}`, now);
  if (!account.ok) return reject(res, account.retryAfterSeconds);
  return false;
}

export function noteRecoveryFailure(throttle: AuthThrottle, username: string, now = Date.now()): void {
  throttle.fail(`recovery:account:${username}`, now, RECOVERY_LOCK);
}

export function limitUsername(throttle: AuthThrottle, req: Request, res: Response, username: string, now = Date.now()): boolean {
  const ip = throttle.hit(`username:ip:${clientAddress(req)}`, now, USERNAME_IP);
  if (!ip.ok) return reject(res, ip.retryAfterSeconds);
  const name = throttle.hit(`username:name:${username}`, now, USERNAME_NAME);
  if (!name.ok) return reject(res, name.retryAfterSeconds);
  return false;
}

export function limitAuthPost(throttle: AuthThrottle, req: Request, res: Response, now = Date.now()): boolean {
  const ip = throttle.hit(`authpost:ip:${clientAddress(req)}`, now, AUTH_POST_IP);
  if (!ip.ok) return reject(res, ip.retryAfterSeconds);
  return false;
}
