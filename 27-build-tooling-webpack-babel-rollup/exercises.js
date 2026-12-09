// =====================================================================
// 27. EXERCISES. Most involve editing the config files and inspecting dist/. Record findings as comments
// here or in notes; a few have runnable checks you can add below. Full descriptions in README.md §13.
// =====================================================================

// ===================== BEGINNER =====================
// 1. Read dist/production/index.html and list every file it references; explain each one's role (runtime, vendors, app, css, chunk).
// 2. Change browserslist to ["last 1 chrome version"] and rerun index.js: how does the Babel output and the polyfill list change? Restore it.
// 3. Set `--env banner` on the production build (add it to the runner or run webpack manually) and confirm the banner text is now IN the bundle.
// 4. Add an image (any PNG) to src/, import it in index.jsx as a URL, and find it in dist/. Then shrink it below 8 KB and see it inlined as a data URL.
// 5. Rename a function in src/lib/format.js and rebuild: which hashes change? Why does vendors' not?
// 6. Make a deliberate syntax error in src/legacy.js and read the webpack error: which loader reported it and where?

// ===================== INTERMEDIATE =====================
// 7. Add a second entry (src/admin.jsx) and a second HtmlWebpackPlugin instance with `chunks: ["admin"]`; verify two HTML pages.
// 8. Replace style-loader/css-loader with CSS Modules (css-loader `modules: true`): import styles from "./x.module.css"; check the hashed class names.
// 9. Add @babel/plugin-transform-runtime and compare bundle size before/after with several files using async/await and class fields.
// 10. Add a path alias "@lib" in webpack.resolve.alias AND babel-plugin-module-resolver; prove an import works in both webpack and a `node -r @babel/register`-style run. Note what happens if only one is set.
// 11. Source maps: build production, open dist/production/*.map, find the original line of a function; then set devtool: "hidden-source-map" and explain the difference.
// 12. Bundle budget: lower performance.maxAssetSize until the build warns; then make it fail the build (hints: "error").
// 13. Rollup: add @rollup/plugin-terser for a minified third output, and `external: ["react"]` + a React component to the lib; explain why externals matter for libraries.
// 14. esbuild: add `metafile: true`, write it to disk, and run `npx esbuild --analyze` (or esbuild.analyzeMetafile) to see what makes the bundle big.

// ===================== ADVANCED =====================
// 15. Dual package: give src/lib a package.json with "exports": { ".": { "import": "./index.mjs", "require": "./index.cjs" } } in dist-lib; install it into a scratch project with `npm i ../path` and import it from both an .mjs and a .cjs file.
// 16. Long-term caching: serve dist/production with serve.js, load it in a browser, rebuild with a tiny change, reload: which files re-download? Use the Network tab's size column.
// 17. Webpack dev middleware: write a small Express server that uses webpack-dev-middleware + webpack-hot-middleware (as your SSR apps do) so edits rebuild in memory and hot-reload.
// 18. Differential loading: produce two builds (modern targets, legacy targets) and an HTML page that loads the modern one with <script type="module"> and the legacy one with <script nomodule>. Compare sizes.
// 19. Vite: `npm create vite@latest` a React app in a scratch folder; compare its vite.config.js with webpack.config.js here; time `vite build` vs `webpack --mode production`; read the Rollup-based output.
// 20. Module federation (research): read the webpack docs and write up how a site-header app could expose a header component consumed by another app at runtime.
// 21. Write a minimal bundler: resolve imports of a tiny module graph with regex, wrap each module in a function, and output one file that runs in Node. Then explain what webpack adds on top (loaders, chunks, hashing, HMR).

console.log("27 exercises: see the comments in this file and README.md §13");
