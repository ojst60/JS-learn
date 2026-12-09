// README §20: source map variants (what they cost and what they reveal) and webpack's persistent cache.
// Run: node deep/sourcemaps-cache.mjs   (from the topic folder; KEEP=1 keeps deep/.work/)
import { join } from "node:path";
import { build, cleanup, listFiles, read, table, topic, workDir, kb } from "./lib/wp.mjs";

const { default: makeConfig } = await import(join(topic, "webpack.config.js"));
const out = (...a) => console.log(...a);
const work = workDir("maps");
const config = (dist, extra = {}) => {
  const c = makeConfig({ buildId: "X" }, { mode: "production" });
  c.context = topic;
  c.output.path = join(work, dist);
  c.plugins = c.plugins.filter((p) => p.constructor.name !== "HtmlWebpackPlugin");
  return { ...c, ...extra };
};

out("--- §20.1 devtool variants for a production build ---");
await build(config("warmup", { devtool: false }));                         // warm babel-loader's cache so timings compare fairly
const rows = [["devtool", "build ms", "JS bytes", ".map bytes", "sourceMappingURL comment", "original JSX in the map", "sources in the map"]];
for (const devtool of [false, "eval", "eval-cheap-module-source-map", "cheap-module-source-map", "source-map", "hidden-source-map", "nosources-source-map"]) {
  const dist = `d-${devtool || "none"}`;
  const t0 = performance.now();
  const stats = await build(config(dist, { devtool }));
  const ms = Math.round(performance.now() - t0);
  if (stats.hasErrors()) throw new Error(stats.toString("errors-only"));
  const files = listFiles(join(work, dist));
  const js = files.filter((f) => f.file.endsWith(".js"));
  const maps = files.filter((f) => f.file.endsWith(".js.map"));
  const app = js.find((f) => f.file.startsWith("app."));
  const appCode = read(work, dist, app.file);
  const appMap = maps.find((f) => f.file.startsWith("app."));
  const mapJson = appMap ? JSON.parse(read(work, dist, appMap.file)) : null;
  const evalOriginal = devtool && devtool.startsWith("eval") && /sourceMappingURL=data:application\/json/.test(appCode);
  rows.push([String(devtool), ms, js.reduce((s, f) => s + f.bytes, 0), maps.reduce((s, f) => s + f.bytes, 0),
    /sourceMappingURL=/.test(appCode.slice(-300)) ? "yes" : "no",
    mapJson ? (mapJson.sourcesContent ?? []).some((s) => s?.includes("<p className=\"banner\">")) : evalOriginal ? "inline (eval)" : "-",
    mapJson ? `${mapJson.sources.length} paths${mapJson.sourcesContent ? " + contents" : ", NO contents"}` : "-"]);
}
table(rows);
out("→ production choices: source-map (separate files + comment) or hidden-source-map (no comment: upload the maps to your error tracker, never");
out("  publish them). nosources-source-map maps lines without shipping your code. eval-* variants are for development rebuild speed only.");

out("\n--- §20.2 the persistent filesystem cache ---");
const cacheDir = join(work, ".cache");
const timed = async (label, extra) => { const t0 = performance.now(); const s = await build(config(`c-${label}`, { devtool: false, ...extra })); if (s.hasErrors()) throw new Error(s.toString("errors-only")); return Math.round(performance.now() - t0); };
const cacheRows = [["build", "ms"]];
cacheRows.push(["no persistent cache", await timed("none", { cache: false })]);
cacheRows.push(['cache: { type: "filesystem" }, first build (empty cache)', await timed("cold", { cache: { type: "filesystem", cacheDirectory: cacheDir } })]);
cacheRows.push(['cache: { type: "filesystem" }, second build (warm cache)', await timed("warm", { cache: { type: "filesystem", cacheDirectory: cacheDir } })]);
table(cacheRows);
const cacheBytes = listFiles(cacheDir).reduce((s, f) => s + f.bytes, 0);
out(`cache folder: ${kb(cacheBytes)}. webpack invalidates entries by file content and by "buildDependencies" (add the config file itself,`);
out("so a config change cannot reuse stale results): cache: { type: \"filesystem\", buildDependencies: { config: [import.meta.filename] } }.");
cleanup(work);
