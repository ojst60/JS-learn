"use strict";
// =====================================================================
// 08. SCOPE AND CLOSURES — runnable examples
// Run:  node 08-scope-and-closures/index.js
// =====================================================================


// ---------------------------------------------------------------------
// §1–2 Kinds of scope
// ---------------------------------------------------------------------
console.log("=== §1-2 scope kinds ===");

function outer() {
  const a = 1;
  if (true) {
    const b = 2;
    console.log("inside block:", a, b);     // 1 2
  }
  console.log("after block:", a);           // 1
  try {
    console.log(b);
  } catch (err) {
    console.log("b outside block:", err.message);   // b is not defined
  }
}
outer();

// Node CommonJS: top-level const is NOT global
const topLevel = "file-local";
console.log(globalThis.topLevel);            // undefined
console.log(globalThis.console === console); // true

// Each function CALL gets a fresh scope
function fresh() {
  let count = 0;
  count++;
  return count;
}
console.log(fresh(), fresh(), fresh());      // 1 1 1  (resets every call)

// Block scope: var escapes, let/const don't
if (true) {
  let blockLet = 1;
  const blockConst = 2;
  var blockVar = 3;
}
console.log("var escaped block:", blockVar);  // 3
console.log(typeof blockLet, typeof blockConst);   // undefined undefined (typeof is safe)

// Implicit global in sloppy mode would succeed; strict mode throws:
try {
  undeclaredAssignment = 5;
} catch (err) {
  console.log("strict mode:", err.message);  // undeclaredAssignment is not defined
}


// ---------------------------------------------------------------------
// §3 Scope chain and lexical scoping
// ---------------------------------------------------------------------
console.log("=== §3 scope chain ===");

const level = "global";
function l1() {
  const level1 = "one";
  function l2() {
    const level2 = "two";
    function l3() {
      console.log("  l3 sees:", level, level1, level2);   // global one two
    }
    l3();
  }
  l2();
}
l1();

// Lexical: defined-in scope, not called-from scope
const who = "global";
function show() { return who; }
function caller() {
  const who = "caller";
  return show();
}
console.log("lexical lookup:", caller());    // global


// ---------------------------------------------------------------------
// §4 Shadowing
// ---------------------------------------------------------------------
console.log("=== §4 shadowing ===");

const name = "outer";
function shadow() {
  const name = "inner";
  return name;
}
console.log(shadow(), name);                 // inner outer


// ---------------------------------------------------------------------
// §5 Hoisting and TDZ
// ---------------------------------------------------------------------
console.log("=== §5 hoisting ===");

console.log("function decl before line:", hoistedFn());   // works
function hoistedFn() { return "hoisted!"; }

console.log("var before line:", hoistedVar);  // undefined
var hoistedVar = 5;

try {
  console.log(hoistedLet);
} catch (err) {
  console.log("let before line:", err.message);   // Cannot access 'hoistedLet' before initialization
}
let hoistedLet = 5;

// var function expression: hoisted as undefined, so calling it is a TypeError
try {
  varFn();
} catch (err) {
  console.log("var fn expression before line:", err.constructor.name, "-", err.message);
}
var varFn = function () {};

// Proof that let IS hoisted (TDZ): inner log does NOT find the outer z
const z = "outer";
{
  try {
    console.log(z);
  } catch (err) {
    console.log("TDZ proof:", err.message);   // Cannot access 'z' before initialization
  }
  let z = "inner";
  console.log("after declaration:", z);       // inner
}


// ---------------------------------------------------------------------
// §7 The loop closure problem
// ---------------------------------------------------------------------
console.log("=== §7 loop closures ===");

const varResults = [];
for (var i = 0; i < 3; i++) {
  varResults.push(() => i);
}
console.log("var:", varResults.map(f => f()));    // [ 3, 3, 3 ]

const letResults = [];
for (let j = 0; j < 3; j++) {
  letResults.push(() => j);
}
console.log("let:", letResults.map(f => f()));    // [ 0, 1, 2 ]

