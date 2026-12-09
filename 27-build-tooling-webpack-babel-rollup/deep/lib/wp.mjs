// Helpers shared by the expert labs (README §14–§25): run webpack through its Node API, make throwaway
// work folders inside deep/.work/ (deleted at the end unless KEEP=1), list output files, compress, time, print tables.
import { createRequire } from "node:module";
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, gzipSync } from "node:zlib";

export const topic = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const require = createRequire(join(topic, "package.json"));   // resolve packages from the topic's node_modules
export const webpack = require("webpack");

/** Run one webpack compilation and resolve with its Stats (errors are returned, not thrown). */
export function build(config, wp = webpack) {
  return new Promise((resolve, reject) => {
    const compiler = wp(config);
    compiler.run((err, stats) => {
      const done = closeErr => (err || closeErr ? reject(err || closeErr) : resolve(stats));
      if (typeof compiler.close === "function") compiler.close(done); else done();   // webpack 4 has no close()
    });
  });
}

/** A fresh folder under deep/.work/ for generated sources and outputs. */
export function workDir(name) {
  const dir = join(topic, "deep", ".work", name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}
export function cleanup(dir) {
  if (!process.env.KEEP) rmSync(dir, { recursive: true, force: true });
  const parent = join(topic, "deep", ".work");
  try { if (!process.env.KEEP && readdirSync(parent).length === 0) rmSync(parent, { recursive: true, force: true }); } catch {}
}

/** Write a map of { "relative/path": "contents" } under root. */
export function writeTree(root, tree) {
  for (const [path, text] of Object.entries(tree)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
}

/** Every file under dir (recursive), with its size in bytes; .map and .LICENSE.txt files can be filtered by the caller. */
export function listFiles(dir) {
  return readdirSync(dir, { recursive: true })
    .map(String)
    .filter(f => statSync(join(dir, f)).isFile())
    .sort()
    .map(f => ({ file: f, bytes: statSync(join(dir, f)).size }));
}
export const read = (...p) => readFileSync(join(...p), "utf8");
export const gz = buf => gzipSync(buf, { level: 9 }).length;
export const br = buf => brotliCompressSync(buf).length;
export const kb = n => `${(n / 1024).toFixed(1)} KB`;
export const rel = p => relative(topic, p);

/** Median of several timed runs of an async function (after `warmup` untimed runs). Results kept in a sink. */
export async function timeIt(fn, { runs = 3, warmup = 0 } = {}) {
  const sink = [];
  for (let i = 0; i < warmup; i++) sink.push(await fn());
  const times = [];
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    sink.push(await fn());
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return { median: times[Math.floor(times.length / 2)], times, sink };
}

/** Print rows (arrays of cells) as an aligned table; the first row is the header. */
export function table(rows, { indent = "  " } = {}) {
  const widths = rows[0].map((_, i) => Math.max(...rows.map(r => String(r[i] ?? "").length)));
  for (const [n, r] of rows.entries()) {
    console.log(indent + r.map((c, i) => (typeof c === "number" ? String(c).padStart(widths[i]) : String(c ?? "").padEnd(widths[i]))).join("  ").trimEnd());
    if (n === 0) console.log(indent + widths.map(w => "-".repeat(w)).join("  "));
  }
}

/** First line(s) of a webpack error or warning, without the long stack. */
export const firstLines = (text, n = 3) => String(text).split("\n").filter(Boolean).slice(0, n).join(" | ");
