"use strict";
// =====================================================================
// 07. FUNCTIONS — runnable examples
// Run:  node 07-functions/index.js
// =====================================================================


// ---------------------------------------------------------------------
// §2 Three ways to define
// ---------------------------------------------------------------------
console.log("=== §2 definitions ===");

console.log(declared(2));              // 4  (hoisted: callable before its line)
function declared(x) { return x * 2; }

const expression = function (x) { return x * 2; };
const arrow = x => x * 2;
console.log(expression(3), arrow(4));  // 6 8

// Named function expression: name visible inside only
const fact = function factorial(n) {
  return n <= 1 ? 1 : n * factorial(n - 1);
};
console.log(fact(5), fact.name);       // 120 factorial

// Arrow forms
const noParams = () => 42;
const oneParam = x => x + 1;
const twoParams = (a, b) => a + b;
const blockBody = x => { const y = x * 2; return y + 1; };
const returnsObj = () => ({ a: 1 });
const returnsUndefined = () => { a: 1 };      // block with a label, not an object!
console.log(noParams(), oneParam(1), twoParams(1, 2), blockBody(5));  // 42 2 3 11
console.log(returnsObj(), returnsUndefined());  // { a: 1 } undefined

// Function expressions are not hoisted usably
try {
  notYet();
} catch (err) {
  console.log("calling arrow before definition:", err.message);
}
const notYet = () => {};


// ---------------------------------------------------------------------
// §3 Parameters and arguments
// ---------------------------------------------------------------------
console.log("=== §3 parameters ===");

function three(a, b, c) { console.log("  ", a, b, c); }
three(1, 2, 3);        // 1 2 3
three(1, 2);           // 1 2 undefined
three(1, 2, 3, 4);     // 1 2 3

// Defaults
function greet(name = "stranger", greeting = "Hello") {
  return `${greeting}, ${name}`;
}
console.log(greet());                   // Hello, stranger
console.log(greet("Ada"));              // Hello, Ada
console.log(greet("Ada", "Hi"));        // Hi, Ada
console.log(greet(undefined, "Hi"));    // Hi, stranger
console.log(greet(null, "Hi"));         // Hi, null  (null does not trigger default)

function makeRect(width, height = width) { return `${width}x${height}`; }
console.log(makeRect(5), makeRect(5, 2));   // 5x5 5x2

let calls = 0;
function stamp(msg, id = ++calls) { return `${id}:${msg}`; }
console.log(stamp("a"), stamp("b"), stamp("c", 99));   // 1:a 2:b 99:c  (default evaluated per call)

// Rest
function sum(...numbers) {
  let total = 0;
  for (const n of numbers) total += n;
  return total;
}
console.log(sum(), sum(1), sum(1, 2, 3, 4));   // 0 1 10
function logAll(first, ...rest) { console.log("  first:", first, "rest:", rest); }
logAll(1, 2, 3);                               // first: 1 rest: [ 2, 3 ]

// arguments (legacy)
function old() { return `${arguments.length} args, first is ${arguments[0]}`; }
console.log(old("a", "b"));                    // 2 args, first is a
const arrowNoArgs = () => typeof arguments;
console.log("arguments in arrow:", arrowNoArgs());   // "undefined" in modules/strict... see note
// (In CommonJS the module wrapper provides `arguments`, so this may print "object".
//  Inside an arrow in an ES module it's a ReferenceError. The point: arrows have no OWN arguments.)

// Spread in calls
const nums = [3, 7, 2];
console.log(Math.max(...nums), sum(...nums, 10));   // 7 22

// Destructuring parameters
function printUser({ name, age, city = "Unknown" }) {
  return `${name}, ${age}, ${city}`;
}
console.log(printUser({ name: "Ada", age: 36 }));   // Ada, 36, Unknown
function firstTwo([a, b]) { return a + b; }
console.log(firstTwo([10, 20, 30]));                // 30
function connect({ host = "localhost", port = 80 } = {}) { return `${host}:${port}`; }
console.log(connect(), connect({ port: 8080 }));    // localhost:80 localhost:8080

// Pass by value (objects: reference copied)
function tryChange(num, obj) {
  num = 100;
  obj.x = 100;
  obj = { x: 999 };
}
let n = 1;
const o = { x: 1 };
tryChange(n, o);
console.log(n, o.x);                               // 1 100


