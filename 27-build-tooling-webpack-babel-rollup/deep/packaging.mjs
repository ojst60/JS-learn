// README §19: how bundlers pick a file from a package's "exports" map, why the ORDER of conditions matters, and the
// dual-package hazard inside a bundle. (Topic 14 §4.4 covers the same hazard in plain Node.)
// Run: node deep/packaging.mjs   (from the topic folder; KEEP=1 keeps deep/.work/)
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { build, cleanup, read, require, table, workDir, writeTree } from "./lib/wp.mjs";

const esbuild = require("esbuild");
const out = (...a) => console.log(...a);
const work = workDir("packaging");

// Every file reports which one it is and keeps module-level state, so duplicates are visible.
const file = (name, cjs) => (cjs
  ? `let count = 0;\nexports.which = ${JSON.stringify(name)};\nexports.increment = () => ++count;\n`
  : `let count = 0;\nexport const which = ${JSON.stringify(name)};\nexport const increment = () => ++count;\n`);
const pkg = (name, exportsMap) => ({
  [`node_modules/${name}/package.json`]: JSON.stringify({ name, version: "1.0.0", main: "./main.cjs", module: "./module-field.mjs", exports: { ".": exportsMap } }, null, 1),
  [`node_modules/${name}/browser.mjs`]: file(`${name}/browser.mjs`),
  [`node_modules/${name}/esm.mjs`]: file(`${name}/esm.mjs`),
  [`node_modules/${name}/cjs.cjs`]: file(`${name}/cjs.cjs`, true),
  [`node_modules/${name}/main.cjs`]: file(`${name}/main.cjs (the "main" field)`, true),
  [`node_modules/${name}/module-field.mjs`]: file(`${name}/module-field.mjs (the "module" field)`),
});
writeTree(work, {
  ...pkg("browser-first", { browser: "./browser.mjs", import: "./esm.mjs", require: "./cjs.cjs", default: "./esm.mjs" }),
  ...pkg("import-first", { import: "./esm.mjs", require: "./cjs.cjs", browser: "./browser.mjs", default: "./esm.mjs" }),
  "src/import.mjs": 'import { which } from "browser-first";\nconsole.log(which);\n',
  // A .js file in a "type": "module" package (this topic's package.json): webpack parses it as strict ESM.
  "src/mixed.js": 'import { which } from "import-first";\nconst viaRequire = require("import-first");\nconsole.log(which, viaRequire.which);\n',
  // The realistic case: one part of the app uses import, an older part uses require.
  "src/uses-import.mjs": 'export { which, increment } from "import-first";\n',
  "src/uses-require.cjs": 'module.exports = require("import-first");\n',
  "src/mixed.mjs": 'import { which as viaImport, increment as incImport } from "./uses-import.mjs";\nimport viaRequire from "./uses-require.cjs";\nincImport(); incImport(); viaRequire.increment();\nconsole.log(JSON.stringify({ viaImport, viaRequire: viaRequire.which, importCounter: incImport(), requireCounter: viaRequire.increment() }));\n',
  "src/node-check.mjs": 'import { which } from "browser-first";\nimport { createRequire } from "node:module";\nconst require = createRequire(import.meta.url);\nconsole.log(JSON.stringify({ import: which, require: require("browser-first").which }));\n',
});
const nodeModules = join(work, "node_modules");

out("--- §19.1 which file each tool resolves for `import ... from \"browser-first\"` ---");
out('package.json: "main": "./main.cjs", "module": "./module-field.mjs", "exports": { ".": { "browser", "import", "require", "default" } } (in that order)');
const rows = [["tool and target", "resolved file"]];
const moduleNames = (stats) => stats.toJson({ all: false, modules: true, nestedModules: true }).modules.flatMap((m) => [m, ...(m.modules ?? [])]).map((m) => m.name ?? "");
const viaWebpack = async (target, entry = "./src/import.mjs") => {
  const stats = await build({ mode: "production", context: work, target, entry, output: { path: join(work, `dist-${target}`), filename: "main.js" }, devtool: false, resolve: { modules: [nodeModules] }, optimization: { minimize: false } });
  if (stats.hasErrors()) throw new Error(stats.toString("errors-only"));
  return moduleNames(stats).find((n) => n.includes("node_modules/browser-first/"))?.replace(/.*node_modules\//, "");
};
rows.push(['webpack 5, target "web"', await viaWebpack("web")]);
rows.push(['webpack 5, target "node"', await viaWebpack("node")]);
for (const platform of ["browser", "node"]) {
  const r = await esbuild.build({ entryPoints: [join(work, "src/import.mjs")], bundle: true, write: false, platform, format: "esm", nodePaths: [nodeModules], metafile: true, logLevel: "silent" });
  rows.push([`esbuild, platform "${platform}"`, Object.keys(r.metafile.inputs).find((k) => k.includes("browser-first/")).replace(/.*node_modules\//, "")]);
}
const nodeRun = spawnSync(process.execPath, [join(work, "src/node-check.mjs")], { encoding: "utf8", env: { ...process.env, NODE_PATH: nodeModules } });
const nodeResult = JSON.parse(nodeRun.stdout.trim().split("\n").at(-1));
rows.push(["Node 24, import", nodeResult.import], ["Node 24, require", nodeResult.require]);
table(rows);
out('→ when "exports" exists, "main" and "module" are ignored by all of them. Each tool walks the exports object IN KEY ORDER and takes the first');
out("  key that is in its active condition set: webpack's web target and esbuild's browser platform include \"browser\"; Node never does.");

out("\n--- §19.2 the dual-package hazard inside one bundle ---");
{
  const bundle = async (entry, dist) => {
    const stats = await build({ mode: "production", context: work, target: "node", entry, output: { path: join(work, dist), filename: "main.cjs" }, devtool: false, resolve: { modules: [nodeModules] }, optimization: { minimize: false } });
    if (stats.hasErrors()) throw new Error(stats.toString("errors-only"));
    return { files: [...new Set(moduleNames(stats).filter((n) => n.includes("node_modules/import-first/")).map((n) => n.replace(/.*node_modules\//, "")))], code: read(work, dist, "main.cjs") };
  };
  const strict = await bundle("./src/mixed.js", "dist-strict");
  out(`first, a trap: src/mixed.js uses import AND require, in a package with "type": "module" → webpack parses .js as strict ESM,`);
  out(`  bundles only ${strict.files.join(", ")}, and leaves the call untouched: output contains require("import-first"): ${strict.code.includes('require("import-first")')}`);
  const mixed = await bundle("./src/mixed.mjs", "dist-mixed");
  const run = spawnSync(process.execPath, [join(work, "dist-mixed/main.cjs")], { encoding: "utf8" });
  out(`an app where uses-import.mjs imports "import-first" and uses-require.cjs requires it: the bundle contains ${mixed.files.join(" AND ")}`);
  out(`running it: ${run.stdout.trim() || run.stderr.split("\n").find((l) => /Error/.test(l))}`);
  out("→ two copies of the library, two counters: the same hazard as in Node, now shipped to users (and twice the bytes).");
  out('  Cures: one build only, an ESM wrapper over the CJS build, or a "browser"/"module"-style condition listed first so both paths agree;');
  out("  find duplicates with the bundle analyzer or `npm ls <pkg>`.");
}
cleanup(work);
