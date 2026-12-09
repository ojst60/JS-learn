import * as esbuild from "esbuild";
import { readdirSync, statSync } from "node:fs";

const common = { bundle: true, jsx: "automatic", sourcemap: true, logLevel: "warning", loader: { ".js": "jsx" } };

await esbuild.build({
  ...common,
  entryPoints: ["src/main.jsx"],
  outdir: "dist",
  format: "esm",
  define: { "process.env.NODE_ENV": '"development"' },
});

await esbuild.build({
  ...common,
  entryPoints: ["src/index.js"],
  outfile: "dist/store.cjs",
  platform: "node",
  format: "cjs",
  packages: "external",
});

for (const f of readdirSync("dist").filter(f => !f.endsWith(".map")).sort()) {
  console.log(`  dist/${f.padEnd(20)} ${(statSync(`dist/${f}`).size / 1024).toFixed(1).padStart(7)} KB`);
}
