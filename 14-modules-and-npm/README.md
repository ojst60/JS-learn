# 14. Modules and npm

**What you will learn:** why code is split into modules; the two module systems (CommonJS and ES modules) in full detail: exporting, importing, how Node resolves a specifier (including the `exports` and `imports` fields and self-referencing), caching, the module wrapper, circular dependencies, live bindings, dynamic `import()`, `import.meta`, top-level `await`, how a module graph is parsed, linked and evaluated, which files count as ESM, modules in browsers (import maps), loaders; how the two systems interoperate (`require(esm)`, `createRequire`, dual packages and their hazard); Node's built-in modules and globals; and npm end to end: every `package.json` field that matters, installing, the lockfile format, semver in full, scripts and lifecycle hooks, `npx`, npm vs Yarn vs pnpm vs Corepack, workspaces, path aliases, browser targets, publishing, registries and supply-chain security.

**Prerequisites:** topics 01–13. The examples span several files: `index.js` (CommonJS), `index.mjs` (ES modules), `lib/` (small modules the demos load), and a `package.json` with **no dependencies** that exists only so the `exports`/`imports` fields and self-referencing can be demonstrated. Every output quoted in these notes was produced by running those files on Node 24.

**Files:**

| Path | Purpose |
|------|---------|
| `index.js` | CJS demos: require, resolution, `exports`/`imports` fields, caching, wrapper, cycles, built-ins, interop, npm, package-manager layouts |
| `index.mjs` | ESM demos: import forms, namespace objects, live bindings, interop, dynamic import, `import.meta`, top-level await, evaluation order, cycles, syntax detection |
| `lib/math.cjs`, `lib/math.mjs` | the same tiny library in both systems |
| `lib/state.cjs`, `lib/state.mjs` | copied value vs live binding |
| `lib/cycle-*.cjs`, `lib/cycle-*.mjs` | circular dependencies in both systems |
| `lib/order-*.mjs` | evaluation order of a module graph |
| `lib/default-snapshot.mjs`, `lib/default-live.mjs` | `export default expr` vs `export { x as default }` |
| `lib/tla.mjs` | a module with top-level await |
| `lib/detected.js` | ESM syntax in a `.js` file (syntax detection) |
| `lib/exports-trap.cjs`, `lib/counter.cjs`, `lib/index.mjs`, `lib/data.json` | the `exports =` trap, caching, a barrel, JSON |
| `package.json` | `name`, `exports`, `imports`; deliberately no `"type"` field |

---

## 1. Why modules

A **module** is a file that owns its own scope and explicitly shares some of its contents. A classic `<script>` is not a module: everything it declares at the top level becomes a property of the global object, every script shares one namespace, and load order is the only structure. Modules give you:

- **No global pollution.** A variable in one file does not collide with the same name in another. Top-level `const x` in a module is invisible elsewhere.
- **Explicit dependencies.** The top of a file lists exactly what it needs, by name and location. Tools can follow those lists to build a **dependency graph**.
- **Encapsulation.** Only what is exported is visible. Everything else is private, without IIFE tricks (topic 08).
- **Reuse and distribution.** The same module can be imported by many files, tested in isolation, and published for others.
- **Static analysis.** Because ES module imports are declarations, tools can know the whole graph without running anything: dead-code elimination ("tree-shaking"), bundling, type checking, lint rules about unused imports (topics 27 and 29) all depend on this.

History, briefly:

