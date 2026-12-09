# 27. Build Tooling: Webpack, Babel, Rollup, esbuild and Vite

**What you will learn:** why front-end code is built at all, the vocabulary every bundler shares (entries, output, loaders/plugins, chunks, hashing, tree-shaking, code splitting, source maps), a production-grade Webpack 5 configuration like real production ones, how Babel decides what to transform and polyfill from a browserslist, Rollup for libraries and dual packages, esbuild and Vite for speed, bundle analysis and budgets, long-term caching with content hashes and a CDN `publicPath`, environment variables at build time, and keeping path aliases consistent across tools. Webpack appears in 16 of your manifests with 15 config variants, Babel in 36, Rollup in 10, Vite in 5.

**Prerequisites:** topics 01–26 (14 for modules, 22 for React).

**Files:**

| Path | Purpose |
|------|---------|
| `webpack.config.js` | env-aware config: dev/prod, hashes, splitting, CSS extraction, HTML, DefinePlugin, analyzer |
| `babel.config.cjs` | preset-env with browserslist + core-js polyfills, preset-react; a Node target for tests |
| `rollup.config.mjs` | library build to ESM and CJS |
| `esbuild.js` | the same app built with esbuild |
| `src/` | a small React app with CSS, an alias import, a lazy chunk, modern syntax, and a library folder |
| `index.js` | runs every tool and prints evidence: polyfills injected, hashes changing, dead code removed, tree-shaking |
| `serve.js` | serves any `dist/*` folder with immutable caching for hashed files |
| `deep/*.mjs` | expert labs (§14–§24): webpack internals, targets and polyfills, Babel internals, hashing and tree shaking, `exports` resolution in bundlers, source maps and caching, webpack 4 on Node 24, five bundlers compared, a custom loader and plugin, Babel 8 |
| `deep/lib/wp.mjs` | lab helpers: run webpack through its Node API, throwaway folders under `deep/.work/`, tables |
| `deep/babel8/` | an npm workspace holding Babel 8 next to the topic's Babel 7 (installed by `npm install`) |

**Setup, once:**

```
cd 27-build-tooling-webpack-babel-rollup
npm install
node index.js                     # ~2 min: Babel comparison, webpack dev+prod, rollup, esbuild, then the expert labs
SKIP_BENCH=1 node index.js        # the same without the five-bundler comparison
node serve.js dist/production     # open it, watch the Network tab load runtime/vendors/app/chunk
```

`package.json` adds, for the labs only: Rspack, SWC (`@swc/core`, `swc-loader`), Vite 8, and webpack 4 under two aliases (`webpack446` = 4.46.0, `webpack4` = 4.47.0), plus Babel 8 in the `deep/babel8` workspace. The app's own build still uses webpack 5 + Babel 7.

**How this topic is organised:** §1–§13 are the foundations, with their exercises in `exercises.js`. §14–§26 are the expert layer: what webpack builds internally, what each tool believes your targets are, Babel's pipeline and plugins, which hashes change and why, what tree shaking can remove, how bundlers resolve `exports`, source maps and the persistent cache, webpack 4 on a modern Node, five bundlers measured, writing a loader and a plugin, and Babel 8. Measured with webpack 5.112, Rspack 2.3, Vite 8.3, esbuild 0.28, Babel 7.29 and 8.1, Node 24.

---

## 1. Why build at all

Browsers run JavaScript, CSS, and HTML. Your source is not quite that: it has hundreds of modules importing each other, JSX, maybe TypeScript, syntax newer than some users' browsers, CSS files imported from JavaScript, images referenced by path, and feature flags. A **build** turns the source into what browsers load efficiently:

1. **Bundling**: follow the import graph from an entry file and combine modules into a few files, so the page makes a handful of requests instead of hundreds, in the right order.
2. **Transpiling**: compile JSX/TypeScript/new syntax to what the target browsers understand (Babel, esbuild, SWC, tsc).
3. **Polyfilling**: add missing APIs (`Array.prototype.at`, `structuredClone`) for old browsers (core-js).
4. **Minifying**: strip whitespace, shorten names, remove dead code (Terser, esbuild).
5. **Splitting**: separate rarely-changing vendor code and lazily-loaded routes into their own chunks.
6. **Hashing**: name files by content so they can be cached forever and still update instantly.
7. **Assets**: CSS, images, fonts become part of the dependency graph (extracted, hashed, inlined when tiny).
8. **Environment**: bake in constants (`process.env.NODE_ENV`, build ids, feature flags) and remove dead branches.
9. **Dev experience**: a dev server with instant rebuilds and hot module replacement (HMR).

Modern browsers can load ESM directly, so for development Vite skips bundling entirely. Production still bundles, for request count and compression.

---

## 2. Shared vocabulary

| Term | Meaning |
|------|---------|
| **Entry** | the file(s) where the graph starts (`src/index.jsx`) |
| **Module** | any file in the graph: JS, CSS, images (via loaders/plugins) |
| **Output / dist** | the folder of built files |
| **Chunk** | one output file holding a group of modules: the entry chunk, a vendors chunk, lazy chunks |
| **Loader** (webpack) / **plugin** (rollup, vite) | transforms a module type: Babel for JS, css-loader for CSS |
| **Plugin** (webpack) | hooks into the whole build: emit HTML, extract CSS, define constants, analyze |
| **Mode** | development (fast, readable, warnings) vs production (minified, optimized) |
| **Source map** | maps built code back to source lines for debugging and error reporting |
| **Tree-shaking** | removing exports nothing imports (needs ESM and no side effects) |
| **Code splitting** | `import()` creates a chunk loaded on demand |
| **Content hash** | part of the filename derived from the file's bytes |
| **publicPath / base** | URL prefix where the browser fetches chunks (your CDN) |
| **Runtime / manifest** | the bootstrap code that knows which chunk is which |
| **HMR** | swapping changed modules in the running page without a reload |
| **Transpile vs polyfill** | syntax rewritten at build time vs APIs added at run time |

---

## 3. Browserslist: the contract with your users

`browserslist` (in `package.json` or `.browserslistrc`) is a query like `"> 0.5%, last 2 versions, not dead"`. Babel, Autoprefixer/PostCSS, and esbuild-via-Vite read it to decide what to transform. Organisations often publish a shared config (such as `@acme/browserslist-config`) so every app targets the same browsers. `npx browserslist` prints the resolved list. Tightening it shrinks bundles (fewer transforms and polyfills); loosening it widens support. Decide from analytics, not guesswork.

---

## 4. Webpack 5

The config is a function of `(env, argv)` so one file serves all modes; real projects often go further with an `environment` map (production/test/local) that changes `publicPath`, `devtool`, and asset folders.

