"use strict";
// =====================================================================
// 19. TESTING, DEBUGGING, AND TOOLING — runnable examples
// Run:  node 19-testing-debugging-and-tooling/index.js
// For the real test file: node --test "19-testing-debugging-and-tooling/*.test.js"
// =====================================================================

const assert = require("node:assert/strict");
const { parseArgs } = require("node:util");
const { performance } = require("node:perf_hooks");
const { add, divide } = require("./calculator.js");


// ---------------------------------------------------------------------
// §3 Assertions, outside the runner (they just throw AssertionError)
// ---------------------------------------------------------------------
console.log("=== §3 assertions ===");

assert(true);
assert.equal(add(1, 2), 3);
assert.notEqual(1, 2);
assert.deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] });
assert.throws(() => divide(1, 0), RangeError);
assert.match("hello world", /wor/);
console.log("all assertions passed silently");

try {
  assert.equal(add(1, 1), 3, "one plus one");
} catch (err) {
  console.log(err.name, "-", err.message.split("\n")[0]);              // AssertionError - one plus one
  console.log("  actual:", err.actual, "expected:", err.expected, "operator:", err.operator);
}
try {
  assert.deepEqual({ a: 1, b: [1, 2] }, { a: 1, b: [1, 3] });
} catch (err) {
  console.log("deepEqual diff:\n" + err.message.split("\n").slice(0, 8).map(l => "  " + l).join("\n"));
}

// strict vs legacy
const legacy = require("node:assert");
legacy.equal(1, "1");                                                   // passes with ==
try {
  assert.equal(1, "1");
} catch {
  console.log("strict assert.equal(1, '1') fails, legacy passes: always use node:assert/strict");
}


// ---------------------------------------------------------------------
// §5 Mocks without the runner: a hand-rolled spy to show the idea
// ---------------------------------------------------------------------
console.log("=== §5 spies ===");

function spy(impl = () => {}) {
  const calls = [];
  const fn = (...args) => { calls.push(args); return impl(...args); };
  fn.calls = calls;
  return fn;
}
const send = spy((email) => `sent to ${email}`);
send("a@x.com", "hi");
send("b@x.com", "yo");
console.log(send.calls.length, send.calls[1]);                          // 2 [ 'b@x.com', 'yo' ]

// Dependency injection: the function doesn't know it's being tested
function greeting(name, { now = () => new Date() } = {}) {
  const h = now().getHours();
  return `Good ${h < 12 ? "morning" : h < 18 ? "afternoon" : "evening"}, ${name}`;
}
console.log(greeting("Ada", { now: () => new Date(2024, 0, 1, 7) }));    // Good morning, Ada
console.log(greeting("Ada", { now: () => new Date(2024, 0, 1, 21) }));   // Good evening, Ada


// ---------------------------------------------------------------------
// §8 Debugging techniques
// ---------------------------------------------------------------------
console.log("=== §8 debugging ===");

const user = { id: 1, name: "Ada" }, order = { total: 42 };
console.log({ user, order });                 // braces → names AND values
console.table([{ step: "parse", ms: 1.2 }, { step: "render", ms: 3.4 }]);
console.group("request #1");
console.log("validating");
console.log("saving");
console.groupEnd();
console.count("render"); console.count("render");
console.assert(order.total > 0, "total should be positive", order);
function deep() { console.trace("how did we get here?"); }
(function caller() { deep(); })();

// debugger; ← uncomment, then run `node inspect 19-testing-debugging-and-tooling/index.js`
//            or `node --inspect-brk ...` and open chrome://inspect

// Binary-search debugging demo: a function with a bug, found by logging halves
function buggyTotal(items) {
  let total = 0;
  for (let i = 0; i <= items.length; i++) {          // BUG: <= visits items[length] → undefined → NaN
    total += items[i]?.price ?? 0;                    // (?? 0 hides it; remove to see NaN)
  }
  return total;
}
console.log("buggyTotal:", buggyTotal([{ price: 1 }, { price: 2 }]));   // 3, but the loop ran one extra time


