// =====================================================================
// 25. PLAYWRIGHT — runner
// Run:  node 25-e2e-playwright/index.js
// 1) ensures Chromium is installed   2) runs the suite (first run creates visual baselines)   3) runs again, comparing
// then the expert labs (deep/run-labs.mjs) and the benchmark (deep/bench.mjs)
// =====================================================================
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
if (!existsSync(join(here, "node_modules", "@playwright", "test"))) {
  console.log(`Dependencies are not installed yet. Run:\n\n    cd ${here}\n    npm install\n    npm run install:browsers\n\nthen run this file again.`);
  process.exit(1);
}
const cli = join(here, "node_modules", "playwright", "cli.js");

function run(label, args, extraEnv = {}) {
  console.log(`\n${"#".repeat(70)}\n# ${label}\n# playwright ${args.join(" ")}\n${"#".repeat(70)}`);
  const res = spawnSync(process.execPath, [cli, ...args], { cwd: here, encoding: "utf8", env: { ...process.env, FORCE_COLOR: "0", ...extraEnv } });
  process.stdout.write(res.stdout);
  process.stderr.write(res.stderr);
  console.log(`→ exit ${res.status} ${res.status === 0 ? "(ok)" : "(FAILED)"}`);
  if (res.status !== 0) process.exitCode = 1;
  return res.status === 0;
}

run("1. Make sure Chromium is installed (fast no-op when it already is)", ["install", "chromium"]);

const hasBaselines = existsSync(join(here, "tests", "visual.spec.js-snapshots")) && readdirSync(join(here, "tests", "visual.spec.js-snapshots")).length > 0;
if (!hasBaselines) {
  run("2. First run: create visual baselines (--update-snapshots), everything else runs normally", ["test", "--update-snapshots", "--reporter=list"]);
}
run(hasBaselines ? "2. Run the suite" : "3. Second run: compare against the baselines", ["test", "--reporter=list"]);

// Expert layer (README §20–§29): plain Node scripts, so they are spawned without the playwright CLI.
function node(label, script) {
  console.log(`\n${"#".repeat(70)}\n# ${label}\n# node ${script}\n${"#".repeat(70)}`);
  const res = spawnSync(process.execPath, [script], { cwd: here, encoding: "utf8", env: { ...process.env, FORCE_COLOR: "0" } });
  process.stdout.write(res.stdout);
  process.stderr.write(res.stderr);
  console.log(`→ exit ${res.status} ${res.status === 0 ? "(ok)" : "(FAILED)"}`);
  if (res.status !== 0) process.exitCode = 1;
}
node("Expert labs: actionability, network, fixtures, auth project, a11y, and broken-on-purpose fixtures", "deep/run-labs.mjs");
if (process.env.SKIP_BENCH) console.log("\n(benchmark skipped: SKIP_BENCH is set)");
else node("Where E2E time goes (about 30 s; SKIP_BENCH=1 to skip)", "deep/bench.mjs");

console.log(`\nHTML report:   cd ${here} && npm run report`);
console.log(`Watch it run:  npm run test:headed      Step through:  npm run test:debug      UI mode:  npm run test:ui`);