const iifeResults = [];
for (var k = 0; k < 3; k++) {
  (function (captured) {
    iifeResults.push(() => captured);
  })(k);
}
console.log("IIFE:", iifeResults.map(f => f()));  // [ 0, 1, 2 ]

// With real setTimeout (async: prints after the sync code below)
for (var m = 0; m < 3; m++) {
  setTimeout(() => console.log("  setTimeout var m:", m), 0);   // 3 3 3
}
for (let n = 0; n < 3; n++) {
  setTimeout(() => console.log("  setTimeout let n:", n), 0);   // 0 1 2
}


// ---------------------------------------------------------------------
// §8 Closures
// ---------------------------------------------------------------------
console.log("=== §8 closures ===");

function makeCounter() {
  let count = 0;
  return function () {
    count++;
    return count;
  };
}
const c1 = makeCounter();
const c2 = makeCounter();
console.log(c1(), c1(), c1());     // 1 2 3
console.log(c2());                 // 1   (independent)

// Captures the variable, not a snapshot
let x = 1;
const getX = () => x;
x = 2;
console.log("closure sees later value:", getX());   // 2

// Shared scope among multiple closures
function makeAccount(initial) {
  let balance = initial;
  return {
    deposit(amount) { balance += amount; return balance; },
    withdraw(amount) {
      if (amount > balance) throw new Error("Insufficient funds");
      balance -= amount;
      return balance;
    },
    getBalance() { return balance; },
  };
}
const acct = makeAccount(100);
console.log(acct.deposit(50), acct.withdraw(30), acct.getBalance());   // 150 120 120
console.log("direct access:", acct.balance);                           // undefined
try {
  acct.withdraw(1000);
} catch (err) {
  console.log("withdraw error:", err.message);
}

// Patterns
function once(fn) {
  let called = false, result;
  return (...args) => {
    if (!called) { called = true; result = fn(...args); }
    return result;
  };
}
const init = once(() => { console.log("  initializing"); return 42; });
console.log(init(), init(), init());   // initializing (once), 42 42 42

function memoize(fn) {
  const cache = new Map();
  return arg => {
    if (!cache.has(arg)) cache.set(arg, fn(arg));
    return cache.get(arg);
  };
}
let computeCount = 0;
const square = memoize(v => { computeCount++; return v * v; });
square(3); square(3); square(4); square(3);
console.log("memoize computed", computeCount, "times");   // 2

const nextId = (() => {
  let id = 0;
  return () => `id-${++id}`;
})();
console.log(nextId(), nextId(), nextId());   // id-1 id-2 id-3

function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}
let debouncedRuns = 0;
const debounced = debounce(() => { debouncedRuns++; console.log("  debounced ran once, runs =", debouncedRuns); }, 20);
debounced(); debounced(); debounced(); debounced(); debounced();   // only the last one fires, 20ms later


// ---------------------------------------------------------------------
// §9 Module pattern
// ---------------------------------------------------------------------
console.log("=== §9 module pattern ===");

const cart = (function () {
  const items = [];
  function total() {
    return items.reduce((s, it) => s + it.price, 0);
  }
  return {
    add(item) { items.push(item); },
    count() { return items.length; },
    total,
  };
})();
cart.add({ name: "book", price: 10 });
cart.add({ name: "pen", price: 2 });
console.log(cart.count(), cart.total(), cart.items);   // 2 12 undefined


// ---------------------------------------------------------------------
// §10 Closures and memory (illustrative)
// ---------------------------------------------------------------------
console.log("=== §10 memory ===");

function setup() {
  const bigArray = new Array(100_000).fill(0);
  return () => bigArray.length;
}
let getLen = setup();
console.log("closure keeps array alive:", getLen());   // 100000
getLen = null;   // now the closure and its array can be garbage collected