// ---------------------------------------------------------------------
// §4 Return
// ---------------------------------------------------------------------
console.log("=== §4 return ===");

function noReturn() {}
function bareReturn() { return; }
console.log(noReturn(), bareReturn());             // undefined undefined

function minMax(arr) {
  return { min: Math.min(...arr), max: Math.max(...arr) };
}
const { min, max } = minMax([3, 1, 4]);
console.log(min, max);                             // 1 4

function brokenReturn() {
  return
    { a: 1 };    // ASI inserts semicolon after return
}
console.log(brokenReturn());                       // undefined

function addPrint(a, b) { console.log("  printed:", a + b); }
function addReturn(a, b) { return a + b; }
const p = addPrint(1, 2);
const r = addReturn(1, 2);
console.log("p =", p, "r =", r);                   // p = undefined r = 3


// ---------------------------------------------------------------------
// §5 Functions are values
// ---------------------------------------------------------------------
console.log("=== §5 functions as values ===");

const fn = function () { return 1; };
const list = [fn, fn];
const holder = { method: fn };
function run(f) { return f(); }
function make() { return () => 2; }
console.log(list[0](), holder.method(), run(fn), make()());   // 1 1 1 2
fn.description = "returns 1";
console.log(fn.description, typeof fn);                       // returns 1 function

function example(a, b, c = 0) {}
console.log(example.name, example.length);                    // example 2

// Calling vs referencing
function hello() { return "hello"; }
console.log(typeof hello, typeof hello());                    // function string


// ---------------------------------------------------------------------
// §6 Higher-order functions
// ---------------------------------------------------------------------
console.log("=== §6 higher-order ===");

function repeat(count, action) {
  for (let i = 0; i < count; i++) action(i);
}
repeat(3, i => process.stdout.write(`it${i} `));
console.log();

function multiplier(factor) {
  return x => x * factor;
}
const double = multiplier(2);
const triple = multiplier(3);
console.log(double(5), triple(5));                 // 10 15

const compose = (...fns) => x => fns.reduceRight((acc, f) => f(acc), x);
const pipe = (...fns) => x => fns.reduce((acc, f) => f(acc), x);
const addOne = x => x + 1;
const dbl = x => x * 2;
console.log(compose(dbl, addOne)(5), pipe(addOne, dbl)(5));   // 12 12
console.log(compose(addOne, dbl)(5), pipe(dbl, addOne)(5));   // 11 11

const partial = (f, ...preset) => (...later) => f(...preset, ...later);
const add3 = (a, b, c) => a + b + c;
console.log(partial(add3, 1, 2)(3));               // 6

const curry2 = f => a => b => f(a, b);
console.log(curry2((a, b) => a + b)(1)(2));        // 3

const once = f => {
  let done = false, result;
  return (...args) => {
    if (!done) { done = true; result = f(...args); }
    return result;
  };
};
const init = once(() => { console.log("  initializing..."); return "ready"; });
console.log(init(), init(), init());               // initializing... once, then ready ready ready

const memoize = f => {
  const cache = new Map();
  return x => {
    if (!cache.has(x)) { cache.set(x, f(x)); }
    return cache.get(x);
  };
};
let slowCalls = 0;
const slowSquare = memoize(x => { slowCalls++; return x * x; });
slowSquare(4); slowSquare(4); slowSquare(4); slowSquare(5);
console.log("slow function actually ran", slowCalls, "times");   // 2


// ---------------------------------------------------------------------
// §7 Pure vs impure
// ---------------------------------------------------------------------
console.log("=== §7 pure ===");

function addItemImpure(cart, item) { cart.push(item); return cart; }
function addItemPure(cart, item) { return [...cart, item]; }

const cart1 = ["apple"];
const result1 = addItemImpure(cart1, "pear");
console.log(cart1, result1 === cart1);             // [ 'apple', 'pear' ] true  (original changed)

const cart2 = ["apple"];
const result2 = addItemPure(cart2, "pear");
console.log(cart2, result2, result2 === cart2);    // [ 'apple' ] [ 'apple', 'pear' ] false


// ---------------------------------------------------------------------
// §8 Recursion
// ---------------------------------------------------------------------
console.log("=== §8 recursion ===");

function factorial(k) {
  if (k <= 1) return 1;
  return k * factorial(k - 1);
}
console.log(factorial(5));                         // 120

