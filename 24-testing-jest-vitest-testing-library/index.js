// =====================================================================
// 24. TESTING — runner
// Run:  node 24-testing-jest-vitest-testing-library/index.js
// 1) Jest: all suites (first run writes snapshots)   2) Jest with coverage + thresholds
// 3) Vitest: all suites   4) Vitest with coverage   5) expert labs (deep/run-labs.mjs)   6) benchmark (deep/bench.mjs)
// =====================================================================
const { spawnSync } = require("node:child_process");
const { existsSync } = require("node:fs");
const path = require("node:path");

const here = __dirname;
if (!existsSync(path.join(here, "node_modules", "jest"))) {
  console.log(`Dependencies are not installed yet. Run:\n\n    cd ${here}\n    npm install\n\nthen run this file again.`);
  process.exit(1);
}

function run(label, args, { env = {} } = {}) {
  console.log(`\n${"#".repeat(70)}\n# ${label}\n# node ${args.join(" ")}\n${"#".repeat(70)}`);
  const res = spawnSync(process.execPath, args, { cwd: here, encoding: "utf8", env: { ...process.env, CI: "true", FORCE_COLOR: "0", ...env } });
  process.stdout.write(res.stdout);
  process.stderr.write(res.stderr);
  console.log(`→ exit ${res.status} ${res.status === 0 ? "(ok)" : "(FAILED)"}`);
  if (res.status !== 0) process.exitCode = 1;
}

const jest = path.join(here, "node_modules", "jest", "bin", "jest.js");
const vitest = path.join(here, "node_modules", "vitest", "vitest.mjs");

run("1. Jest: every suite (writes jest/__snapshots__ on the first run)", [jest, "--ci=false"]);
run("2. Jest: coverage with thresholds (--ci: missing snapshots fail instead of being written)", [jest, "--ci", "--coverage", "--coverageReporters=text-summary", "--silent"]);
run("3. Vitest: every suite", [vitest, "run"]);
run("4. Vitest: coverage (v8)", [vitest, "run", "--coverage"]);
// Expert layer (README §15–§23)
run("5. Expert labs: environments, mocks, timers, Testing Library, msw, fixtures, coverage providers", ["deep/run-labs.mjs"]);
if (process.env.SKIP_BENCH) console.log("\n(step 6 skipped: SKIP_BENCH is set)");
else run("6. Where test time goes (about a minute; SKIP_BENCH=1 to skip)", ["deep/bench.mjs"]);
