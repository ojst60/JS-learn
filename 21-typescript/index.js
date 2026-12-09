// =====================================================================
// 21. TYPESCRIPT — runner
// Run:  node 21-typescript/index.js
// 1) runs index.ts directly with Node's built-in type stripping
// 2) type-checks the folder with tsc        (needs: npm install, once, inside this folder)
// 3) type-checks errors.ts and shows the 16 deliberate errors
// 4) runs enum-demo.ts with --experimental-transform-types
// =====================================================================

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const tsc = join(here, "node_modules", "typescript", "bin", "tsc");

function run(label, args, { expectFail = false, maxLines = 400 } = {}) {
  console.log(`\n${"#".repeat(70)}\n# ${label}\n# ${["node", ...args].join(" ")}\n${"#".repeat(70)}`);
  const res = spawnSync(process.execPath, args, { cwd: here, encoding: "utf8" });
  const out = (res.stdout + res.stderr).trim().split("\n");
  console.log(out.slice(0, maxLines).join("\n"));
  if (out.length > maxLines) console.log(`… (${out.length - maxLines} more lines)`);
  const failed = res.status !== 0;
  const ok = expectFail ? failed : !failed;
  console.log(`\n→ exit ${res.status} ${ok ? "(as expected)" : "(UNEXPECTED)"}`);
  if (!ok) process.exitCode = 1;
  return res;
}

run("1. Run index.ts with Node's type stripping (no install needed)", ["index.ts"]);

if (!existsSync(tsc)) {
  console.log(`\nTypeScript is not installed here yet. Run:\n\n    cd ${here}\n    npm install\n\nthen run this file again to see type-checking (steps 2–3).`);
} else {
  run("2. Type-check index.ts, exercises.ts, lib/ (should pass with no output)", [tsc, "--noEmit", "-p", "."]);
  const r = run("3. Type-check errors.ts (16 deliberate errors; each matches a comment in the file)",
    [tsc, "--noEmit", "--strict", "--target", "es2022", "--module", "nodenext", "--skipLibCheck", "errors.ts"],
    { expectFail: true });
  const errorCount = (r.stdout.match(/error TS\d+/g) ?? []).length;
  console.log(`→ ${errorCount} errors reported`);
}

run("4. Run enum-demo.ts (enums, namespaces, parameter properties need the transform flag)",
  ["--experimental-transform-types", "enum-demo.ts"]);

run("5. Prove that errors.ts RUNS anyway (types are erased; tsc is the only thing that catches them)",
  ["errors.ts"], { expectFail: true, maxLines: 6 });
console.log("   (it crashes at runtime on error #4, reading .length of undefined; errors #1–#3 ran without complaint)");

// =====================================================================
// DEEP DIVE (expert level). README §18–§26.
// =====================================================================
if (existsSync(tsc)) {
  const strictArgs = [tsc, "--noEmit", "--strict", "--target", "es2022", "--module", "nodenext", "--skipLibCheck", "--types", "node"];
  const quiet = (args) => spawnSync(process.execPath, args, { cwd: here, encoding: "utf8" });
  const heading = (t) => console.log(`\n${"=".repeat(70)}\n${t}\n${"=".repeat(70)}`);

  heading("§18/§21 type-level tests (deep/type-tests.ts): every Expect<Equal<…>> must type-check");
  const tt = quiet([...strictArgs, "deep/type-tests.ts"]);
  const assertions = (await import("node:fs")).readFileSync(join(here, "deep/type-tests.ts"), "utf8").match(/Expect<Equal</g).length;
  console.log(`tsc exit ${tt.status} → ${tt.status === 0 ? `all ${assertions} compile-time assertions hold` : tt.stdout}`);
  if (tt.status !== 0) process.exitCode = 1;

  heading("§20/§24 deliberate errors (deep/type-errors.ts, with --exactOptionalPropertyTypes)");
  const te = quiet([...strictArgs, "--exactOptionalPropertyTypes", "deep/type-errors.ts"]);
  const reported = [...te.stdout.matchAll(/type-errors\.ts\((\d+),\d+\): error (TS\d+): ([^\n]{0,95})/g)].map((m) => ({ line: +m[1], code: m[2], message: m[3] }));
  const expected = (await import("node:fs")).readFileSync(join(here, "deep/type-errors.ts"), "utf8").split("\n").map((l, i) => [i + 1, l.match(/EXPECT (TS\d+)/)?.[1]]).filter(([, c]) => c);
  for (const [line, code] of expected) {
    const hit = reported.find((r) => r.line === line && r.code === code);
    console.log(`${hit ? "✔" : "✘"} line ${String(line).padStart(2)} ${code} ${hit ? hit.message : "NOT REPORTED"}`);
    if (!hit) process.exitCode = 1;
  }

  heading("§19 unsoundness (deep/unsound.ts): tsc accepts it…");
  const us = quiet([...strictArgs, "deep/unsound.ts"]);
  console.log(`tsc exit ${us.status} (no errors)`);
  console.log("…and running it shows what really happens:");
  console.log(quiet(["deep/unsound.ts"]).stdout.trim());

  heading("§22 declaration merging and augmentation (deep/augment.ts)");
  console.log(`tsc exit ${quiet([...strictArgs, "deep/augment.ts"]).status} (Window.dataLayer, IncomingMessage.requestId, merged interfaces, function + namespace)`);

  heading("§25 erasable syntax (deep/erasable.ts with --erasableSyntaxOnly)");
  console.log([...quiet([...strictArgs, "--erasableSyntaxOnly", "deep/erasable.ts"]).stdout.matchAll(/erasable\.ts\((\d+),\d+\): error (TS\d+): ([^\n]+)/g)].map((m) => `line ${m[1]} ${m[2]}: ${m[3]}`).join("\n"));
  console.log("running it with plain type stripping:", (quiet(["deep/erasable.ts"]).stderr.split("\n").find((l) => /ERR_|SyntaxError|Error/.test(l)) ?? "ran").trim().slice(0, 140));

  heading("§23 checker performance (tsc --extendedDiagnostics -p .)");
  const diag = quiet([tsc, "--noEmit", "-p", ".", "--extendedDiagnostics"]).stdout.split("\n").filter((l) => /^(Files|Lines of TypeScript|Lines of Library|Identifiers|Symbols|Types|Instantiations|Memory used|Check time|Total time):/.test(l));
  console.log(diag.join("\n"));
  const { mkdtempSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const buildDir = mkdtempSync(join(tmpdir(), "tsbuild-"));
  const timeBuild = () => { const t0 = performance.now(); quiet([tsc, "-p", ".", "--incremental", "--tsBuildInfoFile", join(buildDir, "info.tsbuildinfo"), "--noEmit"]); return Math.round(performance.now() - t0); };
  const cold = timeBuild(), warm = timeBuild();
  rmSync(buildDir, { recursive: true, force: true });
  console.log(`incremental: first build ${cold} ms, second build with .tsbuildinfo ${warm} ms`);
}
