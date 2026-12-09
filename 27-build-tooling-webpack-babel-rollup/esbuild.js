// §8 The same app with esbuild: no loaders, no plugins, one call, ~50× faster. Used by Vite for dev and by
// topics 22/23/26 here. Trade-offs: no browserslist-driven polyfilling, fewer transforms, less plugin ecosystem.
import * as esbuild from "esbuild";
import { statSync, readdirSync } from "node:fs";

const start = performance.now();
await esbuild.build({
  entryPoints: ["src/index.jsx"],
  bundle: true,
  outdir: "dist/esbuild",
  format: "esm",
  splitting: true,
  minify: true,
  sourcemap: true,
  jsx: "automatic",
  alias: { "@components": "./src/components" },   // every tool that resolves imports needs the alias (README §10); the first run failed here
  entryNames: "[name].[hash]",
  chunkNames: "chunks/[name].[hash]",
  target: ["es2020", "chrome100", "firefox100", "safari15"],   // syntax target (like browserslist), but NO polyfills
  define: { "process.env.NODE_ENV": '"production"', __BUILD_ID__: '"esbuild"', "process.env.FEATURE_BANNER": '"off"' },
  logLevel: "warning",
});
console.log(`esbuild: ${(performance.now() - start).toFixed(0)} ms`);
for (const f of readdirSync("dist/esbuild").filter(f => !f.endsWith(".map")).sort()) {
  console.log(`  dist/esbuild/${f.padEnd(28)} ${(statSync(`dist/esbuild/${f}`).size / 1024).toFixed(1).padStart(7)} KB`);
}
