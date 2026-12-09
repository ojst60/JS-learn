// README §19: where test time goes. Wall-clock time of whole runner processes on THIS topic's suites.
// Run: node deep/bench.mjs   (from the topic folder; takes about a minute)
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const jest = "node_modules/jest/bin/jest.js";
const vitest = "node_modules/vitest/vitest.mjs";
const env = { ...process.env, CI: "true", FORCE_COLOR: "0" };

function wall(args, label) {
  const t0 = performance.now();
  const r = spawnSync(process.execPath, args, { encoding: "utf8", env });
  const ms = performance.now() - t0;
  if (r.status !== 0) throw new Error(`${label} failed:\n${r.stdout}\n${r.stderr}`);
  return ms;
}
const best = (n, args, label) => Math.min(...Array.from({ length: n }, () => wall(args, label)));
const row = (label, ms) => console.log(`  ${label.padEnd(64)} ${(ms / 1000).toFixed(2).padStart(6)} s`);

const cache = mkdtempSync(join(tmpdir(), "jest-cache-"));
try {
  console.log("Jest 29, the 9 suites in jest/ (wall time of the whole process):");
  row("cold transform cache (fresh --cacheDirectory)", wall([jest, "--ci", "--silent", `--cacheDirectory=${cache}`], "jest cold"));
  row("warm transform cache (same directory again)", best(2, [jest, "--ci", "--silent", `--cacheDirectory=${cache}`], "jest warm"));
  row("warm, --runInBand (no worker processes)", best(2, [jest, "--ci", "--silent", "--runInBand", `--cacheDirectory=${cache}`], "jest inband"));

  console.log("\nOne pure-logic suite (jest/cart.test.js) in two environments:");
  row("testEnvironment jsdom (the config default)", best(3, [jest, "--ci", "--silent", `--cacheDirectory=${cache}`, "jest/cart.test.js"], "cart jsdom"));
  row("--env=node (or a @jest-environment node docblock)", best(3, [jest, "--ci", "--silent", `--cacheDirectory=${cache}`, "--env=node", "jest/cart.test.js"], "cart node"));
} finally {
  rmSync(cache, { recursive: true, force: true });
}

console.log("\nVitest 4, the 4 files in vitest/:");
row("default pool (forks)", best(2, [vitest, "run", "--silent"], "vitest forks"));
row("--pool=threads", best(2, [vitest, "run", "--silent", "--pool=threads"], "vitest threads"));
row("--no-isolate (reuse the environment between files)", best(2, [vitest, "run", "--silent", "--no-isolate"], "vitest no-isolate"));
row("with --coverage (v8)", best(1, [vitest, "run", "--silent", "--coverage"], "vitest coverage"));
