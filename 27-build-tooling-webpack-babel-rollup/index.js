// =====================================================================
// 27. BUILD TOOLING — runner
// Run:  node 27-build-tooling-webpack-babel-rollup/index.js
// 1) Babel: show what one file compiles to for the browserslist targets vs modern Node
// 2) Webpack development and production builds; prove content hashes change with content
// 3) Rollup library build (ESM + CJS); prove tree-shaking in a consumer
// 4) esbuild build of the same app, for speed and size comparison
// 5) the expert labs in deep/ (README §14–§24); SKIP_BENCH=1 skips the bundler comparison
// =====================================================================
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
if (!existsSync(join(here, "node_modules", "webpack"))) {
  console.log(`Dependencies are not installed yet. Run:\n\n    cd ${here}\n    npm install\n\nthen run this file again.`);
  process.exit(1);
}
const require = createRequire(import.meta.url);
const banner = t => console.log(`\n${"#".repeat(70)}\n# ${t}\n${"#".repeat(70)}`);
const listDir = dir => {
  for (const f of readdirSync(join(here, dir), { recursive: true }).filter(f => !f.endsWith(".map") && statSync(join(here, dir, f)).isFile()).sort()) {
    console.log(`  ${dir}/${String(f).padEnd(40)} ${(statSync(join(here, dir, f)).size / 1024).toFixed(1).padStart(8)} KB`);
  }
};
function run(label, args, env = {}) {
  console.log(`\n$ node ${args.join(" ")}`);
  const start = performance.now();
  const res = spawnSync(process.execPath, args, { cwd: here, encoding: "utf8", env: { ...process.env, ...env } });
  process.stdout.write(res.stdout);
  process.stderr.write(res.stderr);
  console.log(`→ ${label}: exit ${res.status} in ${((performance.now() - start) / 1000).toFixed(1)}s ${res.status === 0 ? "(ok)" : "(FAILED)"}`);
  if (res.status !== 0) process.exitCode = 1;
  return res.status === 0;
}

// ---------------------------------------------------------------------
banner("1. Babel: the same source, two targets");
const babel = require("@babel/core");
const source = readFileSync(join(here, "src/legacy.js"), "utf8");
const compile = opts => babel.transformSync(source, { filename: "legacy.js", cwd: here, ...opts });
const polyfillsOf = code => [...code.matchAll(/import "core-js\/modules\/([^"]+)"/g)].map(m => m[1]);
const report = (label, out) => {
  const polyfills = polyfillsOf(out.code);
  const body = out.code.replace(/^\s*\/\/.*$/gm, "");          // Babel keeps comments; legacy.js's header mentions "?." so look at code only
  console.log(`\n${label}: ${out.code.length} chars`);
  console.log(`  core-js polyfills injected: ${polyfills.length ? polyfills.join(", ") : "none"}`);
  console.log(`  #count private field rewritten: ${!body.includes("#count")} · ?. rewritten: ${!body.includes("?.")} · ESM kept: ${body.includes("export ")}`);
};

const current = compile({ envName: "production" });                                 // targets from "browserslist" in package.json
const legacy = compile({ envName: "production", targets: { chrome: "60", safari: "11" } });   // top-level `targets` overrides browserslist
const forNode = compile({ envName: "test" });                                       // babel.config.cjs: node "current", CommonJS

report("browserslist (> 0.5%, last 2 versions, not dead) — the targets in package.json", current);
{
  const browserslist = require("browserslist");                       // both are dependencies of @babel/preset-env
  const compat = require("core-js-compat");
  const targets = browserslist(undefined, { path: here });
  console.log(`  resolved targets (${targets.length}): ${targets.join(", ")}`);
  const { targets: need } = compat({ targets, modules: polyfillsOf(current.code).map(p => p.replace(/\.js$/, "")) });
  for (const [mod, browsers] of Object.entries(need)) console.log(`  ${mod} is needed by: ${Object.entries(browsers).map(([b, v]) => `${b} ${v}`).join(", ")}`);
  console.log("  → no SYNTAX transforms: every target BABEL KNOWS has ?., ?? and class fields (it has no data for kaios, and_uc, and_qq and");
  console.log("    drops them silently, although KaiOS 2.5 lacks ?.: README §15.1). Polyfills are decided per API from core-js-compat's data");
  console.log("    (stricter than caniuse: structuredClone counts as unsupported where implementations have spec bugs) and by NAME:");
  console.log("    `.map(` on Object.entries(...) pulls in es.iterator.map because core-js cannot know the receiver is an array.");
}
report("legacy targets (chrome 60, safari 11)", legacy);
report('test env (node "current")', forNode);
console.log(`  modules converted to CommonJS for Jest: ${forNode.code.includes("exports.")}`);
console.log("\nlegacy output, first lines (polyfill imports, then rewritten syntax):");
console.log(legacy.code.split("\n").slice(0, 14).map(l => "  " + l).join("\n"));

