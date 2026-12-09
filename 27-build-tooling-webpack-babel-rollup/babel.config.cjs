// §5 Babel: which syntax to transform, which polyfills to inject, for which browsers.
// Compare with the .babelrc files in real projects (@babel/preset-env + transform-runtime + preset-react).
module.exports = api => {
  const isTest = api.env("test");           // BABEL_ENV / NODE_ENV === "test" → compile for the running Node (Jest)
  return {
    presets: [
      [
        "@babel/preset-env",
        isTest
          ? { targets: { node: "current" } }
          : {
              // targets come from "browserslist" in package.json; only what those browsers lack is transformed
              useBuiltIns: "usage",       // inject core-js polyfills only for features the code actually uses
              // Pin the MINOR version you installed. `version: 3` means 3.0 to Babel, so polyfills added later
              // (Array.prototype.at in 3.14, structuredClone in 3.20) are silently never injected. index.js proved this.
              corejs: { version: "3.51", proposals: false },
              bugfixes: true,
              modules: false,             // leave ESM alone so webpack/rollup can tree-shake
            },
      ],
      ["@babel/preset-react", { runtime: "automatic" }],
    ],
  };
};
