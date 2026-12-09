// README §17–§18: which hashed files change when you edit the source (and why), and what tree shaking can and
// cannot remove. Builds a copy of src/ in deep/.work/ with webpack's Node API.
// Run: node deep/caching-shaking.mjs   (from the topic folder; KEEP=1 keeps deep/.work/)
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build, cleanup, listFiles, read, table, topic, workDir, writeTree, kb } from "./lib/wp.mjs";

const { default: makeConfig } = await import(join(topic, "webpack.config.js"));
const out = (...a) => console.log(...a);

// ---------------------------------------------------------------- §17 long-term caching
const work = workDir("caching");
cpSync(join(topic, "src"), join(work, "src"), { recursive: true });
const config = (dist, optimization = {}) => {
  const c = makeConfig({ buildId: "X" }, { mode: "production" });
  c.context = work;
  c.entry = { app: "./src/index.jsx" };
  c.resolve.alias = { "@components": join(work, "src/components") };
  c.resolve.modules = [join(topic, "node_modules"), "node_modules"];
  c.resolveLoader = { modules: [join(topic, "node_modules")] };
  c.output.path = join(work, dist);
  c.devtool = false;
  c.plugins = c.plugins.filter((p) => p.constructor.name !== "HtmlWebpackPlugin");
  c.optimization = { ...c.optimization, ...optimization };
  return c;
};
const names = async (dist, optimization) => {
  const stats = await build(config(dist, optimization));
  if (stats.hasErrors()) throw new Error(stats.toString("errors-only"));
  const map = {};
  Object.defineProperty(map, "reactId", { value: stats.toJson({ all: false, modules: true, ids: true }).modules.find((m) => /node_modules[\\/]react[\\/]index\.js$/.test(m.name))?.id });
  for (const { file } of listFiles(join(work, dist))) {
    if (file.endsWith(".LICENSE.txt")) continue;
    const m = file.match(/(?:chunks\/)?([a-z]+)\.([0-9a-f]{8})\.(js|css)$/);
    if (m) map[`${m[1]}.${m[3]}`] = m[2];
  }
  return map;
};
const edit = (file, fn) => { const p = join(work, "src", file); writeFileSync(p, fn(readFileSync(p, "utf8"))); };
const compare = (label, before, after) => [label, ...Object.keys(before).sort().map((k) => (before[k] === after[k] ? "·" : "CHANGED"))];

out("--- §17.1 which file names change after an edit (production, contenthash) ---");
const base = await names("base");
const rows = [["edit", ...Object.keys(base).sort()]];
edit("components/Chart.jsx", (s) => s.replace("#0b57d0", "#e3342f"));
rows.push(compare("Chart.jsx (the lazy chunk) changed", base, await names("e1")));
edit("components/Chart.jsx", (s) => s.replace("#e3342f", "#0b57d0"));
edit("styles.css", (s) => `${s}\n.extra { color: red; }\n`);
rows.push(compare("styles.css changed", base, await names("e2")));
cpSync(join(topic, "src/styles.css"), join(work, "src/styles.css"));
edit("index.jsx", (s) => s.replace("<h1>Build tooling demo</h1>", "<h1>Build tooling demo!</h1>"));
rows.push(compare("index.jsx (app code) changed", base, await names("e3")));
edit("index.jsx", (s) => s.replace("<h1>Build tooling demo!</h1>", "<h1>Build tooling demo</h1>"));
const sameAgain = await names("e4");
rows.push(compare("nothing changed (rebuild)", base, sameAgain));
table(rows);
out("→ a chunk's hash changes with its own content; the runtime's hash changes whenever any CHUNK FILE NAME changes, because it holds the id → file map.");

out("\n--- §17.2 module ids decide whether vendors survive an app change ---");
const idRows = [["optimization.moduleIds", "id of react/index.js before → after", "vendors hash after adding one CommonJS module to the app", "app hash"]];
for (const moduleIds of ["deterministic", "natural"]) {
  const before = await names(`ids-${moduleIds}-a`, { moduleIds, chunkIds: moduleIds });
  // A CommonJS file: unlike an ES module it cannot be concatenated into index.jsx, so it gets its own module id.
  writeFileSync(join(work, "src", "aaa-first.cjs"), "module.exports = { first: 'imported before everything else' };\n");
  edit("index.jsx", (s) => `import { first } from "./aaa-first.cjs";\nconsole.log(first);\n${s}`);
  const after = await names(`ids-${moduleIds}-b`, { moduleIds, chunkIds: moduleIds });
  edit("index.jsx", (s) => s.split("\n").slice(2).join("\n"));
  idRows.push([moduleIds, `${before.reactId} → ${after.reactId}`, before["vendors.js"] === after["vendors.js"] ? "unchanged" : "CHANGED", before["app.js"] === after["app.js"] ? "unchanged" : "CHANGED"]);
}
table(idRows);
out('→ "natural" numbers modules in the order they are met, so one new module renumbers React\'s modules and invalidates');
out('  the vendors file for every returning visitor. (An ES module added instead is concatenated into index.jsx and gets no id of its own, so nothing shifts.)');
out('  "deterministic" (webpack 5\'s production default) derives short numeric ids from module paths, so ids survive unrelated changes.');