function sumArr(arr) {
  if (arr.length === 0) return 0;
  return arr[0] + sumArr(arr.slice(1));
}
console.log(sumArr([1, 2, 3, 4]));                 // 10

function fib(k) {
  if (k < 2) return k;
  return fib(k - 1) + fib(k - 2);
}
console.log(fib(10));                              // 55

function reverse(s) {
  if (s.length <= 1) return s;
  return reverse(s.slice(1)) + s[0];
}
console.log(reverse("hello"));                     // olleh

function flatten(arr) {
  const out = [];
  for (const item of arr) {
    if (Array.isArray(item)) out.push(...flatten(item));
    else out.push(item);
  }
  return out;
}
console.log(flatten([1, [2, [3, [4]]], 5]));       // [ 1, 2, 3, 4, 5 ]

const tree = {
  value: 1,
  children: [
    { value: 2, children: [{ value: 4, children: [] }] },
    { value: 3, children: [] },
  ],
};
function countNodes(node) {
  if (!node) return 0;
  let count = 1;
  for (const child of node.children ?? []) count += countNodes(child);
  return count;
}
function sumTree(node) {
  let total = node.value;
  for (const child of node.children) total += sumTree(child);
  return total;
}
console.log(countNodes(tree), sumTree(tree));      // 4 10

// Stack overflow
function forever(k) { return forever(k + 1); }
try {
  forever(0);
} catch (err) {
  console.log("stack overflow:", err.constructor.name, "-", err.message);
}


// ---------------------------------------------------------------------
// §9 Arrow vs regular (preview of this)
// ---------------------------------------------------------------------
console.log("=== §9 arrow vs regular ===");

const Regular = function () {};
const Arrow = () => {};
console.log(typeof Regular.prototype, typeof Arrow.prototype);   // object undefined
new Regular();
try {
  new Arrow();
} catch (err) {
  console.log("new on arrow:", err.message);      // Arrow is not a constructor
}

const counter = {
  count: 0,
  incLater() {
    // Arrow inherits `this` from incLater, which is `counter`
    const inc = () => { this.count++; };
    inc();
    inc();
    return this.count;
  },
};
console.log(counter.incLater());                   // 2


// ---------------------------------------------------------------------
// §10 IIFE
// ---------------------------------------------------------------------
console.log("=== §10 IIFE ===");

(function () {
  const hidden = "inside";
  console.log("IIFE ran,", hidden);
})();
(() => console.log("arrow IIFE ran"))();
// console.log(hidden);   // ReferenceError


