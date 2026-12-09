// =====================================================================
// 30. LEGACY: KNOCKOUT + REQUIREJS/AMD — runner
// Run:  node 30-legacy-knockout-requirejs-amd/index.js
// 1) Knockout in jsdom: observables, computeds, bindings, components, custom bindings, mapping, React bridge
// 2) RequireJS: AMD modules, loader plugins, the legacy-style app end to end, mocking, the r.js optimizer
// 3–7) Expert labs in deep/ (README §12–§19): dependency tracking internals, arrays and memory, binding errors and
//      version differences, RequireJS failure modes, migration and a typical legacy Preact binding.
//      Labs 4–6 also use Chromium from topic 25 when it is installed (they skip that part otherwise).
// =====================================================================
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
if (!existsSync(join(here, "node_modules", "knockout"))) {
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
run("1. Knockout: observables → bindings → components → custom bindings → mapping → React bridge", ["check.js"]);
run("2. RequireJS/AMD: modules, plugins, the app end to end, mocking, optimizer", ["amd-demo.js"]);
run("3. Expert: dependency tracking internals (README §12)", ["deep/tracking.mjs"]);
run("4. Expert: observableArray diffs, foreach in jsdom vs Chromium, deferred updates, subscription leaks (README §13–§14)", ["deep/arrays-memory.mjs"]);
run("5. Expert: binding errors, descendant bindings, the html binding as an XSS sink, version differences (README §15–§16)", ["deep/bindings-versions.mjs"]);
run("6. Expert: RequireJS cycles, anonymous define, error recovery, shims, Squire mocks (README §17)", ["deep/amd-deep.mjs"]);
run("7. Expert: leaving AMD, sharing state with React, a typical legacy Preact binding (README §18–§19)", ["deep/migration.mjs"]);