// ---------------------------------------------------------------------
// §11 Performance measurement done properly
// ---------------------------------------------------------------------
console.log("=== §11 performance ===");

function bench(name, fn, { iterations = 20_000, warmup = 2_000 } = {}) {
  let sink = 0;
  for (let i = 0; i < warmup; i++) sink += fn() ? 1 : 0;              // warm the JIT
  const times = [];
  for (let i = 0; i < iterations; i++) {
    const t = performance.now();
    sink += fn() ? 1 : 0;                                              // use the result so it isn't optimized away
    times.push(performance.now() - t);
  }
  times.sort((a, b) => a - b);
  const median = times[Math.floor(times.length / 2)];
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  console.log(`${name.padEnd(22)} median ${(median * 1000).toFixed(2)}µs  mean ${(mean * 1000).toFixed(2)}µs  (sink ${sink > 0})`);
}
const bigArr = Array.from({ length: 10_000 }, (_, i) => i);
const bigSet = new Set(bigArr);
bench("Array.includes 10k", () => bigArr.includes(9_999));
bench("Set.has 10k", () => bigSet.has(9_999));

// Big-O beats micro-optimization: O(n²) vs O(n) duplicate check on 5k items
const items = Array.from({ length: 5_000 }, (_, i) => i % 4_000);
let t = performance.now();
const dupQuadratic = items.some((v, i) => items.indexOf(v) !== i);
const quad = performance.now() - t;
t = performance.now();
const dupLinear = new Set(items).size !== items.length;
const lin = performance.now() - t;
console.log(`duplicates: O(n²) ${quad.toFixed(1)}ms vs O(n) ${lin.toFixed(2)}ms → same answer: ${dupQuadratic === dupLinear}`);

// perf_hooks marks/measures
performance.mark("A");
for (let i = 0; i < 1e5; i++);
performance.mark("B");
performance.measure("A→B", "A", "B");
console.log("measure:", performance.getEntriesByName("A→B")[0].duration.toFixed(2), "ms");


// ---------------------------------------------------------------------
// §12 Config: env and CLI args
// ---------------------------------------------------------------------
console.log("=== §12 config ===");

console.log("PORT env:", process.env.PORT ?? "(unset → default 3000)", "| NODE_ENV:", process.env.NODE_ENV ?? "(unset)");
console.log("raw argv:", process.argv.slice(2));

const { values, positionals } = parseArgs({
  args: process.argv.slice(2).length ? process.argv.slice(2) : ["-v", "--out", "result.txt", "input.txt"],   // demo default
  options: {
    verbose: { type: "boolean", short: "v", default: false },
    out: { type: "string", short: "o" },
  },
  allowPositionals: true,
});
console.log("parsed:", values, positionals);
// Try: node 19-testing-debugging-and-tooling/index.js --verbose -o x.txt a.txt b.txt