```js
export default (env, argv) => ({
  mode: argv.mode,                                      // development | production
  entry: { app: "./src/index.jsx" },
  output: { path, filename: "[name].[contenthash:8].js", publicPath: "https://cdn/assets/", clean: true },
  devtool: isProd ? "source-map" : "eval-cheap-module-source-map",
  resolve: { extensions: [".js", ".jsx"], alias: { "@components": "./src/components" } },
  module: { rules: [ { test: /\.jsx?$/, exclude: /node_modules/, use: "babel-loader" }, { test: /\.css$/, use: [MiniCssExtractPlugin.loader, "css-loader"] }, { test: /\.(png|svg)$/, type: "asset" } ] },
  plugins: [ new HtmlWebpackPlugin({ template }), new webpack.DefinePlugin({ __BUILD_ID__: JSON.stringify(id) }), new MiniCssExtractPlugin() ],
  optimization: { runtimeChunk: "single", splitChunks: { chunks: "all", cacheGroups: { vendors: { test: /node_modules/, name: "vendors" } } } },
  performance: { maxAssetSize: 300_000 },
});
```

### How a module flows

`entry` → webpack parses imports → for each file, the first matching `rule` runs its `use` loaders right-to-left (`["style-loader", "css-loader"]` means css-loader first) → the transformed module joins the graph → chunks are formed (entry, split, dynamic) → plugins run at emit (HTML, CSS extraction) → files written.

### Loaders you'll meet

`babel-loader` (JS/JSX via Babel), `ts-loader`/`babel-loader` with the TS preset (TypeScript), `css-loader` (resolves `@import`/`url()`; `modules: true` for CSS Modules), `style-loader` (inject `<style>` in dev), `MiniCssExtractPlugin.loader` (real `.css` file in prod), `postcss-loader` (Autoprefixer, nesting), `sass-loader`, `type: "asset"` (replaces file-loader/url-loader: inline under 8 KB, emit otherwise), `@svgr/webpack` (SVG as React components).

### Plugins you'll meet

