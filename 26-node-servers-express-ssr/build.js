// Bundles the React code twice: once for the browser (hydration), once for Node (server rendering).
import * as esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["src/ssr/client.jsx"],
  bundle: true,
  outfile: "public/client.js",
  format: "esm",
  jsx: "automatic",
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "warning",
});

await esbuild.build({
  entryPoints: ["src/ssr/App.jsx"],
  bundle: true,
  outfile: "dist/App.cjs",
  platform: "node",
  format: "cjs",
  packages: "external",
  jsx: "automatic",
  logLevel: "warning",
});

console.log("built public/client.js (browser) and dist/App.cjs (server)");
