"use strict";
// =====================================================================
// 06. CONTROL FLOW — runnable examples
// Run:  node 06-control-flow/index.js
// =====================================================================


// ---------------------------------------------------------------------
// §3 if / else if / else
// ---------------------------------------------------------------------
console.log("=== §3 if ===");

const temp = 25;
if (temp > 30) {
  console.log("hot");
} else if (temp > 20) {
  console.log("warm");            // runs
} else {
  console.log("cold");
}

// Truthiness in conditions
const items = [];
if (items) console.log("empty array is truthy");              // runs!
if (items.length) console.log("has items"); else console.log("no items");  // no items

// The missing-braces trap
const x = 1;
if (x > 5)
  console.log("big");
  console.log("this line ALWAYS runs; indentation lies");      // runs

// Guard clauses
// Named processUser, not process: a function called `process` would shadow
// Node's global `process` object and break process.stdout.write below.
// (Real bug that happened while writing this file. Scope is covered in topic 08.)
function processUser(user) {
  if (!user) return "no user";
  if (!user.isActive) return "inactive";
  if (user.balance <= 0) return "no funds";
  return `charging ${user.name}`;
}
console.log(processUser(null));                                     // no user
console.log(processUser({ name: "Ada", isActive: false }));         // inactive
console.log(processUser({ name: "Ada", isActive: true, balance: 0 }));   // no funds
console.log(processUser({ name: "Ada", isActive: true, balance: 10 }));  // charging Ada


// ---------------------------------------------------------------------
// §4 switch
// ---------------------------------------------------------------------
console.log("=== §4 switch ===");

function dayType(day) {
  switch (day) {
    case "sat":
    case "sun":
      return "weekend";
    case "mon":
    case "tue":
    case "wed":
    case "thu":
    case "fri":
      return "weekday";
    default:
      return "unknown";
  }
}
console.log(dayType("sat"), dayType("wed"), dayType("xyz"));   // weekend weekday unknown

// Fallthrough bug demonstration
const day = "tue";
switch (day) {
  case "mon":
    console.log("Monday");
  case "tue":
    console.log("Tuesday");       // runs
  case "wed":
    console.log("Wednesday");     // ALSO runs: fell through
    break;
  case "thu":
    console.log("Thursday");      // does not run
}

// switch uses ===
switch ("1") {
  case 1:
    console.log("number 1");
    break;
  case "1":
    console.log("string 1");      // runs
    break;
}

// Block scope in cases
function calc(op, a, b) {
  switch (op) {
    case "add": {
      const result = a + b;
      return result;
    }
    case "mul": {
      const result = a * b;
      return result;
    }
    default:
      return NaN;
  }
}
console.log(calc("add", 2, 3), calc("mul", 2, 3));   // 5 6

// Object lookup instead of switch
const statusText = { 200: "OK", 404: "Not Found", 500: "Server Error" };
console.log(statusText[404] ?? "Unknown", statusText[999] ?? "Unknown");   // Not Found Unknown


// ---------------------------------------------------------------------
// §5 Loops
// ---------------------------------------------------------------------
console.log("=== §5 loops ===");

// while
let i = 0;
while (i < 3) {
  process.stdout.write(i + " ");
  i++;
}
console.log("(while)");                     // 0 1 2 (while)

// while(true) + break
let n = 0;
while (true) {
  n++;
  if (n * n > 50) break;
}
console.log("first n with n*n > 50:", n);   // 8

// do...while runs at least once
let attempt = 0;
do {
  attempt++;
} while (attempt < 3);
console.log("attempts:", attempt);          // 3

let never = 100;
do {
  console.log("do...while body ran once even though condition is false");
} while (never < 0);

// for
for (let k = 0; k < 5; k++) process.stdout.write(k + " ");
console.log("(for)");                       // 0 1 2 3 4

for (let k = 10; k > 0; k -= 3) process.stdout.write(k + " ");
console.log("(step -3)");                   // 10 7 4 1

for (let lo = 0, hi = 5; lo < hi; lo++, hi--) process.stdout.write(`${lo}-${hi} `);
console.log("(two counters)");              // 0-5 1-4 2-3

// Off-by-one
const arr = [10, 20, 30];
for (let k = 0; k <= arr.length; k++) process.stdout.write(arr[k] + " ");
console.log("(<= visits undefined)");       // 10 20 30 undefined

// for...of: values
for (const v of [10, 20, 30]) process.stdout.write(v + " ");
console.log("(for...of array)");
for (const ch of "abc") process.stdout.write(ch + " ");
console.log("(for...of string)");
for (const [idx, v] of ["a", "b"].entries()) process.stdout.write(`${idx}:${v} `);
console.log("(for...of entries)");

