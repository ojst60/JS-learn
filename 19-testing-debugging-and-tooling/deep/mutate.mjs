// A minimal mutation tester (production: Stryker). It changes one operator at a time in pricing.mjs,
// runs the given test files against the mutant, and counts how many mutants the tests "kill".
// Usage: node deep/mutate.mjs tests/pricing.test.mjs [more test files]
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const fixed = process.argv.includes("--fixed");             // mutate a copy with the delivery bug fixed
const original = readFileSync(join(here, "lib", "pricing.mjs"), "utf8");
const source = fixed ? original.replace("subtotalCents > 5000", "subtotalCents >= 5000") : original;
const testFiles = process.argv.slice(2).filter((a) => a !== "--fixed").map((f) => join(here, f));

// Mutation testing only makes sense on a GREEN suite: check the unmutated code first.
const baseDir = mkdtempSync(join(tmpdir(), "baseline-"));
writeFileSync(join(baseDir, "pricing.mjs"), source);
const baseline = spawnSync(process.execPath, ["--test", ...testFiles], { env: { ...process.env, PRICING_PATH: pathToFileURL(join(baseDir, "pricing.mjs")).href }, encoding: "utf8" });
rmSync(baseDir, { recursive: true, force: true });
if (baseline.status !== 0) { console.log(JSON.stringify({ tests: testFiles.map((f) => f.slice(here.length)), fixed, baseline: "RED: the tests fail on the unmutated code; fix the code first" })); process.exit(0); }
const MUTATIONS = [[/ > /g, " >= "], [/ >= /g, " > "], [/ < /g, " <= "], [/ \* /g, " / "], [/ - /g, " + "], [/ \+ /g, " - "], [/\|\| /g, "&& "], [/Math\.round/g, "Math.floor"], [/ 399/g, " 0"]];

const code = source.split("\n");
const mutants = [];
code.forEach((line, i) => {
  if (line.trim().startsWith("//") || line.includes("throw new RangeError")) return;
  for (const [pattern, replacement] of MUTATIONS) {
    for (const m of line.matchAll(pattern)) {
      const mutated = line.slice(0, m.index) + replacement + line.slice(m.index + m[0].length);
      mutants.push({ line: i + 1, change: `${m[0].trim()} → ${replacement.trim()}`, text: code.map((l, j) => (j === i ? mutated : l)).join("\n") });
    }
  }
});

const dir = mkdtempSync(join(tmpdir(), "mutants-"));
const survivors = [];
let killed = 0;
try {
  mutants.forEach((mutant, n) => {
    const file = join(dir, `mutant-${n}.mjs`);
    writeFileSync(file, mutant.text);
    const r = spawnSync(process.execPath, ["--test", ...testFiles], { env: { ...process.env, PRICING_PATH: pathToFileURL(file).href }, encoding: "utf8" });
    if (r.status !== 0) killed++; else survivors.push(`line ${mutant.line}: ${mutant.change}`);
  });
} finally { rmSync(dir, { recursive: true, force: true }); }
console.log(JSON.stringify({ tests: testFiles.map((f) => f.slice(here.length)), fixed, baseline: "green", mutants: mutants.length, killed, survived: survivors.length, score: `${Math.round((killed / mutants.length) * 100)}%`, survivors }));
