"use strict";
// =====================================================================
// 12. ERROR HANDLING — runnable examples
// Run:  node 12-error-handling/index.js
// =====================================================================

const assert = require("node:assert/strict");


// ---------------------------------------------------------------------
// §2 The Error object
// ---------------------------------------------------------------------
console.log("=== §2 Error object ===");

const err = new Error("Something went wrong");
console.log(err.name, "|", err.message);                       // Error | Something went wrong
console.log(err.stack.split("\n").slice(0, 2).join("\n"));     // first two lines of stack
console.log(Error("no new").message);                          // no new

const wrapped = new Error("Config invalid", { cause: new SyntaxError("Unexpected token") });
console.log(wrapped.cause.name, wrapped.cause.message);        // SyntaxError Unexpected token

// Stack captured at CREATION, not at throw
function makeError() { return new Error("made here"); }
const later = makeError();
console.log(later.stack.split("\n")[1].includes("makeError"));  // true


// ---------------------------------------------------------------------
// §3 Built-in types
// ---------------------------------------------------------------------
console.log("=== §3 built-in types ===");

const triggers = [
  ["TypeError", () => null.x],
  ["RangeError", () => new Array(-1)],
  ["ReferenceError", () => undeclaredName],
  ["SyntaxError", () => JSON.parse("{")],
  ["URIError", () => decodeURIComponent("%")],
  ["RangeError (stack)", () => { const f = () => f(); f(); }],
];
for (const [label, fn] of triggers) {
  try {
    fn();
  } catch (e) {
    console.log(`${label.padEnd(20)} -> ${e.name}: ${e.message.slice(0, 50)}`);
  }
}

const agg = new AggregateError([new Error("a"), new Error("b")], "both failed");
console.log(agg.name, agg.message, agg.errors.map(e => e.message));   // AggregateError both failed [ 'a', 'b' ]

function setAge(age) {
  if (typeof age !== "number") throw new TypeError(`age must be a number, got ${typeof age}`);
  if (age < 0 || age > 150) throw new RangeError(`age out of range: ${age}`);
  return age;
}
for (const input of [30, "30", 200]) {
  try {
    console.log("setAge ok:", setAge(input));
  } catch (e) {
    console.log("setAge:", e.name, "-", e.message);
  }
}


// ---------------------------------------------------------------------
// §4 throw: always Error objects
// ---------------------------------------------------------------------
console.log("=== §4 throw ===");

try {
  throw "a string";
} catch (e) {
  console.log(typeof e, e.stack, e.message);                   // string undefined undefined
}
try {
  throw new Error("an Error");
} catch (e) {
  console.log(typeof e, e instanceof Error, typeof e.stack);   // object true string
}


// ---------------------------------------------------------------------
// §5 try / catch / finally
// ---------------------------------------------------------------------
console.log("=== §5 try/catch/finally ===");

function demo(shouldThrow) {
  const log = [];
  try {
    log.push("try-start");
    if (shouldThrow) throw new Error("boom");
    log.push("try-end");
  } catch (e) {
    log.push(`catch:${e.message}`);
  } finally {
    log.push("finally");
  }
  log.push("after");
  return log.join(" > ");
}
console.log(demo(true));    // try-start > catch:boom > finally > after
console.log(demo(false));   // try-start > try-end > finally > after

// Optional catch binding
try {
  JSON.parse("nope");
} catch {
  console.log("caught without binding");
}

// finally runs before return completes
function withReturn() {
  try {
    return "from try";
  } finally {
    console.log("  finally ran before return finished");
  }
}
console.log(withReturn());                                     // from try

// return in finally swallows the error (DON'T)
function swallow() {
  try {
    throw new Error("lost!");
  } finally {
    return "finally wins";
  }
}
console.log(swallow());                                        // finally wins (error gone)

// Block scope
try {
  const inner = 1;
} catch { }
console.log(typeof inner);                                     // undefined

let result;
try {
  result = JSON.parse('{"ok":true}');
} catch {
  result = { ok: false };
}
console.log(result);                                           // { ok: true }

