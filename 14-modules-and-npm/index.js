"use strict";
// =====================================================================
// 14. MODULES AND NPM — CommonJS examples
// Run:  node 14-modules-and-npm/index.js
// Then: node 14-modules-and-npm/index.mjs   (the ESM half)
// This file is CommonJS because there is no package.json with "type": "module"
// in this folder, and the extension is .js.
// =====================================================================

const path = require("node:path");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const os = require("node:os");


// ---------------------------------------------------------------------
// §2.1–2.2 require and module.exports
// ---------------------------------------------------------------------
console.log("=== §2 require ===");

const math = require("./lib/math.cjs");            // module body runs now (prints once)
const { add, PI } = require("./lib/math.cjs");     // cached: body does NOT run again
console.log(math.add(1, 2), add(2, 3), PI, math.multiply(2, 4));   // 3 5 3.14159 8
console.log(typeof math.secret);                   // undefined (not exported)

// exports vs module.exports trap
const trap = require("./lib/exports-trap.cjs");
console.log(trap);                                 // { works: '...' }  — `broken` is missing

// JSON files
const data = require("./lib/data.json");
console.log(data.appName, data.features);          // JsLearn [ 'modules', 'npm' ]


// ---------------------------------------------------------------------
// §2.3 Resolution
// ---------------------------------------------------------------------
console.log("=== §2.3 resolution ===");

console.log(require.resolve("./lib/math.cjs"));    // absolute path
console.log(require.resolve("node:fs"));           // node:fs
try {
  require.resolve("some-package-that-is-not-installed");
} catch (err) {
  console.log("bare specifier not found:", err.code);   // MODULE_NOT_FOUND
}


// ---------------------------------------------------------------------
// §2.4 Caching
// ---------------------------------------------------------------------
console.log("=== §2.4 caching ===");

const c1 = require("./lib/counter.cjs");
const c2 = require("./lib/counter.cjs");
c1.increment();
c2.increment();
console.log(c1 === c2, c1.value, c2.value);        // true 2 2  (same instance)

delete require.cache[require.resolve("./lib/counter.cjs")];
const c3 = require("./lib/counter.cjs");
console.log(c3 === c1, c3.value);                  // false 0  (fresh instance after cache delete)

// CJS exports are copies at require time (no live binding)
const state = require("./lib/state.cjs");
state.increment();
state.increment();
console.log("CJS count (copied):", state.count, "| via getter:", state.getCount());   // 0 | 2


// ---------------------------------------------------------------------
// §2.5 The module wrapper
// ---------------------------------------------------------------------
console.log("=== §2.5 wrapper ===");

console.log(path.basename(__filename), path.basename(__dirname));   // index.js 14-modules-and-npm
console.log(this === module.exports);              // true (top-level this in CJS)
console.log(typeof require, typeof module, typeof exports);   // function object object
console.log("run directly (require.main === module)?", require.main === module);   // true (false when this file is require()d)
console.log("module.paths[0]:", path.relative(path.dirname(__dirname), module.paths[0]));   // 14-modules-and-npm/node_modules (then every parent's node_modules)


// ---------------------------------------------------------------------
// §2.3 exports / imports fields and self-reference (see package.json in this folder)
// ---------------------------------------------------------------------
console.log("=== §2.3 exports, imports, self-reference ===");

const rel = p => "./" + path.relative(__dirname, p);
console.log(rel(require.resolve("jslearn-14")), rel(require.resolve("jslearn-14/math")));   // ./lib/math.cjs ./lib/math.cjs  (the "require" condition)
console.log(rel(require.resolve("jslearn-14/data")), rel(require.resolve("jslearn-14/lib/counter.cjs")));   // ./lib/data.json ./lib/counter.cjs (subpath + pattern)
try { require.resolve("jslearn-14/secret"); } catch (err) { console.log("not listed in exports:", err.code); }       // ERR_PACKAGE_PATH_NOT_EXPORTED
try { require.resolve("jslearn-14/lib/../index.js"); } catch (err) { console.log("cannot escape a pattern:", err.code); }   // ERR_INVALID_MODULE_SPECIFIER
console.log('require("#math"):', require("#math").add(2, 3), "|", rel(require.resolve("#lib/data.json")));   // 5 | ./lib/data.json (imports field)
console.log("./lib/Math.cjs (wrong case) resolves?", (() => { try { require.resolve("./lib/Math.cjs"); return "yes: case-insensitive filesystem (macOS default). Linux CI would fail."; } catch { return "no: case-sensitive filesystem"; } })());


// ---------------------------------------------------------------------
// §2.6 Circular dependencies: watch the order of the lines and the partial exports
// ---------------------------------------------------------------------
console.log("=== §2.6 circular dependencies ===");

const cycleA = require("./lib/cycle-a.cjs");
const cycleB = require("./lib/cycle-b.cjs");
console.log("after both loaded: a.readB() =", cycleA.readB(), "| b.readA() =", cycleB.readA());   // B value | a.readB is ready


// ---------------------------------------------------------------------
// §5 Built-in modules
// ---------------------------------------------------------------------
console.log("=== §5 built-ins ===");

