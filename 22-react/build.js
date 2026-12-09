// Bundles the demo with esbuild. Many real projects use Webpack + Babel
// (topic 27); esbuild does the same job in a few lines, which keeps this topic about React.
import * as esbuild from "esbuild";
import { statSync, readdirSync } from "node:fs";

const prod = process.argv.includes("--prod");   // node build.js --prod → minified production build, for size comparison

const common = {
  bundle: true,
  jsx: "automatic",                 // the modern JSX transform: no `import React` needed in every file
  sourcemap: true,
  logLevel: "warning",
  loader: { ".js": "jsx" },         // allow JSX in .js files too (common in older codebases)
};

// 1. Browser bundle: ESM with code splitting so lazy(() => import()) becomes a separate chunk
await esbuild.build({
  ...common,
  entryPoints: ["src/main.jsx"],
  outdir: "dist",
  format: "esm",
  splitting: true,
  minify: prod,
  define: { "process.env.NODE_ENV": prod ? '"production"' : '"development"' },   // dev build: PropTypes + warnings active
});
console.log(prod ? "production build (minified, no dev warnings):" : "development build (readable, warnings on):");

// 2. Node bundle of the components for the checks: CommonJS, dependencies left external
await esbuild.build({
  ...common,
  entryPoints: ["src/index.js"],
  outfile: "dist/components.cjs",
  platform: "node",
  format: "cjs",
  packages: "external",
});

for (const f of readdirSync("dist").filter(f => !f.endsWith(".map")).sort()) {
  console.log(`  dist/${f.padEnd(28)} ${(statSync(`dist/${f}`).size / 1024).toFixed(1).padStart(7)} KB`);
}
