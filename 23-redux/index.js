// =====================================================================
// 23. REDUX — runner
// Run:  node 23-redux/index.js
// 1) build with esbuild  2) store checks (no React)  3) React + Redux checks in jsdom  4) tsc
// 5–12) the expert labs in deep/ (README §16–§25), including RTK 2 side by side via the "rtk2" alias
// Then: npm run serve → open the demo (install the Redux DevTools extension to watch actions).
// =====================================================================
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
if (!existsSync(join(here, "node_modules", "redux"))) {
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

if (run("1. Build with esbuild", ["build.js"])) {
  run("2. Store checks: reducers, middleware, thunks, reselect, redux-actions, RTK", ["store-check.js"]);
  run("3. React + Redux behaviour checks in jsdom", ["behaviour-check.js"]);
  const tsc = join(here, "node_modules", "typescript", "bin", "tsc");
  if (existsSync(tsc)) run("4. Type-check src/rtk/typed.ts", [tsc, "--noEmit", "-p", "."]);
  // Expert layer (README §16–§25)
  run("5. Store internals, middleware, enhancers, replaceReducer, SSR leak (§16, §17, §23)", ["deep/core-internals.mjs"]);
  run("6. Immer in depth (§18)", ["deep/immer.mjs"]);
  run("7. reselect in depth (§19)", ["deep/selectors.mjs"]);
  run("8. react-redux in depth: selector runs, zombie children, batching (§20)", ["deep/react-redux.mjs"]);
  run("9. Async: createAsyncThunk, races, listener middleware, autoBatch (§21)", ["deep/async.mjs"]);
  run("10. RTK Query without React (§22)", ["deep/rtk-query.mjs"]);
  if (existsSync(tsc)) run("11. Type tests: deep/types.ts (§24)", [tsc, "--noEmit", "-p", "deep"]);
  if (existsSync(join(here, "node_modules", "rtk2"))) run("12. RTK 2 / Redux 5 / reselect 5 / Immer 11 side by side (§25)", ["deep/rtk2.mjs"]);
}
console.log(`\nBrowser demo:  cd ${here} && npm run serve`);
