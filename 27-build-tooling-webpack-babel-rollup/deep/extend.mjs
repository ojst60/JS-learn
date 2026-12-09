// README §23: extending webpack yourself: a loader (transforms one module) and a plugin (hooks into the whole build).
// Run: node deep/extend.mjs   (from the topic folder; KEEP=1 keeps deep/.work/)
import { join } from "node:path";
import { build, cleanup, read, require, workDir, writeTree } from "./lib/wp.mjs";

const out = (...a) => console.log(...a);
const webpack = require("webpack");
const work = workDir("extend");
writeTree(work, {
  "src/index.js": 'import { greeting } from "./greeting.txt.js";\nimport("./lazy.js").then((m) => console.log(m.default));\nconsole.log(greeting, "__BUILD_DATE__");\n',
  "src/greeting.txt.js": 'export const greeting = "hello from the loader demo"; // TODO(release-blocker): remove before launch\n',
  "src/lazy.js": 'export default "lazy chunk";\n',
  // A loader is a function (source) => source, run per module, with `this` = the loader context.
  "loaders/release-check-loader.cjs": `
module.exports = function releaseCheckLoader(source) {
  const { forbidden, replace } = this.getOptions();               // options from the rule, validated by you
  this.cacheable(true);                                          // same input → same output: webpack may cache it
  for (const word of forbidden) if (source.includes(word)) this.emitWarning(new Error(\`\${word} found in \${this.resourcePath.split("/src/")[1]}\`));
  let result = source;
  for (const [from, to] of Object.entries(replace)) result = result.split(from).join(to);
  return result;
};`,
});

// A plugin is an object with apply(compiler): it taps hooks and can read/modify the compilation.
class BuildReportPlugin {
  constructor({ budgetBytes }) { this.budgetBytes = budgetBytes; this.log = []; }
  apply(compiler) {
    const name = "BuildReportPlugin";
    for (const hook of ["environment", "afterEnvironment", "beforeRun", "run", "compile", "make", "afterCompile", "emit", "afterEmit", "done"]) {
      if (compiler.hooks[hook]) compiler.hooks[hook].tap(name, () => this.log.push(`compiler.hooks.${hook}`));
    }
    compiler.hooks.thisCompilation.tap(name, (compilation) => {
      this.log.push("compiler.hooks.thisCompilation → new Compilation");
      compilation.hooks.seal.tap(name, () => this.log.push("  compilation.hooks.seal (module graph done, chunks next)"));
      compilation.hooks.processAssets.tap({ name, stage: webpack.Compilation.PROCESS_ASSETS_STAGE_REPORT }, (assets) => {
        this.log.push("  compilation.hooks.processAssets (stage REPORT)");
        const sizes = Object.fromEntries(Object.entries(assets).map(([file, source]) => [file, source.size()]));
        compilation.emitAsset("build-report.json", new webpack.sources.RawSource(JSON.stringify({ sizes, modules: compilation.modules.size }, null, 1)));
        for (const [file, size] of Object.entries(sizes)) {
          if (size > this.budgetBytes) compilation.errors.push(new webpack.WebpackError(`${file} is ${size} bytes, over the ${this.budgetBytes}-byte budget`));
        }
      });
    });
  }
}

const config = (budgetBytes) => {
  const plugin = new BuildReportPlugin({ budgetBytes });
  return [plugin, {
    mode: "production", context: work, entry: "./src/index.js", devtool: false,
    output: { path: join(work, `dist-${budgetBytes}`), filename: "[name].js", chunkFilename: "[name].chunk.js" },
    module: { rules: [{ test: /\.js$/, include: join(work, "src"), use: { loader: join(work, "loaders/release-check-loader.cjs"), options: { forbidden: ["TODO(release-blocker)"], replace: { __BUILD_DATE__: "2026-11-23" } } } }] },
    plugins: [plugin],
  }];
};

out("--- §23.1 a loader and a plugin in one build ---");
const [plugin, cfg] = config(10_000);
const stats = await build(cfg);
const j = stats.toJson({ all: false, warnings: true, errors: true, assets: true });
out(`loader warning: ${j.warnings.map((w) => w.message.split("\n").find((l) => l.includes("release-blocker")) ?? w.message.split("\n")[0]).join(" | ")}`);
out(`loader replacement: dist/main.js contains "2026-11-23": ${read(work, "dist-10000", "main.js").includes("2026-11-23")}, "__BUILD_DATE__": ${read(work, "dist-10000", "main.js").includes("__BUILD_DATE__")}`);
out(`plugin asset build-report.json: ${read(work, "dist-10000", "build-report.json").replace(/\s+/g, " ")}`);
out("hook order seen by the plugin:");
plugin.log.forEach((l) => out(`  ${l}`));

out("\n--- §23.2 the plugin as a budget gate ---");
const [, tight] = config(100);
const failed = await build(tight);
out(`budget 100 bytes → hasErrors ${failed.hasErrors()}: ${failed.toJson({ all: false, errors: true }).errors.map((e) => e.message).join(" | ")}`);
out("→ loaders see one module's source; plugins see the whole compilation (modules, chunks, assets) at chosen moments. Most build features");
out("  you use (HTML generation, CSS extraction, DefinePlugin, the analyzer) are plugins built on exactly these hooks.");
cleanup(work);