// Nesting and propagation
function level3() { throw new Error("deep"); }
function level2() { level3(); }
function level1() {
  try {
    level2();
  } catch (e) {
    console.log("level1 caught:", e.message);
    throw new Error("level1 failed", { cause: e });
  }
}
try {
  level1();
} catch (e) {
  console.log("top caught:", e.message, "| cause:", e.cause.message);
}


// ---------------------------------------------------------------------
// §6 What try/catch can't catch
// ---------------------------------------------------------------------
console.log("=== §6 uncatchable ===");

process.on("uncaughtException", (e) => {
  console.log("  [process handler] uncaught:", e.message);
});
try {
  setTimeout(() => { throw new Error("async boom"); }, 0);
} catch {
  console.log("never runs");
}
console.log("try/catch around setTimeout did nothing (see handler output later)");


// ---------------------------------------------------------------------
// §7 Custom errors
// ---------------------------------------------------------------------
console.log("=== §7 custom errors ===");

class AppError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = this.constructor.name;
  }
}
class ValidationError extends AppError {
  constructor(message, field) {
    super(message);
    this.field = field;
  }
}
class NotFoundError extends AppError {
  constructor(resource, id) {
    super(`${resource} ${id} not found`);
    this.resource = resource;
    this.id = id;
    this.statusCode = 404;
  }
}

const v = new ValidationError("Email is invalid", "email");
console.log(v.name, v.message, v.field, v instanceof ValidationError, v instanceof AppError, v instanceof Error);
// ValidationError Email is invalid email true true true
console.log(v.stack.split("\n")[0]);                           // ValidationError: Email is invalid

function handle(fn) {
  try {
    return fn();
  } catch (e) {
    if (e instanceof ValidationError) return { status: 400, field: e.field };
    if (e instanceof NotFoundError) return { status: e.statusCode };
    throw e;
  }
}
console.log(handle(() => { throw new ValidationError("bad", "name"); }));   // { status: 400, field: 'name' }
console.log(handle(() => { throw new NotFoundError("User", 7); }));         // { status: 404 }
console.log(handle(() => "fine"));                                          // fine
try {
  handle(() => { throw new TypeError("not ours"); });
} catch (e) {
  console.log("rethrown:", e.name);                                         // TypeError
}

// Serialization
console.log(JSON.stringify(v));                                             // {"field":"email"}
const serializeError = e => ({ name: e.name, message: e.message, stack: e.stack?.split("\n")[0], ...e });
console.log(serializeError(v));


// ---------------------------------------------------------------------
// §10 Defensive programming and assertions
// ---------------------------------------------------------------------
console.log("=== §10 assertions ===");

function createUser({ name, email, age }) {
  if (typeof name !== "string" || name.trim() === "") throw new ValidationError("name required", "name");
  if (!/^[^@]+@[^@]+$/.test(email)) throw new ValidationError("invalid email", "email");
  if (!Number.isInteger(age) || age < 0) throw new ValidationError("age must be a non-negative integer", "age");
  return { name: name.trim(), email, age };
}
for (const input of [
  { name: "Ada", email: "ada@x.com", age: 36 },
  { name: "", email: "ada@x.com", age: 36 },
  { name: "Ada", email: "nope", age: 36 },
  { name: "Ada", email: "ada@x.com", age: -1 },
]) {
  try {
    console.log("created:", createUser(input).name);
  } catch (e) {
    console.log("invalid field:", e.field);
  }
}

assert(1 + 1 === 2, "math works");
assert.equal(typeof assert, "function");
assert.deepEqual({ a: [1] }, { a: [1] });
assert.throws(() => setAge(-5), { name: "RangeError", message: /out of range/ });
try {
  assert.equal(1, 2, "one is not two");
} catch (e) {
  console.log("assertion failed:", e.name, "-", e.message);     // AssertionError - one is not two
}
console.assert(false, "console.assert only logs, never throws");


// ---------------------------------------------------------------------
// §11 Result objects
// ---------------------------------------------------------------------
console.log("=== §11 result objects ===");

