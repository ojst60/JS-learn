// =====================================================================
// 28. ANALYTICS — runner
// Run:  node 28-analytics-datalayer-and-third-party-scripts/index.js
// 1) build the browser demo  2) run the Node + jsdom checks  3–6) expert labs in deep/ (README §16–§22)  Then: npm run serve
// =====================================================================
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
if (!existsSync(join(here, "node_modules", "@sinclair", "typebox"))) {
  console.log(`Dependencies are not installed yet. Run:\n\n    cd ${here}\n    npm install\n\nthen run this file again.`);
  process.exit(1);
}
function run(label, args) {
  console.log(`\n${"#".repeat(70)}\n# ${label}\n# node ${args.join(" ")}\n${"#".repeat(70)}`);
  const res = spawnSync(process.execPath, args, { cwd: here, encoding: "utf8" });
  process.stdout.write(res.stdout);
  process.stderr.write(res.stderr);
  console.log(`→ exit ${res.status} ${res.status === 0 ? "(ok)" : "(FAILED)"}`);
  if (res.status !== 0) process.exitCode = 1;
}
run("1. Build the browser demo", ["build.js"]);
run("2. Checks: schemas, pipeline, consent, GTM queue, scripts, bridge, transport, identity", ["check.js"]);
// Expert layer (README §16–§22)
run("3. In Chromium: beacon and keepalive limits, what survives leaving the page, bfcache, Web Vitals entries, SRI, CSP, sandboxing (§16, §20, §21)", ["deep/browser-lab.mjs"]);
run("4. Hashed identifiers: guessing speed, reversing a hashed email, HMAC (§17)", ["deep/identity-privacy.mjs"]);
run("5. Schema evolution: classifying changes, migrating old events, TypeBox 0.34 vs 1.x (§18)", ["deep/schemas-evolution.mjs"]);
run("6. Delivery semantics: duplicates and idempotency, ordering, retry storms, sampling (§19, §22)", ["deep/delivery-semantics.mjs"]);
console.log(`\nBrowser demo:  cd ${here} && npm run serve`);
