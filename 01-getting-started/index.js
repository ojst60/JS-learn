"use strict";
// =====================================================================
// 01. GETTING STARTED — runnable examples
// Run:  node 01-getting-started/index.js
// Read README.md first. Every section number below matches the notes.
// =====================================================================


// ---------------------------------------------------------------------
// §3 Statements and expressions
// ---------------------------------------------------------------------
console.log("=== §3 statements and expressions ===");

const x = 5;              // statement containing the expression 5
console.log(x * 2);       // statement containing the expression x * 2 -> 10

// An expression on its own line is a valid statement, but does nothing visible:
x + 100;                  // evaluates to 105, result is thrown away

// Case sensitivity: these are three different names
const value = 1;
const Value = 2;
const VALUE = 3;
console.log(value, Value, VALUE);  // prints: 1 2 3



// ---------------------------------------------------------------------
// §4 The console
// ---------------------------------------------------------------------
console.log("=== §4 console ===");

console.log("multiple", "arguments", 42, true);   // prints: multiple arguments 42 true
console.log("Name: %s, Age: %d", "Ada", 36);       // prints: Name: Ada, Age: 36

console.error("this goes to the error stream");
console.warn("this is a warning");

// console.table shines with arrays of objects
console.table([
  { name: "Ada", score: 95 },
  { name: "Linus", score: 88 },
  { name: "Grace", score: 99 },
]);

// console.group indents
console.group("Outer");
console.log("inside outer");
console.group("Inner");
console.log("inside inner");
console.groupEnd();
console.groupEnd();
console.log("back outside");

// console.time measures elapsed time
console.time("count to a million");
let total = 0;
for (let i = 0; i < 1_000_000; i++) {
  total += i;
}
console.timeEnd("count to a million");   // prints something like: count to a million: 2.1ms

// console.count counts hits
console.count("hit");
console.count("hit");
console.count("hit");     // prints: hit: 3

// console.assert only prints when the condition is FALSE
console.assert(1 + 1 === 2, "this will not print");
console.assert(1 + 1 === 3, "this WILL print because the assertion failed");

// console.dir with depth: null expands nested objects fully
const nested = { a: { b: { c: { d: { e: "deep" } } } } };
console.log(nested);                       // Node collapses: { a: { b: { c: [Object] } } }
console.dir(nested, { depth: null });      // fully expanded

// console.log returns undefined. Printing is a side effect, not a value.
const result = console.log("side effect");
console.log(result);                       // prints: undefined


// ---------------------------------------------------------------------
// §5 Strict mode
// ---------------------------------------------------------------------
console.log("=== §5 strict mode ===");

// This file starts with "use strict". Uncomment the next line to see
// strict mode catch an undeclared variable assignment:
// undeclaredVariable = 10;   // ReferenceError: undeclaredVariable is not defined

// In sloppy mode (no "use strict") that line would silently create a global.
console.log("strict mode is on; sloppy assignments would throw");


// ---------------------------------------------------------------------
// §6 Reading errors
// ---------------------------------------------------------------------
console.log("=== §6 errors ===");

// Each of these is commented out. Uncomment ONE at a time, run, read the
// message and the line number, then comment it back.

// SyntaxError: nothing in the file runs, not even line 1.
// console.log("unclosed string);

// ReferenceError: name does not exist.
// console.log(notDefinedAnywhere);

// TypeError: wrong type for the operation.
// const n = 5;
// n();                       // TypeError: n is not a function

// TypeError: the most common one in all of JS.
// const obj = undefined;
// console.log(obj.property); // TypeError: Cannot read properties of undefined (reading 'property')

// TypeError: reassigning a const.
// const fixed = 1;
// fixed = 2;                 // TypeError: Assignment to constant variable.

// RangeError: number out of range.
// console.log((1.5).toFixed(200));   // RangeError: toFixed() digits argument must be between 0 and 100

// RangeError via infinite recursion.
// function forever() { return forever(); }
// forever();                 // RangeError: Maximum call stack size exceeded

// A stack trace in action. This one is left ON so you can see a real trace.
// It is caught so the program keeps going. Read the "at" lines bottom-up:
// outer called middle, middle called inner, inner threw.
function inner() {
  throw new Error("something went wrong in inner");
}
function middle() {
  inner();
}
function outer() {
  middle();
}
try {
  outer();
} catch (err) {
  console.log("Caught an error. Its stack trace:");
  console.log(err.stack);
}

