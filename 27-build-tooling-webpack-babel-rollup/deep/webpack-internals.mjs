// README §14: what webpack builds before it writes files — the module graph, the chunk graph, scope hoisting,
// side-effect skipping and the runtime — read from the Stats object of a production build of src/.
// Run: node deep/webpack-internals.mjs   (from 27-build-tooling-webpack-babel-rollup; KEEP=1 keeps deep/.work/)
import { join } from "node:path";
import { build, cleanup, kb, listFiles, read, require, table, topic, workDir } from "./lib/wp.mjs";

const { default: makeConfig } = await import(join(topic, "webpack.config.js"));
const work = workDir("internals");
const config = (extra = {}) => {
  const c = makeConfig({ buildId: "X" }, { mode: "production" });
  c.context = topic;                                   // the config's relative paths are relative to the topic folder
  c.output.path = join(work, extra.out ?? "dist");
  c.devtool = false;
  delete extra.out;
  return { ...c, ...extra };
};

const stats = await build(config());
if (stats.hasErrors()) throw new Error(stats.toString("errors-only"));
const j = stats.toJson({ all: false, modules: true, nestedModules: true, reasons: true, chunks: true, chunkRelations: true, ids: true,
  optimizationBailout: true, entrypoints: true, assets: true, runtimeModules: true, usedExports: true, providedExports: true, orphanModules: true });
