import test from "node:test";
import strict from "node:assert/strict";
import { shouldBaseline } from "./migration-baseline.mjs";

const baselineMillis = 1794263311861;

test("an existing schema is baselined once and a fresh database is migrated normally", () => {
  strict.equal(shouldBaseline({ hasUsers: true, hasSession: true, appliedCreatedAt: null, baselineMillis }), true);
  strict.equal(shouldBaseline({ hasUsers: true, hasSession: false, appliedCreatedAt: null, baselineMillis }), false);
  strict.equal(shouldBaseline({ hasUsers: false, hasSession: false, appliedCreatedAt: null, baselineMillis }), false);
  strict.equal(shouldBaseline({
    hasUsers: true,
    hasSession: true,
    appliedCreatedAt: baselineMillis,
    baselineMillis,
  }), false);
});