`HtmlWebpackPlugin` (generates the HTML with hashed tags), `MiniCssExtractPlugin`, `DefinePlugin` (compile-time constants; `EnvironmentPlugin` is sugar over it), `CopyWebpackPlugin` (static files), `BundleAnalyzerPlugin` (treemap of what's in each chunk), `webpack-manifest-plugin` (a JSON map of names to hashed files for servers to read; SSR apps need this to inject the right script tags), `ProvidePlugin`, `IgnorePlugin`, `ModuleFederationPlugin` (share code between separately deployed apps at runtime).

### Code splitting

- `import("./Chart.jsx")` → a separate chunk, loaded when the promise is awaited; React's `lazy` wraps it. `/* webpackChunkName: "chart" */` names it (44 of your files do).
- `optimization.splitChunks` moves shared and vendor modules into chunks so they're downloaded once and cached across pages.
- `runtimeChunk: "single"` isolates webpack's bootstrap so vendor hashes don't change when app code changes (`index.js` proves this: a build-id change alters only the app chunk's hash).
- For SSR, `@loadable/component` + its webpack plugin emit a stats file the server uses to include the right chunks (topics 22, 26).

### Development

`webpack --watch` rebuilds on change; `webpack-dev-server` serves from memory with live reload/HMR; `webpack-dev-middleware` + `webpack-hot-middleware` embed that into your own Express server (your SSR apps use these so the same server renders in dev). `react-refresh` keeps component state across edits.

### Source maps

`devtool` picks a trade-off between build speed and fidelity. Dev: `eval-cheap-module-source-map` (fast, line-accurate). Prod: `source-map` (separate `.map` files; upload them to New Relic/Sentry so production stack traces point at source, and don't serve them publicly) or `hidden-source-map` (no `//# sourceMappingURL` comment).

### Performance budgets and analysis

`performance.hints: "error"` fails the build when an asset or entrypoint exceeds the budget. `BundleAnalyzerPlugin` in `static` mode writes `report.html`: open it after every dependency addition; most bloat is one careless import (moment with all locales, lodash instead of lodash-es, a whole icon set). `webpack --json > stats.json` feeds other analyzers.

---

## 5. Babel

Babel parses JavaScript into an AST, runs plugins that rewrite it, and prints JavaScript. **Presets** are plugin bundles:

- `@babel/preset-env`: the syntax transforms (and polyfills) needed for your `browserslist` targets, nothing more. Options: `targets` (defaults to browserslist; `{ node: "current" }` for tests), `useBuiltIns: "usage"` + `corejs: 3` (inject `import "core-js/modules/…"` for the APIs each file uses; `"entry"` replaces one `import "core-js"` with the needed ones; `false` leaves polyfills to you), `modules: false` (keep ESM for the bundler to tree-shake), `bugfixes: true`.
- `@babel/preset-react`: JSX → `jsx()` calls (`runtime: "automatic"`) or `React.createElement` (`classic`).
- `@babel/preset-typescript`: strips types (no checking).

Plugins you'll see in your `.babelrc` files: `@babel/plugin-transform-runtime` (import helpers from `@babel/runtime` once instead of inlining them in every file; also aliases `regeneratorRuntime` for async/await on old targets), `babel-plugin-module-resolver` (import aliases, mirrored in webpack and Jest), `babel-plugin-styled-components`, `babel-plugin-istanbul` (coverage).

`babel.config.cjs` at the root applies to the whole project (including `node_modules` if configured); `.babelrc` applies per package. `api.env()` lets one config serve test (Node target, CJS modules for Jest) and build (browser targets, ESM). `babel-loader`'s `cacheDirectory: true` makes rebuilds fast.

`index.js` compiles `src/legacy.js` three times and prints the injected `core-js` imports plus, via `core-js-compat`, which resolved targets need each one. For this folder's browserslist (`> 0.5%, last 2 versions, not dead, not op_mini all`) no **syntax** is transformed: every target **Babel knows about** has `?.`, `??` and class fields, which is the point of targeting real browsers rather than "ES5". The qualifier matters: the resolved list also contains KaiOS 2.5, which lacks `?.`, and Babel silently ignores browsers it has no data for (§15.1 measures this). A few **polyfills** remain, and the reasons are instructive:

- `web.structured-clone`: core-js's compatibility data is stricter than caniuse. It marks `structuredClone` unsupported wherever the implementation has spec bugs, so even current Chrome, Safari and Firefox receive the polyfill. If you disagree, exclude it with preset-env's `exclude: ["web.structured-clone"]`.
- `es.iterator.map` / `es.iterator.constructor`: the resolved list still contains Chrome 109 (the last Chrome for Windows 7/8.1, still above 0.5% of traffic; run `npx browserslist` to see the list), which lacks iterator helpers. The polyfill is injected although the code only calls `.map(` on an array, because core-js's usage detection works by **name**: it cannot know the receiver is not an iterator.

For a legacy target (`chrome 60, safari 11`, passed as a top-level `targets` option that overrides browserslist) you see `#count` rewritten to a `WeakMap`, `?.`/`??` expanded, and `es.array.at`, `es.string.at-alternative`, the iterator polyfills and more imported. For Node current, nothing changes except modules to CommonJS. The resolved list moves as `caniuse-lite` updates (`npx update-browserslist-db@latest`), so bundle size drifts between installs; pin and review it like any dependency.

A gotcha this folder hit for real: `corejs: 3` (or `{ version: 3 }`) tells Babel to assume core-js **3.0**, so any polyfill added in a later minor (`Array.prototype.at` 3.14, `structuredClone` 3.20) is silently skipped. Always pin the minor you installed: `corejs: { version: "3.51" }`. Babel prints a warning about this only when `corejs` is missing entirely.

---

## 6. Environment variables and feature flags at build time

`DefinePlugin` replaces identifiers **textually** at build time: `__BUILD_ID__` becomes `"A"`, `process.env.FEATURE_BANNER` becomes `"off"`. After replacement, `if ("off" !== "on") return null;` is a constant condition and the minifier deletes the other branch, so a disabled feature costs zero bytes (`index.js` proves the banner text is absent). Always `JSON.stringify` the values (they're code, not strings). `mode` sets `process.env.NODE_ENV` automatically; React and many libraries ship dev-only code behind it (topic 22's 1 MB vs 170 KB). Vite exposes `import.meta.env.VITE_*` the same way. Secrets must never go through this: anything defined ends up in the public bundle.

---

## 7. Rollup: libraries and dual packages

Rollup pioneered tree-shaking and produces **flat, readable ESM**, which is why libraries (component libraries, SDKs, analytics data layers) use it, and why Vite uses it for production builds. `rollup.config.mjs` takes one input and emits `index.mjs` (ESM, for bundlers and modern Node) and `index.cjs` (for `require`). For a library:

- Mark peer dependencies `external` (React, your design-system packages) so consumers don't get duplicate copies.
- Keep **ESM with no side effects** (`"sideEffects": false` in `package.json`) so consumers can tree-shake; `index.js` bundles a consumer that imports one function and shows the others vanish.
- Declare entry points in `package.json`'s `exports` with `import`/`require` conditions and `types` (topic 14 §4); publish `dist/` only (`files` field).
- Plugins when needed: `@rollup/plugin-node-resolve`, `@rollup/plugin-commonjs`, `@rollup/plugin-babel`, `@rollup/plugin-terser`, `rollup-plugin-dts`. **tsup** wraps esbuild for the same job with zero config.

---

## 8. esbuild, SWC, Vite

- **esbuild** (Go): bundles, minifies, transpiles JSX/TS 10–100× faster than webpack+Babel. No browserslist-driven polyfills (only a syntax `target`), a smaller plugin ecosystem, no HMR server of its own. Used directly in topics 22, 23, 26, and under Vite.
- **SWC** (Rust): a Babel replacement (`@swc/core` in 6 of your manifests) used by Next.js and `@swc/jest`.
- **Vite**: dev server serving native ESM with esbuild transforms (instant start, fast HMR) + Rollup for production builds. Config is small (`vite.config.js` with plugins like `@vitejs/plugin-react`), conventions replace most webpack settings, `import.meta.env` for env vars, CSS Modules and assets built in. Many newer apps use Vite/Vitest; Next.js apps use Turbopack/webpack internally. Migrating a webpack app to Vite mostly means deleting config, with care around aliases, `process.env` usage, and legacy browser support (`@vitejs/plugin-legacy`).
- **Parcel** (zero-config), **Rspack** (webpack-compatible, Rust) are the other names you'll meet.

Pick: Vite for new apps, Rollup/tsup for libraries, webpack where you already have it and need its ecosystem (module federation, exotic loaders, SSR plugins).

---

## 9. Long-term caching

Hashed filenames + `Cache-Control: public, max-age=31536000, immutable` on the CDN mean returning users download nothing that didn't change; the HTML (short cache or `no-cache`) references the new hashes. Requirements: content hashes (`[contenthash]`), stable vendor chunks (`runtimeChunk: "single"`, deterministic module ids, which webpack 5 does by default), and a `publicPath` pointing at the CDN (for example `https://www.example.com/assets/`, with a separate host for test). `serve.js` applies immutable caching to hashed names only.

---

## 10. Aliases, consistently

An import alias must be known to every tool that resolves imports: `webpack.resolve.alias`, Babel's `module-resolver` (for Jest/Node), `tsconfig.paths` (for TypeScript and the editor), Jest's `moduleNameMapper`, ESLint's import resolver, Vite's `resolve.alias`. Define them once in a shared file and import it into each config. "Works in the build, fails in tests" is almost always an alias defined in one place (topic 14 §6.10).

---

## 11. Troubleshooting

| Symptom | Usual cause |
|---------|-------------|
| `Module not found: Can't resolve './x'` | missing extension in `resolve.extensions`, wrong alias, case-sensitive filesystem in CI |
| `You may need an appropriate loader to handle this file type` | a rule is missing (CSS, images, TS) |
| `Unexpected token <` | JSX reached the browser or a loader isn't applied to that path |
| works locally, blank page on CDN | `publicPath` wrong; chunks 404 |
| `regeneratorRuntime is not defined` | async/await transpiled without the runtime helper (add `transform-runtime` or targets that support it) |
| huge bundle | check the analyzer: moment/lodash/polyfills for everything/duplicate React |
| hash changes on every build | non-deterministic input (dates in code, `Math.random` in config), `runtimeChunk` not isolated |
| HMR not working | missing `react-refresh`, server not proxying `__webpack_hmr` |
| `process is not defined` in the browser | webpack 5 no longer polyfills Node globals; use `DefinePlugin` for specific values |

---

## 12. Common mistakes

- Shipping the development build (`mode` missing; 1 MB React).
- Secrets in `DefinePlugin`/`VITE_*` variables.
- `useBuiltIns: "entry"` without importing core-js, or `"usage"` with `corejs: 3` instead of the installed minor (`"3.51"`): newer polyfills are never injected.
- Checking build output for a string that also appears in a comment (this folder's runner once reported `?.` as "not rewritten" because the source file's header comment mentions it). Strip comments or minify before asserting on output.
- `modules: "commonjs"` in preset-env for the browser build (kills tree-shaking).
- Importing a whole library for one function (`import _ from "lodash"`).
- Letting CSS/images bypass the graph (unhashed, uncached, broken paths).
- Aliases defined in one tool only.
- `[hash]`/`[chunkhash]` instead of `[contenthash]`.
- Serving source maps publicly or not uploading them to the APM.
- No bundle budget, so growth is noticed by users.
- Treating the build as magic: when it breaks, read the config top to bottom; it's just a function.

---

## 13. Exercises

See `exercises.js` for the full list and hints. Beginner: read the generated HTML, change browserslist, enable the banner flag, add an image asset, rename and watch hashes, decode a loader error. Intermediate: a second entry, CSS Modules, transform-runtime, aliases in two tools, source-map inspection, budgets that fail the build, Rollup externals and terser, esbuild metafile analysis. Advanced: a dual package consumed from ESM and CJS, long-term caching observed in the Network tab, webpack-dev-middleware in Express, differential loading with `type="module"`/`nomodule`, a Vite migration comparison, a module-federation write-up, and a minimal bundler of your own.

---

# Expert layer

Every output below is printed by the labs in `deep/` (runner step 5). Timings are one run on one machine: compare rows with each other.

## 14. What webpack builds before it writes a file

`deep/webpack-internals.mjs` builds `src/` in production mode and reads webpack's **Stats** object, the same data the bundle analyzer and `webpack --json` use.

### 14.1 The module graph

```
top-level modules in stats: 165; by moduleType: {"javascript/esm":4,"javascript/dynamic":128,"javascript/auto":15,"css/mini-extract":1,"runtime":17}
  package     modules  source bytes
  react-dom         3        133667
  core-js         128        114777
  react             4          8193
  (your src)       10          7432
  scheduler         2          4433
  css-loader        4          3407

who pulled each polyfill in (stats reasons → the importing module):
  ~/core-js/modules/es.json.stringify.js       ← ./src/index.jsx (harmony side effect evaluation)
  ~/core-js/modules/es.iterator.constructor.js ← ./src/components/Chart.jsx (harmony side effect evaluation), ./src/legacy.js (harmony side effect evaluation)
  ~/core-js/modules/es.iterator.map.js         ← ./src/components/Chart.jsx (harmony side effect evaluation), ./src/legacy.js (harmony side effect evaluation)
  ~/core-js/modules/web.dom-exception.stack.js ← ./src/legacy.js (harmony side effect evaluation)
  ~/core-js/modules/web.structured-clone.js    ← ./src/legacy.js (harmony side effect evaluation)
```

Every file webpack touches becomes a **module** with a type (`javascript/esm` for real ES modules, `javascript/dynamic` for CommonJS, `javascript/auto` when webpack must guess, CSS modules, and webpack's own **runtime** modules) and a list of **reasons**: the import statements that pulled it in. Here the app's 7 KB of source pulls in 115 KB of core-js through 128 modules, and the reasons say exactly which source file asked for each polyfill. One trap when reading them: after scope hoisting, a concatenated module (`./src/index.jsx + 3 modules`) repeats the reasons of every module inside it, so the lab credits a wrapper's reason to its root module only when no inner module reports the same import. "Why is this in my bundle?" is always answered by reasons.

### 14.2 The chunk graph

```
  chunk    id   kind             modules  source bytes  files
  chart     65  async                  1           657  chunks/chart.a216de23.js
  vendors   96  initial              137        261070  vendors.a1706413.js
  runtime  121  entry (runtime)       13          6988  runtime.9584ecf9.js
  app      524  initial                5          4699  app.49d1c2f4.css app.da36e9f0.js
entrypoint "app" loads, in order: runtime → vendors → app
async chunk "chart": parents vendors, runtime, app — it can rely on modules those chunks already loaded
```

Modules are then grouped into **chunks**: the entry chunk, chunks split off by `splitChunks` (vendors), the runtime chunk, and one async chunk per `import()`. An entrypoint is an ordered list of initial chunks the HTML must load; async chunks know their parents, so a lazily loaded chunk never re-downloads React. Chunk ids are deterministic numbers in production (§17.2).

### 14.3 Scope hoisting and its bailouts

```
"./src/index.jsx + 3 modules": ./src/index.jsx, ./src/components/Banner.jsx, ./src/legacy.js, ./src/lib/format.js became ONE function scope
  ./src/index.jsx + 3 modules: ModuleConcatenation bailout: Cannot concat with ~/react-dom/client.js: Module ~/react-dom/client.js is not in the same chunk(s) …
  ~/core-js/internals/export.js: CommonJS bailout: module.exports is used directly at 25:0-14
  css ./node_modules/css-loader/dist/cjs.js!./src/styles.css: ModuleConcatenation bailout: Module Concatenation is not implemented for CssModule
```

In production, `ModuleConcatenationPlugin` merges ES modules of the same chunk into one function scope ("scope hoisting"): fewer wrapper functions, faster startup, better minification. Each **bailout** explains why a module stayed separate: it lives in another chunk, it is CommonJS, it uses `module.id`, it is CSS. A bundle full of CommonJS bailouts is a sign your dependencies ship CommonJS.

### 14.4 Modules skipped entirely

```
./src/lib/index.js is in no chunk: ModuleConcatenation bailout: Module is not in any chunk
usedExports of ./src/lib/format.js: ["formatPrice"] of provided ["formatBytes","formatPercent","formatPrice"]
```

`index.jsx` imports `formatPrice` from the barrel `src/lib/index.js`, yet the barrel is in no chunk: webpack followed the re-export straight to `format.js`. In production, `optimization.sideEffects` defaults to `true`, which uses package.json `sideEffects` flags **and** analyses code; a barrel with only re-exports and a constant has nothing to keep (in development the default is `"flag"`: flags only). `usedExports` then lets the minifier drop `formatBytes` and `formatPercent`.

### 14.5 The runtime

```
13 runtime modules in the runtime chunk (6988 bytes before minification):
  jsonp chunk loading 3194 · load script 1509 · chunk loaded 587 · ensure chunk 326 · define property getters 314 · …
chunk filename map inside runtime.9584ecf9.js: o.u=e=>"chunks/chart.a216de23.js"
chunks/chart.a216de23.js starts with: "use strict";(self.webpackChunkjslearn_27_build_tooling=self.webpackChunkjslearn_27_build_tooling||[]).push([[65],{629…
target: "browserslist" → output.environment: {"const":true,"arrowFunction":true,"destructuring":true,"optionalChaining":false,"dynamicImport":false,"module":false}
same build with target ["web","es5"]: runtime 2928 bytes (was 2696); arrow functions in runtime: false (was true)
```

The runtime is webpack's own small module system: it maps chunk ids to file names (`o.u`), injects `<script>` tags for async chunks, and receives them through a global array named after your package (`self.webpackChunkjslearn_27_build_tooling`), so two webpack apps on one page need different `output.uniqueName`s. Webpack writes the runtime in the syntax your **targets** allow; note `optionalChaining: false`, which §15 explains.

### 14.6 What is in vendors

```
  package    minified bytes  gzip (per module, summed)
  react-dom          128705                      41408
  core-js             35371                      25554
  react                6997                       2949
  scheduler            3820                       1626
vendors file: vendors.a1706413.js 171.6 KB minified (56.9 KB gzip)
```

React DOM dominates, and the polyfills are the second biggest item: worth knowing before arguing about a 2 KB dependency.

---

## 15. Targets: one list, three interpretations

### 15.1 What each tool believes

```
browserslist [...] resolves to 35 versions in 14 families: and_chr, and_ff, and_qq, and_uc, android, chrome, edge, firefox, ios_saf, kaios, op_mob, opera, safari, samsung
Babel's resolved targets (9 families): android 156.0.0, chrome 109.0.0, edge 154.0.0, firefox 157.0.0, ios 18.5.0, opera 138.0.0, opera_mobile 80.0.0, safari 26.6.0, samsung 30.0.0
families Babel merges into another: and_chr → chrome, and_ff → firefox, ios_saf → ios, op_mob → opera_mobile
families Babel has no data for, silently dropped: and_qq, and_uc, kaios
core-js-compat's own targets parser drops: and_qq, and_uc, kaios (and maps and_ff → firefox-android)
getTargets({ browsers: ["kaios 2.5"] }) alone → {} (an EMPTY target set, which preset-env treats as "transform everything")

  target       webpack thinks optional chaining is supported  Babel keeps ?. for a list with only this target + chrome 120
  kaios 2.5    false                                          true
  and_uc 15.5  true                                           true
  and_qq 14.9  true                                           true
  chrome 109   true                                           true
with "not kaios <= 2.5" added: kaios 3.0-3.1; webpack runtime optionalChaining: true
```

The same browserslist query is interpreted three ways. **browserslist** resolves it to concrete versions (including KaiOS 2.5, a Firefox-48-era feature phone browser). **Babel** maps those versions to its own compatibility data: it folds the mobile Chrome and Firefox entries into `chrome` and `firefox`, and silently drops the families it has no data for (KaiOS, UC Browser, QQ). **core-js-compat** drops the same three (it keeps Firefox for Android as `firefox-android`). **webpack** uses caniuse-based data and does know KaiOS 2.5 lacks optional chaining, which is why its runtime avoids `?.`. Result: your **application code** keeps `?.` (Babel saw no target needing a transform) while the list promises KaiOS 2.5 support, and the page would throw a syntax error there. Decide explicitly: exclude what you don't support (`not kaios <= 2.5`) or add explicit targets Babel understands.

### 15.2 Polyfill strategies, measured

| Strategy | Targets | core-js modules | Bundle of `legacy.js` + polyfills |
|----------|---------|-----------------|-----------------------------------|
| `useBuiltIns: "usage"` | project browserslist | 4 | 35.6 KB (14.3 KB gzip) |
| `useBuiltIns: "entry"` + `import "core-js/stable"` | project browserslist | 82 | 99.8 KB (38.6 KB gzip) |
| `useBuiltIns: false` | project browserslist | 0 | 0.3 KB |
| `useBuiltIns: "usage"` | chrome 60, safari 11 | 16 | 51.3 KB (20.4 KB gzip) |
| `useBuiltIns: "entry"` + `import "core-js/stable"` | chrome 60, safari 11 | 151 | 178.9 KB (68.9 KB gzip) |
| `useBuiltIns: false` | chrome 60, safari 11 | 0 | 2.3 KB |

`"entry"` polyfills everything the **targets** lack, whether the code uses it or not; `"usage"` polyfills what each **file** references, detected by name (so `.map(` pulls iterator helpers, §5); `false` ships nothing and leaves old browsers broken unless something else polyfills. `"usage"` is the right default for apps; libraries should not polyfill globals at all (leave it to the app, or use the `usage-pure` method of the polyfill plugins, §24).

---

## 16. Babel inside

### 16.1 parse → transform → generate

```
"const total = items.filter(i => i.inStock)?.length ?? 0;" parses into 17 AST nodes: Program › VariableDeclaration › VariableDeclarator › Identifier › LogicalExpression › OptionalMemberExpression › CallExpression › MemberExpression › …
transformed for chrome 60 and generated:
  var _items$filter$length, _items$filter;
  const total = (_items$filter$length = (_items$filter = items.filter(i => i.inStock)) === null || _items$filter === void 0 ? void 0 : _items$filter.length) !== null && _items$filter$length !== void 0 ? _items$filter$length : 0;
```

Babel parses source into an **AST** (a tree of typed nodes), plugins visit and rewrite nodes, and the generator prints code back. Presets are lists of plugins; preset-env picks the plugins your targets need. The output shows why transpiled `?.`/`??` is larger and slower: every link becomes a temporary variable and two comparisons.

### 16.2 A custom plugin

```
input:
  export function placeOrder(cart) {
    console.debug('cart', cart);
    if (__DEV__) validateDeeply(cart);
    return cart.total;
  }
  export function report(__DEV__) {      // a parameter named __DEV__ is a local binding: left alone
    console.log(__DEV__);
  }
output:
  export function placeOrder(cart) {
    if (false) validateDeeply(cart);
    return cart.total;
  }
  export function report(__DEV__) { … console.log(__DEV__); }
plugin metadata: removed 1 console.debug call(s); the shadowed __DEV__ binding was respected (path.scope.hasBinding)
```

A plugin is a function returning a **visitor**: methods named after node types (`CallExpression`, `Identifier`) receive a `path` (the node plus its parent, scope and editing methods such as `remove()` and `replaceWith()`). Scope awareness is what makes a plugin safe: the parameter called `__DEV__` is a different variable and must not be replaced, which a regex find-and-replace can't express. (`DefinePlugin` respects scope too, because it only replaces free identifiers; a Babel plugin earns its place when you need more than replacing a constant, such as deleting `console.debug` calls.) Plugins can report through `state.file.metadata`. Typical in-house plugins: strip debug code, inject build information, rewrite imports to a CDN path, instrument functions for analytics.

### 16.3 Assumptions

```
chrome 60 output: 849 chars by default, 194 chars with assumptions { setPublicClassFields, setSpreadProperties, noDocumentAll }
  default class field:  _defineProperty(this, "items", [])
  with assumptions:     this.items = []
```

`assumptions` (the successor of "loose mode") let Babel emit smaller code by trusting facts about your code: class fields may be assigned rather than defined, spread may use `Object.assign`, `document.all` is never tested. They change semantics (assignment calls inherited setters; `defineProperty` does not) and nobody checks them, so enable each one deliberately.

---

## 17. Long-term caching under real edits

### 17.1 Which file names change

```
  edit                                app.css  app.js   chart.js  runtime.js  vendors.js
  Chart.jsx (the lazy chunk) changed  ·        ·        CHANGED   CHANGED     ·
  styles.css changed                  CHANGED  ·        ·         ·           ·
  index.jsx (app code) changed        ·        CHANGED  ·         ·           ·
  nothing changed (rebuild)           ·        ·        ·         ·           ·
```

`[contenthash]` follows each file's own bytes, so an edit invalidates only what changed, and a rebuild of the same source reproduces the same names. The runtime changes whenever any **async chunk's file name** changes, because it holds the id → file map (§14.5): keep it as its own small chunk.

### 17.2 Module ids decide whether vendors survive

```
  optimization.moduleIds  id of react/index.js before → after  vendors hash after adding one CommonJS module to the app  app hash
  deterministic           6326 → 6326                          unchanged                                                 CHANGED
  natural                 79 → 80                              CHANGED                                                   CHANGED
```

Module ids are written into every chunk. With order-based ids, adding one module to the app renumbered React's modules and changed the vendors file name, so every returning visitor downloaded React again for an unrelated change. webpack 5's production default `"deterministic"` derives ids from module paths. (An added ES module is concatenated into its importer and gets no id of its own, so the lab adds a CommonJS file to make the shift visible.) webpack 4 used order-based ids; `HashedModuleIdsPlugin` was the standard fix.

### 17.3 Without a runtime chunk

```
runtimeChunk: false, Chart.jsx edited → app.js CHANGED (the runtime and its chunk map now live inside the app chunk), vendors.js unchanged
```

---

## 18. Tree shaking: what can and cannot be removed

A consumer imports one function from a small library (`price.js`, an `analytics.js` with an initialisation side effect, a big unused data table, a factory call), packaged six ways:

| Library variant | Bytes | Analytics init kept | Unused data kept | Unused factory call kept | `/*#__PURE__*/` call kept |
|-----------------|-------|---------------------|------------------|--------------------------|---------------------------|
| ESM, no `sideEffects` field | 160 | true | false | true | false |
| ESM, `"sideEffects": false` | 57 | **false** | false | false | false |
| ESM, `"sideEffects": ["./analytics.js"]` | 57 | **false** | false | false | false |
| ESM, `"sideEffects": ["./index.js", "./analytics.js"]` | 123 | true | false | false | false |
| CommonJS, `exports.x = …` | 290 | true | false | n/a | n/a |
| CommonJS, `module.exports = { … }` | 7,801 | true | **true** | n/a | n/a |

- **Unused exports of pure code disappear anyway** (webpack marks them unused, the minifier drops them). A top-level call might have effects and stays, unless annotated `/*#__PURE__*/`, which is why libraries annotate factory calls.
- **`sideEffects` lets webpack skip whole modules.** With `false`, `analytics.js` and its initialisation vanished: if the app relied on it, the build is now broken with no error. Listing only `./analytics.js` did **not** save it, because it is reachable only through the barrel `index.js`, which the list declares side-effect free: webpack skipped the barrel and everything only the barrel imports. The flag is a promise about every file in the package.
- **CommonJS:** webpack 5 analyses simple `exports.x = …` assignments, but `module.exports = { … }` kept all 7.6 KB of unused data. Prefer ESM dependencies.

---

## 19. How bundlers read a package's `exports`

```
package.json: "main": "./main.cjs", "module": "./module-field.mjs", "exports": { ".": { "browser", "import", "require", "default" } } (in that order)
  tool and target              resolved file
  webpack 5, target "web"      browser-first/browser.mjs
  webpack 5, target "node"     browser-first/esm.mjs
  esbuild, platform "browser"  browser-first/browser.mjs
  esbuild, platform "node"     browser-first/esm.mjs
  Node 24, import              browser-first/esm.mjs
  Node 24, require             browser-first/cjs.cjs
```

When `exports` exists, `main` and `module` are ignored by all of them. Each tool walks the conditions object **in key order** and takes the first key in its active condition set: bundlers targeting browsers add `browser`, Node never does. The order of keys in a library's `exports` is therefore part of its behaviour.

The dual-package hazard (topic 14 §4.4) exists inside bundles too:

```
first, a trap: src/mixed.js uses import AND require, in a package with "type": "module" → webpack parses .js as strict ESM,
  bundles only import-first/esm.mjs, and leaves the call untouched: output contains require("import-first"): true
an app where uses-import.mjs imports "import-first" and uses-require.cjs requires it: the bundle contains import-first/esm.mjs AND import-first/cjs.cjs
running it: {"viaImport":"import-first/esm.mjs","viaRequire":"import-first/cjs.cjs","importCounter":3,"requireCounter":2}
```

Two copies of the library in one bundle, two counters: twice the bytes and split state (two stores, two event buses, failing `instanceof`). And the trap: in a `"type": "module"` package, webpack treats `.js` files as strict ES modules, where `require` is just an unknown global, so it is left in the output to fail at run time. Find duplicates with the bundle analyzer or `npm ls <pkg>`; fix them with one module format per package, an ESM wrapper over the CJS build, or a condition order that makes both paths agree.

---

## 20. Source maps and the persistent cache

| `devtool` | Build ms | JS bytes | `.map` bytes | `sourceMappingURL` comment | Original JSX in the map | Sources in the map |
|-----------|----------|----------|--------------|----------------------------|-------------------------|--------------------|
| `false` | 1057 | 180541 | 0 | no | - | - |
| `eval` | 187 | 290580 | 0 | no | - | - |
| `eval-cheap-module-source-map` | 237 | 716811 | 0 | no | inline (eval) | - |
| `cheap-module-source-map` | 1070 | 180715 | 293841 | yes | true | 4 paths + contents |
| `source-map` | 1074 | 180715 | 566830 | yes | true | 4 paths + contents |
| `hidden-source-map` | 1074 | 180541 | 566830 | **no** | true | 4 paths + contents |
| `nosources-source-map` | 1049 | 180715 | 287041 | yes | false | 4 paths, **no contents** |

- For production, `source-map` or `hidden-source-map` (identical maps; hidden omits the comment so browsers never request them): upload the `.map` files to your error tracker or APM and don't serve them. `nosources-source-map` gives line numbers without shipping your source.
- `cheap-*` maps lines but not columns (half the size); `eval` wraps each module in `eval()` with only a `//# sourceURL` comment (no map), and the `eval-*-source-map` variants add an inline map per module: fast rebuilds in development, never in production.

```
  build                                                     ms
  --------------------------------------------------------  ----
  no persistent cache                                       1050
  cache: { type: "filesystem" }, first build (empty cache)  1623
  cache: { type: "filesystem" }, second build (warm cache)    62
cache folder: 4511.2 KB
```

The persistent cache costs a little on a cold build and saves almost everything on a warm one. It is invalidated per module by content, and as a whole by `buildDependencies` (list the config file, or a config change will reuse stale results). In CI, keep `cacheDirectory` between runs, keyed on the lockfile and config (topic 29).

---

## 21. webpack 4 on a modern Node, and the move to webpack 5

```
Node v24.21.0: crypto.createHash("md4") → ERR_OSSL_EVP_UNSUPPORTED: error:0308010C:digital envelope routines::unsupported
with --openssl-legacy-provider → md4 works

  webpack  no flags                                               NODE_OPTIONS=--openssl-legacy-provider
  4.46.0   error:0308010C:digital envelope routines::unsupported  OK
  4.47.0   OK                                                     OK
  5.112.2  OK                                                     OK
webpack 4.47's lib/util/createHash.js: case "md4" loads ./hash/md4 (a WebAssembly md4), and only "native-md4" calls crypto.createHash("md4")
```

Node 17 moved to OpenSSL 3, which disables MD4. webpack 4 hashed modules with MD4 through Node's crypto, so builds crashed with `error:0308010C`. The workaround spread everywhere: `NODE_OPTIONS=--openssl-legacy-provider`. **Many codebases still pass that flag** in their build scripts, even when their lockfiles pin webpack **4.47.0** and **5.111.1**, both of which hash without native MD4. The flag re-enables legacy algorithms for the whole Node process, so it is worth testing removal in a branch (an old loader or plugin computing MD4 itself would still need it; the build will tell you).

```
import { join } from "path" in browser code: webpack 4 → OK, bundle 5200 bytes, silently including path-browserify/index.js and process/browser.js
webpack 5 → Module not found: Can't resolve 'path' … BREAKING CHANGE: webpack < 5 used to include polyfills for node.js core modules by default.
  This is no longer the case. Verify if you need this module and configure a polyfill for it.
```

| Area | webpack 4 | webpack 5 |
|------|-----------|-----------|
| Module ids in production | numeric by occurrence order (shift when modules are added, §17.2); `HashedModuleIdsPlugin` was the usual fix | `"deterministic"` by default |
| Node core modules | polyfilled automatically (`node-libs-browser`) | none: `resolve.fallback` on purpose |
| Persistent cache | plugins (`hard-source-webpack-plugin`, `cache-loader`) | `cache: { type: "filesystem" }` built in |
| Assets | `file-loader` / `url-loader` / `raw-loader` | `type: "asset"`, `"asset/resource"`, `"asset/inline"`, `"asset/source"` |
| `output.hashFunction` default | `md4` via Node crypto (4.47: its own WebAssembly MD4) | `md4` via its own WebAssembly implementation; `"xxhash64"` with `experiments.futureDefaults` |
| `compiler.close()` | absent | call it when done, to flush caches |

---

## 22. Five toolchains, one app

| Toolchain | Build ms (median of 3) | JS files | JS bytes | JS gzip | core-js in output |
|-----------|------------------------|----------|----------|---------|-------------------|
| webpack 5 + babel-loader (this topic's config) | 1031 | 4 | 180,238 | 60,152 | yes |
| same, `optimization.minimize: false` | **78** | 4 | 281,940 | 78,585 | yes |
| webpack 5 + swc-loader | 974 | 4 | 176,588 | 58,616 | yes |
| Rspack 2 (Rust, webpack-compatible API) | 57 | 4 | 177,116 | 58,719 | yes |
| esbuild | 80 | 3 | 145,536 | 46,996 | no |
| Vite 8 (Rolldown + oxc) | 41 | 2 | 143,828 | 46,514 | no |

- **Where webpack's time goes here:** turning minification off took the build from 1031 ms to 78 ms, so Terser was over 90% of it; replacing Babel with SWC inside webpack saved almost nothing. Measure before you migrate: for this app the obvious experiment is a faster minifier (esbuild or SWC through `optimization.minimizer`), which exercise 30 asks you to measure.
- **Rspack** accepted a webpack-shaped config (loaders, `splitChunks`, `DefinePlugin`, CSS extraction) and built the same chunks in 57 ms, with core-js polyfills from its built-in SWC loader (SWC's compatibility data picked 4 of Babel's 5 modules for this app; it skipped `es.json.stringify`): the lowest-risk speed-up for a large webpack codebase.
- **esbuild and Vite are smaller only because they never add polyfills**: they lower syntax to a target and stop. Comparing bundle sizes across tools without checking polyfills compares different products.

---

## 23. Extending webpack yourself

```
loader warning: TODO(release-blocker) found in greeting.txt.js
loader replacement: dist/main.js contains "2026-11-23": true, "__BUILD_DATE__": false
plugin asset build-report.json: { "sizes": { "main.js": 2697, "733.chunk.js": 117 }, "modules": 11 }
hook order seen by the plugin:
  compiler.hooks.environment
  compiler.hooks.afterEnvironment
  compiler.hooks.beforeRun
  compiler.hooks.run
  compiler.hooks.compile
  compiler.hooks.thisCompilation → new Compilation
  compiler.hooks.make
    compilation.hooks.seal (module graph done, chunks next)
    compilation.hooks.processAssets (stage REPORT)
  compiler.hooks.afterCompile
  compiler.hooks.emit
  compiler.hooks.afterEmit
  compiler.hooks.done
budget 100 bytes → hasErrors true: main.js is 2697 bytes, over the 100-byte budget | 733.chunk.js is 117 bytes, over the 100-byte budget
```

- A **loader** is `function (source) { … return source }` running once per matching module with a context (`this.getOptions()`, `this.resourcePath`, `this.emitWarning()`, `this.cacheable()`). Keep loaders pure functions of their input so caching works.
- A **plugin** is an object with `apply(compiler)` that taps hooks. The `Compiler` lives for the whole process (and across watch rebuilds); each build creates a `Compilation` holding modules, chunks and assets. Adding or checking assets belongs in `compilation.hooks.processAssets` at the right stage (`PROCESS_ASSETS_STAGE_REPORT` for reports and budgets). Pushing to `compilation.errors` fails the build properly.
- HtmlWebpackPlugin, MiniCssExtractPlugin, DefinePlugin and the analyzer are all built on these hooks: reading one of them is the fastest way to learn the API.

---

## 24. Babel 8

```
@babel/core 7.29.13 vs 8.1.3; Babel 8 package: "type": "module", engines.node: "^22.18.0 || >=24.11.0"
  version and config                                            result
  Babel 7: preset-env { useBuiltIns: "usage", corejs: "3.51" }  16 core-js imports
  Babel 8: same options                                         The 'useBuiltIns' option has been removed. Please use babel-plugin-polyfill-corejs3 instead.
  Babel 8: polyfill plugin, targets still on preset-env         6 core-js imports (the plugin never saw them: it used the browserslist in package.json)
  Babel 8: polyfill plugin + TOP-LEVEL targets                  14 core-js imports
same polyfills: no (only Babel 7: es.array.push, es.regexp.exec; only Babel 8: none)
kaios still dropped in Babel 8: true
```

Babel 8 (installed in the `deep/babel8` workspace) is ESM-only and needs Node 22.18+ or 24.11+. The breaking change for configs like this topic's: **preset-env no longer injects polyfills**. Configs that name preset-env directly are easy to audit. The harder case is configs that go through a shared company preset: one real preset (version 0.3.22) calls `api.assertVersion("^7.0.0")` and passes `useBuiltIns: "usage"` to preset-env unless `corejs: false`, so it refuses to run under Babel 8 at all; a Babel 8 move starts with a new version of the shared preset. Move polyfilling to `babel-plugin-polyfill-corejs3` (`method: "usage-global"` matches the old `"usage"`), and move `targets` to the **top level** of the Babel config: the plugin does not read preset-env's options, so the lab's first attempt silently fell back to the project browserslist and injected 6 polyfills instead of 14. Re-run a comparison like `deep/babel8.mjs` during the migration so the polyfill set does not change unnoticed.

---

## 25. Expert cheat sheet

```
stats       modules (type, reasons) → chunks (initial/async, parents) → entrypoints → assets · `webpack --json` · reasons answer "why is X here"
concat      scope hoisting merges ESM in one chunk · bailouts: other chunk, CommonJS, module.id, CSS
sideEffects production default true = flags + code analysis · barrel files skipped · "false" can delete real side effects
runtime     chunk id → file map, script loading, global webpackChunk<uniqueName> · written in your targets' syntax
targets     browserslist ≠ Babel ≠ core-js ≠ webpack: Babel/core-js drop kaios, and_uc, and_qq silently · `not kaios <= 2.5`
polyfills   usage (per file, by name) · entry (everything targets lack) · false (nothing) · pin corejs minor · libraries: don't
babel       parse → visitors on paths → generate · scope.hasBinding · state.file.metadata · assumptions = unchecked promises
caching     contenthash per file · runtime changes when chunk names do · deterministic ids keep vendors stable · runtimeChunk single
shaking     unused pure exports drop anyway · /*#__PURE__*/ for factory calls · module.exports = {…} defeats it · sideEffects lists must include barrels
exports     main/module ignored when exports exists · first matching key IN ORDER · bundlers add "browser" · duplicates = hazard in the bundle
            "type": "module" → .js is strict ESM, require() left untouched
maps        source-map / hidden-source-map in prod (upload, don't serve) · nosources = no code · cheap = lines only · eval* = dev
cache       cache: { type: "filesystem", buildDependencies: { config: [file] } } · warm 62 ms vs 1050 ms · persist in CI
webpack 4   ≤4.46 + Node ≥17 → error:0308010C (md4) · 4.47 has WASM md4 · --openssl-legacy-provider often a leftover · no Node polyfills in 5
speed       Terser was >90% of webpack's time here · Rspack: webpack API in Rust (57 ms) · esbuild/Vite: no polyfills, compare fairly
extend      loader = per-module function · plugin = apply(compiler) + hooks · processAssets stage REPORT · compilation.errors to fail
babel 8     ESM-only, Node 22.18+/24.11+ · useBuiltIns removed → babel-plugin-polyfill-corejs3 · targets at the top level
```

---

## 26. Expert exercises

22. **Reasons report.** Write a script that reads `webpack --json` stats and prints, for every node_modules package in the vendors chunk, its size and the chain of `reasons` back to your source file. Use it to explain every core-js module in the bundle.
23. **Target audit.** Write a check for CI that resolves the project's browserslist, lists the families Babel and core-js drop, and fails if any of them would need a syntax transform Babel isn't doing (use webpack's `browserslistTargetHandler` or caniuse data). Decide what to do about KaiOS 2.5 and record why.
24. **In-house Babel plugin.** Write a plugin that replaces `analytics.track("event", …)` calls whose event name is not in a JSON allow-list with a build error showing the file and line; test it with `@babel/core` on fixtures, including a shadowed `analytics` variable.
25. **Cache-friendly build.** Make three realistic edits (copy text, a dependency upgrade, a new lazy route) and record which file names change. Then change one setting at a time (`moduleIds`, `runtimeChunk`, `splitChunks` cache groups) and explain each difference in returning-visitor downloads.
26. **Tree-shaking forensics.** Take a real dependency (a component library or utility package), import one function, and use stats `usedExports`, `optimizationBailout` and the analyzer to explain every byte that survives. Propose `sideEffects` and `/*#__PURE__*/` changes to its maintainers.
27. **Dual package done right.** Rebuild `dist-lib/` so `exports` conditions are ordered safely, the ESM build wraps the CJS build (or vice versa), and a test bundles a consumer using both `import` and `require` with webpack and esbuild and proves one copy and one counter.
28. **Source maps in production.** Configure `hidden-source-map`, upload the maps to a local error-tracker stand-in (a small Express server that stores them), throw an error in the built app in Playwright (topic 25), and map the stack trace back to `src/` with the `source-map` package.
29. **webpack 4 retirement plan.** For a project that still passes `--openssl-legacy-provider`, remove the flag in a branch, run the build, and list what (if anything) fails. Then write the webpack 5 migration checklist for that repo from §21's table.
30. **Faster webpack.** Replace Terser with esbuild or SWC through `optimization.minimizer` and add the persistent cache; measure the production build before and after, and compare the output with Rspack's for the same config.
31. **Babel 8 migration.** Port `babel.config.cjs` to Babel 8 in the `deep/babel8` workspace (top-level `targets`, `babel-plugin-polyfill-corejs3`, an ESM config file), make `index.js`'s Babel report produce the same polyfills, and list every change.

---

## Further reading

- webpack: the manifest and runtime: https://webpack.js.org/concepts/manifest/
- webpack Stats data: https://webpack.js.org/api/stats/
- webpack tree shaking and `sideEffects`: https://webpack.js.org/guides/tree-shaking/
- Writing a loader / writing a plugin / compiler hooks: https://webpack.js.org/contribute/writing-a-loader/ , https://webpack.js.org/contribute/writing-a-plugin/ , https://webpack.js.org/api/compiler-hooks/
- Babel plugin handbook: https://github.com/jamiebuilds/babel-handbook
- Babel `assumptions`: https://babeljs.io/docs/assumptions
- Babel polyfill plugins: https://github.com/babel/babel-polyfills
- Node.js conditional exports: https://nodejs.org/api/packages.html#conditional-exports
- Rspack: https://github.com/web-infra-dev/rspack

## Further reading (foundations)

- webpack concepts: https://webpack.js.org/concepts/
- webpack caching guide: https://webpack.js.org/guides/caching/
- webpack code splitting: https://webpack.js.org/guides/code-splitting/
- Babel preset-env: https://babeljs.io/docs/babel-preset-env
- browserslist: https://github.com/browserslist/browserslist
- Rollup: https://rollupjs.org/introduction/
- esbuild: https://esbuild.github.io/
- Vite guide: https://vite.dev/guide/
- Publishing dual packages: https://nodejs.org/api/packages.html#dual-commonjses-module-packages