out("\n--- §17.3 without a runtime chunk ---");
{
  const a = await names("rt-a", { runtimeChunk: false });
  edit("components/Chart.jsx", (s) => s.replace("#0b57d0", "#e3342f"));
  const b = await names("rt-b", { runtimeChunk: false });
  edit("components/Chart.jsx", (s) => s.replace("#e3342f", "#0b57d0"));
  out(`runtimeChunk: false, Chart.jsx edited → app.js ${a["app.js"] === b["app.js"] ? "unchanged" : "CHANGED"} (the runtime and its chunk map now live inside the app chunk), vendors.js ${a["vendors.js"] === b["vendors.js"] ? "unchanged" : "CHANGED"}`);
}
cleanup(work);

// ---------------------------------------------------------------- §18 tree shaking and sideEffects
out("\n--- §18 tree shaking: what survives in a consumer that imports ONE function ---");
const shake = workDir("shaking");
const lib = {
  "price.js": 'export function formatPrice(minor) { return "$" + (minor / 100).toFixed(2); }\n',
  "analytics.js": 'globalThis.analyticsReady = true;\nconsole.log("ANALYTICS_INIT_MARKER");\nexport function track(e) { return e; }\n',
  "heavy.js": `export const SIZE_TABLE = ${JSON.stringify(Array.from({ length: 400 }, (_, i) => `HEAVY_MARKER_${i}`))};\n`,
  "registry.js": 'function createRegistry(tag) { return new Map([[tag, 1]]); }\nexport const registry = createRegistry("REGISTRY_PLAIN_CALL");\nexport const pureRegistry = /*#__PURE__*/ createRegistry("REGISTRY_PURE_CALL");\n',
  "index.js": 'export { formatPrice } from "./price.js";\nexport { track } from "./analytics.js";\nexport { SIZE_TABLE } from "./heavy.js";\nexport { registry, pureRegistry } from "./registry.js";\n',
};
const cjsLib = {
  "index.js": 'exports.formatPrice = (minor) => "$" + (minor / 100).toFixed(2);\nexports.SIZE_TABLE = ' + JSON.stringify(Array.from({ length: 400 }, (_, i) => `HEAVY_MARKER_${i}`)) + ";\nconsole.log(\"ANALYTICS_INIT_MARKER\");\n",
};
const cjsObjectLib = {
  "index.js": 'const formatPrice = (minor) => "$" + (minor / 100).toFixed(2);\nconst SIZE_TABLE = ' + JSON.stringify(Array.from({ length: 400 }, (_, i) => `HEAVY_MARKER_${i}`)) + ";\nconsole.log(\"ANALYTICS_INIT_MARKER\");\nmodule.exports = { formatPrice, SIZE_TABLE };\n",
};
const variants = [
  ["ESM, no sideEffects field", lib, {}],
  ['ESM, "sideEffects": false', lib, { sideEffects: false }],
  ['ESM, "sideEffects": ["./analytics.js"]', lib, { sideEffects: ["./analytics.js"] }],
  ['ESM, "sideEffects": ["./index.js", "./analytics.js"]', lib, { sideEffects: ["./index.js", "./analytics.js"] }],
  ["CommonJS, exports.x = … assignments", cjsLib, {}],
  ["CommonJS, module.exports = { … } object", cjsObjectLib, {}],
];
const shakeRows = [["library variant", "bytes", "analytics init kept", "unused data kept", "unused registry call kept", "/*#__PURE__*/ call kept"]];
for (const [i, [label, files, pkgFields]] of variants.entries()) {
  const root = join(shake, `v${i}`);
  writeTree(root, {
    "src/main.js": 'import { formatPrice } from "shop-utils";\nconsole.log(formatPrice(1999));\n',
    "node_modules/shop-utils/package.json": JSON.stringify({ name: "shop-utils", version: "1.0.0", main: "index.js", ...(files === lib ? { type: "module" } : {}), ...pkgFields }),
    ...Object.fromEntries(Object.entries(files).map(([f, text]) => [`node_modules/shop-utils/${f}`, text])),
  });
  const stats = await build({ mode: "production", context: root, entry: "./src/main.js", output: { path: join(root, "dist"), filename: "main.js" }, devtool: false, resolve: { modules: [join(root, "node_modules")] } });
  if (stats.hasErrors()) throw new Error(stats.toString("errors-only"));
  const code = read(root, "dist", "main.js");
  shakeRows.push([label, code.length, code.includes("ANALYTICS_INIT_MARKER"), code.includes("HEAVY_MARKER_7"), files === lib ? code.includes("REGISTRY_PLAIN_CALL") : "n/a", files === lib ? code.includes("REGISTRY_PURE_CALL") : "n/a"]);
}
table(shakeRows);
out('→ unused EXPORTS of pure modules disappear anyway (minifier + usedExports). "sideEffects" lets webpack skip whole MODULES: with false, analytics.js');
out("  and its initialisation vanished. Listing only analytics.js did not save it: it is reachable only through the barrel index.js, which the list");
out("  declares side-effect free, so webpack skipped the barrel and everything only the barrel imports. The flag is a promise; a wrong one breaks code silently.");
out("  webpack 5 can shake simple `exports.x = …` CommonJS, but `module.exports = { … }` kept everything (7.6 KB of unused data).");
out("  A top-level call is kept (it might have effects) unless annotated /*#__PURE__*/, so libraries annotate factory calls.");
out(`  (bundle sizes: ${shakeRows.slice(1).map((r) => `${r[0].split(",")[0]} ${kb(r[1])}`).join(" · ")})`);
cleanup(shake);