// ---------------------------------------------------------------------
banner("2. Webpack: development vs production, hashing, splitting");
const webpackCli = join(here, "node_modules", "webpack", "bin", "webpack.js");
rmSync(join(here, "dist"), { recursive: true, force: true });
if (run("development build", [webpackCli, "--mode", "development"])) listDir("dist/development");
if (run("production build (build id A)", [webpackCli, "--mode", "production", "--env", "buildId=A", "--env", "analyze"])) {
  listDir("dist/production");
  const prodA = readdirSync(join(here, "dist/production")).filter(f => f.endsWith(".js"));
  const appA = prodA.find(f => f.startsWith("app."));
  const appCode = readFileSync(join(here, "dist/production", appA), "utf8");
  console.log(`\n  DefinePlugin: __BUILD_ID__ replaced → bundle contains "A": ${appCode.includes('"A"')}`);
  console.log(`  Dead branch removed: FEATURE_BANNER="off" → "Feature banner is ON" text present? ${appCode.includes("Feature banner is ON")}`);
  console.log(`  Tree-shaking: formatBytes (never imported) present in the app bundle? ${appCode.includes('"MB"')}   (its units array would survive minification)`);
  console.log(`  Chart chunk emitted separately? ${prodA.some(f => f.includes("chart")) || readdirSync(join(here, "dist/production/chunks")).some(f => f.includes("chart"))}`);
  console.log(`  HtmlWebpackPlugin wrote index.html referencing hashed files? ${/app\.[0-9a-f]{8}\.js/.test(readFileSync(join(here, "dist/production/index.html"), "utf8"))}`);
  console.log(`  Bundle analyzer report: dist/production/report.html`);

  // Same source, different DefinePlugin value → the app chunk's hash changes, vendors' does not
  run("production build (build id B)", [webpackCli, "--mode", "production", "--env", "buildId=B"]);
  const prodB = readdirSync(join(here, "dist/production")).filter(f => f.endsWith(".js"));
  const appB = prodB.find(f => f.startsWith("app."));
  const vendorsA = prodA.find(f => f.startsWith("vendors.")), vendorsB = prodB.find(f => f.startsWith("vendors."));
  console.log(`\n  app chunk:     ${appA}  →  ${appB}   changed: ${appA !== appB}`);
  console.log(`  vendors chunk: ${vendorsA}  →  ${vendorsB}   changed: ${vendorsA !== vendorsB}   (stable → browsers keep it cached)`);
}

// ---------------------------------------------------------------------
banner("3. Rollup: a dual-format library, and tree-shaking in a consumer");
rmSync(join(here, "dist-lib"), { recursive: true, force: true });
if (run("rollup -c", [join(here, "node_modules", "rollup", "dist", "bin", "rollup"), "-c", "rollup.config.mjs"])) {
  listDir("dist-lib");
  const esm = readFileSync(join(here, "dist-lib/index.mjs"), "utf8");
  console.log(`  flat ESM output: ${esm.includes("export {")} · CJS output uses exports.: ${readFileSync(join(here, "dist-lib/index.cjs"), "utf8").includes("exports.")}`);
  // A consumer that imports ONE function; bundle it and see what survived
  const consumer = join(here, "dist-lib", "consumer.mjs");
  writeFileSync(consumer, 'import { formatPercent } from "./index.mjs";\nconsole.log(formatPercent(0.256, 1));\n');
  const esbuild = require("esbuild");
  const out = esbuild.buildSync({ entryPoints: [consumer], bundle: true, write: false, format: "esm", minify: false });
  const bundled = out.outputFiles[0].text;
  console.log(`  consumer bundle keeps formatPercent: ${bundled.includes("formatPercent")} · drops formatPrice: ${!bundled.includes("Intl.NumberFormat")} · drops formatBytes: ${!bundled.includes("formatBytes")}`);
  console.log(`  (tree-shaking works because the library is ESM with no side effects; a CJS build could not be shaken)`);
  console.log(`  run the CJS build in Node: ${require(join(here, "dist-lib/index.cjs")).formatPrice(1999)}`);
}

// ---------------------------------------------------------------------
banner("4. esbuild: the same app");
run("esbuild", ["esbuild.js"]);

// ---------------------------------------------------------------------
banner("5. Expert labs (README §14–§24)");
run("§14 webpack internals: module graph, chunk graph, scope hoisting, runtime", ["deep/webpack-internals.mjs"]);
run("§15–§16 targets per tool, polyfill strategies, Babel's pipeline, a custom plugin, assumptions", ["deep/babel-deep.mjs"]);
run("§17–§18 which hashes change after an edit, module ids, tree shaking and sideEffects", ["deep/caching-shaking.mjs"]);
run("§19 how bundlers pick files from \"exports\", the dual-package hazard in a bundle", ["deep/packaging.mjs"]);
run("§20 source map variants and the persistent cache", ["deep/sourcemaps-cache.mjs"]);
run("§21 webpack 4 on Node 24 (OpenSSL 3), Node polyfills, what webpack 5 changed", ["deep/webpack4.mjs"]);
if (process.env.SKIP_BENCH) console.log("\n(§22 bundler comparison skipped: SKIP_BENCH is set)");
else run("§22 the same app with webpack+Babel, webpack+SWC, Rspack, esbuild, Vite 8", ["deep/bundlers.mjs"]);
run("§23 a custom loader and plugin, and the hook order", ["deep/extend.mjs"]);
run("§24 Babel 8 next to Babel 7 (npm workspace deep/babel8)", ["deep/babel8.mjs"]);

console.log(`\nServe a build:  cd ${here} && node serve.js dist/production    (or dist/development, dist/esbuild)`);
