// §7 Rollup for a LIBRARY: one source, two output formats, flat and tree-shakeable. No plugins needed
// for plain ESM without dependencies; @rollup/plugin-node-resolve / commonjs / babel / terser when you do.
export default {
  input: "src/lib/index.js",
  output: [
    { file: "dist-lib/index.mjs", format: "es", sourcemap: true },                     // for bundlers and modern Node
    { file: "dist-lib/index.cjs", format: "cjs", exports: "named", sourcemap: true },  // for require()
  ],
  // external: ["react"],   // for a React component library: don't bundle peers
};
