// README §15–§23: runs the expert labs and prints what they observed.
// 1) Jest labs and Vitest labs (they must pass: they ASSERT the behaviours they document)
// 2) fixtures: tests that are broken on purpose, each in its own process, checked against the expected outcome
// 3) the same tests measured by three coverage providers
// Run: node deep/run-labs.mjs   (from the topic folder)
import { spawnSync } from "node:child_process";
import { readFileSync, existsSync, rmSync } from "node:fs";

const env = { ...process.env, CI: "true", FORCE_COLOR: "0" };
const node = (args, opts = {}) => spawnSync(process.execPath, args, { encoding: "utf8", env, ...opts });
const jest = (...args) => node(["node_modules/jest/bin/jest.js", ...args]);
const vitest = (...args) => node(["node_modules/vitest/vitest.mjs", "run", ...args]);
const out = (name) => (existsSync(`deep/.out/${name}.txt`) ? readFileSync(`deep/.out/${name}.txt`, "utf8").trimEnd() : `(missing deep/.out/${name}.txt)`);
let failures = 0;
const fail = (msg) => { failures++; console.log(`✘ ${msg}`); };
rmSync("deep/.out", { recursive: true, force: true });

console.log("=== 1. lab suites ===");
const jr = jest("-c", "deep/jest.config.cjs");
console.log((jr.stderr.match(/^Tests:.*$/m) ?? ["(no summary)"])[0].replace("Tests:", "Jest labs:  "));
if (jr.status !== 0) fail(`Jest labs failed:\n${jr.stderr}`);
const vr = vitest("-c", "deep/vitest.config.mjs");
console.log((vr.stdout.match(/^\s*Tests\s.*$/m) ?? ["(no summary)"])[0].trim().replace(/^Tests/, "Vitest labs:"));
if (vr.status !== 0) fail(`Vitest labs failed:\n${vr.stdout}\n${vr.stderr}`);

console.log("\n=== §15.2 globals and realms per environment ===");
const envs = [["Jest jsdom", "globals-jest-jsdom"], ["Jest node", "globals-jest-node"], ["Vitest jsdom", "globals-vitest-jsdom"], ["Vitest node", "globals-vitest-node"]].map(([label, file]) => [label, JSON.parse(out(file))]);
const keys = Object.keys(envs[0][1].present);
console.log(`  ${"".padEnd(26)}${envs.map(([l]) => l.padEnd(14)).join("")}`);
for (const k of keys) console.log(`  ${k.padEnd(26)}${envs.map(([, v]) => (v.present[k] ? "yes" : "-").padEnd(14)).join("")}`);
for (const k of Object.keys(envs[0][1].realm)) console.log(`  ${k.slice(0, 40).padEnd(42)}${envs.map(([, v]) => String(v.realm[k]).padEnd(8)).join("")}`);

for (const [title, file] of [["§17 mocks (Jest)", "jest-mocks"], ["§17 partial module mock (Jest)", "jest-automock"], ["§17 mocks and timers (Vitest)", "vitest-mocks"], ["§18 fake timers (Jest)", "jest-timers"], ["§18 waitFor and fake timers (Vitest)", "vitest-waitfor"], ["§16 Testing Library and jsdom (Jest)", "jest-rtl"], ["§17.6 msw 3 (Vitest)", "vitest-msw"], ["§22.2 custom matcher (Jest)", "jest-matchers"]]) {
  console.log(`\n=== ${title} ===\n${out(file).split("\n").map((l) => `  ${l}`).join("\n")}`);
}

