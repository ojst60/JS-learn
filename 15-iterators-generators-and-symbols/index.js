"use strict";
// =====================================================================
// 15. ITERATORS, GENERATORS, AND SYMBOLS — runnable examples
// Run:  node 15-iterators-generators-and-symbols/index.js
// =====================================================================

const { EventEmitter, on } = require("node:events");
const sleep = ms => new Promise(r => setTimeout(r, ms));


// ---------------------------------------------------------------------
// §1 Symbols
// ---------------------------------------------------------------------
console.log("=== §1 symbols ===");

const id1 = Symbol("id"), id2 = Symbol("id");
console.log(typeof id1, id1 === id2, id1.description, String(id1));   // symbol false id Symbol(id)
try {
  `${id1}`;
} catch (err) {
  console.log("implicit symbol → string:", err.constructor.name);     // TypeError
}

const secret = Symbol("secret");
const user = { name: "Ada", [secret]: "hidden" };
console.log(user[secret], user.secret);                                 // hidden undefined
console.log(Object.keys(user), JSON.stringify(user));                   // [ 'name' ] {"name":"Ada"}
const forInKeys = [];
for (const k in user) forInKeys.push(k);
console.log(forInKeys, Object.getOwnPropertySymbols(user), Reflect.ownKeys(user));
// [ 'name' ] [ Symbol(secret) ] [ 'name', Symbol(secret) ]

console.log(Symbol.for("app.id") === Symbol.for("app.id"));            // true
console.log(Symbol.keyFor(Symbol.for("app.id")), Symbol.keyFor(Symbol("x")));   // app.id undefined

const temp = {
  celsius: 25,
  [Symbol.toPrimitive](hint) {
    if (hint === "string") return `${this.celsius}°C`;
    return this.celsius;
  },
  get [Symbol.toStringTag]() { return "Temperature"; },
};
console.log(+temp, `${temp}`, temp + 1, Object.prototype.toString.call(temp));   // 25 25°C 26 [object Temperature]

const Color = Object.freeze({ RED: Symbol("red"), GREEN: Symbol("green") });
console.log(Color.RED === Color.RED, Color.RED === Symbol("red"));     // true false


// ---------------------------------------------------------------------
// §2 Iteration protocols
// ---------------------------------------------------------------------
console.log("=== §2 iterators ===");

const it = [10, 20][Symbol.iterator]();
console.log(it.next(), it.next(), it.next());
// { value: 10, done: false } { value: 20, done: false } { value: undefined, done: true }

const range = {
  from: 1, to: 3,
  [Symbol.iterator]() {
    let current = this.from;
    const last = this.to;
    return {
      next: () => (current <= last ? { value: current++, done: false } : { value: undefined, done: true }),
      [Symbol.iterator]() { return this; },
    };
  },
};
console.log([...range], Array.from(range, x => x * 10), Math.max(...range), new Set(range));
// [ 1, 2, 3 ] [ 10, 20, 30 ] 3 Set(3) { 1, 2, 3 }
const [r1, r2] = range;
console.log(r1, r2);                                                    // 1 2
for (const n of range) process.stdout.write(n + " ");
console.log("(for...of, fresh iterator each time)");

try {
  for (const x of { a: 1 }) console.log(x);
} catch (err) {
  console.log("plain object:", err.message);
}

// Early exit calls return()
const resource = {
  [Symbol.iterator]() {
    console.log("  open");
    let i = 0;
    return {
      next: () => ({ value: i++, done: i > 100 }),
      return() { console.log("  close"); return { done: true }; },
    };
  },
};
for (const x of resource) { if (x === 2) break; }                       // open, close
const [onlyFirst] = resource;                                           // open, close
console.log("destructured:", onlyFirst);

// Infinite iterable
const naturalsObj = { [Symbol.iterator]() { let n = 0; return { next: () => ({ value: n++, done: false }) }; } };
const firstFew = [];
for (const n of naturalsObj) { if (n > 3) break; firstFew.push(n); }
console.log(firstFew);                                                  // [ 0, 1, 2, 3 ]

// Iterator helpers (ES2025, Node 22+)
let produced = 0;
const counted = { [Symbol.iterator]() { let n = 0; return { next: () => { produced++; return { value: n++, done: false }; } }; } };
console.log(
  Iterator.from(counted).filter(n => n % 2 === 0).map(n => n * n).take(4).toArray(),   // [ 0, 4, 16, 36 ]
  "produced only", produced                                                              // 7
);


