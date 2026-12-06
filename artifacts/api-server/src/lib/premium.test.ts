import { test } from "node:test";
import strict from "node:assert/strict";
import { animatedSendAllowed } from "./animated-emoji";
import { grantPremium, premiumIsEffective, readPremium, revokePremium, shouldLapse, userIsPremium } from "./premium";
import { transaction, uuid } from "./social";

test("premium lapses at the expiry instant and an open-ended grant stays active", () => {
  const now = Date.parse("2026-12-06T12:00:00.000Z");
  strict.equal(premiumIsEffective(null, now), false);
  strict.equal(premiumIsEffective({ active: false, expiresAt: null }, now), false);
  strict.equal(premiumIsEffective({ active: true, expiresAt: null }, now), true);
  strict.equal(premiumIsEffective({ active: true, expiresAt: "2026-12-06T12:00:01.000Z" }, now), true);
  strict.equal(premiumIsEffective({ active: true, expiresAt: "2026-12-06T12:00:00.000Z" }, now), false);
  strict.equal(shouldLapse({ active: true, expiresAt: "2026-12-06T11:00:00.000Z" }, now), true);
  strict.equal(shouldLapse({ active: true, expiresAt: null }, now), false);
});

test("only premium members can send animated emoji; hello stays open", () => {
  strict.equal(animatedSendAllowed("noto:1f600", false), "deny");
  strict.equal(animatedSendAllowed("noto:1f600", true), "allow");
  strict.equal(animatedSendAllowed("noto:1f44b", false), "allow");
  strict.equal(animatedSendAllowed("noto:deadbeef", true), "ignore");
  strict.equal(animatedSendAllowed("😊", false), "ignore");
});

test("grant, expiry, and revoke are stored and a lapsed row stops being premium", async () => {
  const rollback = new Error("rollback");
  try {
    await transaction(async (q) => {
      const id = uuid();
      await q("INSERT INTO users (id,name,username) VALUES ($1,'Premium test',$1)", [id]);
      strict.equal(await userIsPremium(q, id), false);
      const granted = await grantPremium(q, id, { tier: "premium", expiresAt: "2099-01-01T00:00:00.000Z", source: "admin" });
      strict.equal(granted.active, true);
      strict.equal(granted.tier, "premium");
      strict.equal(granted.source, "admin");
      strict.equal(await userIsPremium(q, id), true);
      await q("UPDATE user_premium SET expires_at=$2 WHERE user_id=$1", [id, "2000-01-01T00:00:00.000Z"]);
      const lapsed = await readPremium(q, id);
      strict.equal(lapsed?.active, false);
      strict.equal(await userIsPremium(q, id), false);
      await grantPremium(q, id, { source: "vastmind-pay", expiresAt: null });
      strict.equal((await readPremium(q, id))?.source, "vastmind-pay");
      await revokePremium(q, id);
      strict.equal(await userIsPremium(q, id), false);
      strict.equal(animatedSendAllowed("noto:1f602", await userIsPremium(q, id)), "deny");
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  }
});