// =====================================================================
// DEEP DIVE (expert level). README §11–§19. Everything below was run to produce the quoted output.
// =====================================================================
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const util = require("node:util");
const deepDir = path.join(__dirname, "deep");
const runNode = (args, opts = {}) => {
  const r = spawnSync(process.execPath, args, { encoding: "utf8", cwd: deepDir, ...opts });
  return { code: r.status, out: (r.stdout + r.stderr).trim(), stdout: r.stdout, stderr: r.stderr };
};
const LS = String.fromCharCode(0x2028);            // U+2028 LINE SEPARATOR (kept out of the source text on purpose)

(async () => {
  // -------------------------------------------------------------------
  // §11 What the engine does with your source: bytecode, then optimised machine code, then deoptimisation
  // -------------------------------------------------------------------
  console.log("=== §11 engine ===");
  console.log("V8", process.versions.v8, "| Node", process.versions.node, "| libuv", process.versions.uv);

  const bc = runNode(["--print-bytecode", "--print-bytecode-filter=add", "bytecode.js"]).out.split("\n");
  const header = bc.findIndex(l => l.includes("[generated bytecode for function: add"));
  console.log(bc.slice(header, header + 12).join("\n"));   // Ignition bytecode: Ldar a1, Add a0, Return

  const opt = runNode(["--trace-opt", "--trace-deopt", "optimize.js"]).out.split("\n").filter(l => /add/.test(l));
  const tiers = opt.filter(l => /completed compiling|bailout/.test(l)).map(l => "  " + l.replace(/0x[0-9a-f]+ /g, "").replace(/\(sfi = [^)]+\) /, "").slice(0, 110));
  console.log(tiers.join("\n"));   // completed compiling (target MAGLEV) … (target TURBOFAN) … then a bailout when a string arrives
  console.log(runNode(["--allow-natives-syntax", "shapes.js"]).out);   // hidden classes, dictionary mode, Smi range

  // -------------------------------------------------------------------
  // §12 Which language features this runtime has (feature detection, never version sniffing)
  // -------------------------------------------------------------------
  console.log("=== §12 feature detection ===");
  const features = {
    "Array.prototype.toSorted (ES2023)": typeof [].toSorted === "function",
    "Object.groupBy (ES2024)": typeof Object.groupBy === "function",
    "Promise.withResolvers (ES2024)": typeof Promise.withResolvers === "function",
    "Iterator helpers (ES2025)": typeof Iterator !== "undefined" && typeof Iterator.prototype.map === "function",
    "Set methods (ES2025)": typeof new Set().union === "function",
    "Promise.try (ES2025)": typeof Promise.try === "function",
    "RegExp.escape (ES2025)": typeof RegExp.escape === "function",
    "Float16Array (ES2025)": typeof Float16Array === "function",
    "Array.fromAsync": typeof Array.fromAsync === "function",
    "Error.isError": typeof Error.isError === "function",
    "using / DisposableStack": typeof DisposableStack === "function",
    "Math.sumPrecise": typeof Math.sumPrecise === "function",
    "Uint8Array.fromBase64": typeof Uint8Array.fromBase64 === "function",
    "Map.prototype.getOrInsert": typeof Map.prototype.getOrInsert === "function",
    "Temporal": typeof globalThis.Temporal !== "undefined",
  };
  console.log(Object.entries(features).map(([k, v]) => `${v ? "yes" : "no "} ${k}`).join("\n"));

  // -------------------------------------------------------------------
  // §13 The node command: flags, exit codes
  // -------------------------------------------------------------------
  console.log("=== §13 node CLI ===");
  console.log("node -p '6 * 7' →", runNode(["-p", "6 * 7"]).out);
  const check = runNode(["--check", "syntax-error.js"]);
  console.log("node --check exit", check.code, "|", check.out.split("\n").find(l => l.startsWith("SyntaxError")));
  console.log("uncaught exception exit code:", runNode(["throws.js"]).code);             // 1
  console.log("process.exitCode = 3 →", runNode(["-e", "process.exitCode = 3"]).code);  // 3
  console.log("--stack-trace-limit=2 → frames:", (runNode(["--stack-trace-limit=2", "throws.js"]).out.match(/^\s+at /gm) || []).length);
  console.log("NODE_OPTIONS applies too → Error.stackTraceLimit:", runNode(["-p", "Error.stackTraceLimit"], { env: { ...process.env, NODE_OPTIONS: "--stack-trace-limit=5" } }).out);
  console.log("--env-file=.env →", runNode(["--env-file=.env", "-p", "process.env.GREETING"]).out);
  fs.chmodSync(path.join(deepDir, "shebang.js"), 0o755);
  console.log("executed directly via the hashbang:", spawnSync(path.join(deepDir, "shebang.js"), [], { encoding: "utf8" }).stdout.trim());
  const unhandled = runNode(["-e", "Promise.reject(new Error('nobody caught me'))"]);
  console.log("unhandled rejection exit code:", unhandled.code, "|", unhandled.out.split("\n").find(l => /Error: nobody/.test(l)));
  const handled = runNode(["-e", "process.on('uncaughtException', e => { console.log('handler saw:', e.message); process.exitCode = 7; }); throw new Error('boom')"]);
  console.log(handled.out, "| exit", handled.code);

  // -------------------------------------------------------------------
  // §14 The REPL, driven through a pipe
  // -------------------------------------------------------------------
  console.log("=== §14 REPL ===");
  const repl = spawnSync(process.execPath, ["-i"], { input: "const n = 6 * 7\nn\n_ + 1\n.exit\n", encoding: "utf8" });
  console.log(JSON.stringify(repl.stdout.replace(/\s+/g, " ").trim()));   // "> undefined > 42 > 43 >"  (_ is the last result)

  // -------------------------------------------------------------------
  // §15 Lexical grammar and automatic semicolon insertion
  // -------------------------------------------------------------------
  console.log("=== §15 lexical grammar / ASI ===");
  function restricted() {
    return                                             // restricted production: a semicolon is inserted HERE
      42;
  }
  console.log("return + newline →", restricted());    // undefined

  let i = 1, j = 2;
  console.log("'i\\n++j' evaluates as i; ++j →", eval("i\n++j"), "| i:", i, "j:", j);   // 3 | i: 1 j: 3

  const tag = () => "called with the next line";
  const result = tag
  ("the parenthesised line is an ARGUMENT list, not a new statement");
  console.log("identifier + newline + ( →", result);

  console.log("eval('1' + LS + '2') →", eval("1" + LS + "2"), "(U+2028 is a line terminator, so ASI applies)");   // 2
  console.log("string literal containing U+2028:", eval("'a" + LS + "b'").length, "chars (allowed since ES2019)");   // 3
  console.log("JSON.parse with U+2028:", JSON.parse('"a' + LS + 'b"').length);   // 3

  console.log("unicode identifiers:", eval("const café = 1, ℌ = 2, " + "\\" + "u0061bc = 3; [café, ℌ, abc]"));   // [1, 2, 3]  (abc IS abc)
  const sloppy = body => { try { return String(new Function(body)()); } catch (e) { return `${e.constructor.name}: ${e.message}`.slice(0, 60); } };
  const strict = body => { try { return String(new Function('"use strict";' + body)()); } catch (e) { return `${e.constructor.name}: ${e.message}`.slice(0, 60); } };
  console.log("'let' as a variable name — sloppy:", sloppy("var let = 1; return let"), "| strict:", strict("var let = 1; return let"));
  console.log("'await' as a variable name in a script:", sloppy("var await = 5; return await"), "(modules reserve it)");
  console.log("HTML-like comment <!-- in a script:", sloppy("<!-- this is a comment\n return 'Annex B'"));
  console.log("legacy octal 010 — sloppy:", sloppy("return 010"), "| strict:", strict("return 010"), "| 0o10 everywhere:", 0o10);

  // -------------------------------------------------------------------
  // §16 Strict mode, the whole catalogue, each pair run in sloppy and strict functions
  // -------------------------------------------------------------------
  console.log("=== §16 strict mode catalogue ===");
  const cases = {
    "assign to undeclared name":        "leakedName = 1; const t = typeof leakedName; delete globalThis.leakedName; return t",
    "this in a plain function call":    "return (function () { return this === undefined; })()",
    "legacy octal literal 010":         "return 010",
    "with statement":                   "with (Math) { return PI > 3 }",
    "duplicate parameter names":        "function f(a, a) { return a } return f(1, 2)",
    "write to a frozen property":       "const o = Object.freeze({ x: 1 }); o.x = 2; return o.x",
    "delete a non-configurable prop":   "return delete Object.prototype",
    "arguments aliases parameters":     "function f(a) { arguments[0] = 9; return a } return f(1)",
    "assign to eval/arguments":         "var eval = 1; return eval",
    "arguments.callee":                 "return typeof (function () { return arguments.callee })()",
    "eval leaks a var into scope":      "eval('var fromEval = 1'); return typeof fromEval",
    "this when calling with a primitive": "return typeof (function () { return this }).call(5)",
  };
  console.table(Object.fromEntries(Object.entries(cases).map(([k, body]) => [k, { sloppy: sloppy(body), strict: strict(body) }])));
  console.log("directive after a statement is NOT a directive:", sloppy("var x = 1; 'use strict'; notDeclared = 2; delete globalThis.notDeclared; return 'no error'"));
  console.log("'use strict' inside a function with default params:", sloppy("function f(a = 1) { 'use strict'; return a } return f()"));
  console.log("class bodies are strict automatically:", sloppy("class C { m() { return (function () { return this })() } } return new C().m()"));
  console.log("indirect eval (0, eval)(...) runs in GLOBAL sloppy scope even from strict code:", strict("(0, eval)('var fromIndirect = 1'); const r = typeof globalThis.fromIndirect; delete globalThis.fromIndirect; return r"));

  // -------------------------------------------------------------------
  // §17 console and util.inspect in depth
  // -------------------------------------------------------------------
  console.log("=== §17 console internals ===");
  const nested = { a: { b: { c: { d: { e: "deep" } } } } };
  console.log("default depth 2:", nested);                                   // { a: { b: { c: [Object] } } }
  console.log("depth: null:", util.inspect(nested, { depth: null }));
  console.log("compact: false, sorted:", util.inspect({ z: 1, a: [1, 2] }, { compact: false, sorted: true }).replace(/\n\s*/g, " "));
  const big = Array.from({ length: 150 }, (_, k) => k);
  console.log("150-element array mentions '50 more items':", util.inspect(big).includes("50 more items"), "| maxArrayLength: 3 →", util.inspect(big, { maxArrayLength: 3 }));
  class Money { constructor(amount, currency) { this.amount = amount; this.currency = currency; } [util.inspect.custom]() { return `Money<${this.amount} ${this.currency}>`; } }
  console.log("custom inspect:", new Money(5, "USD"), "| in an array:", [new Money(1, "EUR")]);
  console.log("%%o: %o | %%O: %O | %%c is ignored in Node: %cstyled | %%d of 3.9: %d | %%i: %i | %%j: %j", { k: [1] }, { k: [1] }, "color: red", 3.9, 3.9, { j: 1 });
  console.table([{ name: "Ada", score: 9, extra: true }, { name: "Linus", score: 7, extra: false }], ["name", "score"]);
  console.time("timer"); for (let k = 0; k < 1e5; k++); console.timeLog("timer", "after the loop"); console.timeEnd("timer");
  console.group("group"); console.log("indented"); console.group("nested"); console.log("more"); console.groupEnd(); console.groupEnd();
  console.count("hits"); console.count("hits"); console.countReset("hits"); console.count("hits");
  console.assert(1 === 2, "assert prints only when false:", { got: 1 });

  const { Console } = require("node:console");
  const { Writable } = require("node:stream");
  let captured = "";
  const sink = new Writable({ write(chunk, _enc, cb) { captured += chunk; cb(); } });
  new Console({ stdout: sink, stderr: sink }).log("to a buffer", { n: 1 });
  console.log("a second Console wrote:", JSON.stringify(captured));
  const io = spawnSync(process.execPath, ["-e", "console.log('out'); console.error('err')"], { encoding: "utf8" });
  console.log("stdout:", JSON.stringify(io.stdout), "stderr:", JSON.stringify(io.stderr), "(separate streams: redirect with 2>)");
  const snapshot = { n: 1 }; console.log("Node prints at call time:", snapshot); snapshot.n = 2;
  const burst = spawnSync(process.execPath, ["-e", "for (let k = 0; k < 5000; k++) console.log('line ' + k); process.exit(0)"], { encoding: "utf8" });
  console.log("lines that reached a PIPE before process.exit(0):", burst.stdout.split("\n").filter(Boolean).length, "of 5000 (all arrived this time; whether stdout writes are synchronous depends on OS and destination, so process.exit() CAN cut output off: prefer process.exitCode)");

  // -------------------------------------------------------------------
  // §18 Error objects and stack traces in depth
  // -------------------------------------------------------------------
  console.log("=== §18 errors ===");
  const disk = new Error("disk full");
  const save = new Error("save failed", { cause: disk });
  console.log("cause:", save.cause === disk, "|", save.cause.message, "| own props:", Object.getOwnPropertyNames(save));   // [ 'stack', 'message', 'cause' ]
  const frames = err => err.stack.split("\n").filter(l => /^\s+at /.test(l));
  Error.stackTraceLimit = 3;
  console.log("Error.stackTraceLimit = 3 → frames:", frames(new Error("x")).length);
  Error.stackTraceLimit = 10;
  function helper() { const err = new Error("made in helper"); Error.captureStackTrace(err, helper); return err; }
  console.log("captureStackTrace(err, helper) hides helper from the trace:", !helper().stack.includes("at helper"));
  const previous = Error.prepareStackTrace;
  Error.prepareStackTrace = (_err, sites) => sites.map(s => `${s.getFunctionName() || "<anonymous>"}@${path.basename(s.getFileName() || "?")}:${s.getLineNumber()}:${s.getColumnNumber()}`);
  function whereAmI() { return new Error("structured").stack; }
  console.log("prepareStackTrace gives CallSite objects:", whereAmI().slice(0, 2));
  Error.prepareStackTrace = previous;
  async function level2() { await null; throw new Error("deep"); }
  async function level1() { await level2(); }
  await level1().catch(err => console.log("async stack trace keeps awaiting callers:", frames(err).filter(l => /level/.test(l)).map(l => l.trim().replace(__dirname, "."))));   // [ 'at level2 (...)', 'at async level1 (...)' ]
  await new Promise(resolve => setTimeout(function timerCallback() {
    try { throw new Error("in a timer"); } catch (err) { console.log("inside setTimeout the stack starts fresh:", frames(err).length, "frame(s):", frames(err)[0].trim().replace(__dirname, ".")); }
    resolve();
  }, 0));
  try { fs.readFileSync("/definitely/missing.txt"); } catch (err) { console.log("system error fields:", err.code, err.errno, err.syscall, err.path, "|", err.message); }
  const profDir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "prof-"));
  runNode(["--cpu-prof", "--cpu-prof-dir=" + profDir, "-e", "for (let k = 0; k < 1e6; k++) Math.sqrt(k)"]);
  console.log("--cpu-prof wrote:", fs.readdirSync(profDir).map(f => f.replace(/\d+/g, "N")).join(", "), "(open in Chrome DevTools → Performance → Load)");
  fs.rmSync(profDir, { recursive: true, force: true });

  // -------------------------------------------------------------------
  // §19 Globals, timing, the debugger statement
  // -------------------------------------------------------------------
  console.log("=== §19 globals and timing ===");
  const names = Object.getOwnPropertyNames(globalThis);
  console.log("globalThis has", names.length, "own properties, e.g.", names.filter(n => /^(fetch|URL|structuredClone|setTimeout|queueMicrotask|process|Buffer|crypto)$/.test(n)).join(", "));
  console.log("globalThis === global:", globalThis === global, "| module-scope 'this' === module.exports:", this === module.exports);
  const t0 = performance.now(); const h0 = process.hrtime.bigint();
  for (let k = 0; k < 1e5; k++);
  console.log("performance.now() ms (float):", (performance.now() - t0).toFixed(3), "| process.hrtime.bigint() ns (BigInt):", typeof (process.hrtime.bigint() - h0));
  debugger; // a no-op unless a debugger is attached (node --inspect / node inspect)
  console.log("`debugger;` was a no-op");

  console.log("=== done ===");
})().catch(err => { console.error(err); process.exitCode = 1; });
