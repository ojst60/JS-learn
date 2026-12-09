// README §22: the same app built by five toolchains. Build time (median of 3 after a warm-up), output size, and what each
// one does NOT do. Timings are one run on one machine. Run: node deep/bundlers.mjs   (from the topic folder)
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build, cleanup, gz, kb, listFiles, require, table, timeIt, topic, workDir } from "./lib/wp.mjs";

const out = (...a) => console.log(...a);
const work = workDir("bundlers");
cpSync(join(topic, "src"), join(work, "src"), { recursive: true });
writeFileSync(join(work, "index.html"), '<!doctype html><html><body><div id="root"></div><script type="module" src="/src/index.jsx"></script></body></html>\n');
const { default: makeConfig } = await import(join(topic, "webpack.config.js"));
const pkg = JSON.parse(readFileSync(join(topic, "package.json"), "utf8"));
const defines = { __BUILD_ID__: JSON.stringify("X"), "process.env.FEATURE_BANNER": JSON.stringify("off"), "process.env.NODE_ENV": JSON.stringify("production") };
const alias = { "@components": join(work, "src/components") };

const webpackConfig = (dist, jsRule) => {
  const c = makeConfig({ buildId: "X" }, { mode: "production" });
  c.context = work;
  c.resolve.alias = alias;
  c.resolve.modules = [join(topic, "node_modules"), "node_modules"];
  c.resolveLoader = { modules: [join(topic, "node_modules")] };
  c.output.path = join(work, dist);
  c.devtool = false;
  c.module.rules[0] = jsRule;
  c.plugins = c.plugins.filter((p) => p.constructor.name !== "HtmlWebpackPlugin");
  return c;
};
const babelRule = { test: /\.jsx?$/, exclude: /node_modules/, use: { loader: "babel-loader", options: { cacheDirectory: false, cwd: topic } } };
const swcRule = { test: /\.jsx?$/, exclude: /node_modules/, use: { loader: "swc-loader", options: { jsc: { parser: { syntax: "ecmascript", jsx: true }, transform: { react: { runtime: "automatic" } } }, env: { targets: pkg.browserslist, mode: "usage", coreJs: "3.51" } } } };

const toolchains = {
  "webpack 5 + babel-loader (this topic's config)": async () => { const s = await build(webpackConfig("wp-babel", babelRule)); if (s.hasErrors()) throw new Error(s.toString("errors-only")); return "wp-babel"; },
  "webpack 5 + babel-loader, optimization.minimize: false": async () => { const c = webpackConfig("wp-nomin", babelRule); c.optimization.minimize = false; const s = await build(c); if (s.hasErrors()) throw new Error(s.toString("errors-only")); return "wp-nomin"; },
  "webpack 5 + swc-loader": async () => { const s = await build(webpackConfig("wp-swc", swcRule)); if (s.hasErrors()) throw new Error(s.toString("errors-only")); return "wp-swc"; },
  "Rspack 2 (Rust, webpack-compatible API)": async () => {
    const { rspack } = require("@rspack/core");
    const config = {
      mode: "production", context: work, entry: { app: "./src/index.jsx" }, devtool: false,
      output: { path: join(work, "rspack"), filename: "[name].[contenthash:8].js", chunkFilename: "chunks/[name].[contenthash:8].js", clean: true },
      resolve: { extensions: [".js", ".jsx"], alias },
      module: { rules: [
        { test: /\.jsx?$/, exclude: /node_modules/, loader: "builtin:swc-loader", options: { jsc: { parser: { syntax: "ecmascript", jsx: true }, transform: { react: { runtime: "automatic" } } }, env: { targets: pkg.browserslist, mode: "usage", coreJs: "3.51" } } },
        { test: /\.css$/, use: [rspack.CssExtractRspackPlugin.loader, "css-loader"] },
      ] },
      plugins: [new rspack.CssExtractRspackPlugin({ filename: "[name].[contenthash:8].css" }), new rspack.DefinePlugin({ __BUILD_ID__: defines.__BUILD_ID__, "process.env.FEATURE_BANNER": defines["process.env.FEATURE_BANNER"] })],
      optimization: { runtimeChunk: "single", splitChunks: { chunks: "all", cacheGroups: { vendors: { test: /[\\/]node_modules[\\/]/, name: "vendors", priority: -10 } } } },
      resolveLoader: { modules: [join(topic, "node_modules")] },
    };
    await new Promise((resolve, reject) => rspack(config, (err, stats) => (err ? reject(err) : stats.hasErrors() ? reject(new Error(stats.toString("errors-only"))) : resolve())));
    return "rspack";
  },
  "esbuild": async () => {
    const esbuild = require("esbuild");
    await esbuild.build({ entryPoints: [join(work, "src/index.jsx")], bundle: true, outdir: join(work, "esbuild"), format: "esm", splitting: true, minify: true, jsx: "automatic", alias, define: defines, target: ["es2020"], logLevel: "silent", entryNames: "[name].[hash]", chunkNames: "chunks/[name].[hash]", nodePaths: [join(topic, "node_modules")] });
    return "esbuild";
  },
  "Vite 8 (Rolldown + oxc)": async () => {
    const { build: viteBuild } = await import(join(topic, "node_modules/vite/dist/node/index.js"));
    await viteBuild({ root: work, configFile: false, logLevel: "silent", resolve: { alias }, define: defines, oxc: { jsx: { runtime: "automatic" } }, build: { outDir: join(work, "vite"), emptyOutDir: true } });
    return "vite";
  },
};

const rows = [["toolchain", "build ms (median of 3)", "JS files", "JS bytes", "JS gzip", "core-js polyfills in output"]];
for (const [label, run] of Object.entries(toolchains)) {
  try {
    await run();                                                       // warm-up (also proves the config works)
    const { median, sink } = await timeIt(run, { runs: 3 });
    const files = listFiles(join(work, sink[0])).filter((f) => f.file.endsWith(".js"));
    const texts = files.map((f) => readFileSync(join(work, sink[0], f.file)));
    const all = Buffer.concat(texts);
    rows.push([label, Math.round(median), files.length, all.length, gz(all), all.toString().includes("__core-js_shared__") ? "yes" : "no"]);
  } catch (e) {
    rows.push([label, `failed: ${String(e.message).split("\n")[0].slice(0, 70)}`, "", "", "", ""]);
  }
}
table(rows);
out("→ Rspack, esbuild and Vite built this app more than ten times faster than webpack. Swapping Babel for swc-loader inside webpack saved little;");
out("  turning minification off shows how much of webpack's time is Terser. Rspack replaces the whole pipeline (graph, loaders, minifier) with Rust.");
out("  Size differences come mostly from polyfills: esbuild and Vite only lower syntax to a target and never add core-js; the swc and");
out("  Babel builds inject polyfills from browserslist, like the production config. Compare like with like before switching tools.");
out(`  (sizes: ${rows.slice(1).map((r) => `${r[0].split(" (")[0]} ${typeof r[3] === "number" ? kb(r[3]) : "-"}`).join(" · ")})`);
cleanup(work);