| Era | Mechanism |
|-----|-----------|
| pre-2009 | `<script>` tags; everything global; IIFEs and namespace objects (`window.MyApp = {}`) for privacy |
| 2009 | **CommonJS** (CJS): `require` / `module.exports`. Node's original system. Synchronous, dynamic. |
| 2011 | AMD / RequireJS: `define([...], factory)`, asynchronous loading in browsers. Still alive in legacy code (topic 30: the cart page's Knockout client). UMD wrappers served both AMD and CJS. |
| 2015 | **ES modules** (ESM): `import` / `export`. The language standard. Browsers natively since 2017; Node fully since v12/14; `require(esm)` since v22.12. |

Today: **write ESM for new code**. You will still read and sometimes write CJS, because a large share of existing Node code and many packages use it, and you will meet AMD in legacy front-ends. This topic covers all the mechanics you need for the first two; topic 30 covers AMD.

---

## 2. CommonJS (CJS)

The default for `.js` files in Node when no nearby `package.json` says `"type": "module"` (and the file does not contain ESM syntax; see §3.8). All the `index.js` files in Part 1 are CJS.

### 2.1 Exporting

Each module has a `module` object with an `exports` property. Whatever `module.exports` refers to when the file finishes running is what `require` returns.

```js
// lib/math.cjs
function add(a, b) { return a + b; }
function multiply(a, b) { return a * b; }
const PI = 3.14159;

module.exports = { add, multiply, PI };       // export an object of named things (most common)

// Or attach one at a time:
module.exports.add = add;
exports.multiply = multiply;                   // `exports` is a local alias for module.exports

// Or export a single thing (function, class, value):
module.exports = add;
module.exports = class Calculator {};
```

**Gotcha:** `exports = { ... }` does **not** work. `exports` is a parameter of the module wrapper (§2.5) that starts out pointing at `module.exports`; reassigning the parameter changes nothing that `require` can see. `lib/exports-trap.cjs` proves it: `index.js` prints `{ works: '...' }` and the "broken" key is missing. Use `module.exports = ...` to replace the whole export; use `exports.x = ...` only to add properties.

Two patterns you will see in older code:

- **Exporting a function and hanging properties on it:** `module.exports = createApp; module.exports.version = "1.2"` (Express does this: `require("express")` is a function with `express.Router`, `express.static` attached).
- **Getters for values that change:** `Object.defineProperty(exports, "count", { get: () => count })`, because plain CJS exports are copied values (§3.3). `lib/state.cjs` exports `getCount()` for the same reason.

### 2.2 Importing

```js
const math = require("./lib/math.cjs");       // the whole exports object
math.add(1, 2);

const { add, PI } = require("./lib/math.cjs"); // destructure what you need

const fs = require("node:fs");                 // built-in module (node: prefix recommended)
const lodash = require("lodash");              // package from node_modules
const config = require("./config.json");       // JSON files parse automatically
const addon = require("./build/native.node");  // compiled C++ addons
const utils = require("./utils");              // a directory: utils/package.json "main", else utils/index.js
```

`require` is a regular function: it can be called anywhere, conditionally, in a loop, with a computed string. It is **synchronous**: it reads, compiles and executes the file before returning, which is why CJS cannot load ESM that has top-level `await` (§4.2).

Useful companions:

- `require.resolve("x")` returns the resolved absolute path without loading it; `require.resolve.paths("x")` lists where it would look.
- `require.main === module` is true in the file Node was started with, false when the same file is `require`d. The idiom for "run as script or import as library" (`index.js` prints `true`).
- `require.cache` is the module cache (§2.4).
- `module.paths` is the list of `node_modules` folders searched for bare specifiers, nearest first (`index.js` prints `14-modules-and-npm/node_modules`, then each parent's).

### 2.3 Resolution

How `require(specifier)` finds a file. Three kinds of specifier:

1. **Core module** (`fs`, `node:fs`): built in. The `node:` prefix is unambiguous and cannot be shadowed by a package called `fs`; some newer built-ins (`node:test`, `node:sqlite`, `node:sea`) only work with the prefix.
2. **Relative or absolute path** (`./`, `../`, `/`): resolved from the **requiring file's directory** (not the process's working directory). Node tries, in order: the exact path; then with extensions `.js`, `.json`, `.node`; then as a directory: its `package.json` `main` field, else `index.js`, `index.json`, `index.node`.
3. **Bare specifier** (`lodash`, `express`, `@scope/pkg`, `pkg/subpath`): walks up the directory tree looking in `./node_modules/pkg`, `../node_modules/pkg`, and so on to the filesystem root (that is `module.paths`); the legacy `NODE_PATH` environment variable adds extra folders but is best forgotten. Inside the package folder, the entry point comes from `package.json`:
   - If **`exports`** exists, it is the only map of what the package exposes (details below).
   - Else **`main`** (default `index.js`), and any file in the package can be deep-imported (`pkg/lib/internal.js`).

**The `exports` field** (Node 12.7+) is a contract: it lists the public entry points and **blocks everything else**. This folder's `package.json` declares:

```json
"exports": {
  ".":        { "import": "./lib/math.mjs", "require": "./lib/math.cjs" },
  "./math":   { "import": "./lib/math.mjs", "require": "./lib/math.cjs" },
  "./data":   "./lib/data.json",
  "./lib/*":  "./lib/*"
}
```

- `"."` is the package root (`require("jslearn-14")`); `"./math"` is a **subpath**; `"./lib/*"` is a **subpath pattern** (the `*` can match across folders).
- The objects are **conditions**: Node picks the first key that matches how the module is being loaded. Common ones: `import`, `require`, `node`, `browser`, `development`, `production`, `types` (TypeScript), `default` (fallback). **Order matters**: conditions are tested top to bottom, so `types` goes first and `default` last. Custom conditions come from `node --conditions=custom` and bundler settings.
- Anything not listed throws `ERR_PACKAGE_PATH_NOT_EXPORTED`, and a pattern cannot be used to escape (`pkg/lib/../index.js` throws `ERR_INVALID_MODULE_SPECIFIER`). `index.js` shows both.
- Keep `main` too for tools and older Node; `exports` wins when both exist.

**Self-referencing:** inside a package that has `exports`, its own name resolves to itself: `require("jslearn-14/math")` from `index.js` gives `./lib/math.cjs` (the `require` condition), and `import { add } from "jslearn-14"` in `index.mjs` gives `./lib/math.mjs` (the `import` condition). Useful for tests that import the package the way consumers will.

**The `imports` field** defines private aliases that must start with `#`: `"#lib/*": "./lib/*"` and `"#math": { "import": ..., "require": ... }`. `require("#math")` and `import "#lib/data.json"` work only from inside the package. This is the **only native path alias** mechanism (§6.10); it works in CJS and ESM.

**Symlinks:** Node resolves a symlinked module to its **real path** before resolving its own dependencies (`--preserve-symlinks` turns that off). This is why pnpm's symlink layout works (§6.7) and why a package linked with `npm link` sees its own `node_modules`, not the consumer's.

**Case sensitivity:** macOS's default filesystem is case-insensitive, so `require("./lib/Math.cjs")` resolves on your laptop (`index.js` shows it) and fails on Linux CI with `MODULE_NOT_FOUND`. Match the file name exactly.

### 2.4 Caching

A module is executed **once** per resolved absolute path. The first `require` runs it and stores the `module` object in `require.cache[absolutePath]`; later `require`s return the same `module.exports` without re-running the file. This makes modules natural singletons (`lib/counter.cjs`: two `require`s, one counter at 2).

Consequences and uses:

- The cache key is the **resolved path**, so `./counter.cjs` and `../lib/counter.cjs` from different files are one entry; on a case-insensitive filesystem `./Counter.cjs` would be a *second* entry with a second copy of the state.
- Two copies of a package in `node_modules` (different versions nested under different dependents) are two cache entries, two module instances, two sets of state: `instanceof` across them fails (see the dual-package hazard, §4.4).
- `delete require.cache[require.resolve("./x")]` forces a fresh load on the next `require` (`index.js` shows a reset counter). Hot-reload tools and some test runners do this; it does not reset modules that already captured the old exports.
- `module.loaded` is false while a module is still executing (visible in the cycle demo), `module.children` lists what it required.

### 2.5 The module wrapper

Node wraps each CJS file in a function before running it:

```js
(function (exports, require, module, __filename, __dirname) {
  // your file's code
});
```

That is why top-level variables are file-local, why `__filename`, `__dirname`, `require` and `module` exist without being declared, why `this` at the top level is `module.exports` (`index.js` prints `true`), and why `arguments` exists at the top level of a CJS file (it is the wrapper's). Each file opts into strict mode separately with `"use strict"`; ESM is always strict. `module.id` is the absolute path (`"."` for the entry file), `module.filename` the same, `module.parent` is deprecated.

### 2.6 Circular dependencies

If `a` requires `b` and `b` requires `a`, Node cannot finish `a` first. It returns `a`'s **partially completed** `module.exports` to `b`: whatever `a` had assigned before the `require("./b")` line. `lib/cycle-a.cjs` and `lib/cycle-b.cjs` print the exact order:

```
cycle-a.cjs: start
cycle-b.cjs: start
cycle-b.cjs: a.fromA = A value | typeof a.readB = undefined | a.loaded = false
cycle-b.cjs: done
cycle-a.cjs: b.fromB = B value | b.readA() = a.readB NOT ready yet
cycle-a.cjs: done
after both loaded: a.readB() = B value | b.readA() = a.readB is ready
```

`fromA` was exported before the cycle, so `b` sees it; `readB` was exported after, so `b` sees `undefined` at load time but finds it later when the function is finally called. Node also prints a warning when this happens: `Warning: Accessing non-existent property 'readB' of module exports inside circular dependency` (asynchronously, which is why it appears later in the output). Rules:

- Cycles are a design smell: two modules that need each other are usually one module, or need a third module both depend on (dependency inversion).
- If you cannot remove one, **export functions and access the other module's values inside them, not at load time**, and prefer `exports.x = ...` over `module.exports = {...}` in the cyclic modules, because the partial object that the other side holds is the *original* `module.exports`; replacing it later leaves the other side with an empty object.
- ESM handles cycles differently (§3.7).

---

## 3. ES modules (ESM)

The standard. Used in browsers natively (`<script type="module">`) and in Node when the file is `.mjs`, or `.js` with `"type": "module"` in the nearest `package.json`, or `.js` whose syntax is unambiguously ESM (§3.8).

Differences from CJS at a glance:

| | CJS | ESM |
|---|---|---|
| Syntax | `require` / `module.exports` | `import` / `export` |
| Loading | synchronous, one file at a time | asynchronous: the whole graph is fetched and parsed, then linked, then evaluated |
| Static? | no (a function call) | yes: imports/exports are declarations resolved before any code runs; wrong names fail at load time |
| Bindings | values copied at `require` time | **live bindings** to the exporter's variables |
| Strict mode | opt-in | always |
| Top-level `this` | `module.exports` | `undefined` |
| Top-level `await` | no | yes |
| `__dirname` / `__filename` | yes | `import.meta.dirname` / `import.meta.filename` (Node 20.11+) or derive from `import.meta.url` |
| File extension in relative imports | optional | **required** in Node (bundlers may relax this) |
| Conditional loading | `if (x) require(...)` | `if (x) await import(...)` |
| Cycles | partial exports object | live bindings; TDZ errors for `const`/`let` read too early |
| `require.main` | yes | `import.meta.main` (Node 24.2+) |

### 3.1 Exporting

```js
// lib/math.mjs

// Named exports: as many as you like
export function add(a, b) { return a + b; }
export const PI = 3.14159;
export class Calculator { }
export let count = 0;                       // exporting `let` gives importers a LIVE view of it

// Or declare first, export a list at the end (often clearer)
function multiply(a, b) { return a * b; }
function divide(a, b) { return a / b; }
export { multiply, divide as div };        // can rename on the way out
export { multiply as times };              // the same binding under a second name

// Default export: at most one per module, any value, no name needed
export default function subtract(a, b) { return a - b; }
// or: export default class ...;   export default { ... };   export default 42;

// Re-export from another module (barrel pattern)
export { something } from "./other.mjs";
export * from "./other.mjs";               // every NAMED export; never the default
export * as other from "./other.mjs";      // the namespace object under one name
export { default as Other } from "./other.mjs";
export { default } from "./other.mjs";     // pass the default through
```

Things that trip people up:

- A default export is just a named export whose name is `default`. `import x from` and `import { default as x } from` are the same thing.
- `export default <expression>` evaluates the expression **once, right there**, and exports the *value*: `export default count` is a snapshot. `export { count as default }` exports the *binding* and stays live (`index.mjs` prints `0` vs `2` after two increments).
- `export default function f() {}` and `export default class C {}` are hoisted declarations like any other; `export default const x = 1` is a syntax error (write `const x = 1; export default x;` or `export const x`).
- `export *` skips `default` and silently drops conflicting names if two sources export the same one (importing that name then errors: "contains conflicting star exports").
- You cannot export the same local name twice under one exported name; you can export one binding under several names.

### 3.2 Importing

```js
import subtract from "./lib/math.mjs";                 // default export, name it whatever you like
import { add, PI } from "./lib/math.mjs";              // named exports, names must match
import { div as divide } from "./lib/math.mjs";        // rename on the way in
import * as math from "./lib/math.mjs";                // namespace object: math.add, math.default
import subtract, { add } from "./lib/math.mjs";        // default and named together
import "./setup.mjs";                                  // side effects only, imports nothing
import { "module.exports" as cjs } from "./x.cjs";     // string export names (ES2022) for names that are not identifiers

import fs from "node:fs";                              // built-ins: default = the whole module object
import { readFile } from "node:fs/promises";           // and named exports
import lodash from "lodash";                           // packages, through their "exports"/"main"
import { add } from "#math";                           // a private alias from package.json "imports"
import { add } from "jslearn-14";                      // the package's own name (self-reference)
import data from "./data.json" with { type: "json" }; // JSON needs an import attribute; default export only
```

Rules:

- `import` statements must be at the **top level** (not inside functions, blocks or `if`), and only in modules.
- They are **hoisted**: all imports are resolved and loaded before any code in the module runs, regardless of where you write them. Writing an import at the bottom changes nothing. Side-effect order between imports follows their order in the file (§3.7).
- Imported bindings are **read-only**: `add = 5` is a `TypeError` at runtime (and a lint error). The namespace object from `import *` is sealed: assigning to `math.add` throws, adding properties throws, and its properties are live getters (`index.mjs` prints the descriptor: `configurable: false, writable: true`, yet assignment throws because the namespace is an exotic object).
- Relative specifiers need the **extension** (`./math.mjs`, not `./math`) and the exact directory (`./utils/index.mjs`, not `./utils`). Bare specifiers go through the package's `exports`.
- Specifiers are URLs: `file:///abs/path.mjs` works, `data:` URLs work, `https:` imports work in browsers (and in Node only with an experimental flag).
- **Import attributes** (`with { type: "json" }`) tell the loader how to treat non-JS files. Node 22+ supports JSON; the older `assert { ... }` syntax was removed. Bundlers add their own kinds (`?raw`, CSS modules).
- Duplicate imports of one module cost nothing: the module evaluates once, every import shares the same instance (five imports of `math.mjs` in `index.mjs`, one `[math.mjs] module body executed` line).

### 3.3 Live bindings

ESM imports are references to the exporting module's variables, not copies. If the exporter changes an exported `let`, importers see the new value; the namespace object reflects it too.

```js
// lib/state.mjs
export let count = 0;
export function increment() { count++; }

// index.mjs
import { count, increment } from "./lib/state.mjs";
increment(); increment();
console.log(count);   // 2 — live. The CJS twin (lib/state.cjs) prints 0 for the copied value and 2 via a getter.
```

A barrel that re-exports `count` shares the same binding (`barrel.count` is `2` as well). The importer cannot write the binding; only the exporting module can change it. This is what makes ESM cycles workable (§3.7) and what lets tools replace a module's export in tests ("module mocking" in topic 24 relies on the mocking tool controlling the binding, not on reassigning it).

### 3.4 Dynamic `import()`

A function-like **expression** (it is syntax, not a function: you cannot alias it) that returns a promise for the module namespace. Works in both ESM and CJS, in any position, with a computed specifier.

```js
const math = await import("./lib/math.mjs");
math.add(1, 2);
math.default(5, 3);          // the default export is a property of the namespace

if (needsHeavyFeature) {
  const { run } = await import("./heavy.mjs");   // loaded only when needed
}

const [a, b] = await Promise.all([import("./a.mjs"), import("./b.mjs")]);   // parallel

try {
  const optional = await import("optional-peer-dependency");
} catch (err) {
  if (err.code !== "ERR_MODULE_NOT_FOUND") throw err;   // feature off, carry on
}
```

Uses: lazy loading (bundlers turn each `import()` into a separate chunk: topic 27's `webpackChunkName`, React's `lazy()` in topic 22), optional dependencies, plugins loaded by name (`import(\`./plugins/${name}.mjs\`)`), loading ESM from CJS (§4.2), and loading a module only after some setup has run. Errors surface as rejections with codes like `ERR_MODULE_NOT_FOUND` and `ERR_PACKAGE_PATH_NOT_EXPORTED` (`index.mjs` shows both).

### 3.5 `import.meta`

An object with module-specific metadata, available only in ESM:

```js
import.meta.url;        // "file:///Users/you/project/main.mjs"
import.meta.dirname;    // "/Users/you/project"        (Node 20.11+)
import.meta.filename;   // "/Users/you/project/main.mjs"
import.meta.main;       // true only in the entry module (Node 24.2+): the ESM `require.main === module`
import.meta.resolve("./x.mjs");   // the resolved URL string, synchronously, without loading (Node 20.6+)
import.meta.resolve("node:fs");   // "node:fs"

// Older Node: derive dirname from url
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
const __dirname = dirname(fileURLToPath(import.meta.url));
```

Bundlers add their own keys: `import.meta.env` is Vite's, `import.meta.webpackHot` is webpack's; they do not exist in plain Node. `import.meta.url` is also how you point a `Worker` or `fetch` at a file next to the module: `new URL("./data.json", import.meta.url)`.

### 3.6 Top-level `await`

ESM files can `await` outside any function. The module's evaluation pauses and **every importer waits** (`index.mjs` imports `lib/tla.mjs`, which resolves after a timer, before any of its own code runs). Good for one-off setup: reading config, opening a database, feature detection. Costs:

- Startup becomes as slow as the slowest top-level await in the graph; a module that awaits a network call delays every importer, including test files.
- **CJS cannot `require` such a module**: `require("./lib/tla.mjs")` throws `ERR_REQUIRE_ASYNC_MODULE` (`index.js` shows it). Libraries that want to be `require`-able must avoid it.
- A cycle where both modules use top-level await can deadlock; Node detects some cases and throws.
- In browsers, a `<script type="module">` with top-level await delays the script's completion, not the page.

### 3.7 How a module graph loads: parse, link, evaluate

Loading ESM has three phases, which explains most "why did that happen" questions:

1. **Parse** (construction): starting from the entry, fetch and parse each file, collect its `import`/`export` declarations, and recursively fetch everything it imports. The whole graph is known before anything runs. Syntax errors anywhere in the graph fail here. In browsers this is where network requests happen (in parallel); Node reads files.
2. **Link** (instantiation): create every module's environment, allocate its bindings, and connect each import to the exporting module's binding. Function declarations are initialised now (they are hoisted), `const`/`let`/`class` bindings exist but are in the **temporal dead zone**. A missing export is detected here, before any code runs: `SyntaxError: The requested module './lib/math.mjs' does not provide an export named 'nope'` (the commented line at the end of `index.mjs`).
3. **Evaluate**: run module bodies **depth-first, in import order, each module once**. `lib/order-main.mjs` imports `b` then `c`; `b` and `c` both import `d`. Output: `d, b, c, main`. A third import of `b` prints nothing.

**Cycles in ESM** follow from this. In `lib/cycle-a.mjs` ↔ `lib/cycle-b.mjs`, evaluating `a` first requires `b`, which imports `a` (already in progress), so `b`'s body runs first. Inside it, `readB` imported from `a` is already a function (hoisted at link time), but reading `fromA` (a `const` not yet initialised) throws `ReferenceError` (TDZ). Then `a` runs normally and `readA()` returns `"A value"`. Same advice as CJS: avoid cycles, and if you have one, touch the other side only inside functions called later.

### 3.8 Which files are ESM

Node decides per file:

| File | Treated as |
|------|-----------|
| `.mjs` | ESM, always |
| `.cjs` | CJS, always |
| `.js` with nearest `package.json` `"type": "module"` | ESM |
| `.js` with `"type": "commonjs"` or no `type` | CJS, **unless** the file contains syntax that only parses as ESM (`import`/`export` declarations, `import.meta`, top-level `await`): then Node 22.7+ reparses it as ESM (**syntax detection**). `lib/detected.js` shows it running as ESM. With a typeless `package.json` present, Node prints `MODULE_TYPELESS_PACKAGE_JSON` warning about the wasted first parse; with no `package.json` at all it is silent. Be explicit in real projects. |
| `node --input-type=module -e "..."` / stdin | as flagged |
| `.ts`, `.mts`, `.cts` | TypeScript with types stripped (Node 24 default; topic 21), module kind by the same rules |

"Nearest `package.json`" means the first one found walking up from the file, so a `"type": "module"` at the project root flips **every** `.js` file beneath it, including config files that tools load with `require`: that is why `babel.config.cjs`, `jest.config.cjs` and `lint-staged.config.js` in Part 2 use the extension that matches their syntax.

### 3.9 ESM in browsers

```html
<script type="module" src="/app.js"></script>
<script type="importmap">
  { "imports": { "lodash": "https://cdn.jsdelivr.net/npm/lodash-es@4.17.21/lodash.js", "#utils/": "/src/utils/" } }
</script>
<link rel="modulepreload" href="/src/heavy.js">
<script nomodule src="/legacy-bundle.js"></script>
```

- Module scripts are **deferred** by default (they run after parsing, in document order), run in strict mode, have their own scope, execute **once** even if the same URL appears twice, and are fetched with **CORS** (a cross-origin module needs `Access-Control-Allow-Origin`; `file://` pages cannot load modules, which is why topic 18 serves its demo over HTTP).
- Browsers do not know about `node_modules`: a bare specifier like `lodash` fails unless an **import map** maps it to a URL. The map must appear before any module script. Import maps replaced the need for bundlers in small projects and are how CDN-based apps work; bundlers (topic 27) are still the norm for production because of minification, splitting and polyfills.
- `modulepreload` fetches and compiles a module early without executing it. `nomodule` scripts run only in browsers that do not understand modules (a legacy fallback, rarely needed now).
- Dynamic `import()` in the browser triggers a network request per module; bundlers turn each one into a chunk.

### 3.10 Customising loading

- `node --import ./setup.mjs app.mjs` runs a module before the entry (used for instrumentation, test setup, registering hooks); `--require` is the CJS equivalent.
- `module.register("./hooks.mjs", import.meta.url)` installs **loader hooks** (`resolve`, `load`) that can rewrite specifiers or transform sources: how tools like `tsx` run TypeScript and how test runners mock ESM. Node 24 also has `module.registerHooks` for synchronous hooks.
- `node --conditions=development` selects custom `exports` conditions; `--experimental-strip-types` is on by default in Node 24 and removes TypeScript types (not enums or namespaces, which need `--experimental-transform-types`; topic 21).
- `node --watch app.mjs` restarts on file changes; `node --env-file=.env` loads environment variables; `node --run build` runs a `package.json` script (§6.5).

---

## 4. Interoperability

### 4.1 Importing CJS from ESM

Works for any CJS module. Node evaluates it with `require` under the hood and builds a namespace:

- `module.exports` becomes the **default** export.
- Node runs a static analyser (`cjs-module-lexer`) over the source to detect **named exports** it can prove: `exports.x = ...`, `module.exports = { x, y }` with literal keys, and re-exports via `module.exports = require("./other")`. Anything computed (`Object.assign(exports, ...)`, a loop, a transpiled wrapper it does not recognise) is not detected, and then only the default import works: destructure it (`const { x } = cjs`).
- Node 24 also exposes the raw `module.exports` under the string export name `"module.exports"`, so `import { "module.exports" as cjs } from "./x.cjs"` is exact even when detection misses. `index.mjs` prints the namespace keys: `[ 'PI', 'add', 'default', 'module.exports', 'multiply' ]`.

```js
import math from "./lib/math.cjs";          // math = module.exports
import { add } from "./lib/math.cjs";       // works because the lexer detected it
import * as ns from "./lib/math.cjs";       // { default, add, ..., "module.exports" }
```

**The double-default trap:** a CJS file produced by TypeScript or Babel from ESM source (`exports.default = fn; exports.__esModule = true`) has its default export under `module.exports.default`. Importing it from real ESM gives `default` = the whole `module.exports`, so the thing you want is `pkg.default.default`. Topic 23 hit this with Redux Toolkit 1.9 and redux-thunk; the fix is to destructure the default (`const { createSlice } = rtk.default`) or use a build of the package that ships real ESM.

### 4.2 Loading ESM from CJS

Two options:

```js
const math = await import("./lib/math.mjs");   // always works: dynamic import inside an async function (or a .then chain)

const math = require("./lib/math.mjs");        // Node 22.12+ / 24: synchronous, returns the namespace object
```

`require(esm)` rules, all shown by `index.js`: the ESM module must not use top-level `await` anywhere in its graph (else `ERR_REQUIRE_ASYNC_MODULE`); the return value is the namespace, so a default export is at `.default`; Node adds `__esModule: true` to that namespace so transpiled CJS consumers treat it like a Babel/TS module. Node 20.19 also has this unflagged. Older Node throws `ERR_REQUIRE_ESM`, which is the error many teams hit when a dependency went ESM-only (`chalk` 5, `node-fetch` 3, `got` 12): the fixes were to use dynamic import, stay on the last CJS version, or move the project to ESM.

### 4.3 `createRequire`

ESM has no `require`, but you can make one:

```js
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const data = require("./data.json");          // JSON without import attributes
const legacy = require("some-cjs-only-tool"); // when static import cannot detect what you need
require.resolve("pkg");                        // path lookup from ESM
```

`index.mjs` uses it. The reverse exists too: CJS can read `import.meta.url`-like information via `__filename`, and `pathToFileURL(__filename)` builds the URL ESM-style APIs expect.

### 4.4 Dual packages and the hazard

A library that supports both systems ships two builds and routes with conditions:

```json
"exports": { ".": { "types": "./dist/index.d.ts", "import": "./dist/index.mjs", "require": "./dist/index.cjs", "default": "./dist/index.cjs" } }
```

The **dual package hazard**: if an application loads the package through `import` in one place and `require` in another, it gets **two separate module instances** (two cache entries, two copies of any internal state). `instanceof` checks fail, singletons duplicate, event emitters do not see each other. Mitigations: make the ESM build a thin wrapper that imports the CJS build and re-exports it (one instance of the real code); or ship CJS only and rely on `import` of CJS working; or ship ESM only now that `require(esm)` exists. Topic 27 builds a dual package with Rollup; `package.json` `type` plus the right extensions keep the two builds parseable.

### 4.5 Choosing, and migrating

- **New project:** ESM. Put `"type": "module"` in `package.json`, use `.js`, rename CJS-only config files to `.cjs`.
- **Existing CJS project:** stay CJS or migrate deliberately: flip `"type"`, convert `require` to `import` file by file (`node --experimental-require-module` is not needed on 24), replace `__dirname` with `import.meta.dirname`, add extensions to relative paths, replace `require.main === module` with `import.meta.main`, use `createRequire` for the stubborn parts, and run the tests at every step. Codemods exist (`cjstoesm`), but the extension and `exports` work is manual.
- **Library:** decide what consumers need. ESM-only is acceptable for Node 20.19+/22.12+ consumers; dual if you must support older runtimes.

---

## 5. Node built-in modules and globals

Always import with the `node:` prefix; it is unambiguous and cannot be hijacked by a package of the same name.

| Module | For |
|--------|-----|
| `node:fs` / `node:fs/promises` | files: read, write, stat, mkdir, readdir, watch, streams; `fs/promises` for `await` |
| `node:path` | join, resolve, basename, extname, dirname, relative, normalize (cross-platform; `path.posix` / `path.win32` to force one) |
| `node:os` | platform, cpus, homedir, tmpdir, EOL, total/free memory |
| `node:url` | `URL`/`URLSearchParams` (also global), `fileURLToPath`, `pathToFileURL` |
| `node:process` | argv, env, cwd, exit/exitCode, signals, `nextTick`, `hrtime` (also global `process`) |
| `node:events` | `EventEmitter`, `once` (await an event), `on` (async iterate events), `AbortSignal` integration |
| `node:util` | `parseArgs`, `promisify`, `inspect`, `format`, `styleText`, `types`, `deprecate`, `TextDecoder` |
| `node:child_process` | `execFile`/`spawn` (argument arrays, no shell: safe), `exec` (a shell string: injection risk), `fork` |
| `node:readline` / `node:readline/promises` | line-by-line input, CLI prompts (`rl.question`) |
| `node:stream` / `node:stream/promises` | readable/writable/transform streams, `pipeline` (handles errors and backpressure) |
| `node:buffer` | `Buffer` (also global): bytes, encodings, base64/hex |
| `node:crypto` | hashing, HMAC, random bytes, UUIDs, key derivation; `globalThis.crypto` is the Web Crypto subset |
| `node:http` / `node:https` / `node:http2` | servers and requests (topic 26); `fetch` is global |
| `node:net` / `node:dns` / `node:tls` | sockets, lookups, TLS |
| `node:zlib` | gzip/brotli compression |
| `node:timers/promises` | `await setTimeout(ms)`, `setInterval` as an async iterator |
| `node:test` / `node:assert` | testing (topic 19) |
| `node:worker_threads` / `node:cluster` | parallel CPU work; multi-process servers |
| `node:async_hooks` | `AsyncLocalStorage` for per-request context (request ids, topic 26) |
| `node:perf_hooks` | `performance.now()`, marks and measures, observers |
| `node:module` | `createRequire`, `builtinModules`, `isBuiltin`, `register` (loader hooks) |
| `node:sqlite` | a built-in SQLite database (Node 22.5+; works without a flag in 24, API still marked experimental) |
| `node:vm` | run code in a separate context (sandboxing is *not* a security boundary) |
| `node:sea` | single executable applications |

**Globals** that need no import (checked in `index.js`): `fetch`, `Request`/`Response`/`Headers`, `URL`, `URLSearchParams`, `AbortController`, `TextEncoder`/`TextDecoder`, `structuredClone`, `performance`, `crypto` (Web Crypto), `navigator`, `WebSocket` (Node 22+), `Blob`, `FormData`, `EventTarget`, `queueMicrotask`, `setTimeout` family, `Buffer`, `process`, `console`, `globalThis`. `localStorage`/`sessionStorage` exist only with `--localstorage-file`.

Examples worth memorising (`index.js` runs each):

```js
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs, styleText, inspect, promisify } from "node:util";
import { once } from "node:events";
import { execFile } from "node:child_process";

const file = path.join(import.meta.dirname, "data", "notes.txt");   // OS-safe path next to this module
const text = await readFile(file, "utf8");
await writeFile(file, text.toUpperCase());

// CLI arguments without a library
const { values, positionals } = parseArgs({
  options: { upper: { type: "boolean" }, n: { type: "string", short: "n" } },
  allowPositionals: true,
});                                        // node tool.mjs --upper -n 3 hello → { upper: true, n: "3" } [ "hello" ]

styleText("green", "ok");                 // ANSI colour only when stdout is a terminal and NO_COLOR is unset
inspect(obj, { depth: 1 });               // what console.log does, with options
const [value] = await once(emitter, "ready");      // await one event
await promisify(execFile)("git", ["status"]);      // argument array: no shell, no injection
```

`process` essentials: `process.argv` (`[node, script, ...args]`), `process.env` (strings only; absent keys are `undefined`), `process.cwd()` (where the process was started, not where the file lives), `process.exitCode = 1` (preferred over `process.exit()`, which cuts off pending output), `process.on("SIGTERM", ...)` for graceful shutdown (topic 26), `process.on("unhandledRejection", ...)` (topic 12), `process.nextTick` (topic 13).

---

## 6. npm

**npm** is three things: the public **registry** (registry.npmjs.org, ~3 million packages), the **command-line tool** that ships with Node, and the conventions in `package.json` that every other tool (Yarn, pnpm, bundlers, TypeScript) also reads.

### 6.1 `package.json`

`npm init -y` creates one. The fields, grouped by what reads them:

**Identity and publishing**

| Field | Meaning |
|-------|---------|
| `name` | lowercase, URL-safe, ≤ 214 chars; scoped as `@org/name`. Used for self-reference and as the registry id. |
| `version` | valid semver; `npm version` bumps it and tags git |
| `description`, `keywords`, `homepage`, `repository`, `bugs`, `author`, `contributors`, `funding` | registry listing and `npm repo`/`npm docs` |
| `license` | an SPDX id (`MIT`, `UNLICENSED` for private code); tools audit this |
| `private: true` | refuses `npm publish` |
| `publishConfig` | `{ "access": "public" }` for scoped packages, `registry` for a private one, `tag` |
| `files` | allow-list of what the tarball contains (plus `package.json`, `README`, `LICENSE`); `.npmignore` is the deny-list alternative. Check with `npm pack --dry-run`. |

**Entry points and module format**

| Field | Meaning |
|-------|---------|
| `type` | `"module"` makes `.js` ESM; absent/`"commonjs"` makes it CJS (§3.8) |
| `main` | CJS/legacy entry; default `index.js` |
| `exports` | the public entry map with subpaths and conditions (§2.3); overrides `main`; blocks deep imports |
| `imports` | private `#aliases` (§2.3, §6.10) |
| `types` / `typings` | TypeScript declarations entry (or a `types` condition inside `exports`) |
| `module`, `browser`, `unpkg`, `jsdelivr` | non-standard hints bundlers and CDNs read (`module` = ESM build; `browser` = replacements for browser bundles) |
| `sideEffects` | `false` or a list of files with side effects; lets bundlers tree-shake aggressively (topic 27) |
| `bin` | CLI executables to link into `node_modules/.bin` (`{ "mytool": "./bin/cli.js" }`); the file needs `#!/usr/bin/env node` |

**Dependencies**

| Field | Meaning |
|-------|---------|
| `dependencies` | needed at runtime by whoever installs you |
| `devDependencies` | build/test/lint only; skipped by `npm install --omit=dev` and when others depend on you |
| `peerDependencies` | "the consumer must provide this" (React for a component library, ESLint for a plugin); npm 7+ installs missing peers automatically and errors on conflicts (`--legacy-peer-deps` to ignore). `peerDependenciesMeta: { "x": { "optional": true } }` makes one optional. |
| `optionalDependencies` | install if possible, continue if the install fails (platform-specific binaries) |
| `bundleDependencies` | packed into your tarball |
| `overrides` (npm) / `resolutions` (Yarn) / `pnpm.overrides` | force a version of a transitive dependency, typically to patch a vulnerability until the direct dependency updates |
| `engines` | Node/npm versions you support (`{ "node": ">=22" }`); advisory unless `engine-strict=true` in `.npmrc` (pnpm enforces by default) |
| `os`, `cpu` | platform restrictions |
| `packageManager` | the exact tool and version for Corepack (§6.7) |
| `workspaces` | the monorepo packages (§6.9) |

**Behaviour**

| Field | Meaning |
|-------|---------|
| `scripts` | commands run with `npm run` (§6.5) |
| `config` | values exposed to scripts as `npm_package_config_*` |
| `browserslist` | target browsers for Babel, Autoprefixer, esbuild via Vite (§6.11) |

Tooling fields often live here too (`eslintConfig`, `prettier`, `jest`, `lint-staged`, `husky` in older setups); separate config files are clearer for anything beyond a few lines.

### 6.2 Installing

```
npm install                  # install everything in package.json into node_modules/ (alias: npm i)
npm install lodash           # add to dependencies (writes package.json and the lockfile)
npm install -D eslint        # add to devDependencies
npm install -E react         # exact version, no ^ (also: save-exact=true in .npmrc)
npm install react@18.3.1     # a specific version;  react@^18   react@latest   react@next (a dist-tag)
npm install github:user/repo#v1.2.0     # from git;  ../local-folder;  ./pkg.tgz;  https://…/pkg.tgz
npm install -g typescript    # global (CLI tools only; never project deps)
npm uninstall lodash         # remove from package.json, lockfile and node_modules
npm ci                       # clean install exactly from package-lock.json (CI, Docker)
npm install --omit=dev       # production install (older: --production)
npm install --ignore-scripts # do not run install hooks (supply-chain safety)
npm install --package-lock-only   # update the lockfile without touching node_modules
npm update                   # move within the declared ranges and write the lockfile
npm outdated                 # current / wanted (within range) / latest, per package
npm audit [--audit-level=high] [fix]   # advisories against the lockfile
npm ls [pkg] [--all] [--depth=0]       # the dependency tree; duplicates and "invalid" markers show up here
npm explain pkg              # why is this installed? (alias: npm why)
npm dedupe                   # flatten duplicates where ranges allow
npm prune                    # remove extraneous packages not in package.json
npm view pkg [versions|version|dist-tags|dependencies]   # registry metadata without installing
npm doctor / npm cache clean --force / npm cache verify
```

Where things go: `node_modules/` (regenerable, huge, **never committed**), `node_modules/.bin/` (symlinks to every dependency's `bin` entries; on `PATH` during scripts), `node_modules/.package-lock.json` (a hidden copy npm uses to speed up the next install), the global cache in `~/.npm/_cacache` (content-addressed tarballs; `--prefer-offline` uses it first). `npm explain is-number` on a project that installed `is-odd` prints the chain: `is-number@"^6.0.0" from is-odd@3.0.1 … from the root project`.

### 6.3 `package-lock.json`

Records the **exact** resolved version, download URL and integrity hash of every installed package, direct and transitive, and the shape of the tree. An excerpt (lockfile version 3, npm 7+):

```json
{
  "name": "my-app", "version": "1.0.0", "lockfileVersion": 3, "requires": true,
  "packages": {
    "": { "name": "my-app", "version": "1.0.0", "dependencies": { "is-odd": "^3.0.1" } },
    "node_modules/is-number": {
      "version": "6.0.0",
      "resolved": "https://registry.npmjs.org/is-number/-/is-number-6.0.0.tgz",
      "integrity": "sha512-Wu1VHeIL…",
      "license": "MIT", "engines": { "node": ">=0.10.0" }
    },
    "node_modules/is-odd": { "version": "3.0.1", "resolved": "…", "integrity": "sha512-…", "dependencies": { "is-number": "^6.0.0" } }
  }
}
```

- Keys are **paths in `node_modules`**, so nesting (`node_modules/a/node_modules/b`) is explicit. `dev: true`, `optional: true`, `peer: true` flags mark why a package is present. `integrity` is a SHA-512 of the tarball: a tampered download fails to install.
- **Commit it.** It is what makes `npm ci` reproduce the same tree on every machine and in CI. Libraries sometimes do not commit it (consumers never use a dependency's lockfile), applications always should.
- `npm install` **reads** the lockfile and only changes entries that `package.json` no longer satisfies or that are missing; `npm ci` deletes `node_modules`, installs exactly the lockfile, never writes it, and **fails** if `package.json` and the lockfile disagree.
- Merge conflicts in the lockfile: do not hand-edit; resolve `package.json`, then run `npm install` and npm regenerates the conflicting sections.
- `npm shrinkwrap` renames it to `npm-shrinkwrap.json`, which *is* published and honoured by consumers (for CLIs that must pin everything).
- Yarn's and pnpm's lockfiles hold the same information in their own formats (§6.7); never keep two in one repository.

### 6.4 Semantic versioning (semver)

Versions are `MAJOR.MINOR.PATCH`, optionally `-prerelease` (`1.0.0-beta.2`) and `+build` metadata (ignored for ordering).

- **MAJOR**: breaking changes. **MINOR**: new features, backwards compatible. **PATCH**: bug fixes. For `0.x` versions nothing is promised; tooling treats each minor as breaking.
- Precedence: `1.0.0-alpha < 1.0.0-alpha.1 < 1.0.0-beta < 1.0.0-rc.1 < 1.0.0 < 1.0.1`. Prerelease identifiers compare numerically when numeric, otherwise lexically.

Range syntax in `package.json`:

| Range | Allows |
|-------|--------|
| `4.19.2` | exactly that |
| `^4.19.2` | `>=4.19.2 <5.0.0` (the default npm writes; minor and patch updates) |
| `~4.19.2` | `>=4.19.2 <4.20.0` (patch updates only) |
| `^0.2.3` | `>=0.2.3 <0.3.0` (0.x: the first non-zero part is "major"); `^0.0.3` allows only `0.0.3` |
| `>=4.0.0 <5.0.0`, `4.x`, `4.*`, `4` | ranges, x-ranges |
| `1.2.3 - 2.3.4` | hyphen range, inclusive |
| `^1 \|\| ^2` | either |
| `*` or `latest` | anything (never in a real project) |
| `^1.0.0` vs `1.1.0-beta.1` | **not** matched: prereleases only match ranges that mention a prerelease on the same `major.minor.patch` |

`npm version patch|minor|major|prerelease --preid=beta` bumps `package.json`, commits and tags (`v1.2.4`); `npm version 1.2.4-beta.0` sets it directly. Dist-tags (`latest`, `next`, `beta`) are named pointers to versions on the registry: `npm install pkg@next`. `index.js` has a hand-written `^` check; the `semver` package (`npx semver -r "^1.4.2" 1.4.2 1.5.0 2.0.0`) is the real implementation, and topic 29's runner prints a full table with it. Applications pin exact versions through the lockfile anyway; ranges matter most for libraries, where they decide how much freedom consumers' resolvers have to dedupe.

### 6.5 Scripts

```json
"scripts": {
  "start": "node src/index.js",
  "dev": "node --watch --env-file=.env src/index.js",
  "test": "node --test \"test/**/*.test.js\"",
  "lint": "eslint .",
  "build": "esbuild src/index.js --bundle --outfile=dist/index.js",
  "pretest": "npm run lint",
  "prepare": "husky"
}
```

```
npm run dev              # runs scripts.dev;  npm run (no name) lists all scripts
npm start / npm test     # shorthands;  `npm start` defaults to `node server.js` if no script
npm run test -- --watch  # everything after -- is appended to the command
npm run build --silent   # hide npm's own output
npm run build -w apps/web / --workspaces --if-present   # in workspaces (§6.9)
node --run build         # Node 22+: run a script without npm (faster startup; see below)
```

What happens when a script runs, all observed with a `hello` script that prints its environment:

- It runs in a **shell** (`sh` on macOS/Linux, `cmd.exe` on Windows) from the package root, with `node_modules/.bin` (of this package and every parent) prepended to `PATH`, so locally installed CLIs (`eslint`, `prettier`, `tsc`) work without global installs or `npx`.
- **Environment variables**: `npm_lifecycle_event` (the script name), `npm_package_name`, `npm_package_version`, `npm_package_json` (path), `npm_config_*` (every npm config value), `npm_execpath`, `INIT_CWD` (where you ran the command; `cwd` is the package root).
- **`pre` and `post` hooks**: `prehello` runs before `hello`, `posthello` after, automatically; a non-zero exit stops the chain.
- **Lifecycle scripts** run on package events: `preinstall`/`install`/`postinstall` when the package is installed (also for *every dependency* that defines them: the supply-chain risk behind `--ignore-scripts`), `prepare` after `npm install` in your own project and before `npm pack`/`publish` (where Husky and build steps live; also runs when someone installs you from git), `prepublishOnly`, `prepack`/`postpack`, `preversion`/`version`/`postversion`.
- `node --run hello` (Node 22+) runs the command with `node_modules/.bin` on `PATH` and `NODE_RUN_SCRIPT_NAME`/`NODE_RUN_PACKAGE_JSON_PATH` set, **but does not run `pre`/`post` hooks and sets none of the `npm_*` variables**. Arguments after `--` are passed through. Use it for speed in hot loops, not as a drop-in replacement.

Cross-platform scripts: avoid shell-isms (`rm -rf`, `cp`, `export X=1 &&`) or use `rimraf`, `shx`, `cross-env`; `npm-run-all`/`concurrently` run several scripts; keep scripts short and move logic into `scripts/*.mjs` files invoked with `node`.

### 6.6 `npx` and `npm exec`

`npx <command>` runs a package binary. Resolution order: a matching `bin` in the local `node_modules/.bin` (so `npx eslint .` uses the project's ESLint); otherwise npm downloads the package into a cache and runs it, asking "Ok to proceed?" first unless `--yes`. `npx pkg@1.2.3` pins a version; `npx -p typescript tsc` runs a binary whose package name differs; `npm exec -- cmd args` is the long form; `npm create vite` is sugar for `npx create-vite`; `npm init <initializer>` likewise.

Security: `npx foo` executes whatever the registry serves under that name, so typosquatted names and compromised packages run code on your machine. Prefer local installs, pin versions, and read the package page before running something new.

### 6.7 Package managers: npm, Yarn, pnpm, and Corepack

npm is not the only client for the npm registry. **Yarn** (2016, Facebook; "classic" 1.x, then "Berry" 2+, currently 4.x) and **pnpm** (2017) read the same `package.json`, download the same tarballs, and differ in lockfile, `node_modules` layout, strictness, speed and commands. Many established codebases still use Yarn 1; most new projects pick pnpm or npm. Every claim below was checked on this machine by installing `is-odd` (which depends on `is-number`) with each tool; `index.js` §6.7 rebuilds the two layouts offline so you can see the difference without a network.

**Commands side by side**

| Task | npm | Yarn 1 (classic) | Yarn 4 (Berry) | pnpm |
|------|-----|------------------|----------------|------|
| install everything | `npm install` | `yarn` | `yarn` | `pnpm install` |
| CI: exact lockfile, fail if stale | `npm ci` | `yarn --frozen-lockfile` | `yarn install --immutable` | `pnpm install --frozen-lockfile` |
| add a dependency | `npm i pkg` | `yarn add pkg` | `yarn add pkg` | `pnpm add pkg` |
| add a dev dependency | `npm i -D pkg` | `yarn add -D pkg` | `yarn add -D pkg` | `pnpm add -D pkg` |
| remove | `npm uninstall pkg` | `yarn remove pkg` | `yarn remove pkg` | `pnpm remove pkg` |
| run a script | `npm run build` | `yarn build` | `yarn build` | `pnpm build` |
| run a CLI once, without installing | `npx tool` | `npx tool` | `yarn dlx tool` | `pnpm dlx tool` |
| run an installed CLI | `npx tool` | `yarn tool` | `yarn tool` | `pnpm exec tool` |
| what is outdated / vulnerable | `npm outdated`, `npm audit` | `yarn outdated`, `yarn audit` | `yarn upgrade-interactive`, `yarn npm audit` | `pnpm outdated`, `pnpm audit` |
| script in one workspace / all | `npm run x -w pkg`, `--workspaces` | `yarn workspace pkg x` | `yarn workspace pkg x`, `yarn workspaces foreach -A run x` | `pnpm --filter pkg x`, `pnpm -r x` |
| lockfile | `package-lock.json` | `yarn.lock` (first line `# yarn lockfile v1`) | `yarn.lock` (starts with `__metadata:`) | `pnpm-lock.yaml` (`lockfileVersion: '9.0'`) |
| config file | `.npmrc` | `.yarnrc` and `.npmrc` | `.yarnrc.yml` | `.npmrc`, plus `pnpm-workspace.yaml` |

The lockfile in a repository tells you which tool to use. **Never mix**: two lockfiles drift apart and CI installs something different from your laptop.

**Three `node_modules` layouts**

- **Hoisted** (npm, Yarn 1, Yarn 4 with `nodeLinker: node-modules`): every package, including transitive ones, is flattened to the top of `node_modules` when versions allow. After installing only `is-odd`, `node_modules` contains `is-number` **and** `is-odd`, and `require("is-number")` from your code works even though you never declared it. That is a **phantom dependency**: it keeps working until a transitive upgrade removes or moves it, then your build breaks for no visible reason.
- **Symlinked store** (pnpm): the top level holds only what you declared, as symlinks: `node_modules/is-odd -> .pnpm/is-odd@3.0.1/node_modules/is-odd`. Real files live in `node_modules/.pnpm/<name>@<version>/node_modules/`, each next to its own dependencies (`.pnpm/is-odd@3.0.1/node_modules/is-number`), and are hard-linked from one global **content-addressable store** (`~/Library/pnpm/store` on macOS), so each version exists once on disk. `require("is-number")` from the project fails with `MODULE_NOT_FOUND`: undeclared dependencies are errors, which is the point. It works because Node resolves symlinks to their real path before looking upward for `node_modules` (`require.resolve("is-odd")` returns the `.pnpm/...` path). Legacy tools that assume a flat tree can be accommodated with `shamefully-hoist=true` or `public-hoist-pattern[]` in `.npmrc`.
- **Plug'n'Play** (Yarn 2+ default): **no `node_modules` at all**. `.pnp.cjs` is a generated resolver that maps every package to a zip in `.yarn/cache`; you run code with `yarn node script.js` (or `node -r ./.pnp.cjs`). Strict like pnpm, fastest to install, and the cache can even be committed ("zero-installs"). The cost is that editors, bundlers and test runners need PnP support, which is why many teams set `nodeLinker: node-modules` in `.yarnrc.yml` and get the hoisted layout back.

**Corepack and the `packageManager` field**

Node ships **Corepack**, a shim manager: after `corepack enable`, the `yarn` and `pnpm` commands are small shims that read `"packageManager": "yarn@4.18.0"` from the nearest `package.json` and download and run **exactly that version**. This is already the case on this machine: `which yarn` points at `corepack/dist/yarn.js`. The consequences are easy to misread:

- Outside any project, `yarn --version` printed `1.22.22` (Corepack's default). Inside a fresh folder, `yarn init -y` created a Yarn **4.18** project: it wrote the `packageManager` field, `.pnp.cjs`, `.yarn/`, a `.gitignore` and even ran `git init`. A folder whose `package.json` pins `yarn@1.22.22` got the classic `# yarn lockfile v1` and a hoisted tree. The field decides, not the global install.
- Always run `yarn --version` / `pnpm --version` **inside** the repository, and pin the tool with `packageManager` so every developer and CI agent gets the same one. Set `COREPACK_ENABLE_DOWNLOAD_PROMPT=0` in CI so downloads do not wait for a prompt. npm ignores the field unless Corepack manages npm too.

**Yarn 1 (classic)**

`yarn.lock` v1, `yarn install --frozen-lockfile` in CI and Dockerfiles, `yarn --cwd folder script` to run a script in a sub-package, `.yarnrc` for registry and cache settings. It is in maintenance mode: it works, but new Yarn features go to Berry. Yarn 1 cannot read a Berry lockfile and vice versa; upgrading a repo is a deliberate migration (`yarn set version berry`, then fix PnP incompatibilities or choose `nodeLinker: node-modules`).

**Yarn 4 extras:** `yarn dlx`, `yarn workspaces foreach`, `yarn constraints` (rules across workspaces), `npmScopes` in `.yarnrc.yml` for private registries, plugins, `yarn set version stable`.

**pnpm extras:** `pnpm-workspace.yaml` (`packages: ["apps/*", "packages/*"]`), the `workspace:*` protocol in `dependencies` (rewritten to a real version on publish), `pnpm --filter ./apps/web...` (a package and its dependencies), `pnpm -r` (recursive), `pnpm store prune`, `pnpm import` (build `pnpm-lock.yaml` from an existing `package-lock.json` or `yarn.lock`), `pnpm dedupe`.

**Choosing:** join the repo's choice. For a new project: pnpm when you want speed and strictness (and it is the usual pick for monorepos); npm when you want zero setup; Yarn 4 when the team already lives in the Yarn ecosystem or wants PnP and constraints. **Bun** also installs packages (`bun install`, `bun.lock`) and is compatible with `package.json`; treat it as a fourth option with the same rules. Whatever you pick, commit one lockfile, use the frozen/ci install in CI, and when you migrate to a strict tool expect a round of "module not found" errors: each one is an undeclared dependency to add to `package.json`, not a bug in the tool.

### 6.8 Choosing and using a package

```js
// after: npm install chalk
import chalk from "chalk";
console.log(chalk.green("ok"));
```

Before adopting a dependency, spend five minutes: weekly downloads and last publish date (`npm view chalk time`), open issues and response times, bundle size (bundlephobia.com for browser code), whether it ships types (`types` field or `@types/chalk`), its license, how many transitive dependencies it drags in (`npm view chalk dependencies`, then `npm ls --all` after installing), and whether it has install scripts. Every dependency is code you run with your privileges and ship to your users.

Then read its `package.json`: `exports` tells you exactly what you may import (`chalk` 5 is **ESM-only**: `require("chalk")` fails in CJS projects, which is why `chalk` 4 is still widely installed), `type` and `main`/`module` tell you the format, `peerDependencies` tell you what you must provide, `engines` the Node versions. `npm docs pkg` and `npm repo pkg` open the README and repository. Deprecation notices (`npm view pkg deprecated`) mean move on. Peer-dependency warnings at install time are not noise: they say some package expects a version you have not given it.

### 6.9 Yarn, workspaces, and monorepos

Many large codebases use **Yarn 1** rather than npm; §6.7 has the commands and the differences. **Workspaces** let one repository hold several packages that depend on each other. With npm and Yarn the root `package.json` lists them; pnpm uses `pnpm-workspace.yaml` instead:

```json
{ "private": true, "workspaces": ["apps/*", "packages/*"] }
```

```yaml
# pnpm-workspace.yaml
packages:
  - "apps/*"
  - "packages/*"
```

One install at the root links `packages/utils` into `node_modules/@repo/utils` (npm hoists it to the root; pnpm symlinks it per package) so apps import local packages like published ones. pnpm and Yarn 2+ let a dependency say `"@repo/utils": "workspace:*"`, which always means "the local copy" and is rewritten to a real version when publishing; npm and Yarn 1 use an ordinary range that happens to match the local version. **Turborepo** (`turbo.json`) or Nx then run `build`/`test`/`lint` across packages in dependency order with caching (topic 29 is a working example). Internal packages are often named with a scope (`@repo/eslint-config`, `@acme/web-datalayer`) and published to a private registry (Azure Artifacts, GitHub Packages); an `.npmrc` with a registry URL and token points the package manager at it (§6.12).

### 6.10 Path aliases

Deep relative imports (`../../../components/modal`) are replaced with aliases (`@components/modal`). The catch: **every tool that resolves imports must be told about them, and they must agree.**

| Tool | Where |
|------|-------|
| Node (plain) | `package.json` `imports` field (`"#utils/*": "./src/utils/*"`): the only native way, and it works in CJS and ESM (§2.3) |
| TypeScript | `tsconfig.json` → `compilerOptions.baseUrl` + `paths` (type-checking only; it does not rewrite output) |
| Babel | `babel-plugin-module-resolver` → `alias` |
| Webpack | `resolve.alias` |
| Vite / esbuild | `resolve.alias` (or `vite-tsconfig-paths`); esbuild `alias` (topic 27 forgot this once and the build failed) |
| Jest | `moduleNameMapper` (regex → path) |
| ESLint | `eslint-import-resolver-typescript` / `settings["import/resolver"]` |

When an alias "works in the editor but fails in tests", one of these is out of sync. Prefer `#` imports for Node-only code; they need no tooling at all.

### 6.11 Targeting browsers: browserslist, core-js, and polyfills

Modern syntax (`?.`, `??`, classes) is **transpiled** down for old browsers by Babel/esbuild; modern **APIs** (`Array.prototype.at`, `structuredClone`, `Promise.allSettled`) are **polyfilled** by `core-js`. A `browserslist` config (`.browserslistrc` or `"browserslist"` in `package.json`, e.g. `"> 0.5%, last 2 versions, not dead"`) tells both tools which browsers to support, so they only transform what is necessary. `@babel/preset-env` with `useBuiltIns: "usage"` injects only the polyfills your code needs. Topic 27 covers the build pipeline, including a real gotcha: `corejs: 3` means core-js 3.0 to Babel, so pin the installed minor.

### 6.12 Publishing and registries

Publishing a package, in order:

1. `npm login` (`npm whoami` to check), with 2FA enabled on the account.
2. Pick a free name (`npm view name` errors if unused) or a scope you own (`@you/name`).
3. Set `files`, `exports`/`main`/`types`, `license`, `repository`, and `private: false`.
4. `npm pack --dry-run` and read the file list; open the tarball if unsure (`npm pack && tar -tzf *.tgz`).
5. `npm version minor` (runs `preversion`/`version`/`postversion`, commits, tags).
6. `npm publish` (scoped packages need `--access public` the first time; `--tag next` for prereleases; `--provenance` from CI links the package to its source commit). `prepublishOnly` runs your build and tests first.
7. Afterwards: `npm dist-tag add pkg@1.2.0 latest`, `npm deprecate pkg@"<1.0.0" "upgrade to 1.x"`. `npm unpublish` is restricted (within 72 hours, and only if nothing depends on it); after that, deprecate instead.

Registries: `.npmrc` (per project, per user `~/.npmrc`, or global) sets `registry=https://…`, per-scope registries (`@acme:registry=https://pkgs.dev.azure.com/…/npm/registry/`), and auth (`//pkgs.dev.azure.com/…/:_authToken=${NPM_TOKEN}`; use an environment variable, never a literal token in a committed file). `npm config list` shows the effective config; `npm config set` writes the user file. Private registries (Azure Artifacts, GitHub Packages, Verdaccio, Artifactory) proxy the public registry and host internal packages; the Dockerfiles in topic 29 copy a generated `.npmrc` with a token for exactly this.

### 6.13 Security and supply chain

The registry is open; its risks are specific:

- **Install scripts** (`postinstall`) run arbitrary code on `npm install`; `--ignore-scripts` in CI and reviewing new dependencies' scripts limits exposure.
- **Typosquatting** (`lodahs`) and **dependency confusion** (a public package with the same name as your private one; mitigated by scoping and per-scope registries).
- **Compromised maintainers**: pinned versions and the lockfile's integrity hashes mean an attacker must publish a *new* version and you must *upgrade* to it; review changelogs before major and surprising minor bumps, and let Dependabot/Renovate/Snyk open those PRs so you see them.
- `npm audit` reports known advisories against your lockfile (`--audit-level=high` to fail CI only on serious ones; `npm audit fix` applies in-range updates; `overrides` forces fixes in transitive dependencies). `npm audit signatures` verifies registry signatures; `--provenance` on publish gives consumers a verifiable link to source.
- Fewer dependencies is the best control. Topic 29 §11 has the team-level checklist.

---

## 7. Project structure

A conventional small project:

```
my-app/
├── package.json            name, type: "module", scripts, exports (if a library), engines, packageManager
├── package-lock.json       committed
├── .npmrc                  save-exact=true, registry/auth via env vars
├── .nvmrc                  24   (nvm use / CI picks the Node version)
├── .gitignore              node_modules, dist, coverage, .env*
├── .env.example            documents the variables; .env itself is never committed
├── README.md  LICENSE  CHANGELOG.md
├── src/
│   ├── index.js            entry point: wire things up, no logic
│   ├── config.js           reads process.env once, validates, exports a frozen object
│   ├── lib/                reusable modules, one concept per file
│   └── services/           modules that talk to the outside world (HTTP, DB)
├── bin/cli.js              #!/usr/bin/env node  (if the package has a CLI; listed in "bin")
├── scripts/                build/release helpers run with `node scripts/x.mjs`
├── test/                   or tests co-located as src/**/*.test.js
├── dist/                   build output: ignored, or published via "files"/"exports"
└── node_modules/           never committed
```

Guidelines:

- One concept per file; name files after what they export; default exports for "the one thing" a file is, named exports for toolkits.
- Keep `index.js` thin. Barrel files (`lib/index.js` re-exporting everything) are convenient but load everything on first import, hurt tree-shaking without `sideEffects: false`, and invite cycles. Use sparingly, never for a library's internals.
- Configuration comes from the environment (`process.env`), loaded locally from `.env` (`node --env-file=.env`, or `dotenv`), validated once at startup, never read ad hoc deep in the code. Secrets live in the platform's secret store (topic 29 §9).
- Choose the module system once (`"type": "module"`) and name the exceptions with `.cjs`.
- Group by feature (`cart/`, `orders/`) rather than by layer once the project grows; monorepos add `apps/` and `packages/` (§6.9, topic 29).

A checklist for starting an ESM project today: `npm init -y`, set `"type": "module"`, `"engines": { "node": ">=22" }`, `"packageManager"`, add `.nvmrc` and `.npmrc` with `save-exact=true` if you want exact pins, scripts for `dev` (`node --watch`), `test` (`node --test`), `lint`, `format`; use `import.meta.dirname`, `#aliases`, and `node:` prefixes from the first file.

---

## 8. Common mistakes

| Symptom | Cause and fix |
|---------|---------------|
| `exports` object is empty for consumers | `exports = {...}` instead of `module.exports = {...}` (§2.1) |
| `SyntaxError: Cannot use import statement outside a module` | `import` in a file Node treats as CJS: add `"type": "module"`, use `.mjs`, or (bundled code) check the build target |
| `ReferenceError: require is not defined in ES module scope` | `require` in ESM: use `import`, or `createRequire` (§4.3) |
| `ERR_MODULE_NOT_FOUND` for a file that exists | missing extension or directory index in an ESM relative import; or wrong case on Linux |
| `ERR_PACKAGE_PATH_NOT_EXPORTED` | deep import of a path the package's `exports` does not list; use a public subpath or ask the maintainer |
| `ERR_REQUIRE_ESM` (older Node) / `ERR_REQUIRE_ASYNC_MODULE` | `require` of an ESM-only package on Node < 22.12, or of a module with top-level await: use `await import()` |
| `SyntaxError: The requested module … does not provide an export named …` | the name does not exist, or it is a CJS module whose exports the lexer could not detect: import the default and destructure |
| `pkg.default.default` | transpiled CJS imported from ESM (§4.1) |
| `__dirname is not defined` | ESM: `import.meta.dirname` |
| `instanceof` fails across a library | two copies installed (dual-package hazard §4.4 or duplicate versions: `npm ls pkg`) |
| Works on macOS, fails in Linux CI | import path case does not match the file name |
| Undefined value imported from a module in a cycle | load-time read of a partial export (§2.6, §3.7) |
| `"type": "module"` broke `jest.config.js` / `.eslintrc.js` | those files use `module.exports`: rename to `.cjs` |
| Tests pass locally, dependency missing in production | a runtime dependency listed under `devDependencies` (`--omit=dev` drops it), or a phantom dependency that hoisting hid (§6.7) |
| `npm install` changed the lockfile in CI | use `npm ci`; commit the lockfile; never `*`/`latest` ranges |
| Two lockfiles in one repo | someone ran the other package manager; delete one, decide, document |
| Peer dependency warnings ignored | a plugin runs against a version its author never tested; align versions |
| Global installs for project tools | different versions per machine; install locally and use scripts or `npx` |
| Editing files inside `node_modules` | lost on next install; use `patch-package` or a fork |
| `.env` committed | rotate the secret, remove from history, add `.env*` to `.gitignore` |

---

## 9. Cheat sheet

```
CJS:   const x = require("./x.cjs");   module.exports = {...};  exports.y = ...;  __dirname  __filename  require.main === module
       require is sync, cached by resolved path (require.cache), callable anywhere.  JSON: require("./data.json")
       resolve: core → relative (.js .json .node, dir: main/index) → node_modules up the tree (exports or main)
       cycles: partial exports at load time → export functions, read later

ESM:   import def, { a, b as c } from "./x.mjs";  import * as ns from "./x.mjs";  import "./side.mjs";
       export const a = 1;  export function f() {}  export default ...;  export { x, y as z };
       export * from "./o.mjs";  export * as o from "./o.mjs";  export { default as O } from "./o.mjs";
       export default expr = SNAPSHOT;  export { x as default } = LIVE
       const m = await import("./x.mjs");   (dynamic; code splitting; try/catch for optional deps)
       import.meta.url / .dirname / .filename / .main / .resolve();  top-level await OK (importers wait; require() cannot)
       Extensions REQUIRED. Imports hoisted, read-only, live bindings. Namespace sealed. Always strict. this = undefined.
       graph: parse → link (names checked, TDZ) → evaluate depth-first, each once
       JSON: import d from "./d.json" with { type: "json" }     browser: <script type="module">, import maps, modulepreload

Pick:  .mjs → ESM   .cjs → CJS   .js → package.json "type" (default commonjs; ESM syntax is auto-detected on 22.7+)
Interop: ESM ← CJS: default = module.exports, named via lexer, "module.exports" export (24).  CJS ← ESM: await import() or require(esm) (22.12+, no TLA)
         createRequire(import.meta.url)   dual packages: exports { types, import, require, default } + the hazard (two instances)

package.json: name version type main exports imports types files bin scripts dependencies devDependencies peerDependencies
              optionalDependencies overrides engines packageManager workspaces sideEffects browserslist private publishConfig
exports:  { ".": { "import": "./esm.js", "require": "./cjs.js" }, "./sub": "...", "./lib/*": "./lib/*" }  order: types first, default last
imports:  { "#utils/*": "./src/utils/*" }   self-reference: import "my-pkg/sub" from inside my-pkg

Built-ins: node:fs/promises node:path node:os node:url node:events node:util(parseArgs, promisify, inspect, styleText)
           node:child_process(execFile) node:readline/promises node:stream/promises node:crypto node:http node:timers/promises
           node:test node:assert node:worker_threads node:async_hooks node:module node:sqlite
Globals:   fetch URL AbortController TextEncoder structuredClone performance crypto navigator WebSocket Buffer process

npm:   npm init -y · i pkg · i -D pkg · i -E pkg · i pkg@1.2.3 · uninstall · ci · update · outdated · audit · ls · explain · view · pack --dry-run
       lockfile v3: packages keyed by node_modules path, resolved + integrity. Commit it. npm ci never writes it.
       semver: ^1.2.3 (<2.0.0)  ~1.2.3 (<1.3.0)  ^0.2.3 (<0.3.0)  1.2.3 - 2.0.0  ^1 || ^2  prereleases excluded unless asked
       scripts: npm run x [-- args] · pre/post hooks · PATH += node_modules/.bin · npm_lifecycle_event npm_package_version
                lifecycle: preinstall install postinstall prepare prepublishOnly prepack · node --run x (no hooks, no npm_* vars)
       npx tool / npx pkg@ver / npx -p pkg bin / npm exec -- cmd · npm create x
       publish: login → files/exports → pack --dry-run → version → publish [--access public] [--tag next] [--provenance] · dist-tag · deprecate
       .npmrc: registry= · @scope:registry= · //host/:_authToken=${TOKEN} · save-exact=true · engine-strict=true

Yarn:  yarn   yarn add [-D] pkg   yarn remove pkg   yarn <script>   yarn workspace pkg <script>
       v1: yarn --frozen-lockfile, yarn --cwd dir, .yarnrc     v4: yarn install --immutable, yarn dlx, .yarnrc.yml (nodeLinker: node-modules | pnp)
pnpm:  pnpm install [--frozen-lockfile]   pnpm add [-D] pkg   pnpm <script>   pnpm dlx tool   pnpm -r / --filter pkg   pnpm import
       pnpm-workspace.yaml   "dep": "workspace:*"   .npmrc (shamefully-hoist for legacy tools)
Layouts: npm / Yarn 1 / Yarn nodeLinker → hoisted flat tree (phantom deps work by accident)
         pnpm → symlinks + node_modules/.pnpm store (undeclared deps fail)   Yarn PnP → no node_modules, .pnp.cjs, yarn node
Corepack: "packageManager": "pnpm@12.21.0" pins the tool per repo; the shim obeys it; check the version INSIDE the repo.
One lockfile per repo. Never mix managers.
```

---

## 10. Exercises

Create new files in this folder as needed. Run ESM files with `node file.mjs` and CJS with `node file.cjs` or `.js`.

### Beginner

1. **CJS module.** Create `lib/strings.cjs` exporting `capitalize`, `reverse`, and `isPalindrome` via `module.exports`. Require it from `exercises.js` and use all three.
2. **ESM module.** Create `lib/strings.mjs` with the same functions as named exports plus a default export `slugify`. Create `ex2.mjs` that imports the default and two named, and a second import that uses `* as`.
3. **exports vs module.exports.** In a scratch `.cjs` file, show that `exports = { a: 1 }` exports nothing while `exports.a = 1` works. Print what `require` returns for each.
4. **Caching.** Create `lib/counter2.cjs` with internal state. Require it twice from one file and show both references share state. Then show `delete require.cache[require.resolve("./lib/counter2.cjs")]` followed by a fresh `require` gives a reset module.
5. **Resolution.** Use `require.resolve` to print the absolute path of `./lib/math.cjs`, `node:fs`, `jslearn-14/math`, `#math`, and (after `npm init -y` and `npm install lodash` in a scratch folder) `lodash`. Note which throws before installing and which error codes you get for `jslearn-14/nope` and `./lib/MATH.cjs`.
6. **Which system am I in?** Create `probe.js`, `probe.cjs`, `probe.mjs` that each print `typeof require`, `typeof module`, `typeof import.meta` (wrap in try/eval where needed) and whether `this` is `undefined`. Run them with and without `"type": "module"` in a scratch `package.json`, and once more with `import` syntax inside `probe.js` and no `type` field. Record the results and the warning Node prints.
7. **Built-ins.** Using `node:path`, compute the absolute path of a `data/notes.txt` next to the current file (CJS with `__dirname`, then ESM with `import.meta.dirname`). Using `node:fs/promises`, write a file, read it back, append a line, and read again. Then rewrite a tiny CLI to use `util.parseArgs` with one boolean, one string and positionals.
8. **Scripts.** In a scratch project add `prehello`, `hello`, `posthello` scripts where `hello` runs a Node file that prints `process.argv`, `npm_lifecycle_event`, `npm_package_version` and whether `node_modules/.bin` is on `PATH`. Run `npm run hello -- --x=1` and `node --run hello -- --x=1` and explain every difference in the output.

### Intermediate

9. **Live bindings.** Create `lib/state2.mjs` with `export let count = 0` and `export function inc()`. Import both into a file, call `inc()` three times, print `count`. Then create the CJS equivalent and show the imported value does **not** update. Add `export default count` and `export { count as snapshotOrLive }` and show which one is live.
10. **Dynamic import.** Write an ESM file that takes a command-line argument (`process.argv[2]`) naming a module (`"math"` or `"strings"`) and dynamically imports `./lib/<name>.mjs`, then prints its export names with `Object.keys`. Handle a missing module by printing the error code.
11. **Interop.** From an `.mjs` file, import `./lib/math.cjs` as default, as named exports, as a namespace, and via the `"module.exports"` string export name; print what each gives you. From a `.cjs` file, load `./lib/math.mjs` with `await import()` and with plain `require()`; print the keys and `__esModule`. Then try `require("./lib/tla.mjs")` and record the error code.
12. **Barrel.** Create `lib/index2.mjs` that re-exports everything from `math.mjs` and `strings.mjs`, renaming any collisions, plus `export * as strings from "./strings.mjs"`. Import from the barrel and demonstrate that `export *` does not forward the default.
13. **`exports` field.** In a scratch package add `exports` with `"."`, a `"./utils"` subpath, a `"./feature/*"` pattern and `import`/`require`/`default` conditions. From a consumer, prove: the conditions pick different files for `import` and `require`; a path not listed throws `ERR_PACKAGE_PATH_NOT_EXPORTED`; `main` is ignored when `exports` exists; self-reference works inside the package.
14. **package.json.** In a scratch folder, run `npm init -y`, set `"type": "module"`, add a `start` script, a `dev` script using `--watch`, and a `test` script using `node --test`. Install one real dependency (`chalk`) and one dev dependency (`prettier`). Inspect `package.json`, `package-lock.json` (find the `integrity` and `resolved` of `chalk`), and `node_modules/.bin`. Run `npm run dev`, then `npm ls --all`, `npm explain chalk`, `npm outdated`.
15. **Semver.** For `^1.4.2`, `~1.4.2`, `1.4.2`, `^0.4.2`, `>=1.0.0 <2.0.0`, `1.2.0 - 1.4.5`, `^1.4.2 || ^2.0.0`, list which of these versions each range accepts: `1.4.2`, `1.4.9`, `1.5.0`, `2.0.0`, `0.4.9`, `0.5.0`, `1.5.0-beta.1`. Verify with `npx semver -r "^1.4.2" 1.4.2 1.4.9 1.5.0 2.0.0 1.5.0-beta.1`. Then run `npm version prerelease --preid=beta` twice in a scratch repo and read the resulting versions and git tags.
16. **Environment config.** Create `.env` with `PORT=4000` and `APP_NAME=demo`, a `config.mjs` that reads `process.env` with defaults and validation (throw if PORT isn't a number), and run with `node --env-file=.env main.mjs`. Add `.env` to a `.gitignore` and write `.env.example`.
17. **Three package managers, one package.** In three scratch folders install `is-odd` with `npm install`, `yarn add` (pin `"packageManager": "yarn@1.22.22"` in one and `"yarn@4.18.0"` in another if you want both Yarn generations), and `pnpm add`. For each, list `node_modules`, open the lockfile's first lines, and run `node -e 'console.log(require.resolve("is-number"))'`. Write a comment table: which tools let the undeclared `is-number` resolve, and why.
18. **Corepack and `packageManager`.** In an empty folder run `yarn --version`, then `yarn init -y`, then `yarn --version` again and `cat package.json`. Explain what changed and where the `yarn` executable on your PATH actually points (`ls -la "$(which yarn)"`). Then pin `"packageManager": "pnpm@12.21.0"` in a `package.json` and run `pnpm --version` inside and outside that folder.
19. **Import maps.** Make an HTML page (serve it with topic 18's server or `npx serve`) that loads `lodash-es` from a CDN through an import map, imports your `lib/math.mjs` with a `#math` map entry, and uses `modulepreload`. Open the Network panel and note the order and parallelism of module requests.

### Advanced

20. **Circular dependency.** Create `a.cjs` and `b.cjs` that require each other and each read a value from the other at load time. Show the `undefined`/partial result and Node's warning. Then restructure so the cross-reference happens inside functions called later, and show it works. Repeat with ESM and show the TDZ `ReferenceError` versus the hoisted function that works; finally remove the cycle with a third module both depend on.
21. **Dual package.** Create a mini package folder with `package.json` using the `exports` field with `types`, `import` and `require` conditions pointing at `dist/index.d.ts`, `dist/index.mjs` and `dist/index.cjs` (write them by hand; the ESM build should keep a counter in module state). Install it into a scratch project with `npm install ../path/to/package`, import it from an ESM file and require it from a CJS file in the same process, and demonstrate the dual-package hazard (two counters). Then fix it by making the ESM build re-export the CJS build.
22. **Mini `require`.** Implement `myRequire(path)` in a CJS file: read the file with `fs.readFileSync`, wrap its source in a function `(exports, require, module, __filename, __dirname) => {...}` using `new Function`, execute it, cache the result by absolute path, and return `module.exports`. Load `lib/math.cjs` with it, then make it handle a cycle the way Node does (insert the module into the cache *before* executing it).
23. **CLI tool.** Create a package with a `bin` entry pointing at a script with a `#!/usr/bin/env node` shebang that parses arguments with `node:util`'s `parseArgs`, supports `--upper`, `--reverse`, and positional text, and prints the result with `styleText`. Link it with `npm link` and run it from another directory; then `npm pack` it and inspect the tarball.
24. **Plugin loader.** Write `loadPlugins(dir)` that reads a directory with `fs/promises.readdir`, dynamically imports every `.mjs` file, validates that each default export is an object with a `name` string and a `run` function, and returns them sorted by name. Create three plugin files and run them. Add a loader hook (`module.register`) that logs every resolved specifier while they load.
25. **Dependency audit script.** Write a script that reads `package.json` and `package-lock.json` from a project, and prints a table of direct dependencies with their declared range and the exact locked version. Flag any `*`/`latest` ranges, any dev dependency that is also imported from `src/` (scan files for `import`/`require` strings), and any imported package that is not declared at all (a phantom dependency).
26. **Migrate a project to pnpm workspaces.** Take the monorepo in `29-professional-workflow-git-lint-ci-docker` (copy it to a scratch folder), remove `package-lock.json`, run `pnpm import` then `pnpm install`, add `pnpm-workspace.yaml`, change `apps/web`'s dependency on `@demo/format` to `workspace:*`, and make `turbo run build test` pass. Then explain why pnpm's layout would have caught any phantom dependency at runtime.
27. **Publish, for real, to a local registry.** Run Verdaccio (`npx verdaccio`), point `.npmrc` at it, publish the dual package from exercise 21 with `npm publish --registry http://localhost:4873`, install it in another scratch project from that registry, bump with `npm version`, publish a `next` dist-tag, and deprecate the first version. Keep notes on every command that asked for something you had not configured.

---

## Further reading

- Node.js Modules: CommonJS: https://nodejs.org/api/modules.html
- Node.js Modules: ECMAScript modules: https://nodejs.org/api/esm.html
- Node.js Packages (`type`, `exports`, `imports`, dual packages): https://nodejs.org/api/packages.html
- Node.js `node:module` (createRequire, hooks): https://nodejs.org/api/module.html
- MDN JavaScript modules (browsers, import maps): https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules
- ECMAScript spec, module semantics: https://tc39.es/ecma262/#sec-modules
- npm docs: package.json: https://docs.npmjs.com/cli/configuring-npm/package-json · scripts: https://docs.npmjs.com/cli/using-npm/scripts · package-lock: https://docs.npmjs.com/cli/configuring-npm/package-lock-json
- semver spec and calculator: https://semver.org/ · https://semver.npmjs.com/
- Corepack: https://nodejs.org/api/corepack.html · pnpm: https://pnpm.io/motivation · Yarn: https://yarnpkg.com/getting-started
- OpenSSF npm best practices: https://github.com/ossf/package-manager-best-practices/blob/main/published/npm.md