// ---------------------------------------------------------------------
// §3 Generators
// ---------------------------------------------------------------------
console.log("=== §3 generators ===");

function* count() {
  console.log("  start");
  yield 1;
  console.log("  between");
  yield 2;
  console.log("  end");
  return "done";
}
const gen = count();
console.log("generator created, nothing ran yet");
console.log(gen.next());                                                // start { value: 1, done: false }
console.log(gen.next());                                                // between { value: 2, done: false }
console.log(gen.next());                                                // end { value: 'done', done: true }
console.log(gen.next());                                                // { value: undefined, done: true }
console.log([...count()]);                                              // [ 1, 2 ]  (return value not included)
console.log(typeof gen.next, typeof gen[Symbol.iterator], gen[Symbol.iterator]() === gen);   // function function true

const genRange = {
  from: 1, to: 5, step: 2,
  *[Symbol.iterator]() {
    for (let n = this.from; n <= this.to; n += this.step) yield n;
  },
};
console.log([...genRange]);                                             // [ 1, 3, 5 ]

function* naturals() { let n = 0; while (true) yield n++; }
function* take(iterable, n) {
  let i = 0;
  for (const x of iterable) { if (i++ >= n) return; yield x; }
}
function* fibonacci() { let [a, b] = [0, 1]; while (true) { yield a; [a, b] = [b, a + b]; } }
function* map(iterable, fn) { for (const x of iterable) yield fn(x); }
function* filter(iterable, pred) { for (const x of iterable) if (pred(x)) yield x; }
function* chunk(iterable, size) {
  let buf = [];
  for (const x of iterable) { buf.push(x); if (buf.length === size) { yield buf; buf = []; } }
  if (buf.length) yield buf;
}
function* zip(...iterables) {
  const its = iterables.map(i => i[Symbol.iterator]());
  while (true) {
    const results = its.map(i => i.next());
    if (results.some(r => r.done)) return;
    yield results.map(r => r.value);
  }
}
function* enumerate(iterable) { let i = 0; for (const x of iterable) yield [i++, x]; }

console.log([...take(naturals(), 5)]);                                  // [ 0, 1, 2, 3, 4 ]
console.log([...take(fibonacci(), 10)]);                                // [ 0, 1, 1, 2, 3, 5, 8, 13, 21, 34 ]
console.log([...take(map(filter(naturals(), n => n % 2 === 0), n => n * n), 5)]);   // [ 0, 4, 16, 36, 64 ]
console.log([...chunk([1, 2, 3, 4, 5], 2)]);                            // [ [ 1, 2 ], [ 3, 4 ], [ 5 ] ]
console.log([...zip([1, 2, 3], "ab", naturals())]);                     // [ [ 1, 'a', 0 ], [ 2, 'b', 1 ] ]
console.log([...enumerate("xy")]);                                      // [ [ 0, 'x' ], [ 1, 'y' ] ]

// yield*
function* inner() { yield "a"; yield "b"; return "inner-result"; }
function* outer() {
  yield 1;
  const got = yield* inner();
  yield `inner returned ${got}`;
  yield* [2, 3];
}
console.log([...outer()]);                                              // [ 1, 'a', 'b', 'inner returned inner-result', 2, 3 ]

const tree = { value: 1, children: [{ value: 2, children: [{ value: 4, children: [] }] }, { value: 3, children: [] }] };
function* walk(node) { yield node.value; for (const c of node.children) yield* walk(c); }
console.log([...walk(tree)]);                                           // [ 1, 2, 4, 3 ]

// Two-way communication
function* conversation() {
  const name = yield "What's your name?";
  const age = yield `Hi ${name}, how old are you?`;
  return `${name} is ${age}`;
}
const c = conversation();
console.log(c.next().value, "|", c.next("Ada").value, "|", c.next(36));
// What's your name? | Hi Ada, how old are you? | { value: 'Ada is 36', done: true }

function* accumulator() {
  let total = 0;
  while (true) total += yield total;
}
const acc = accumulator();
acc.next();
console.log(acc.next(5).value, acc.next(10).value, acc.next(1).value);   // 5 15 16

