// =====================================================================
// 14. MODULES AND NPM — ES module examples
// Run:  node 14-modules-and-npm/index.mjs
// This file is ESM because of the .mjs extension. Always strict mode.
// =====================================================================

// §3.2 Import forms. All of these are hoisted: they resolve and load before any code below runs,
// and every module in the graph evaluates exactly once, dependencies first.
import subtract from "./lib/math.mjs";                  // default export
import { add, PI } from "./lib/math.mjs";               // named
import { div as divide } from "./lib/math.mjs";         // renamed
import * as math from "./lib/math.mjs";                 // namespace object
import { count, increment } from "./lib/state.mjs";     // live bindings
import * as barrel from "./lib/index.mjs";              // barrel re-exports
import cjsMath from "./lib/math.cjs";                   // CJS default = module.exports
import { multiply as cjsMultiply } from "./lib/math.cjs";   // CJS named (static detection by cjs-module-lexer)
import * as cjsNamespace from "./lib/math.cjs";         // the whole namespace Node builds for a CJS module
import { "module.exports" as cjsExports } from "./lib/math.cjs"; // Node 24: the raw module.exports under a string export name
import data from "./lib/data.json" with { type: "json" };   // JSON needs an import attribute; default export only
import { ready } from "./lib/tla.mjs";                  // a module with top-level await: we wait for it
import { add as selfAdd } from "jslearn-14";            // self-reference by package name → "import" condition → lib/math.mjs
import { createRequire } from "node:module";
import path from "node:path";
import { readFile } from "node:fs/promises";

console.log("=== §3 ESM imports ===");
console.log(subtract(5, 3), add(1, 2), PI, divide(9, 3));       // 2 3 3.14159 3
console.log(Object.keys(math), math.default === subtract);      // [ 'PI', 'add', 'default', 'div', 'multiply' ] true
console.log(typeof math.secret);                                // undefined

// Note: math.mjs body printed only ONCE above, despite five import statements naming it.

// Imported bindings are read-only
try {
  // eslint-disable-next-line no-import-assign
  add = () => 0;
} catch (err) {
  console.log("assign to import:", err.constructor.name);       // TypeError
}

// The namespace object: sealed, properties are live, enumerable, non-configurable; assignment throws
console.log("namespace sealed:", Object.isSealed(math), "| frozen:", Object.isFrozen(math));   // true false
console.log("descriptor of math.add:", Object.getOwnPropertyDescriptor(math, "add").configurable, Object.getOwnPropertyDescriptor(math, "add").writable);  // false true
try { math.add = null; } catch (err) { console.log("assign to namespace property:", err.constructor.name); }   // TypeError
console.log("self-reference import (jslearn-14 → lib/math.mjs):", selfAdd(20, 22));   // 42


// ---------------------------------------------------------------------
// §3.3 Live bindings
// ---------------------------------------------------------------------
console.log("=== §3.3 live bindings ===");

console.log("before:", count);                                  // 0
increment();
increment();
console.log("after two increments:", count);                    // 2  (live!)

// `export default count` snapshots the value; `export { count as default }` keeps the binding live
const snapshot = await import("./lib/default-snapshot.mjs");
const live = await import("./lib/default-live.mjs");
snapshot.inc(); snapshot.inc();
live.inc(); live.inc();
console.log("export default count →", snapshot.default, "(named count:", snapshot.count + ")");   // 0 (named count: 2)
console.log("export { count as default } →", live.default, "(named count:", live.count + ")");    // 2 (named count: 2)


// ---------------------------------------------------------------------
// §3.1 Barrel
// ---------------------------------------------------------------------
console.log("=== barrel ===");
console.log(Object.keys(barrel).sort());                        // [ 'PI', 'add', 'count', 'div', 'increment', 'multiply', 'subtract' ]
console.log(barrel.subtract(10, 4), barrel.count);              // 6 2  (same live binding)