console.log("\n=== 2. fixtures: broken on purpose, each in its own process ===");
const pick = (text, re, n = 2) => text.split("\n").filter((l) => re.test(l) && !/^\s+at /.test(l)).slice(0, n).map((l) => l.trim().slice(0, 160));
const J = ["node_modules/jest/bin/jest.js", "-c", "deep/fixtures/jest.config.cjs"];
const V = ["node_modules/vitest/vitest.mjs", "run", "-c", "deep/fixtures/vitest.config.mjs"];
const F = "deep/fixtures";
const TRANSFORM_ALL = `--transform=${JSON.stringify({ "\\.[mc]?[jt]sx?$": "babel-jest" })}`;   // babel-jest's default pattern skips .mjs
// [label, argv, expected exit code (null = must be killed by the timeout), lines to show, how many, timeout ms]
const fixtures = [
  ["un-awaited async assertion (Jest)", [...J, `${F}/jest/vacuous.test.js`], 1, /✓|✕|Received:/, 3],
  ["same, guarded by expect.assertions(1)", [...J, `${F}/jest/vacuous-guarded.test.js`], 1, /✕|Expected one assertion/, 2],
  ["same, awaited", [...J, `${F}/jest/vacuous-awaited.test.js`], 1, /✕|Received:/, 2],
  ["un-awaited async assertion (Vitest)", [...V, `${F}/vitest/vacuous.test.js`], 1, /not awaited|×|✓/, 3],
  ["jest.mock factory using a non-pure const", [...J, `${F}/jest/hoist.test.js`], 1, /out-of-scope|Invalid variable access/, 2],
  ["jest.mock factory using a pure const (hoisted with it)", [...J, `${F}/jest/hoist-pure.test.js`], 0, /✓|✕/, 1],
  ["mock-prefixed variable read eagerly by the factory", [...J, `${F}/jest/hoist-tdz.test.js`], 1, /ReferenceError/, 1],
  ["mock-prefixed variable read lazily (wrapper function)", [...J, `${F}/jest/hoist-lazy.test.js`], 0, /✓|✕/, 1],
  ["missing snapshot under --ci", [...J, "--ci", `${F}/jest/snapshot-ci.test.js`], 1, /New snapshot was not written|continuous integration/, 2],
  ["Testing Library without cleanup (Vitest, globals: false, no setup)", [...V, `${F}/vitest/leak.test.jsx`], 1, /Found multiple|×/, 2],
  ["forgotten setInterval, no flags (killed after 5 s)", [...J, `${F}/jest/open-handle.test.js`], null, /did not exit|asynchronous operations/, 2, 5000],
  ["forgotten setInterval, --detectOpenHandles (killed after 5 s)", [...J, "--detectOpenHandles", `${F}/jest/open-handle.test.js`], null, /open handle|●\s+Timeout|setInterval/, 3, 5000],
  // msw under Jest 29 ("msw2" is the npm alias for msw@2.15; "msw" is msw 3)
  ["msw 2 in jest-environment-jsdom", [...J, `${F}/jest/msw-msw2-jsdom.test.js`], 1, /Cannot find module/, 1],
  ["msw 2 in jest-fixed-jsdom, node_modules untransformed", [...J, `${F}/jest/msw-msw2-jest-fixed-jsdom.test.js`], 1, /node_modules\/[^ ]*\.m?js:\d|SyntaxError/, 2],
  ["msw 2 in jest-fixed-jsdom, 3 ESM packages transformed", [...J, `${F}/jest/msw-msw2-jest-fixed-jsdom.test.js`, TRANSFORM_ALL, "--transformIgnorePatterns=/node_modules/(?!(rettime|until-async|@open-draft\\/deferred-promise)/)"], 0, /✓|✕/, 1],
  ["msw 3 in jest-fixed-jsdom, ESM packages transformed", [...J, `${F}/jest/msw-msw-jest-fixed-jsdom.test.js`, TRANSFORM_ALL, "--transformIgnorePatterns=/node_modules/(?!(msw|@msw|rettime|until-async|@open-draft|@mswjs)/)"], 1, /node_modules\/[^ ]*\.m?js:\d|SyntaxError/, 2],
  ["msw 3 in Jest's native ESM mode (--experimental-vm-modules)", ["--experimental-vm-modules", "node_modules/jest/bin/jest.js", "-c", "deep/fixtures/jest-esm/jest.config.cjs"], 0, /✓|✕/, 1],
];
for (const [label, argv, expected, re, n, timeout] of fixtures) {
  const r = node(argv, timeout ? { timeout } : {});
  const text = `${r.stdout}\n${r.stderr}`;
  const status = r.signal ? `killed (${r.signal})` : `exit ${r.status}`;
  const ok = expected === null ? r.signal !== null : r.status === expected;
  console.log(`${ok ? "✔" : "✘"} ${label}: ${status}`);
  for (const line of pick(text, re, n)) console.log(`    ${line}`);
  if (!ok) fail(`${label}: expected exit ${expected}, got ${status}`);
}
const seeds = [];
for (let seed = 1; seed <= 8; seed++) {
  const r = jest("-c", "deep/fixtures/jest.config.cjs", "--randomize", `--seed=${seed}`, "deep/fixtures/jest/order.test.js");
  seeds.push(`${seed}:${r.status === 0 ? "pass" : "FAIL"}`);
}
const written = jest("-c", "deep/fixtures/jest.config.cjs", "deep/fixtures/jest/order.test.js");
console.log(`✔ order-dependent tests: written order ${written.status === 0 ? "pass" : "FAIL"}; --randomize --seed=N → ${seeds.join(" ")}`);

console.log("\n=== 3. one file, the same three assertions, three coverage providers (§20) ===");
for (const p of ["babel", "v8"]) jest("-c", "deep/fixtures/jest.config.cjs", "--testMatch", "**/deep/coverage/*.jest.test.js", "--coverage", `--coverageProvider=${p}`, "--collectCoverageFrom=deep/coverage/tricky.js", "--coverageReporters=json-summary", `--coverageDirectory=deep/.out/cov-jest-${p}`);
vitest("-c", "deep/coverage/vitest.config.mjs", "--coverage");
for (const [label, dir] of [["Jest, babel (Istanbul)", "cov-jest-babel"], ["Jest, v8", "cov-jest-v8"], ["Vitest 4, v8", "cov-vitest-v8"]]) {
  const file = `deep/.out/${dir}/coverage-summary.json`;
  if (!existsSync(file)) { fail(`${label}: no coverage summary`); continue; }
  const s = JSON.parse(readFileSync(file, "utf8")).total;
  console.log(`  ${label.padEnd(24)} ${["statements", "branches", "functions", "lines"].map((k) => `${k} ${s[k].covered}/${s[k].total} (${s[k].pct}%)`).join("  ")}`);
}

if (failures) { console.log(`\n${failures} lab check(s) failed`); process.exitCode = 1; }