// for...of on a plain object fails
try {
  for (const v of { a: 1 }) console.log(v);
} catch (err) {
  console.log("for...of on object:", err.message);   // {(intermediate value)} is not iterable
}

// for...in: keys (strings), including array gotcha
const obj = { a: 1, b: 2 };
for (const key in obj) process.stdout.write(`${key}=${obj[key]} `);
console.log("(for...in object)");

const list = [10, 20];
list.extra = "oops";
for (const key in list) process.stdout.write(`${key}(${typeof key}) `);
console.log("(for...in array: string keys + extra prop)");

// Preferred for objects:
for (const [key, value] of Object.entries(obj)) process.stdout.write(`${key}=${value} `);
console.log("(Object.entries)");


// ---------------------------------------------------------------------
// §6 break, continue, labels
// ---------------------------------------------------------------------
console.log("=== §6 break / continue / labels ===");

for (const v of [1, 3, 5, 6, 7]) {
  if (v % 2 === 0) {
    console.log("first even:", v);     // 6
    break;
  }
}

for (let k = 0; k < 5; k++) {
  if (k === 2) continue;
  process.stdout.write(k + " ");
}
console.log("(skipped 2)");                // 0 1 3 4

outer: for (let a = 0; a < 3; a++) {
  for (let b = 0; b < 3; b++) {
    if (b === 1) continue outer;
    if (a === 2) break outer;
    console.log("  a,b =", a, b);
  }
}
// a,b = 0 0
// a,b = 1 0


// ---------------------------------------------------------------------
// §7 Nested loops
// ---------------------------------------------------------------------
console.log("=== §7 nested ===");

for (let row = 1; row <= 3; row++) {
  let line = "";
  for (let col = 1; col <= 3; col++) {
    line += String(row * col).padStart(3);
  }
  console.log(line);
}

// Every unique pair
const names = ["A", "B", "C"];
for (let p = 0; p < names.length; p++) {
  for (let q = p + 1; q < names.length; q++) {
    process.stdout.write(names[p] + names[q] + " ");
  }
}
console.log("(pairs)");                     // AB AC BC


// ---------------------------------------------------------------------
// §8 Loop patterns
// ---------------------------------------------------------------------
console.log("=== §8 patterns ===");

const nums = [4, 8, 15, 16, 23, 42];

let sum = 0;
for (const v of nums) sum += v;
console.log("sum:", sum);                                   // 108

let count = 0;
for (const v of nums) if (v > 10) count++;
console.log("count > 10:", count);                          // 4

let found = null;
for (const v of nums) {
  if (v % 5 === 0) { found = v; break; }
}
console.log("first multiple of 5:", found);                 // 15

const doubled = [];
for (const v of nums) doubled.push(v * 2);
console.log("doubled:", doubled);

const evens = [];
for (const v of nums) if (v % 2 === 0) evens.push(v);
console.log("evens:", evens);

let allPositive = true;
for (const v of nums) if (v <= 0) { allPositive = false; break; }
console.log("all positive:", allPositive);                  // true

let max = -Infinity;
for (const v of nums) if (v > max) max = v;
console.log("max:", max);                                   // 42

const sorted = [1, 2, 5, 4, 9];
for (let k = 1; k < sorted.length; k++) {
  if (sorted[k] < sorted[k - 1]) console.log("not sorted at index", k);   // 3
}

// Two pointers: is the array a palindrome?
const pal = [1, 2, 3, 2, 1];
let left = 0, right = pal.length - 1, isPal = true;
while (left < right) {
  if (pal[left] !== pal[right]) { isPal = false; break; }
  left++;
  right--;
}
console.log("palindrome:", isPal);                          // true

// Retry loop
let attempts = 0, ok = false;
while (!ok && attempts < 5) {
  attempts++;
  ok = Math.random() > 0.7;
}
console.log(`retry: ${ok ? "succeeded" : "gave up"} after ${attempts} attempt(s)`);

// Modifying while iterating (the bug) vs backwards (the fix)
const bad = [1, 2, 3, 4, 5, 6];
for (let k = 0; k < bad.length; k++) {
  if (bad[k] % 2 === 0) bad.splice(k, 1);   // skips the next element after each removal
}
console.log("forward removal (buggy):", bad);               // [1, 3, 5] happens to work here...
const bad2 = [2, 2, 2, 3];
for (let k = 0; k < bad2.length; k++) {
  if (bad2[k] === 2) bad2.splice(k, 1);
}
console.log("forward removal (buggy):", bad2);              // [2, 3]  <- missed one
const good = [2, 2, 2, 3];
for (let k = good.length - 1; k >= 0; k--) {
  if (good[k] === 2) good.splice(k, 1);
}
console.log("backward removal (correct):", good);           // [3]