// ---------------------------------------------------------------------
// §4 Interop: CJS from ESM
// ---------------------------------------------------------------------
console.log("=== §4 interop (ESM → CJS) ===");
console.log(cjsMath.add(2, 2), cjsMultiply(3, 3));              // 4 9
console.log("namespace of a CJS module:", Object.keys(cjsNamespace));   // [ 'PI', 'add', 'default', 'module.exports', 'multiply' ]
console.log("default === module.exports:", cjsNamespace.default === cjsExports, "| 'module.exports' export === default:", cjsExports === cjsMath);   // true true
console.log(data.appName, data.features.length);                // JsLearn 2

// createRequire: a real `require` inside ESM (for JSON without attributes, CJS-only packages, require.resolve)
const require = createRequire(import.meta.url);
console.log("createRequire:", require("./lib/data.json").appName, path.basename(require.resolve("./lib/math.cjs")));   // JsLearn math.cjs


// ---------------------------------------------------------------------
// §3.4 Dynamic import
// ---------------------------------------------------------------------
console.log("=== §3.4 dynamic import ===");

const which = process.argv[2] ?? "math";
const dynamic = await import(`./lib/${which}.mjs`);              // top-level await (ESM only)
console.log(`dynamically imported ./lib/${which}.mjs:`, Object.keys(dynamic));

const lazy = false;
if (lazy) {
  await import("./does-not-exist.mjs");                         // never evaluated
}
try {
  await import("./does-not-exist.mjs");
} catch (err) {
  console.log("dynamic import of missing file:", err.code);     // ERR_MODULE_NOT_FOUND
}
try {
  await import("jslearn-14/secret");
} catch (err) {
  console.log("subpath not in exports:", err.code);             // ERR_PACKAGE_PATH_NOT_EXPORTED
}


// ---------------------------------------------------------------------
// §3.5 import.meta
// ---------------------------------------------------------------------
console.log("=== §3.5 import.meta ===");

console.log(import.meta.url.startsWith("file://"));             // true
console.log(path.basename(import.meta.filename), path.basename(import.meta.dirname));   // index.mjs 14-modules-and-npm
console.log("import.meta.main (is this the entry file?):", import.meta.main);   // true (Node 24.2+)
console.log("import.meta.resolve:", import.meta.resolve("node:fs"), path.basename(import.meta.resolve("./lib/math.mjs")));   // node:fs math.mjs
console.log(typeof __dirname === "undefined" ? "__dirname is NOT defined in ESM" : "??");

// Reading a file relative to this module
const readme = await readFile(path.join(import.meta.dirname, "README.md"), "utf8");
console.log("README first line:", readme.split("\n")[0]);
console.log("top-level this in ESM:", this);                     // undefined


// ---------------------------------------------------------------------
// §3.6 Top-level await: the static import of ./lib/tla.mjs above made THIS module wait for its promise
// ---------------------------------------------------------------------
console.log("=== §3.6 top-level await ===");
console.log("tla.mjs exported:", ready);                        // ready after top-level await


// ---------------------------------------------------------------------
// §3.7 Evaluation order and cycles
// ---------------------------------------------------------------------
console.log("=== §3.7 evaluation order ===");
await import("./lib/order-main.mjs");                           // prints: d, b, c, main (depth-first, each once)

console.log("=== §3.7 an ESM cycle ===");
await import("./lib/cycle-a.mjs");
// b evaluates first (a is "in progress"): readB is callable (hoisted function), fromA throws (TDZ); then a evaluates fine.


// ---------------------------------------------------------------------
// §3.8 Which files are ESM: syntax detection for a .js file with no "type" field nearby
// ---------------------------------------------------------------------
console.log("=== §3.8 syntax detection ===");
const detected = await import("./lib/detected.js");
console.log(detected.file, "ran as", detected.detectedAs);


// ---------------------------------------------------------------------
// Static analysis: this import error is caught at LOAD time, before any code runs.
// Uncomment to see: SyntaxError: The requested module './lib/math.mjs' does not provide an export named 'nope'
// ---------------------------------------------------------------------
// import { nope } from "./lib/math.mjs";

console.log("=== done ===");