console.log(path.join("a", "../b", "c.txt"));      // b/c.txt
console.log(path.basename("/x/y/z.txt"), path.extname("z.txt"), path.dirname("/x/y/z.txt"));   // z.txt .txt /x/y
console.log(path.isAbsolute("/x"), path.isAbsolute("x"));   // true false
console.log(os.platform(), os.cpus().length > 0, typeof os.homedir());   // darwin/linux/win32 true string

async function fileDemo() {
  const tmp = path.join(os.tmpdir(), `jslearn-${process.pid}.txt`);
  await fsp.writeFile(tmp, "line 1\n");
  await fsp.appendFile(tmp, "line 2\n");
  const text = await fsp.readFile(tmp, "utf8");
  console.log("file contents:", JSON.stringify(text));   // "line 1\nline 2\n"
  const stat = await fsp.stat(tmp);
  console.log("size:", stat.size, "isFile:", stat.isFile());
  await fsp.unlink(tmp);
  console.log("exists after unlink:", fs.existsSync(tmp));   // false
}


// ---------------------------------------------------------------------
// §4 Interop: loading ESM from CJS
// ---------------------------------------------------------------------
async function interopDemo() {
  console.log("=== §4 interop (CJS → ESM) ===");

  const esm = await import("./lib/math.mjs");      // dynamic import works anywhere
  console.log(esm.add(1, 1), esm.default(5, 3), Object.keys(esm));   // 2 2 [ 'PI', 'add', 'default', 'div', 'multiply' ]

  // Node 22.12+/24: require() of an ESM module without top-level await returns the namespace object
  try {
    const viaRequire = require("./lib/math.mjs");
    console.log("require(esm) works:", viaRequire.add(2, 2), "| keys:", Object.keys(viaRequire));   // 4 | [ 'PI', '__esModule', 'add', 'default', 'div', 'multiply' ]
    console.log("default export is under .default; __esModule marker added:", viaRequire.__esModule);   // true
  } catch (err) {
    console.log("require(esm) unsupported:", err.code);
  }
  // ...but not an ESM module that uses top-level await
  try {
    require("./lib/tla.mjs");
  } catch (err) {
    console.log("require(esm with top-level await):", err.code);   // ERR_REQUIRE_ASYNC_MODULE
  }
}


// ---------------------------------------------------------------------
// §5 More built-ins: util, events, child_process, sqlite, and the globals that need no import
// ---------------------------------------------------------------------
async function builtinsMore() {
  console.log("=== §5 util / events / child_process / sqlite / globals ===");
  const util = require("node:util");
  const { once, EventEmitter } = require("node:events");
  const { execFileSync } = require("node:child_process");

  // parseArgs: a real argument parser in the standard library (no yargs/commander for small tools)
  const parsed = util.parseArgs({
    args: ["--upper", "-n", "3", "hello"],
    options: { upper: { type: "boolean" }, n: { type: "string", short: "n" } },
    allowPositionals: true,
  });
  console.log("parseArgs:", JSON.stringify(parsed));   // {"values":{"upper":true,"n":"3"},"positionals":["hello"]}

  // styleText: colours only when stdout is a terminal (and NO_COLOR is unset); inspect: what console.log uses
  console.log("styleText:", JSON.stringify(util.styleText("green", "ok")), "(plain when piped)");
  console.log("inspect depth 1:", util.inspect({ a: { b: { c: { d: 1 } } } }, { depth: 1 }));   // { a: { b: [Object] } }
  console.log("promisify:", typeof util.promisify(fs.readFile));   // function → returns a promise

  // events.once: await a single event (works with AbortSignal too)
  const emitter = new EventEmitter();
  setTimeout(() => emitter.emit("ready", 42), 1);
  const [value] = await once(emitter, "ready");
  console.log("events.once →", value);   // 42

  // child_process: execFile (argument array, no shell: safe) vs exec (a shell string: injection risk)
  console.log("execFileSync node -v:", execFileSync(process.execPath, ["-v"], { encoding: "utf8" }).trim());

  // node:sqlite: a built-in SQLite database (Node 22.5+, no flag needed in 24; API marked experimental)
  try {
    const { DatabaseSync } = require("node:sqlite");
    const db = new DatabaseSync(":memory:");
    db.exec("CREATE TABLE todos (id INTEGER PRIMARY KEY, title TEXT)");
    db.prepare("INSERT INTO todos (title) VALUES (?)").run("learn modules");
    console.log("node:sqlite:", db.prepare("SELECT * FROM todos").all());   // [ { id: 1, title: 'learn modules' } ]
    db.close();
  } catch (err) {
    console.log("node:sqlite unavailable:", err.code);
  }

  // Globals: available in every module without importing
  const globals = ["fetch", "URL", "structuredClone", "AbortController", "TextEncoder", "performance", "crypto", "navigator", "WebSocket", "localStorage"];
  console.log("globals:", globals.map(g => `${g}:${g in globalThis ? "yes" : "no"}`).join(" "));   // all yes except localStorage (needs --localstorage-file)
}