// =====================================================================
// DEEP DIVE (expert level). README §13–§21. Block-scoped: names here cannot collide with the code above.
// =====================================================================
{
const attempt = (fn) => { try { return fn(); } catch (e) { return `${e.constructor.name}: ${e.message}`; } };
const sloppy = (body) => attempt(() => new Function(body)());

// ---------------------------------------------------------------------
// §13 Statements have completion values; finally can override them
// ---------------------------------------------------------------------
console.log("=== §13 completion values ===");
const ev = (code) => JSON.stringify((0, eval)(code));   // indirect eval returns the script's completion value
console.table({
  "if (true) 1; else 2": ev("if (true) 1; else 2"),
  "for (let i = 0; i < 3; i++) i * 10": ev("for (let i = 0; i < 3; i++) i * 10"),
  "1; for (;false;);": ev("1; for (;false;);"),
  "1; { }": ev("1; { }"),
  "switch (2) { case 2: 'two'; }": ev("switch (2) { case 2: 'two'; }"),
  "try { 'try' } finally { 'finally' }": ev("try { 'try' } finally { 'finally' }"),
  "let x = 5": ev("let x = 5"),
  "do { 'body' } while (false)": ev("do { 'body' } while (false)"),
});
function returnInFinally() { try { return "from try"; } finally { return "from finally"; } }
function swallow() { try { throw new Error("lost"); } finally { return "finally returned, the error vanished"; } }
function finallyRunsAfterReturnExpr() { const log = []; const f = () => { try { return log.push("return expression evaluated"), log; } finally { log.push("finally ran"); } }; return f(); }
function breakInFinally() { for (;;) { try { throw new Error("cancelled"); } finally { break; } } return "loop exited normally"; }
console.log("return in finally overrides try's return:", returnInFinally());
console.log("return in finally swallows an exception:", swallow());
console.log("order:", finallyRunsAfterReturnExpr().join(" → "));
console.log("break in finally cancels the exception:", breakInFinally());
const sideEffect = [];
function finallyMutation() { let value = "original"; try { return value; } finally { value = "changed in finally"; sideEffect.push(value); } }
console.log("finally cannot change an already-evaluated return value:", finallyMutation(), "| finally still ran:", sideEffect[0]);

// ---------------------------------------------------------------------
// §14 switch semantics
// ---------------------------------------------------------------------
console.log("=== §14 switch ===");
const seen = [];
const probe = (label, value) => { seen.push(label); return value; };
switch (3) { case probe("case A", 1): seen.push("A body"); break; case probe("case B", 3): seen.push("B body"); break; case probe("case C", 3): seen.push("C body"); }
console.log("case expressions are evaluated lazily, in order, until one matches:", seen.join(" → "));
const out = [];
for (const v of [2, 3]) { switch (v) { case 1: out.push(`${v}:one`); default: out.push(`${v}:default`); case 2: out.push(`${v}:two`); break; } }
console.log("default in the middle: tested last, but falls through from its POSITION:", out.join(", "));
console.log("switch uses ===: switch ('1') { case 1 } matches?", sloppy("switch ('1') { case 1: return true; default: return false; }"), "| switch (NaN) { case NaN }:", sloppy("switch (NaN) { case NaN: return true; default: return false; }"));
console.log("one block for all cases: two `let x` →", sloppy("switch (1) { case 0: let x = 0; case 1: x = 1; return x; }"), "(TDZ: the declaration in case 0 never ran)");
const shape = { kind: "circle", r: 2 };
const areaBySwitch = (s) => { switch (s.kind) { case "circle": return Math.PI * s.r ** 2; case "square": return s.side ** 2; default: throw new Error(`unhandled kind: ${s.kind}`); } };
const handlers = { circle: (s) => Math.PI * s.r ** 2, square: (s) => s.side ** 2 };
const areaByTable = (s) => { const h = Object.hasOwn(handlers, s.kind) ? handlers[s.kind] : null; if (!h) throw new Error(`unhandled kind: ${s.kind}`); return h(s); };
console.log("switch vs lookup table agree:", areaBySwitch(shape).toFixed(3), areaByTable(shape).toFixed(3), "| lookup without hasOwn finds inherited keys: handlers['toString'] is", typeof handlers.toString);

// ---------------------------------------------------------------------
// §15 Loop semantics in depth
// ---------------------------------------------------------------------
console.log("=== §15 loop semantics ===");
let captured;
for (let i = 0, f = () => i; i < 3; i++) { captured = f; }
console.log("closure created in the for INIT sees the first copy of i forever:", captured(), "(not 3)");
const bodyClosures = [];
for (let i = 0; i < 3; i++) { bodyClosures.push(() => i); i += 0; }
console.log("closures in the body see their own iteration's copy:", bodyClosures.map((f) => f()).join(","));

const calls = [];
const iterable = { [Symbol.iterator]() { let n = 0; return { next() { calls.push(`next() #${++n}`); return { value: n, done: n > 5 }; }, return() { calls.push("return() — cleanup"); return { done: true }; } }; } };
for (const v of iterable) { if (v === 2) break; }
console.log("for...of on break:", calls.join(" → "));
calls.length = 0;
try { for (const v of iterable) { if (v === 1) throw new Error("boom"); } } catch {}
console.log("for...of on throw:", calls.join(" → "));
calls.length = 0;
for (const v of iterable) { void v; }
console.log("for...of to completion:", calls.length, "next() calls, return() called:", calls.includes("return() — cleanup"));
const [first] = iterable;
console.log("destructuring takes one value and closes the iterator too:", first, "| return() called:", calls.includes("return() — cleanup"));

const grow = [1, 2, 3];
let visits = 0;
for (const v of grow) { visits++; if (grow.length < 6) grow.push(v * 10); }
console.log("for...of over an array sees elements pushed during the loop:", visits, "visits →", grow);
const m = new Map([["a", 1], ["b", 2], ["c", 3]]);
const mapSeen = [];
for (const [k] of m) { mapSeen.push(k); if (k === "a") { m.delete("b"); m.set("d", 4); } }
console.log("Map iteration: deleted entries skipped, added entries visited:", mapSeen.join(","));
const s = new Set([1]);
let setVisits = 0;
for (const v of s) { setVisits++; s.delete(v); if (setVisits < 5) s.add(v + 1); }
console.log("Set: delete + re-add keeps the loop going:", setVisits, "visits");

const proto = { inherited: true };
const objOrder = Object.create(proto);
Object.assign(objOrder, { b: 1, 2: "two", a: 1, 1: "one", [Symbol("s")]: "symbol", "-1": "neg", "01": "zero-one", 10: "ten" });
Object.defineProperty(objOrder, "hidden", { value: 1, enumerable: false });
const forInKeys = [];
for (const k in objOrder) forInKeys.push(k);
console.log("for...in order:", forInKeys.join(", "), "| Object.keys:", Object.keys(objOrder).join(", "), "| Reflect.ownKeys includes symbol + hidden:", Reflect.ownKeys(objOrder).length);
Array.prototype.polluted = "oops";
const arrKeys = [];
for (const k in ["x", "y"]) arrKeys.push(`${k} (${typeof k})`);
delete Array.prototype.polluted;
console.log("for...in over an array with a polluted prototype:", arrKeys.join(", "));

console.log("label on a block:", sloppy("let r = 'start'; found: { if (true) { r = 'jumped'; break found; } r = 'not reached'; } return r"));
console.log("continue to a non-loop label:", sloppy("lbl: { continue lbl; }"));
const grid = [[1, 2], [3, 4], [5, 6]];
let foundAt = null;
outer: for (let r = 0; r < grid.length; r++) { for (let c = 0; c < grid[r].length; c++) { if (grid[r][c] === 4) { foundAt = [r, c]; break outer; } } }
console.log("labelled break out of nested loops:", foundAt);

// ---------------------------------------------------------------------
// §16 Loop performance (measured, warmed up)
// ---------------------------------------------------------------------
console.log("=== §16 loop performance ===");
const data = Float64Array.from({ length: 2_000_000 }, (_, k) => k % 100);
const plain = Array.from(data);
const variants = {
  "for (let i = 0; i < a.length; i++)": () => { let t = 0; for (let k = 0; k < plain.length; k++) t += plain[k]; return t; },
  "for...of": () => { let t = 0; for (const v of plain) t += v; return t; },
  "forEach": () => { let t = 0; plain.forEach((v) => { t += v; }); return t; },
  "reduce": () => plain.reduce((a, v) => a + v, 0),
  "while with index": () => { let t = 0, k = 0; while (k < plain.length) t += plain[k++]; return t; },
  "for over a Float64Array": () => { let t = 0; for (let k = 0; k < data.length; k++) t += data[k]; return t; },
};
const timings = {};
for (const [name, fn] of Object.entries(variants)) {
  for (let w = 0; w < 3; w++) fn();                   // warm up: let the JIT tiers kick in
  const runs = [];
  let result;
  for (let r = 0; r < 5; r++) { const t0 = performance.now(); result = fn(); runs.push(performance.now() - t0); }
  runs.sort((x, y) => x - y);
  timings[name] = { "median ms": runs[2].toFixed(2), result };
}
console.table(timings);

// ---------------------------------------------------------------------
// §17 Recursion limits and the missing tail calls
// ---------------------------------------------------------------------
console.log("=== §17 recursion ===");
let depth = 0;
const dive = () => { depth++; dive(); };
console.log("unbounded recursion:", attempt(dive), "after", depth, "frames");
const tailSum = new Function("'use strict'; return function sum(n, acc = 0) { return n === 0 ? acc : sum(n - 1, acc + n); }")();
console.log("a strict-mode tail call still overflows in V8 (no proper tail calls):", attempt(() => tailSum(100000)));
const trampoline = (f) => (...args) => { let r = f(...args); while (typeof r === "function") r = r(); return r; };
const sumT = trampoline(function s(n, acc = 0) { return n === 0 ? acc : () => s(n - 1, acc + n); });
console.log("trampolined version:", sumT(100000));
const sumLoop = (n) => { let acc = 0; while (n > 0) acc += n--; return acc; };
console.log("plain loop:", sumLoop(100000));
const tree = { v: 1, kids: Array.from({ length: 3 }, (_, a) => ({ v: a + 2, kids: [{ v: 10 + a, kids: [] }] })) };
const sumTreeStack = (root) => { let total = 0; const stack = [root]; while (stack.length) { const node = stack.pop(); total += node.v; stack.push(...node.kids); } return total; };
console.log("recursion replaced by an explicit stack (tree sum):", sumTreeStack(tree));
const deepChain = Array.from({ length: 50000 }).reduce((child) => ({ v: 1, kids: [child] }), { v: 1, kids: [] });
const sumTreeRec = (n) => n.v + n.kids.reduce((a, k) => a + sumTreeRec(k), 0);
console.log("deep chain of 50,001 nodes: recursive", attempt(() => sumTreeRec(deepChain)), "| explicit stack", sumTreeStack(deepChain));
const deeper = spawnDepth();
function spawnDepth() { const { spawnSync } = require("node:child_process"); const code = "let d=0;const f=()=>{d++;f()};try{f()}catch{};console.log(d)"; return { default: spawnSync(process.execPath, ["-e", code], { encoding: "utf8" }).stdout.trim(), "--stack-size=4000": spawnSync(process.execPath, ["--stack-size=4000", "-e", code], { encoding: "utf8" }).stdout.trim() }; }
console.log("max depth of a trivial function: default", deeper.default, "| with --stack-size=4000 (KB, can crash the process if larger than the OS stack):", deeper["--stack-size=4000"]);

// ---------------------------------------------------------------------
// §18 State machines instead of flag soup
// ---------------------------------------------------------------------
console.log("=== §18 state machines ===");
const orderMachine = {
  initial: "cart",
  states: {
    cart: { placeOrder: "awaitingPayment", abandon: "abandoned" },
    awaitingPayment: { paymentSucceeded: "paid", paymentFailed: "cart", timeout: "abandoned" },
    paid: { ship: "shipped", refund: "refunded" },
    shipped: { deliver: "delivered", returnRequested: "returning" },
    returning: { received: "refunded" },
    delivered: {}, refunded: {}, abandoned: {},
  },
};
function transition(machine, state, event) {
  const next = machine.states[state]?.[event];
  if (!next) throw new Error(`event "${event}" is not allowed in state "${state}"`);
  return next;
}
let state = orderMachine.initial;
const history = [state];
for (const event of ["placeOrder", "paymentFailed", "placeOrder", "paymentSucceeded", "ship", "deliver"]) { state = transition(orderMachine, state, event); history.push(state); }
console.log("order journey:", history.join(" → "));
console.log("illegal event:", attempt(() => transition(orderMachine, "delivered", "ship")));
const terminal = Object.entries(orderMachine.states).filter(([, ev]) => Object.keys(ev).length === 0).map(([k]) => k);
const reachable = new Set([orderMachine.initial]);
for (let changed = true; changed;) { changed = false; for (const s of [...reachable]) for (const t of Object.values(orderMachine.states[s])) if (!reachable.has(t)) { reachable.add(t); changed = true; } }
console.log("terminal states:", terminal.join(", "), "| all states reachable from 'cart':", reachable.size === Object.keys(orderMachine.states).length);
}

console.log("=== done ===");