// =====================================================================
// DEEP DIVE (expert level). README §17–§25. Each experiment runs in a child process (files in deep/).
// =====================================================================
{
  const { spawnSync } = require("node:child_process");
  const path = require("node:path");
  const deep = path.join(__dirname, "deep");
  const run = (args, opts = {}) => spawnSync(process.execPath, args, { cwd: __dirname, encoding: "utf8", ...opts });
  const summary = (r) => (r.stdout + r.stderr).split("\n").filter((l) => /^ℹ (tests|pass|fail|skipped|todo)/.test(l)).map((l) => l.replace("ℹ ", "")).join(", ");

  console.log("=== §17 node:test features (deep/tests/features.test.mjs) ===");
  const features = run(["--test", "deep/tests/features.test.mjs"]);
  console.log((features.stdout + features.stderr).split("\n").filter((l) => /^\s*(✔|⚠|﹣)/.test(l)).map((l) => l.replace(/\s*\([\d.]+ms\)/, "")).join("\n"), "\n", summary(features), "| exit", features.status);
  const mod = run(["--test", "--experimental-test-module-mocks", "deep/tests/module-mock.test.mjs"]);
  console.log("mock.module (needs --experimental-test-module-mocks):", summary(mod));
  for (const rep of ["dot", "tap", "junit"]) {
    const r = run(["--test", `--test-reporter=${rep}`, "deep/tests/pricing.test.mjs"]);
    console.log(`reporter ${rep.padEnd(5)}:`, JSON.stringify(r.stdout.trim().split("\n").slice(0, 2).join(" ").slice(0, 110)));
  }
  console.log("sharding: --test-shard=1/2 runs", summary(run(["--test", "--test-shard=1/2", "deep/tests/pricing.test.mjs", "deep/tests/features.test.mjs"])), "| 2/2 runs", summary(run(["--test", "--test-shard=2/2", "deep/tests/pricing.test.mjs", "deep/tests/features.test.mjs"])));

  console.log("=== §18 coverage is not correctness ===");
  const cov = run(["--test", "--experimental-test-coverage", "--test-coverage-include=deep/lib/**", "deep/tests/pricing.test.mjs"]);
  console.log((cov.stdout + cov.stderr).split("\n").filter((l) => /pricing\.mjs|all files|line %/.test(l)).join("\n"));
  const threshold = run(["--test", "--experimental-test-coverage", "--test-coverage-include=deep/lib/**", "--test-coverage-lines=100", "--test-coverage-branches=100", "deep/tests/pricing.test.mjs"]);
  console.log("with --test-coverage-lines=100 --test-coverage-branches=100: exit", threshold.status, "(the thresholds pass while the delivery bug is still there)");
  const boundaries = run(["--test", "deep/tests/boundaries.test.mjs"]);
  console.log("boundary tests on the same code:", summary(boundaries), "→", (boundaries.stdout.split("\n").find((l) => /^✖ exactly/.test(l)) || "").replace(/\s*\([\d.]+ms\)/, ""));

  console.log("=== §19 mutation testing (deep/mutate.mjs) ===");
  for (const args of [["tests/pricing.test.mjs"], ["tests/pricing.test.mjs", "tests/boundaries.test.mjs"], ["--fixed", "tests/pricing.test.mjs", "tests/boundaries.test.mjs"]]) {
    console.log(" ", run([path.join(deep, "mutate.mjs"), ...args]).stdout.trim());
  }

  console.log("=== §20 property-based testing (deep/property.mjs) ===");
  for (const r of JSON.parse(run([path.join(deep, "property.mjs")]).stdout)) console.log(`  ${r.result.padEnd(16)} ${r.name}${r.counterexample !== undefined ? ` → counterexample ${r.counterexample} after ${r.afterRuns} runs` : ""}`);

  console.log("=== §21 flaky tests: order dependence ===");
  console.log("  file order:", summary(run(["--test", "deep/tests/order.test.mjs"])));
  for (const seed of [1, 7, 42]) console.log(`  --test-randomize --test-random-seed=${seed}:`, summary(run(["--test", "--test-randomize", `--test-random-seed=${seed}`, "deep/tests/order.test.mjs"])));
  console.log("  only B (--test-name-pattern=^B):", summary(run(["--test", "--test-name-pattern=^B", "deep/tests/order.test.mjs"])));

  console.log("=== §22 async context and diagnostic reports (deep/context-and-report.mjs) ===");
  const ctx = JSON.parse(run([path.join(deep, "context-and-report.mjs")]).stdout);
  console.log(ctx.asyncLocalStorage.join("\n"));
  console.log("process.report sections:", ctx["process.report sections"].join(", "));

  console.log("=== §23 benchmarking (deep/bench.mjs) ===");
  const bench = JSON.parse(run([path.join(deep, "bench.mjs")]).stdout);
  console.table(Object.fromEntries(bench.results.map(({ name, ...rest }) => [name, rest])));
  console.log("naive one-shot timings of the same includes() call (ns):", bench["naive single-call timings of includes (ns), five tries"].join(", "));
}

process.exitCode = 0;
console.log('=== done — now run: node --test "19-testing-debugging-and-tooling/*.test.js" ===');
