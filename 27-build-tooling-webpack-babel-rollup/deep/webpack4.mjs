// README §21: webpack 4 on a modern Node, and what changed in webpack 5. "webpack446" and "webpack4" (4.47) are npm aliases.
// Run: node deep/webpack4.mjs   (from the topic folder; KEEP=1 keeps deep/.work/)
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, listFiles, read, require, table, topic, workDir, writeTree } from "./lib/wp.mjs";

const out = (...a) => console.log(...a);
const work = workDir("webpack4");
writeTree(work, {
  "src/index.js": 'import { join } from "path";\nexport const value = join("a", "b");\nconsole.log(value);\n',
  "src/plain.js": 'export const value = ["a", "b"].join("/");\nconsole.log(value);\n',
  // Each build runs in its own process so NODE_OPTIONS can differ.
  "build.cjs": `
const [pkg, entry, dist] = process.argv.slice(2);
const webpack = require(${JSON.stringify(join(topic, "node_modules"))} + "/" + pkg);
webpack({ mode: "production", context: __dirname, entry, output: { path: __dirname + "/" + dist, filename: "[name].[contenthash].js" },
  resolve: { modules: [${JSON.stringify(join(topic, "node_modules"))}] } }, (err, stats) => {
  if (err) { console.log("FATAL " + String(err.message).split("\\n")[0]); process.exit(2); }
  const j = stats.toJson({ all: false, errors: true });
  if (stats.hasErrors()) { const e = j.errors[0]; console.log("ERROR " + String(e.message ?? e).split("\\n").filter(Boolean).slice(0, 2).join(" | ")); process.exit(1); }
  console.log("OK");
});`,
});
const buildIn = (pkg, entry, dist, nodeOptions) => {
  const r = spawnSync(process.execPath, [join(work, "build.cjs"), pkg, entry, dist], { encoding: "utf8", env: { ...process.env, NODE_OPTIONS: nodeOptions ?? "" } });
  const text = `${r.stdout}\n${r.stderr}`;
  return r.status === 0 ? "OK" : (text.match(/error:0308010C[^\n]*/)?.[0] ?? text.match(/(ERROR|FATAL)[^\n]*/)?.[0] ?? `exit ${r.status}`).slice(0, 150);
};

out("--- §21.1 OpenSSL 3 and md4 ---");
{
  const probe = 'try { require("node:crypto").createHash("md4").update("x").digest("hex"); console.log("md4 works"); } catch (e) { console.log(e.code + ": " + e.message); }';
  const plain = spawnSync(process.execPath, ["-e", probe], { encoding: "utf8" }).stdout.trim();
  const legacy = spawnSync(process.execPath, ["--openssl-legacy-provider", "-e", probe], { encoding: "utf8" }).stdout.trim();
  out(`Node ${process.version}: crypto.createHash("md4") → ${plain}`);
  out(`with --openssl-legacy-provider → ${legacy}`);
}

out("\n--- §21.2 the same build with three webpacks ---");
table([
  ["webpack", "no flags", "NODE_OPTIONS=--openssl-legacy-provider"],
  [`4.46.0`, buildIn("webpack446", "./src/plain.js", "d446"), buildIn("webpack446", "./src/plain.js", "d446f", "--openssl-legacy-provider")],
  [`4.47.0`, buildIn("webpack4", "./src/plain.js", "d447"), buildIn("webpack4", "./src/plain.js", "d447f", "--openssl-legacy-provider")],
  [require("webpack/package.json").version, buildIn("webpack", "./src/plain.js", "d5"), buildIn("webpack", "./src/plain.js", "d5f", "--openssl-legacy-provider")],
]);
const createHash = readFileSync(join(topic, "node_modules/webpack4/lib/util/createHash.js"), "utf8");
out(`webpack 4.47's lib/util/createHash.js: case "md4" loads ${createHash.includes('require("./hash/md4")') ? "./hash/md4 (a WebAssembly md4)" : "?"}, and only "native-md4" calls crypto.createHash("md4")`);
out("→ 4.46 and older call Node's md4 for module and chunk hashes and crash on Node 17+ (OpenSSL 3). 4.47.0 ships its own md4 in WebAssembly.");
out("  The flag re-enables legacy algorithms for the whole process; with webpack 4.47 or 5 it is usually a leftover (old loaders may still need it: test).");

out("\n--- §21.3 Node core modules in browser bundles ---");
{
  const webpack4 = require("webpack4");
  const w4stats = await new Promise((resolve, reject) => webpack4({ mode: "production", context: work, entry: "./src/index.js", output: { path: join(work, "p4") }, resolve: { modules: [join(topic, "node_modules")] } }, (err, stats) => (err ? reject(err) : resolve(stats))));
  const w4 = w4stats.hasErrors() ? "errors" : "OK";
  const w4modules = w4stats.toJson({ all: false, modules: true }).modules.map((m) => m.name.replace(/.*node_modules\//, "")).filter((n) => !n.startsWith("./src"));
  const w4bytes = listFiles(join(work, "p4")).find((f) => f.file.endsWith(".js"))?.bytes;
  const w5 = spawnSync(process.execPath, ["-e", `
    const webpack = require(${JSON.stringify(join(topic, "node_modules/webpack"))});
    webpack({ mode: "production", context: ${JSON.stringify(work)}, entry: "./src/index.js", output: { path: ${JSON.stringify(join(work, "p5"))} } }, (err, stats) => {
      console.log(stats.toJson({ all: false, errors: true }).errors[0].message.split("\\n").filter((l) => /BREAKING CHANGE|no longer the case/.test(l)).join(" "));
    });`], { encoding: "utf8" }).stdout.trim();
  out(`import { join } from "path" in browser code: webpack 4 → ${w4}, bundle ${w4bytes} bytes, silently including ${w4modules.join(" and ")}`);
  out(`webpack 5 → Module not found: Can't resolve 'path' … ${w5}`);
  out("→ webpack 5 makes the cost visible: add resolve.fallback: { path: require.resolve(\"path-browserify\") } on purpose, or { path: false }, or stop importing Node APIs in browser code.");
}

out("\n--- §21.4 the other webpack 4 → 5 changes you will meet ---");
table([
  ["area", "webpack 4", "webpack 5"],
  ["module ids in production", "numeric ids by occurrence order (shift when modules are added, §17.2); HashedModuleIdsPlugin was the usual fix", '"deterministic" by default'],
  ["Node polyfills", "automatic (node-libs-browser)", "none: resolve.fallback (§21.3)"],
  ["persistent cache", "only via plugins (hard-source, cache-loader)", 'cache: { type: "filesystem" } built in (§20.2)'],
  ["assets", "file-loader / url-loader / raw-loader", 'type: "asset" | "asset/resource" | "asset/inline" | "asset/source"'],
  ["output.hashFunction default", "md4 via Node crypto (4.47: its own WebAssembly md4)", 'md4 via its own WebAssembly implementation; "xxhash64" with experiments.futureDefaults'],
  ["compiler.close()", "absent", "must be called to flush caches"],
]);
cleanup(work);
