import { test } from "node:test";
import strict from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = path.resolve(import.meta.dirname, "../../../..");

test("each Railway service probes a health endpoint and the API migrates before start", () => {
  const services = [
    ["artifacts/api-server/railway.json", "/api/healthz"],
    ["artifacts/gateway/railway.json", "/healthz"],
    ["artifacts/neura-connect/railway.json", "/healthz/"],
    ["artifacts/social-chat/railway.json", "/healthz"],
  ] as const;
  for (const [file, health] of services) {
    const config = JSON.parse(fs.readFileSync(path.join(repoRoot, file), "utf8"));
    strict.equal(config.deploy.healthcheckPath, health);
    strict.ok(config.deploy.healthcheckTimeout > 0);
  }
  const api = JSON.parse(fs.readFileSync(path.join(repoRoot, "artifacts/api-server/railway.json"), "utf8"));
  strict.equal(api.deploy.preDeployCommand, "pnpm --filter @workspace/db run migrate");
  const migrate = fs.readFileSync(path.join(repoRoot, "lib/db/migrate.mjs"), "utf8");
  strict.match(migrate, /shouldBaseline/);
  strict.match(migrate, /migrate\(db/);
  const healthRoute = fs.readFileSync(path.join(repoRoot, "artifacts/api-server/src/routes/health.ts"), "utf8");
  strict.match(healthRoute, /\/healthz/);
  const webHealth = fs.readFileSync(path.join(repoRoot, "artifacts/neura-connect/src/app/healthz/route.ts"), "utf8");
  strict.match(webHealth, /status: "ok"/);
});
