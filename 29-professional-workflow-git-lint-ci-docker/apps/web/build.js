// Bundle the server and its workspace dependency into one file, so the runtime Docker stage needs no node_modules.
import * as esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["src/server.js"],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  outfile: "dist/server.js",
  banner: { js: "// built by apps/web/build.js" },
  logLevel: "warning",
});
console.log("@demo/web: built dist/server.js");