const pkgOf = name => name.match(/node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)/)?.[1] ?? "(your src)";
const short = name => name.replace(/^\.\/node_modules\//, "~/");

console.log("--- §14.1 the module graph ---");
const all = j.modules.flatMap(m => (m.modules ? [m, ...m.modules] : [m])).filter(m => m.type === "module" && !m.name.includes(" + "));
const byType = {};
for (const m of j.modules) byType[m.moduleType] = (byType[m.moduleType] ?? 0) + 1;
console.log(`top-level modules in stats: ${j.modules.length}; by moduleType: ${JSON.stringify(byType)}`);
const byPkg = {};
for (const m of all) if (m.moduleType !== "runtime") { const p = pkgOf(m.name); byPkg[p] ??= { n: 0, bytes: 0 }; byPkg[p].n++; byPkg[p].bytes += m.size; }
table([["package", "modules", "source bytes"], ...Object.entries(byPkg).sort((a, b) => b[1].bytes - a[1].bytes).map(([p, v]) => [p, v.n, v.bytes])]);
console.log("\nwho pulled each polyfill in (stats reasons → the importing module):");
for (const m of all.filter(m => /core-js[\\/]modules[\\/]/.test(m.name))) {
  // A concatenated wrapper ("./src/index.jsx + 3 modules") repeats the reasons of the modules inside it, at the same location.
  // Keep a wrapper reason (credited to its root module) only when no inner module reports an import at that location.
  const reasons = (m.reasons ?? []).filter(r => r.moduleName && !r.moduleName.includes("core-js"));
  const wrapper = / \+ \d+ modules$/;
  const from = [...new Set(reasons
    .filter(r => !wrapper.test(r.moduleName) || !reasons.some(o => !wrapper.test(o.moduleName) && o.loc === r.loc))
    .map(r => `${r.moduleName.replace(wrapper, "")} (${r.type})`))];
  console.log(`  ${short(m.name).padEnd(44)} ← ${from.join(", ")}`);
}

console.log("\n--- §14.2 the chunk graph ---");
const chunkName = id => j.chunks.find(c => c.id === id)?.names[0] ?? id;
const inChunk = {};
for (const m of j.modules) for (const c of m.chunks) { inChunk[c] ??= { n: 0, bytes: 0 }; inChunk[c].n += m.modules?.length ?? 1; inChunk[c].bytes += m.size; }
table([["chunk", "id", "kind", "modules", "source bytes", "files"],
  ...j.chunks.map(c => [c.names.join(","), c.id, c.entry ? "entry (runtime)" : c.initial ? "initial" : "async", inChunk[c.id]?.n ?? 0, c.size, c.files.join(" ")])]);
console.log(`entrypoint "app" loads, in order: ${j.entrypoints.app.chunks.map(chunkName).join(" → ")} (${j.entrypoints.app.assets.map(a => a.name).join(", ")})`);
const chart = j.chunks.find(c => c.names.includes("chart"));
console.log(`async chunk "chart": parents ${chart.parents.map(chunkName).join(", ")} — it can rely on modules those chunks already loaded`);

console.log("\n--- §14.3 scope hoisting (ModuleConcatenationPlugin) and its bailouts ---");
const entry = j.modules.find(m => m.name.startsWith("./src/index.jsx"));
console.log(`"${entry.name}": ${entry.modules.map(m => m.name).join(", ")} became ONE function scope`);
const reasonsSeen = new Map();
for (const m of j.modules) for (const b of m.optimizationBailout ?? []) {
  const kind = b.replace(/\.\/[^ :]+/g, "<module>").replace(/at \d+:\d+(-\d+(:\d+)?)?/g, "at <loc>").replace(/\(expected in chunk\(s\) .*\)$/, "(…)");
  if (!reasonsSeen.has(kind)) reasonsSeen.set(kind, `${short(m.name)}: ${b.replace(/\.\/node_modules\//g, "~/")}`);
}
for (const example of [...reasonsSeen.values()].slice(0, 8)) console.log(`  ${example.slice(0, 230)}`);

console.log("\n--- §14.4 side-effect-free modules skipped entirely ---");
for (const m of all.filter(m => m.chunks.length === 0 && m.moduleType !== "runtime" && !entry.modules.some(e => e.name === m.name)))
  console.log(`  ${m.name} is in no chunk: ${(m.optimizationBailout ?? []).join("; ") || "(no bailout recorded)"}`);
console.log(`  usedExports of ./src/lib/format.js: ${JSON.stringify(all.find(m => m.name === "./src/lib/format.js")?.usedExports)} of provided ${JSON.stringify(all.find(m => m.name === "./src/lib/format.js")?.providedExports)}`);

console.log("\n--- §14.5 the runtime ---");
const runtimeChunk = j.chunks.find(c => c.names.includes("runtime"));
const rtModules = j.modules.filter(m => m.moduleType === "runtime" && m.chunks.includes(runtimeChunk.id));
console.log(`${rtModules.length} runtime modules in the runtime chunk (${rtModules.reduce((s, m) => s + m.size, 0)} bytes before minification):`);
console.log("  " + rtModules.sort((a, b) => b.size - a.size).map(m => `${m.name.replace("webpack/runtime/", "")} ${m.size}`).join(" · "));
const files = listFiles(join(work, "dist"));
const runtimeFile = files.find(f => f.file.startsWith("runtime.")).file;
const runtimeCode = read(work, "dist", runtimeFile);
console.log(`chunk filename map inside ${runtimeFile}: ${runtimeCode.match(/\w\.u=\w=>[^,]+/)?.[0]}`);
const chartFile = files.find(f => f.file.startsWith("chunks/chart.")).file;
console.log(`${chartFile} starts with: ${read(work, "dist", chartFile).slice(0, 118)}…`);
console.log(`output.uniqueName (from package.json "name") → chunk loading global: self["webpackChunk${stats.compilation.outputOptions.uniqueName.replace(/[^a-zA-Z0-9$]/g, "_")}"]`);
console.log(`target: ${JSON.stringify(stats.compilation.options.target)} → output.environment: ${JSON.stringify(Object.fromEntries(Object.entries(stats.compilation.outputOptions.environment).filter(([k]) => ["arrowFunction", "const", "destructuring", "optionalChaining", "module", "dynamicImport"].includes(k))))}`);

const es5 = await build(config({ out: "dist-es5", target: ["web", "es5"] }));
const es5Runtime = listFiles(join(work, "dist-es5")).find(f => f.file.startsWith("runtime."));
const es5Code = read(work, "dist-es5", es5Runtime.file);
console.log(`same build with target ["web","es5"]: runtime ${es5Runtime.bytes} bytes (was ${files.find(f => f.file === runtimeFile).bytes}); arrow functions in runtime: ${es5Code.includes("=>")} (was ${runtimeCode.includes("=>")}); errors: ${es5.hasErrors()}`);

console.log("\n--- §14.6 what is inside vendors (minified bytes per package, from the bundle analyzer's parser) ---");
const { getViewerData } = require("webpack-bundle-analyzer/lib/analyzer");
const full = stats.toJson();
const viewer = getViewerData(full, join(work, "dist"), { logger: { info() {}, warn() {}, error() {}, debug() {} } });
const vendors = viewer.find(c => c.label.startsWith("vendors."));
const perPkg = {};
const walk = (node, path = []) => {
  if (node.groups) for (const g of node.groups) walk(g, [...path, node.label]);
  else if (node.parsedSize !== undefined && node.path) {
    const p = pkgOf(node.path.replace(/^\.\//, "./")) ;
    perPkg[p] ??= { parsed: 0, gzip: 0 }; perPkg[p].parsed += node.parsedSize; perPkg[p].gzip += node.gzipSize ?? 0;
  }
};
walk(vendors);
table([["package", "minified bytes", "gzip (per module, summed)"], ...Object.entries(perPkg).sort((a, b) => b[1].parsed - a[1].parsed).map(([p, v]) => [p, v.parsed, v.gzip])]);
console.log(`vendors file: ${vendors.label} ${kb(vendors.parsedSize)} minified (${kb(vendors.gzipSize)} gzip)`);

cleanup(work);