// return() and throw(), cleanup with finally
function* guarded() {
  try {
    yield 1;
    yield 2;
  } catch (err) {
    console.log("  caught inside generator:", err.message);
    yield "recovered";
  } finally {
    console.log("  finally in generator");
  }
}
const g1 = guarded();
console.log(g1.next().value, g1.throw(new Error("injected")).value, g1.next());   // 1 recovered { value: undefined, done: true }
const g2 = guarded();
g2.next();
console.log(g2.return("early"));                                        // finally, { value: 'early', done: true }
for (const v of guarded()) { if (v === 1) break; }                      // finally (break calls return())

// Single use
const once = take(naturals(), 2);
console.log([...once], [...once]);                                      // [ 0, 1 ] []

// yield in a callback is a SyntaxError (shown as a comment):
// function* bad() { [1, 2].forEach(x => { yield x; }); }


// ---------------------------------------------------------------------
// §4 Async iteration
// ---------------------------------------------------------------------
async function asyncDemo() {
  console.log("=== §4 async iteration ===");

  async function* ticker(intervalMs, n) {
    for (let i = 0; i < n; i++) {
      await sleep(intervalMs);
      yield i;
    }
  }
  const t0 = Date.now();
  for await (const tick of ticker(10, 3)) {
    console.log(`  tick ${tick} at ~${Date.now() - t0}ms`);
  }

  // for await over an array of promises
  for await (const v of [sleep(5).then(() => "a"), "b", Promise.resolve("c")]) process.stdout.write(v + " ");
  console.log("(for await over promises)");

  // Custom async iterable
  const pages = {
    async *[Symbol.asyncIterator]() {
      for (let p = 1; p <= 3; p++) {
        await sleep(5);
        yield* [`p${p}-a`, `p${p}-b`];        // simulate items from page p
      }
    },
  };
  const collected = [];
  for await (const item of pages) collected.push(item);
  console.log(collected);                                               // [ 'p1-a', 'p1-b', 'p2-a', ... ]

  // events.on → async iterable
  const em = new EventEmitter();
  const ac = new AbortController();
  setTimeout(() => { em.emit("data", 1); em.emit("data", 2); em.emit("data", 3); }, 5);
  const received = [];
  try {
    for await (const [v] of on(em, "data", { signal: ac.signal })) {
      received.push(v);
      if (v === 3) ac.abort();
    }
  } catch (err) {
    if (err.name !== "AbortError") throw err;
  }
  console.log("events.on:", received);                                  // [ 1, 2, 3 ]

  // Async pipeline
  async function* mapAsync(iterable, fn) { for await (const x of iterable) yield await fn(x); }
  const doubled = [];
  for await (const v of mapAsync(ticker(1, 3), async x => { await sleep(1); return x * 2; })) doubled.push(v);
  console.log("mapAsync:", doubled);                                    // [ 0, 2, 4 ]
}


// ---------------------------------------------------------------------
// §5 Proxy and Reflect
// ---------------------------------------------------------------------
function proxyDemo() {
  console.log("=== §5 Proxy / Reflect ===");

  const target = { name: "Ada", _private: 1 };
  const proxy = new Proxy(target, {
    get(obj, prop, receiver) {
      if (typeof prop === "string") console.log(`  [get ${prop}]`);
      return Reflect.get(obj, prop, receiver);
    },
    set(obj, prop, value, receiver) {
      if (prop === "age" && typeof value !== "number") throw new TypeError("age must be a number");
      return Reflect.set(obj, prop, value, receiver);
    },
    has(obj, prop) { return !String(prop).startsWith("_") && prop in obj; },
    deleteProperty(obj, prop) { return String(prop).startsWith("_") ? false : delete obj[prop]; },
    ownKeys(obj) { return Reflect.ownKeys(obj).filter(k => !String(k).startsWith("_")); },
  });

  console.log(proxy.name);                                              // [get name] Ada
  try {
    proxy.age = "x";
  } catch (err) {
    console.log("set trap:", err.message);
  }
  proxy.age = 36;
  console.log("name" in proxy, "_private" in proxy, Object.keys(proxy));   // true false [ 'name', 'age' ]
  try {
    delete proxy._private;                                              // trap returns false → TypeError in strict mode
  } catch (err) {
    console.log("deleteProperty trap refused:", err.message.split(":")[0]);
  }
  console.log("target still has _private:", target._private);          // 1
  console.log(proxy === target, target.age);                           // false 36  (writes went to the target)

  const negArr = arr => new Proxy(arr, {
    get(t, p, r) {
      const i = Number(p);
      return Number.isInteger(i) && i < 0 ? t[t.length + i] : Reflect.get(t, p, r);
    },
  });
  console.log(negArr([1, 2, 3])[-1], negArr([1, 2, 3])[0]);            // 3 1

  const withDefault = (obj, def) => new Proxy(obj, { get: (t, p, r) => (p in t ? Reflect.get(t, p, r) : def) });
  console.log(withDefault({ a: 1 }, 0).zzz);                            // 0

  const traced = fn => new Proxy(fn, {
    apply(t, thisArg, args) {
      const result = Reflect.apply(t, thisArg, args);
      console.log(`  ${t.name}(${args.join(", ")}) → ${result}`);
      return result;
    },
  });
  traced(function add(a, b) { return a + b; })(2, 3);                   // add(2, 3) → 5

  const { proxy: p2, revoke } = Proxy.revocable({ x: 1 }, {});
  console.log(p2.x);                                                    // 1
  revoke();
  try {
    p2.x;
  } catch (err) {
    console.log("revoked:", err.message);
  }

  // Reflect mirrors
  const o = { a: 1 };
  console.log(Reflect.has(o, "a"), Reflect.ownKeys(o), Reflect.deleteProperty(o, "a"), o);   // true [ 'a' ] true {}
  console.log(Reflect.apply(Math.max, null, [1, 5, 3]), Reflect.construct(Date, [0]).getTime());   // 5 0
  console.log(Reflect.defineProperty(Object.freeze({}), "x", { value: 1 }));   // false (no throw)

  // Species
  class MyArray extends Array { static get [Symbol.species]() { return Array; } }
  const ma = MyArray.from([1, 2]);
  console.log(ma instanceof MyArray, ma.map(x => x) instanceof MyArray, ma.map(x => x) instanceof Array);   // true false true
}