// =====================================================================
// DEEP DIVE (expert level). README §15–§23. Synchronous on purpose (memory demos run in child processes),
// so it finishes before the foundation examples' timers fire. Block-scoped to avoid name collisions.
// =====================================================================
{
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const attempt = (fn) => { try { return fn(); } catch (e) { return `${e.constructor.name}: ${e.message}`; } };
const sloppy = (body) => attempt(() => new Function(body)());
const strict = (body) => attempt(() => new Function('"use strict";' + body)());
const runDeep = (file, flags = ["--expose-gc"]) => JSON.parse(spawnSync(process.execPath, [...flags, path.join(__dirname, "deep", file)], { encoding: "utf8" }).stdout);

// ---------------------------------------------------------------------
// §15 Closures share one context per scope: the hidden leak
// ---------------------------------------------------------------------
console.log("=== §15 shared contexts ===");
console.log("5 closures kept, from scopes where a sibling captured a 16 MB array:", runDeep("shared-context-leak.js"));

// ---------------------------------------------------------------------
// §16 Dynamic scope: direct eval, indirect eval, with
// ---------------------------------------------------------------------
console.log("=== §16 dynamic scope ===");
function directEval() { const secret = "local secret"; return eval("secret"); }
function indirectEval() { const secret = "local secret"; return attempt(() => (0, eval)("secret")); }
console.log("direct eval sees locals:", directEval(), "| indirect eval does not:", indirectEval());
console.log("direct eval can CREATE a var in sloppy functions:", sloppy("eval('var injected = 1'); return typeof injected"), "| in strict functions it cannot:", strict("eval('var injected = 1'); return typeof injected"));
console.log("with makes name resolution depend on runtime data:", sloppy("function f(o) { with (o) { return x; } } var x = 'outer'; return [f({ x: 'from object' }), f({})].join(' | ')"));
const t0 = performance.now(); for (let k = 0; k < 2e5; k++) (function () { let a = k; return a + 1; })(); const tPlain = performance.now() - t0;
const t1 = performance.now(); for (let k = 0; k < 2e5; k++) (function () { let a = k; if (k < 0) eval(""); return a + 1; })(); const tEval = performance.now() - t1;
console.log(`200k calls: plain function ${tPlain.toFixed(1)} ms, same function containing a never-executed direct eval ${tEval.toFixed(1)} ms`);
const dynamicThis = { name: "obj", regular() { return this?.name; }, arrow: () => typeof this };
const detached = dynamicThis.regular;
console.log("the one dynamically scoped thing in normal code is `this`:", dynamicThis.regular(), "| detached:", detached(), "| arrow (lexical, module this):", dynamicThis.arrow());

// ---------------------------------------------------------------------
// §17 Hoisting edge cases: Annex B block functions, var vs function
// ---------------------------------------------------------------------
console.log("=== §17 hoisting edge cases ===");
console.table({
  "{ function f() {} } typeof f": { sloppy: sloppy("{ function f() {} } return typeof f"), strict: strict("{ function f() {} } return typeof f") },
  "typeof f BEFORE the block": { sloppy: sloppy("const before = typeof f; { function f() {} } return before"), strict: strict("const before = typeof f; { function f() {} } return before") },
  "if (false) { function g() {} } typeof g": { sloppy: sloppy("if (false) { function g() {} } return typeof g"), strict: strict("if (false) { function g() {} } return typeof g") },
  "var x; function x() {} typeof x": { sloppy: sloppy("var x; function x() {} return typeof x"), strict: strict("var x; function x() {} return typeof x") },
  "var x = 1; function x() {} typeof x": { sloppy: sloppy("var x = 1; function x() {} return typeof x"), strict: strict("var x = 1; function x() {} return typeof x") },
  "two function x() {} declarations": { sloppy: sloppy("function x() { return 1 } function x() { return 2 } return x()"), strict: strict("function x() { return 1 } function x() { return 2 } return x()") },
});

// ---------------------------------------------------------------------
// §18 Closures vs classes: memory per instance
// ---------------------------------------------------------------------
console.log("=== §18 closures vs classes ===");
console.log("bytes per counter (100,000 instances):", runDeep("closure-vs-class-memory.js"));
function makeCounter() { let count = 0; return { increment: () => ++count }; }
const c1 = makeCounter(), c2 = makeCounter();
class Counter { #count = 0; increment() { return ++this.#count; } }
const k1 = new Counter(), k2 = new Counter();
console.log("closure factory: methods are distinct per instance:", c1.increment !== c2.increment, "| class: shared on the prototype:", k1.increment === k2.increment);
console.log("closure state is unreachable from outside:", Object.keys(c1), "| #private is too:", Object.keys(k1), "| but a class instance can be checked with #count in obj, a closure object cannot be branded");

// ---------------------------------------------------------------------
// §19 Stale closures
// ---------------------------------------------------------------------
console.log("=== §19 stale closures ===");
function createComponent() {                     // a miniature of React's model: every render makes new closures
  let state = 0;
  const renders = [];
  function render() {
    const count = state;                         // this render's snapshot
    const onClick = () => { state = count + 1; };                  // stale-prone: uses the snapshot
    const onClickFunctional = () => { state = state + 1; };        // reads the current value
    renders.push({ count, onClick, onClickFunctional });
    return renders.at(-1);
  }
  return { render, get state() { return state; } };
}
const comp = createComponent();
const firstRender = comp.render();
firstRender.onClick(); firstRender.onClick(); firstRender.onClick();
console.log("three clicks on a handler from the first render (snapshot-based):", comp.state, "(expected 3)");
const comp2 = createComponent();
const r = comp2.render();
r.onClickFunctional(); r.onClickFunctional(); r.onClickFunctional();
console.log("same with the functional update form:", comp2.state);

// ---------------------------------------------------------------------
// §20 Observing collection with WeakRef and FinalizationRegistry
// ---------------------------------------------------------------------
console.log("=== §20 observing garbage collection ===");
console.log(runDeep("observe-gc.js"));

// ---------------------------------------------------------------------
// §21 Closure patterns at expert level
// ---------------------------------------------------------------------
console.log("=== §21 closure patterns ===");
function tokenBucket({ capacity, refillPerSecond, now }) {   // rate limiter: all state private in the closure
  let tokens = capacity, last = now();
  return function tryTake() {
    const t = now();
    tokens = Math.min(capacity, tokens + ((t - last) / 1000) * refillPerSecond);
    last = t;
    if (tokens >= 1) { tokens -= 1; return true; }
    return false;
  };
}
let fakeNow = 0;
const take = tokenBucket({ capacity: 3, refillPerSecond: 1, now: () => fakeNow });
const results = [];
for (const at of [0, 0, 0, 0, 500, 1000, 1000, 3000, 3000, 3000, 3000]) { fakeNow = at; results.push(`${at}:${take() ? "ok" : "no"}`); }
console.log("token bucket (capacity 3, 1/s):", results.join(" "));
function createStore(reducer, initial) {     // a 10-line Redux: state and listeners are private
  let state = initial; const listeners = new Set();
  return {
    getState: () => state,
    dispatch(action) { state = reducer(state, action); listeners.forEach((l) => l(state)); },
    subscribe(l) { listeners.add(l); return () => listeners.delete(l); },
  };
}
const store = createStore((s, a) => (a.type === "add" ? s + a.by : s), 0);
const seen = [];
const unsubscribe = store.subscribe((s) => seen.push(s));
store.dispatch({ type: "add", by: 2 }); unsubscribe(); store.dispatch({ type: "add", by: 3 });
console.log("closure store: state", store.getState(), "| listener saw", seen, "(unsubscribed before the second dispatch)");
const idGen = ((prefix) => { let n = 0; return () => `${prefix}-${++n}`; })("order");
console.log("IIFE-made generator:", idGen(), idGen(), idGen());
}

console.log("=== sync done (async setTimeout lines follow) ===");