function parseNumber(s) {
  const n = Number(s);
  return Number.isNaN(n) ? { ok: false, error: `"${s}" is not a number` } : { ok: true, value: n };
}
for (const s of ["42", "abc"]) {
  const r = parseNumber(s);
  console.log(r.ok ? `value ${r.value}` : `error ${r.error}`);
}

// Collecting all errors instead of throwing on first
function validateAll({ name, email, age }) {
  const errors = [];
  if (!name) errors.push({ field: "name", message: "required" });
  if (!email?.includes("@")) errors.push({ field: "email", message: "invalid" });
  if (!(age >= 0)) errors.push({ field: "age", message: "must be >= 0" });
  return errors.length ? { ok: false, errors } : { ok: true, value: { name, email, age } };
}
console.log(validateAll({ name: "", email: "x", age: -1 }));


// ---------------------------------------------------------------------
// §12 Node: retry and exit codes
// ---------------------------------------------------------------------
console.log("=== §12 retry ===");

function retry(fn, attempts) {
  const errors = [];
  for (let i = 1; i <= attempts; i++) {
    try {
      return fn(i);
    } catch (e) {
      errors.push(e);
    }
  }
  throw new AggregateError(errors, `failed after ${attempts} attempts`);
}
let calls = 0;
console.log(retry(() => { calls++; if (calls < 3) throw new Error(`fail ${calls}`); return "success"; }, 5));
try {
  retry(() => { throw new Error("always"); }, 3);
} catch (e) {
  console.log(e.name, e.message, e.errors.length);              // AggregateError failed after 3 attempts 3
}

