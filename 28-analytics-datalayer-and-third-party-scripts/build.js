import * as esbuild from "esbuild";
await esbuild.build({ entryPoints: ["src/demo.js"], bundle: true, outfile: "public/demo.js", format: "esm", sourcemap: true, logLevel: "warning" });
console.log("built public/demo.js");