// =====================================================================
// DEEP DIVE (expert level). README §16–§24. Block-scoped: names here cannot collide with the code above.
// =====================================================================
{
const attempt = (fn) => { try { return fn(); } catch (e) { return `${e.constructor.name}: ${e.message}`; } };
const sloppy = (body) => attempt(() => new Function(body)());

// ---------------------------------------------------------------------
// §16 The function object: length, name, prototype, toString
// ---------------------------------------------------------------------
console.log("=== §16 function objects ===");
const lengths = {
  "(a, b, c) => {}": ((a, b, c) => {}).length,
  "(a, b = 1, c) => {}": ((a, b = 1, c) => {}).length,
  "(...rest) => {}": ((...rest) => {}).length,
  "(a, ...rest) => {}": ((a, ...rest) => {}).length,
  "({ x }, [y]) => {}": (({ x }, [y]) => {}).length,
  "function () { arguments }": (function () { return arguments; }).length,
};
console.table(Object.fromEntries(Object.entries(lengths).map(([k, v]) => [k, { length: v }])));

const sym = Symbol("secret");
const holder = {
  method() {}, arrowProp: () => {}, [sym]() {}, ["computed" + 1]() {},
  get size() { return 1; }, set size(v) {},
};
function named() {}
const anonymousAssigned = function () {};
const namedExpression = function inner() {};
const names = {
  "function named() {}": named.name,
  "const anonymousAssigned = function () {}": anonymousAssigned.name,
  "const x = function inner() {}": namedExpression.name,
  "obj.method": holder.method.name,
  "obj.arrowProp": holder.arrowProp.name,
  "obj[Symbol('secret')]": holder[sym].name,
  "obj['computed' + 1]": holder.computed1.name,
  "getter size": Object.getOwnPropertyDescriptor(holder, "size").get.name,
  "setter size": Object.getOwnPropertyDescriptor(holder, "size").set.name,
  "named.bind(null)": named.bind(null).name,
  "named.bind(null).bind(null)": named.bind(null).bind(null).name,
  "class Widget {}": class Widget {}.name,
  "new Function('')": new Function("").name,
  "[() => {}][0]": [() => {}][0].name,
  "(() => {}) passed directly": ((f) => f.name)(() => {}),
};
console.table(Object.fromEntries(Object.entries(names).map(([k, v]) => [k, { name: JSON.stringify(v) }])));
console.log("name is read-only but configurable:", JSON.stringify(Object.getOwnPropertyDescriptor(named, "name")));
const renamed = Object.defineProperty(() => {}, "name", { value: "renamedForStackTraces" });
console.log("renamed via defineProperty:", renamed.name);

console.log("toString returns the exact source, comments included:", JSON.stringify(function /* c */ add(a, /* b */ b) { return a + b; }.toString()));
console.log("built-ins:", Math.max.toString(), "| bound:", named.bind(null).toString());

// ---------------------------------------------------------------------
// §17 Kinds of functions: [[Call]], [[Construct]], prototype, own this/arguments
// ---------------------------------------------------------------------
console.log("=== §17 function kinds ===");
const kinds = {
  "function declaration": function decl() { return this; },
  "arrow": () => {},
  "method shorthand": { m() {} }.m,
  "class": class K {},
  "generator function*": function* g() {},
  "async function": async function af() {},
  "async arrow": async () => {},
  "bound function": function bf() {}.bind(null),
  "Function()": new Function(""),
  "built-in Math.max": Math.max,
  "built-in Date": Date,
};
const canCall = (f) => { try { f(); return "yes"; } catch (e) { return e instanceof TypeError && /without 'new'|cannot be invoked/.test(e.message) ? "no (TypeError)" : "yes"; } };
const canNew = (f) => { try { Reflect.construct(String, [], f); return "yes"; } catch { return "no"; } };
console.table(Object.fromEntries(Object.entries(kinds).map(([k, f]) => [k, { "callable": canCall(f), "new-able": canNew(f), "has .prototype": Object.hasOwn(f, "prototype") }])));
function Tracker() { return { calledWithNew: new.target === Tracker }; }
console.log("new.target: with new →", new Tracker().calledWithNew, "| without →", Tracker().calledWithNew);
function Strict() { if (!new.target) throw new TypeError("Strict must be called with new"); this.ok = true; }
console.log("guarding with new.target:", attempt(() => Strict()), "| new Strict().ok:", new Strict().ok);
function ReturnsObject() { this.ignored = true; return { replaced: true }; }
function ReturnsPrimitive() { this.kept = true; return 42; }
console.log("constructor returning an object replaces this:", new ReturnsObject(), "| returning a primitive is ignored:", new ReturnsPrimitive());
const outerThis = { label: "outer", arrowInside() { return [1].map(() => this.label)[0]; }, functionInside() { return [1].map(function () { return this; })[0]; } };
console.log("arrows inherit this lexically:", outerThis.arrowInside(), "| a nested function gets its own this:", outerThis.functionInside());
console.log("arrows have no own arguments:", sloppy("function outer() { const inner = () => arguments[0]; return inner('ignored'); } return outer('outer arg')"));

// ---------------------------------------------------------------------
// §18 Parameters: the separate parameter scope, defaults, arguments
// ---------------------------------------------------------------------
console.log("=== §18 parameters ===");
function paramScope(getY = () => y, y = 1) { var y = 2; return { fromDefaultClosure: getY(), fromBody: y }; }
console.log("defaults live in their own scope:", paramScope());
const evaluations = [];
function freshDefault(list = (evaluations.push("evaluated"), [])) { list.push(1); return list.length; }
console.log("defaults are evaluated on every call (unlike Python):", freshDefault(), freshDefault(), "| evaluated", evaluations.length, "times");
const order = [];
function leftToRight(a = (order.push("a"), 1), b = (order.push("b"), a + 1), c = (order.push("c"), a + b)) { return [a, b, c]; }
console.log("defaults left to right, later ones see earlier ones:", leftToRight(), order.join(" → "), "| skipped when an argument is given:", leftToRight(10, undefined, 0));
console.log("sloppy arguments aliasing, simple params:", sloppy("function f(a) { arguments[0] = 9; return a } return f(1)"), "| with a default param (unmapped):", sloppy("function f(a = 0) { arguments[0] = 9; return a } return f(1)"));
const required = (name) => { throw new TypeError(`missing required argument: ${name}`); };
function createUser({ name = required("name"), role = "viewer", tags = [] } = {}) { return { name, role, tags }; }
console.log("required-argument trick:", attempt(() => createUser()), "| with name:", createUser({ name: "Ada" }));
console.log("extra arguments are ignored silently:", ((a) => a)(1, 2, 3), "| missing ones are undefined:", ((a, b) => b)(1));

// ---------------------------------------------------------------------
// §19 call, apply, bind, and argument-count limits
// ---------------------------------------------------------------------
console.log("=== §19 call / apply / bind ===");
function greet(greeting, punct) { return `${greeting}, ${this.name}${punct}`; }
const ada = { name: "Ada" };
console.log("call:", greet.call(ada, "Hi", "!"), "| apply:", greet.apply(ada, ["Hello", "?"]), "| bind + partial:", greet.bind(ada, "Hey")("."));
function Point(x, y) { this.x = x; this.y = y; }
const BoundPoint = Point.bind({ ignored: true }, 1);
const bp = new BoundPoint(2);
console.log("new on a bound function ignores the bound this but keeps bound args:", bp, "| instanceof Point:", bp instanceof Point, "| BoundPoint.prototype:", BoundPoint.prototype);
console.log("rebinding a bound function does not change this:", greet.bind(ada).bind({ name: "Grace" })("Hi", "!"));
const hasOwn = Function.prototype.call.bind(Object.prototype.hasOwnProperty);
console.log("uncurryThis: hasOwn(obj, key) built with call.bind:", hasOwn({ k: 1 }, "k"), hasOwn(Object.create({ k: 1 }), "k"));
for (const size of [100_000, 120_000, 1_000_000]) {
  const arr = new Array(size).fill(1);
  console.log(`Math.max(...array of ${size}):`, attempt(() => Math.max(...arr)), "| apply:", attempt(() => Math.max.apply(null, arr)), "| reduce:", arr.reduce((m, v) => (v > m ? v : m), -Infinity));
}

// ---------------------------------------------------------------------
// §20 Higher-order utilities, tested with an injected clock
// ---------------------------------------------------------------------
console.log("=== §20 higher-order utilities ===");
const compose = (...fns) => (x) => fns.reduceRight((acc, f) => f(acc), x);
const pipe = (...fns) => (x) => fns.reduce((acc, f) => f(acc), x);
const inc = (n) => n + 1, dbl = (n) => n * 2;
console.log("compose(inc, dbl)(5) =", compose(inc, dbl)(5), "| pipe(inc, dbl)(5) =", pipe(inc, dbl)(5));
const curry = (fn) => function curried(...args) { return args.length >= fn.length ? fn.apply(this, args) : (...more) => curried.apply(this, [...args, ...more]); };
const add3 = curry((a, b, c) => a + b + c);
console.log("curry: add3(1)(2)(3) =", add3(1)(2)(3), "| add3(1, 2)(3) =", add3(1, 2)(3), "| curry breaks with defaults: length of (a, b = 1) is", ((a, b = 1) => a + b).length);
const once = (fn) => { let done = false, result; return function (...args) { if (!done) { done = true; result = fn.apply(this, args); } return result; }; };
let initCount = 0;
const init = once(() => ++initCount);
init(); init(); init();
console.log("once: ran", initCount, "time");

function memoize(fn, { key = (...args) => JSON.stringify(args), max = Infinity } = {}) {
  const cache = new Map();
  const memo = function (...args) {
    const k = key(...args);
    if (cache.has(k)) { const v = cache.get(k); cache.delete(k); cache.set(k, v); return v; }   // refresh LRU position
    const v = fn.apply(this, args);
    cache.set(k, v);
    if (cache.size > max) cache.delete(cache.keys().next().value);                            // evict least recently used
    return v;
  };
  memo.cache = cache;
  return memo;
}
let fibCalls = 0;
const fibNaive = (n) => (fibCalls++, n < 2 ? n : fibNaive(n - 1) + fibNaive(n - 2));
let t0 = performance.now(); const r1 = fibNaive(30); const tNaive = performance.now() - t0;
const naiveCalls = fibCalls;
fibCalls = 0;
const fibMemo = memoize((n) => (fibCalls++, n < 2 ? n : fibMemo(n - 1) + fibMemo(n - 2)));
t0 = performance.now(); const r2 = fibMemo(30); const tMemo = performance.now() - t0;
console.log(`fib(30): naive ${naiveCalls.toLocaleString()} calls ${tNaive.toFixed(1)} ms → memoized ${fibCalls} calls ${tMemo.toFixed(2)} ms (results equal: ${r1 === r2})`);
const lru = memoize((x) => x * 2, { max: 2 });
lru(1); lru(2); lru(1); lru(3);
console.log("LRU with max 2 after calls 1, 2, 1, 3 keeps keys:", [...lru.cache.keys()].join(", "));
const objectKeyed = memoize((o) => o.v, { key: (o) => o });
const a1 = { v: 1 };
objectKeyed(a1); objectKeyed({ v: 1 });
console.log("memoizing by object identity: cache size after two equal-looking objects:", objectKeyed.cache.size, "(a Map keeps them alive; a WeakMap would let them be collected)");

function makeClock() {                        // a fake clock: deterministic tests for time-based code
  let now = 0; const timers = [];
  return {
    now: () => now,
    setTimeout: (fn, ms) => { const t = { at: now + ms, fn, live: true }; timers.push(t); return t; },
    clearTimeout: (t) => { if (t) t.live = false; },
    advance(ms) { const end = now + ms; for (;;) { const due = timers.filter((t) => t.live && t.at <= end).sort((a, b) => a.at - b.at)[0]; if (!due) break; now = due.at; due.live = false; due.fn(); } now = end; },
  };
}
function debounce(fn, wait, clock, { leading = false } = {}) {
  let timer = null;
  return (...args) => {
    const callNow = leading && !timer;
    clock.clearTimeout(timer);
    timer = clock.setTimeout(() => { timer = null; if (!leading) fn(...args); }, wait);
    if (callNow) fn(...args);
  };
}
function throttle(fn, wait, clock) {
  let last = -Infinity, trailing = null, pendingArgs = null;
  return (...args) => {
    const elapsed = clock.now() - last;
    if (elapsed >= wait) { last = clock.now(); fn(...args); }
    else { pendingArgs = args; if (!trailing) trailing = clock.setTimeout(() => { last = clock.now(); trailing = null; fn(...pendingArgs); }, wait - elapsed); }
  };
}
const runScenario = (wrap) => {
  const clock = makeClock(); const fired = [];
  const handler = wrap((label) => fired.push(`${label}@${clock.now()}`), clock);
  for (const at of [0, 30, 60, 90, 300, 330]) { clock.advance(at - clock.now()); handler(`e${at}`); }
  clock.advance(1000);
  return fired.join(" ");
};
console.log("events at 0, 30, 60, 90, 300, 330 ms (wait 100):");
console.log("  debounce (trailing):", runScenario((fn, c) => debounce(fn, 100, c)));
console.log("  debounce (leading): ", runScenario((fn, c) => debounce(fn, 100, c, { leading: true })));
console.log("  throttle:           ", runScenario((fn, c) => throttle(fn, 100, c)));

// ---------------------------------------------------------------------
// §21 Purity, measured: idempotence and determinism
// ---------------------------------------------------------------------
console.log("=== §21 purity ===");
const cart = { items: [{ price: 500, qty: 2 }, { price: 250, qty: 1 }] };
const totalPure = (c) => c.items.reduce((sum, i) => sum + i.price * i.qty, 0);
let runningTotal = 0;
const totalImpure = (c) => { for (const i of c.items) runningTotal += i.price * i.qty; return runningTotal; };
console.log("pure: same input → same output:", totalPure(cart), totalPure(cart), "| impure:", totalImpure(cart), totalImpure(cart));
const addDiscountMutating = (c) => { c.items.forEach((i) => { i.price = Math.round(i.price * 0.9); }); return c; };
const addDiscountPure = (c) => ({ ...c, items: c.items.map((i) => ({ ...i, price: Math.round(i.price * 0.9) })) });
const pureResult = addDiscountPure(cart);
console.log("pure update leaves the original:", cart.items[0].price, "→ new:", pureResult.items[0].price, "| shares untouched parts? no items changed identity:", pureResult.items[0] !== cart.items[0]);
const twice = addDiscountMutating(addDiscountMutating(structuredClone(cart)));
console.log("a mutating discount applied twice compounds:", twice.items[0].price, "(not idempotent)");
}

console.log("=== done ===");