// =====================================================================
// DEEP DIVE (expert level). README §17–§25. Synchronous; asynchronous demos run in child processes
// (deep/*.js) so they cannot interfere with the uncaught-exception handler above.
// =====================================================================
{
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const util = require("node:util");
const assert = require("node:assert/strict");
const attempt = (fn) => { try { return fn(); } catch (e) { return e; } };
const runChild = (file) => spawnSync(process.execPath, [path.join(__dirname, "deep", file)], { encoding: "utf8" });

// ---------------------------------------------------------------------
// §17 Explicit resource management and cancellation (child process)
// ---------------------------------------------------------------------
console.log("=== §17 using / DisposableStack / AbortSignal ===");
console.log(runChild("resources.mjs").stdout.trim());

// ---------------------------------------------------------------------
// §18 Errors crossing boundaries: clone, JSON, inspect, HTTP
// ---------------------------------------------------------------------
console.log("=== §18 errors across boundaries ===");
class PaymentDeclinedError extends Error {
  constructor(message, { code, retryable, cause } = {}) { super(message, { cause }); this.name = "PaymentDeclinedError"; this.code = code; this.retryable = retryable; }
}
const root = new Error("card network timeout");
const err = new PaymentDeclinedError("payment declined", { code: "CARD_DECLINED", retryable: false, cause: root });
console.log("JSON.stringify(error):", JSON.stringify(err), "(message and stack are own but NON-enumerable)");
const cloned = structuredClone(err);
console.log("structuredClone(error): class:", cloned.constructor.name, "| name:", cloned.name, "| message:", cloned.message, "| code kept:", cloned.code, "| cause kept:", cloned.cause?.message, "| stack kept:", typeof cloned.stack === "string");
const typeErrClone = structuredClone(new TypeError("t"));
console.log("built-in types survive cloning:", typeErrClone instanceof TypeError, "| custom subclasses come back as their nearest built-in:", cloned instanceof PaymentDeclinedError, cloned instanceof Error);
console.log("util.inspect shows the cause chain and custom fields:\n" + util.inspect(err, { depth: 2 }).split("\n").filter((l) => !/^\s+at /.test(l)).join("\n"));
function serializeError(e, depth = 0) {
  if (!(e instanceof Error) || depth > 5) return { message: String(e) };
  return { name: e.name, message: e.message, code: e.code, stack: e.stack?.split("\n").slice(0, 2).join(" | "), ...(e.cause ? { cause: serializeError(e.cause, depth + 1) } : {}), ...(e instanceof AggregateError ? { errors: e.errors.map((x) => serializeError(x, depth + 1)) } : {}) };
}
console.log("serializeError for logs:", JSON.stringify(serializeError(err)).slice(0, 220) + "…");
const toProblem = (e, instance) => (e instanceof PaymentDeclinedError
  ? { type: "https://example.com/problems/card-declined", title: "Payment declined", status: 402, detail: e.message, instance, code: e.code }
  : { type: "about:blank", title: "Internal Server Error", status: 500, instance });
console.log("RFC 9457 problem+json, known error:", JSON.stringify(toProblem(err, "/orders/42/pay")));
console.log("unknown error (never leak stack or message):", JSON.stringify(toProblem(new Error("SELECT * FROM users failed: column 'pw' ..."), "/orders/42/pay")));

// ---------------------------------------------------------------------
// §19 Operational vs programmer errors, and classification
// ---------------------------------------------------------------------
console.log("=== §19 classification ===");
const TRANSIENT_CODES = new Set(["ECONNRESET", "ETIMEDOUT", "ECONNREFUSED", "EAI_AGAIN", "EPIPE"]);
function classify(e) {
  if (e instanceof TypeError || e instanceof ReferenceError || e instanceof RangeError || e instanceof SyntaxError) return "programmer error: fix the code, do not retry";
  if (e?.name === "AbortError" || e?.name === "TimeoutError") return "cancelled/timed out: usually retryable if idempotent";
  if (TRANSIENT_CODES.has(e?.code) || (e?.status >= 500 && e?.status !== 501) || e?.status === 429) return "transient operational error: retry with backoff";
  if (e?.status >= 400 && e?.status < 500) return "permanent operational error: report to the caller, do not retry";
  return "unknown: log with context, fail safely";
}
const samples = {
  "TypeError (undefined.x)": attempt(() => undefined.x),
  "ECONNRESET": Object.assign(new Error("socket hang up"), { code: "ECONNRESET" }),
  "HTTP 503": Object.assign(new Error("service unavailable"), { status: 503 }),
  "HTTP 429": Object.assign(new Error("too many requests"), { status: 429 }),
  "HTTP 404": Object.assign(new Error("not found"), { status: 404 }),
  "TimeoutError": new DOMException("timed out", "TimeoutError"),
  "card declined": err,
};
console.table(Object.fromEntries(Object.entries(samples).map(([k, v]) => [k, { classification: classify(v) }])));

// ---------------------------------------------------------------------
// §20 Retries with exponential backoff and jitter, and a circuit breaker
// ---------------------------------------------------------------------
console.log("=== §20 backoff and circuit breaker ===");
function mulberry32(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rand = mulberry32(1);
const base = 100, cap = 5000;
const schedule = (strategy) => Array.from({ length: 7 }, (_, attemptNo) => {
  const exp = Math.min(cap, base * 2 ** attemptNo);
  return Math.round(strategy === "none" ? exp : strategy === "full" ? rand() * exp : exp / 2 + rand() * (exp / 2));
});
console.table({ "no jitter": schedule("none"), "full jitter": schedule("full"), "equal jitter": schedule("equal") });
const thunderingHerd = (strategy) => { const r = mulberry32(9); const buckets = new Map(); for (let c = 0; c < 1000; c++) { const exp = base * 2 ** 3; const t = Math.round(strategy === "none" ? exp : r() * exp); const b = Math.floor(t / 100) * 100; buckets.set(b, (buckets.get(b) ?? 0) + 1); } return Math.max(...buckets.values()); };
console.log("1,000 clients retrying at attempt 4: largest burst within one 100 ms window — no jitter:", thunderingHerd("none"), "| full jitter:", thunderingHerd("full"));

function circuitBreaker(fn, { failureThreshold = 3, resetAfterMs = 1000, now }) {
  let state = "closed", failures = 0, openedAt = 0;
  return {
    get state() { return state; },
    call(...args) {
      if (state === "open") { if (now() - openedAt >= resetAfterMs) state = "half-open"; else throw Object.assign(new Error("circuit open: failing fast"), { code: "CIRCUIT_OPEN" }); }
      try { const result = fn(...args); failures = 0; state = "closed"; return result; }
      catch (e) { failures++; if (state === "half-open" || failures >= failureThreshold) { state = "open"; openedAt = now(); } throw e; }
    },
  };
}
let fakeNow = 0, upstreamHealthy = false, upstreamCalls = 0;
const breaker = circuitBreaker(() => { upstreamCalls++; if (!upstreamHealthy) throw new Error("upstream 503"); return "ok"; }, { failureThreshold: 3, resetAfterMs: 1000, now: () => fakeNow });
const timeline = [];
for (const [t, healthy] of [[0, false], [10, false], [20, false], [30, false], [40, false], [1100, false], [1200, false], [2300, true], [2400, true]]) {
  fakeNow = t; upstreamHealthy = healthy;
  const before = breaker.state;
  const outcome = (() => { try { return breaker.call(); } catch (e) { return e.code === "CIRCUIT_OPEN" ? "fast-fail" : "error"; } })();
  timeline.push(`${t}ms ${before}→${breaker.state} ${outcome}`);
}
console.log("circuit breaker timeline:\n  " + timeline.join("\n  "), "\n  upstream actually called", upstreamCalls, "of", timeline.length, "times");

// ---------------------------------------------------------------------
// §21 The cost of errors
// ---------------------------------------------------------------------
console.log("=== §21 cost of errors ===");
const N = 100_000;
const time = (fn) => { fn(); const t0 = performance.now(); fn(); return (performance.now() - t0).toFixed(1) + " ms"; };
const deep = (n, f) => (n === 0 ? f() : deep(n - 1, f));
console.table({
  [`create ${N} plain objects`]: { time: time(() => { for (let i = 0; i < N; i++) ({ message: "x" }); }) },
  [`create ${N} Errors (stack captured, 10 frames)`]: { time: time(() => { for (let i = 0; i < N; i++) deep(20, () => new Error("x")); }) },
  [`same with Error.stackTraceLimit = 0`]: { time: time(() => { const prev = Error.stackTraceLimit; Error.stackTraceLimit = 0; for (let i = 0; i < N; i++) deep(20, () => new Error("x")); Error.stackTraceLimit = prev; }) },
  [`throw + catch ${N} Errors`]: { time: time(() => { for (let i = 0; i < N; i++) { try { deep(20, () => { throw new Error("x"); }); } catch {} } }) },
  [`return a result object ${N} times`]: { time: time(() => { for (let i = 0; i < N; i++) deep(20, () => ({ ok: false, error: "x" })); }) },
  [`try/catch around code that never throws`]: { time: time(() => { let s = 0; for (let i = 0; i < N; i++) { try { s += deep(20, () => 1); } catch {} } return s; }) },
});

// ---------------------------------------------------------------------
// §22 Assertions
// ---------------------------------------------------------------------
console.log("=== §22 assertions ===");
const failure = attempt(() => assert.deepEqual({ a: 1, b: [1, 2] }, { a: 1, b: [1, 3] }));
console.log("node:assert/strict failure fields:", { name: failure.name, code: failure.code, operator: failure.operator, generatedMessage: failure.generatedMessage });
console.log(failure.message.split("\n").slice(0, 8).join("\n"));
const custom = attempt(() => assert.ok(false, "invariant: cart total must be non-negative"));
console.log("with a message:", custom.message, "| console.assert never throws:", (console.assert(false, "(console.assert printed this and carried on)"), "carried on"));
console.log("assert.throws checks the error:", attempt(() => assert.throws(() => { throw new PaymentDeclinedError("x", { code: "CARD_DECLINED" }); }, { name: "PaymentDeclinedError", code: "CARD_DECLINED" })) ?? "passed");

// ---------------------------------------------------------------------
// §23 Process-level hooks and EventEmitter 'error' (child process)
// ---------------------------------------------------------------------
console.log("=== §23 process hooks ===");
const hooks = runChild("process-hooks.js");
console.log(JSON.parse(hooks.stdout.trim().split("\n").at(-1)).map((s, i) => `${i + 1}. ${s}`).join("\n"), "\n(exit code", hooks.status + ")");
}

process.exitCode = 0;
console.log("=== sync done (async uncaught handler output follows) ===");