// ---------------------------------------------------------------------
// §6 npm: reading package.json (the root has none; show the shape)
// ---------------------------------------------------------------------
function npmDemo() {
  console.log("=== §6 npm ===");
  const examplePkg = {
    name: "my-app",
    version: "1.0.0",
    type: "module",
    main: "src/index.js",
    scripts: { start: "node src/index.js", test: "node --test" },
    dependencies: { express: "^4.19.2" },
    devDependencies: { eslint: "^9.0.0" },
  };
  console.log(JSON.stringify(examplePkg, null, 2));

  // semver check without a library
  const satisfiesCaret = (range, version) => {
    const [rMaj, rMin, rPat] = range.slice(1).split(".").map(Number);
    const [vMaj, vMin, vPat] = version.split(".").map(Number);
    if (vMaj !== rMaj) return false;
    if (rMaj === 0) return vMin === rMin && vPat >= rPat;
    return vMin > rMin || (vMin === rMin && vPat >= rPat);
  };
  for (const v of ["4.19.2", "4.20.0", "4.19.1", "5.0.0"]) {
    console.log(`^4.19.2 accepts ${v}:`, satisfiesCaret("^4.19.2", v));   // true true false false
  }
  console.log("node_modules present at root?", fs.existsSync(path.join(__dirname, "..", "node_modules")));
}


// ---------------------------------------------------------------------
// §6.7 Package managers: which are installed, and the node_modules layouts they produce.
// No network needed: the two layouts are rebuilt with tiny fake packages in a temp folder.
// ---------------------------------------------------------------------
function packageManagersDemo() {
  console.log("=== §6.7 package managers ===");
  const { spawnSync } = require("node:child_process");
  const os = require("node:os");
  for (const tool of ["npm", "yarn", "pnpm", "corepack"]) {
    const res = spawnSync(tool, ["--version"], { encoding: "utf8", env: { ...process.env, COREPACK_ENABLE_DOWNLOAD_PROMPT: "0" } });
    console.log(`${tool.padEnd(9)} ${res.status === 0 ? res.stdout.trim() : "not installed"}`);
  }
  console.log('(with Corepack, yarn/pnpm versions follow the nearest package.json "packageManager" field; outside a project you see the default)');

  // Fake packages: "a" depends on "b"; the project declares only "a".
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "layouts-"))); // realpath: macOS's /var is a symlink to /private/var
  const writePkg = (dir, name, source) => {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name, version: "1.0.0", main: "index.js" }));
    fs.writeFileSync(path.join(dir, "index.js"), source);
  };
  const A_SRC = 'module.exports = () => "a sees " + require("b")();';
  const B_SRC = 'module.exports = () => "b";';

  // 1. Hoisted (npm, Yarn 1, Yarn 4 with nodeLinker: node-modules): everything flat at the top level
  const hoisted = path.join(root, "hoisted");
  writePkg(path.join(hoisted, "node_modules", "a"), "a", A_SRC);
  writePkg(path.join(hoisted, "node_modules", "b"), "b", B_SRC);

  // 2. pnpm: the top level holds only declared packages, as symlinks; real files live in
  //    node_modules/.pnpm/<name>@<version>/node_modules/<name>, next to that package's own dependencies
  const strict = path.join(root, "strict");
  const storeA = path.join(strict, "node_modules", ".pnpm", "a@1.0.0", "node_modules");
  const storeB = path.join(strict, "node_modules", ".pnpm", "b@1.0.0", "node_modules");
  writePkg(path.join(storeA, "a"), "a", A_SRC);
  writePkg(path.join(storeB, "b"), "b", B_SRC);
  fs.symlinkSync(path.join(storeB, "b"), path.join(storeA, "b"), "dir");                   // a can see b
  fs.symlinkSync(path.join(storeA, "a"), path.join(strict, "node_modules", "a"), "dir");   // the project can see a

  for (const [label, dir] of [["hoisted (npm / Yarn 1)", hoisted], ["strict (pnpm)", strict]]) {
    const resolveFrom = name => {
      try { return path.relative(dir, require.resolve(name, { paths: [dir] })); }
      catch (err) { return "FAILS " + err.code; }
    };
    console.log(`\n${label}:`);
    console.log(`  top-level node_modules: ${fs.readdirSync(path.join(dir, "node_modules")).join(", ")}`);
    console.log(`  require("a")():                     ${require(require.resolve("a", { paths: [dir] }))()}`);
    console.log(`  require("a") resolved to:           ${resolveFrom("a")}`);
    console.log(`  require("b") from the project root: ${resolveFrom("b")}   (b was never declared)`);
  }
  console.log("\n→ hoisting lets undeclared ('phantom') dependencies work by accident; pnpm's layout makes them fail immediately.");
  console.log("  Node resolves the symlink to its real path first, which is why a finds its own b under .pnpm/.");
  fs.rmSync(root, { recursive: true, force: true });
}


(async () => {
  await fileDemo();
  await builtinsMore();
  await interopDemo();
  npmDemo();
  packageManagersDemo();
  console.log("=== done (now run index.mjs) ===");
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
