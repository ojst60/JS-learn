// =====================================================================
// 22. REACT — runner
// Run:  node 22-react/index.js
// 1) bundles src/ with esbuild (browser build + Node build)
// 2) server-side render checks       (ssr-check.js)
// 3) jsdom behaviour checks           (behaviour-check.js)
// 4) type-checks the .tsx components  (tsc)
// Then: npm run serve  → open the demo in a browser.
// =====================================================================
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

if (!existsSync(join(here, "node_modules", "react"))) {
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
  return res.status === 0;
}

const built = run("1. Build with esbuild", ["build.js"]);
if (built) {
  run("2. Server-side render checks", ["ssr-check.js"]);
  run("3. Behaviour checks in jsdom (click, type, effects, portals, router)", ["behaviour-check.js"]);
  const tsc = join(here, "node_modules", "typescript", "bin", "tsc");
  if (existsSync(tsc)) run("4. Type-check src/typed/*.tsx", [tsc, "--noEmit", "-p", "."]);
  run("5. Expert lab (README §25–§33): StrictMode, batching, effect order, identity, memo, transitions, streaming SSR, hydration", ["deep/run-lab.mjs"]);
}
console.log(`\nBrowser demo:  cd ${here} && npm run serve   (then open the printed URL)`);