// =====================================================================
// DEEP DIVE (expert level). README §9–§16. Runs after the foundation demos.
// =====================================================================
async function deepDive() {
  const util = require("node:util");
  const vm = require("node:vm");
  const attempt = (fn) => { try { return fn(); } catch (e) { return `${e.constructor.name}: ${e.message}`; } };

  // §9 Generator objects: states and edge cases
  console.log("=== §9 generator edge cases ===");
  function* reentrant() { yield self.next(); }
  const self = reentrant();
  console.log("calling next() from inside the running generator:", attempt(() => self.next()));
  function* withFinally() { try { yield 1; yield 2; } finally { console.log("    (finally ran)"); } }
  const fresh = withFinally();
  console.log("return() on a generator that never started:", fresh.return("early"), "— the body (and its finally) never ran");
  const started = withFinally(); started.next();
  console.log("return() after the first yield:", started.return("early"));
  function* yieldsInFinally() { try { yield "work"; } finally { yield "cleanup step"; } }
  const stubborn = yieldsInFinally(); stubborn.next();
  console.log("return() when finally yields again:", stubborn.return("bye"), "→ then next():", stubborn.next());
  function* echo() { const first = yield "ready"; const second = yield `got ${first}`; return `done with ${second}`; }
  const e = echo();
  console.log("the first next(arg) argument is ignored:", e.next("IGNORED").value, "|", e.next("A").value, "|", e.next("B"));
  const notStarted = echo();
  console.log("throw() before the first next() throws straight out:", attempt(() => notStarted.throw(new Error("too early"))), "| and the generator is now finished:", notStarted.next());

  // yield* delegation details
  function* inner() { const got = yield "inner-1"; return `inner returned (it received ${got})`; }
  function* outer() { const result = yield* inner(); yield result; }
  const d = outer();
  console.log("yield* forwards next() values and evaluates to the inner return value:", d.next().value, "|", d.next("X").value);
  const noThrow = { [Symbol.iterator]() { return { next: () => ({ value: "plain", done: false }), return: () => (console.log("    (inner return() called first)"), { done: true }) }; } };
  function* delegator() { yield* noThrow; }
  const dl = delegator(); dl.next();
  console.log("throw() into yield* over an iterator without throw():", attempt(() => dl.throw(new Error("x"))));

  // §10 Iterator helpers: laziness, order, cleanup, one-shot
  console.log("=== §10 iterator helpers ===");
  const trace = [];
  const lazy = [1, 2, 3, 4].values().map((x) => (trace.push(`map ${x}`), x * 10)).filter((x) => (trace.push(`filter ${x}`), x > 15));
  console.log("nothing runs until consumed:", trace.length, "calls so far");
  console.log("first value:", lazy.next().value, "| calls interleave per element:", trace.join(", "));
  let closed = false;
  const source = { i: 0, [Symbol.iterator]() { return this; }, next() { return { value: this.i++, done: false }; }, return() { closed = true; return { done: true }; } };
  console.log("take(3) of an infinite source:", Iterator.from(source).take(3).toArray(), "| source closed when take finished:", closed);
  const once = [1, 2, 3].values();
  console.log("iterators are one-shot: first toArray", once.toArray(), "| second", once.toArray());
  console.log("helpers available:", ["map", "filter", "take", "drop", "flatMap", "reduce", "toArray", "forEach", "some", "every", "find"].every((m) => typeof Iterator.prototype[m] === "function"), "| AsyncIterator helpers:", typeof globalThis.AsyncIterator);
  const N = 1_000_000;
  const arr = Array.from({ length: N }, (_, i) => i);
  function* gen(n) { for (let i = 0; i < n; i++) yield i; }
  const manual = () => { let i = 0; return { next: () => (i < N ? { value: i++, done: false } : { value: undefined, done: true }), [Symbol.iterator]() { return this; } }; };
  const bench = (fn) => { fn(); fn(); const r = []; for (let k = 0; k < 5; k++) { const t0 = performance.now(); fn(); r.push(performance.now() - t0); } return r.sort((a, b) => a - b)[2].toFixed(1) + " ms"; };
  console.table({
    "for over the array": { [`sum ${N}`]: bench(() => { let s = 0; for (let i = 0; i < arr.length; i++) s += arr[i]; return s; }) },
    "for...of over the array": { [`sum ${N}`]: bench(() => { let s = 0; for (const x of arr) s += x; return s; }) },
    "for...of over a generator": { [`sum ${N}`]: bench(() => { let s = 0; for (const x of gen(N)) s += x; return s; }) },
    "for...of over a hand-written iterator": { [`sum ${N}`]: bench(() => { let s = 0; for (const x of manual()) s += x; return s; }) },
    "iterator helper reduce": { [`sum ${N}`]: bench(() => arr.values().reduce((s, x) => s + x, 0)) },
  });

  // §11 Well-known symbols
  console.log("=== §11 well-known symbols ===");
  const spreadable = { length: 2, 0: "x", 1: "y", [Symbol.isConcatSpreadable]: true };
  const notSpread = Object.assign([3, 4], { [Symbol.isConcatSpreadable]: false });
  console.log("Symbol.isConcatSpreadable:", [1].concat(spreadable), [1].concat(notSpread));
  const sku = { [Symbol.replace](str, replacement) { return str.replace(/SKU-(\d+)/g, (_, n) => `${replacement}#${n}`); }, [Symbol.split](str) { return str.split(/\s*[,;]\s*/); }, [Symbol.search](str) { return str.search(/SKU-/); } };
  console.log("custom matcher objects drive string methods: replace →", "buy SKU-12 and SKU-7".replace(sku, "item"), "| split →", "a , b;c".split(sku), "| search →", "xx SKU-1".search(sku));
  const notRegex = /x/; notRegex[Symbol.match] = false;
  console.log("Symbol.match = false lets a RegExp be used where strings are required:", "/x/".startsWith(notRegex), "| normally:", attempt(() => "/x/".startsWith(/x/)));
  console.log("Array.prototype[Symbol.unscopables] hides newer methods from `with`:", Object.keys(Array.prototype[Symbol.unscopables]).slice(0, 6).join(", "), "…");
  console.log("Symbol.asyncIterator, Symbol.dispose, Symbol.asyncDispose exist:", typeof Symbol.asyncIterator, typeof Symbol.dispose, typeof Symbol.asyncDispose);

  // Registry and realms
  const otherRealm = vm.createContext({});
  console.log("Symbol.for is shared across realms:", vm.runInContext("Symbol.for('app.id')", otherRealm) === Symbol.for("app.id"), "| Symbol.iterator too:", vm.runInContext("Symbol.iterator", otherRealm) === Symbol.iterator, "| plain Symbol('x') never:", vm.runInContext("Symbol('x')", otherRealm) === Symbol("x"));
  console.log("Symbol.keyFor:", Symbol.keyFor(Symbol.for("app.id")), Symbol.keyFor(Symbol("local")), "| description:", Symbol("desc").description);
  const wm = new WeakMap();
  console.log("non-registered symbols as WeakMap keys (ES2023):", attempt(() => (wm.set(Symbol("ok"), 1), "allowed")), "| registered symbol:", attempt(() => wm.set(Symbol.for("shared"), 1)));
  const hidden = { visible: 1, [Symbol("meta")]: "not private, just non-colliding" };
  console.log("symbols are not private:", Object.getOwnPropertySymbols(hidden).map((s) => hidden[s]));

  // §12 Proxy: invariants, revocation, internal slots, cost
  console.log("=== §12 Proxy in depth ===");
  const fixed = Object.defineProperty({}, "id", { value: 42, writable: false, configurable: false });
  const liar = new Proxy(fixed, { get: () => 0 });
  console.log("invariants are enforced — lying about a non-configurable, read-only property:", attempt(() => liar.id));
  const frozenTarget = Object.preventExtensions({ a: 1 });
  console.log("hiding a property of a non-extensible target from ownKeys:", attempt(() => Reflect.ownKeys(new Proxy(frozenTarget, { ownKeys: () => [] }))));
  const { proxy: temp, revoke } = Proxy.revocable({ data: 1 }, {});
  revoke();
  console.log("revoked proxy:", attempt(() => temp.data));
  const mapTarget = new Map([["k", "v"]]);
  const mapProxy = new Proxy(mapTarget, {});
  console.log("built-ins with internal slots through a proxy:", attempt(() => mapProxy.get("k")));
  const bindingProxy = new Proxy(mapTarget, { get(t, p, r) { const v = Reflect.get(t, p, t); return typeof v === "function" ? v.bind(t) : v; } });
  console.log("fixed by binding methods to the target:", bindingProxy.get("k"), "| proxy === its target:", mapProxy === mapTarget, "(identity differs: === checks and WeakMap lookups keyed by the target miss the proxy)");
  const neg = (a) => new Proxy(a, { get: (t, p, r) => (typeof p === "string" && /^-\d+$/.test(p) ? t[t.length + Number(p)] : Reflect.get(t, p, r)) });
  console.log("negative indices via a proxy:", neg([1, 2, 3])[-1], "| still an array:", Array.isArray(neg([])));
  const callCounter = new Proxy(function add(a, b) { return a + b; }, { apply(t, thisArg, args) { callCounter.calls = (callCounter.calls ?? 0) + 1; return Reflect.apply(t, thisArg, args); } });
  callCounter(1, 2); callCounter(3, 4);
  console.log("apply trap counts calls:", callCounter.calls);
  const plain = { x: 1 };
  const passthrough = new Proxy(plain, {});
  const withGet = new Proxy(plain, { get: (t, p, r) => Reflect.get(t, p, r) });
  const readMany = (o) => { let s = 0; for (let i = 0; i < 2_000_000; i++) s += o.x; return s; };
  const t = (o) => { readMany(o); const t0 = performance.now(); readMany(o); return (performance.now() - t0).toFixed(1) + " ms"; };
  console.table({ "plain object": { "2M reads": t(plain) }, "Proxy with no traps": { "2M reads": t(passthrough) }, "Proxy with a get trap": { "2M reads": t(withGet) } });

  // §13 Async generators queue requests
  console.log("=== §13 async generators ===");
  async function* slowNumbers() { for (let i = 1; i <= 3; i++) { await new Promise((r) => setTimeout(r, 5)); yield i; } }
  const ag = slowNumbers();
  const requested = [ag.next(), ag.next(), ag.next(), ag.next()];
  console.log("four next() calls without awaiting are queued and resolve in order:", (await Promise.all(requested)).map((r) => (r.done ? "done" : r.value)).join(","));
  const { Readable } = require("node:stream");
  const chunks = [];
  for await (const chunk of Readable.from(slowNumbers())) chunks.push(chunk);
  console.log("Readable.from(asyncGenerator) is a stream with backpressure:", chunks);
  const { on, EventEmitter } = require("node:events");
  const em = new EventEmitter();
  const ac = new AbortController();
  setTimeout(() => { em.emit("tick", 1); em.emit("tick", 2); ac.abort(); }, 1);
  const ticks = [];
  try { for await (const [n] of on(em, "tick", { signal: ac.signal })) ticks.push(n); } catch (err) { ticks.push(err.name); }
  console.log("events.on turns events into an async iterator (stopped by a signal):", ticks);
}

(async () => {
  await asyncDemo();
  proxyDemo();
  await deepDive();
  console.log("=== done ===");
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
