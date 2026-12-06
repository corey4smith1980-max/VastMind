import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

function checkSyntax(relativePath) {
  execFileSync(process.execPath, ["--check", path.join(root, relativePath)], { stdio: "inherit" });
}

checkSyntax("artifacts/gateway/server.js");
checkSyntax("artifacts/gateway/server.test.js");
checkSyntax("artifacts/social-chat/server/serve.js");
checkSyntax("lib/db/migrate.mjs");
checkSyntax("lib/db/migration-baseline.mjs");

const ignore = execFileSync("git", ["check-ignore", "-v", ".env"], { cwd: root, encoding: "utf8" });
if (!ignore.includes(".gitignore")) {
  throw new Error(".env is not ignored by .gitignore");
}

const tracked = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
const trackedEnv = tracked.filter((file) => /(^|\/)\.env($|\.)/.test(file) && !file.endsWith(".env.example"));
if (trackedEnv.length) {
  throw new Error(`Tracked environment files must not contain secrets: ${trackedEnv.join(", ")}`);
}

const patterns = [
  ["private-key", /-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----/],
  ["aws-access-key", /AKIA[0-9A-Z]{16}/],
  ["clerk-secret", /sk_(?:live|test)_[A-Za-z0-9]{20,}/],
  ["github-token", /ghp_[A-Za-z0-9]{20,}/],
  ["slack-token", /xox[baprs]-[A-Za-z0-9-]{10,}/],
];

const hits = [];
for (const file of tracked) {
  if (file.endsWith(".env.example") || file.startsWith("docs/")) continue;
  const absolute = path.join(root, file);
  let text = "";
  try {
    const stat = fs.statSync(absolute);
    if (!stat.isFile() || stat.size > 1_000_000) continue;
    text = fs.readFileSync(absolute, "utf8");
  } catch {
    continue;
  }
  for (const [kind, pattern] of patterns) {
    if (pattern.test(text)) hits.push(`${kind} ${file}`);
  }
}
if (hits.length) {
  throw new Error(`Possible committed secrets (type and path only):\n${hits.join("\n")}`);
}

console.log("lint ok");
