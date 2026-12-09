"use strict";
// =====================================================================
// 16. MAP, SET, WEAKMAP, DATE, JSON, BINARY — runnable examples
// Run:  node 16-maps-sets-dates-and-json/index.js
// =====================================================================


// ---------------------------------------------------------------------
// §1 Map
// ---------------------------------------------------------------------
console.log("=== §1 Map ===");

const m = new Map();
m.set("name", "Ada").set(42, "number key").set(true, "boolean key");
console.log(m.get("name"), m.get("missing"), m.has(42), m.size);      // Ada undefined true 3
console.log(m.delete(42), m.delete(42), m.size);                      // true false 2

const objKey = { id: 1 };
const keyed = new Map([[objKey, "by identity"], [NaN, "nan"], [0, "zero"], ["1", "string one"], [1, "number one"]]);
console.log(keyed.get(objKey), keyed.get({ id: 1 }));                 // by identity undefined
console.log(keyed.get(NaN), keyed.get(-0), keyed.get("1"), keyed.get(1), keyed.size);   // nan zero string one number one 5

// map[key] = value is NOT a map entry
const wrong = new Map();
wrong.foo = "property";
console.log(wrong.size, wrong.get("foo"), wrong.foo);                 // 0 undefined property

// Iteration (insertion order)
const caps = new Map([["France", "Paris"], ["Japan", "Tokyo"]]);
for (const [country, capital] of caps) process.stdout.write(`${country}=${capital} `);
console.log();
console.log([...caps.keys()], [...caps.values()], [...caps]);
caps.forEach((v, k) => process.stdout.write(`${k}:${v} `));          // value first!
console.log();

// Conversions
console.log(Object.fromEntries(caps), new Map(Object.entries({ a: 1 })));
console.log(JSON.stringify(caps), JSON.stringify([...caps]));          // {} [["France","Paris"],["Japan","Tokyo"]]
console.log(new Map(JSON.parse(JSON.stringify([...caps]))).get("Japan"));   // Tokyo

// Patterns
const words = "the cat and the hat and the bat".split(" ");
const counts = new Map();
for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);
console.log([...counts].sort((a, b) => b[1] - a[1]).slice(0, 2));     // [ [ 'the', 3 ], [ 'and', 2 ] ]

const users = [{ n: "Ada", role: "admin" }, { n: "Bob", role: "user" }, { n: "Cy", role: "admin" }];
const byRole = Map.groupBy(users, u => u.role);
console.log(byRole.get("admin").map(u => u.n), byRole.get("user").length);   // [ 'Ada', 'Cy' ] 1

// LRU: delete + re-set moves to the end
const lru = new Map([["a", 1], ["b", 2], ["c", 3]]);
lru.delete("a"); lru.set("a", 1);
console.log([...lru.keys()], "oldest:", lru.keys().next().value);     // [ 'b', 'c', 'a' ] oldest: b


// ---------------------------------------------------------------------
// §2 Set
// ---------------------------------------------------------------------
console.log("=== §2 Set ===");

const s = new Set([1, 2, 2, 3, NaN, NaN]);
console.log(s, s.size);                                               // Set(4) { 1, 2, 3, NaN } 4
s.add(4).add(4);
console.log(s.has(2), s.delete(2), s.has(2), [...s]);                 // true true false [ 1, 3, NaN, 4 ]
console.log([...new Set([3, 1, 3, 2, 1])]);                           // [ 3, 1, 2 ]
console.log(new Set([1, 1]).size === [1, 1].length);                  // false → has duplicates

const a = new Set([1, 2, 3, 4]), b = new Set([3, 4, 5]);
console.log(a.union(b), a.intersection(b), a.difference(b), b.difference(a), a.symmetricDifference(b));
// Set(5) {1,2,3,4,5} Set(2) {3,4} Set(2) {1,2} Set(1) {5} Set(3) {1,2,5}
console.log(a.isSubsetOf(b), a.isSupersetOf(new Set([1, 2])), a.isDisjointFrom(new Set([9])));   // false true true
const manualIntersection = new Set([...a].filter(x => b.has(x)));
console.log(manualIntersection);                                      // Set(2) { 3, 4 }

const allowed = new Set(["admin", "editor"]);
console.log(allowed.has("admin"), allowed.has("guest"));              // true false


// ---------------------------------------------------------------------
// §3 WeakMap / WeakSet
// ---------------------------------------------------------------------
console.log("=== §3 Weak ===");

const privateData = new WeakMap();
class Person {
  constructor(name) { privateData.set(this, { name }); }
  get name() { return privateData.get(this).name; }
}
const p = new Person("Ada");
console.log(p.name, Object.keys(p), privateData.has(p));              // Ada [] true
try {
  new WeakMap().set("string key", 1);
} catch (err) {
  console.log("primitive key:", err.message);
}
const processed = new WeakSet();
const job = {};
processed.add(job);
console.log(processed.has(job), processed.has({}));                   // true false
console.log(typeof privateData.size, typeof privateData[Symbol.iterator]);   // undefined undefined


// ---------------------------------------------------------------------
// §5 Date
// ---------------------------------------------------------------------
console.log("=== §5 Date ===");

console.log(new Date(0).toISOString());                               // 1970-01-01T00:00:00.000Z
console.log(new Date("2024-11-12").toISOString());                    // 2024-11-12T00:00:00.000Z (date-only = UTC)
console.log(new Date("2024-11-12T15:30:00Z").toISOString());          // 2024-11-12T15:30:00.000Z
const local = new Date(2024, 10, 12, 15, 30, 45, 123);                // 12 Nov 2024 15:30:45.123 LOCAL
console.log(local.getFullYear(), local.getMonth(), local.getDate(), local.getDay());   // 2024 10 12 2
console.log(local.getHours(), local.getMinutes(), local.getSeconds(), local.getMilliseconds());   // 15 30 45 123
console.log(typeof local.getTime(), typeof Date.now(), local.getTimezoneOffset());
console.log(new Date(2024, 12, 1).toDateString());                    // Wed Jan 01 2025  (month 12 overflows)

// Invalid
const bad = new Date("nonsense");
console.log(Number.isNaN(bad.getTime()), String(bad));                // true Invalid Date
try {
  bad.toISOString();
} catch (err) {
  console.log("invalid toISOString:", err.message);
}

// Setters normalize overflow
const d = new Date(2024, 0, 31);
d.setMonth(1);
console.log(d.toDateString());                                        // Sat Mar 02 2024  (31 Feb → 2 Mar)
const lastDay = new Date(2024, 2, 0);
console.log(lastDay.getDate());                                       // 29 (Feb 2024, leap year)
const sod = new Date(local); sod.setHours(0, 0, 0, 0);
console.log(sod.getHours(), local.getHours());                        // 0 15 (copy mutated, original intact)

// Arithmetic and comparison
const d1 = new Date("2024-01-01"), d2 = new Date("2024-03-01");
console.log((d2 - d1) / 86_400_000, d1 < d2, d1 === new Date("2024-01-01"), d1.getTime() === new Date("2024-01-01").getTime());
// 60 true false true

const addDays = (date, n) => { const c = new Date(date); c.setDate(c.getDate() + n); return c; };
const startOfDay = date => { const c = new Date(date); c.setHours(0, 0, 0, 0); return c; };
const daysBetween = (x, y) => Math.round((startOfDay(y) - startOfDay(x)) / 86_400_000);
const daysInMonth = (y, m0) => new Date(y, m0 + 1, 0).getDate();
const isLeapYear = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const age = (birth, now) => {
  let years = now.getFullYear() - birth.getFullYear();
  const mdiff = now.getMonth() - birth.getMonth();
  if (mdiff < 0 || (mdiff === 0 && now.getDate() < birth.getDate())) years--;
  return years;
};
const pad = n => String(n).padStart(2, "0");
const ymd = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

console.log(ymd(addDays(new Date(2024, 1, 28), 2)));                  // 2024-03-01
console.log(daysBetween(new Date(2024, 0, 1), new Date(2024, 11, 31)));   // 365 (leap year)
console.log(daysInMonth(2024, 1), daysInMonth(2023, 1), isLeapYear(2000), isLeapYear(1900));   // 29 28 true false
console.log(age(new Date(1990, 5, 15), new Date(2024, 5, 14)), age(new Date(1990, 5, 15), new Date(2024, 5, 15)));   // 33 34

// Formatting
const inst = new Date(Date.UTC(2024, 10, 12, 15, 30));
console.log(inst.toISOString(), inst.toJSON());
console.log(inst.toLocaleDateString("en-US"), inst.toLocaleDateString("en-GB"), inst.toLocaleDateString("de-DE"));
console.log(inst.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }));
console.log(inst.toLocaleString("en-US", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }));
console.log(inst.toLocaleString("en-US", { timeZone: "Asia/Tokyo" }), "|", inst.toLocaleString("en-US", { timeZone: "America/New_York" }));
console.log(new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(inst));   // 12 Nov 2024
console.log(new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(-1, "day"));   // yesterday
console.log(new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).formatToParts(inst).map(p => p.type));

const t0 = performance.now();
for (let i = 0; i < 1e5; i++);
console.log("performance.now delta is a small number:", performance.now() - t0 < 1000);


// ---------------------------------------------------------------------
// §6 JSON in depth
// ---------------------------------------------------------------------
console.log("=== §6 JSON ===");

const rich = {
  str: "a\"b\n", num: 1.5e3, nothing: null, undef: undefined, fn() {}, sym: Symbol("s"),
  nan: NaN, inf: Infinity, date: new Date(0), arr: [undefined, () => 1, NaN],
  map: new Map([["k", 1]]), set: new Set([1]), boxed: new Number(5), nested: { toJSON() { return "custom"; } },
};
console.log(JSON.stringify(rich));
console.log(JSON.stringify({ b: 1, a: 2, 1: 3 }));                                 // {"1":3,"b":1,"a":2}
console.log(JSON.stringify({ a: 1, b: { c: 2 } }, null, "\t").split("\n").length);  // 6 lines
console.log(JSON.stringify({ a: 1, b: 2, c: { a: 3, d: 4 } }, ["a", "c"]));        // {"a":1,"c":{"a":3}}

const order = [];
JSON.stringify({ a: { b: 1 }, c: 2 }, (k, v) => { order.push(k === "" ? "(root)" : k); return v; });
console.log("replacer order (top-down):", order);                                   // [ '(root)', 'a', 'b', 'c' ]
const parseOrder = [];
JSON.parse('{"a":{"b":1},"c":2}', (k, v) => { parseOrder.push(k === "" ? "(root)" : k); return v; });
console.log("reviver order (bottom-up):", parseOrder);                              // [ 'b', 'a', 'c', '(root)' ]

try {
  JSON.stringify({ big: 10n });
} catch (err) {
  console.log("BigInt:", err.message.slice(0, 40));
}
console.log(JSON.stringify({ big: 10n }, (k, v) => (typeof v === "bigint" ? v.toString() : v)));   // {"big":"10"}
console.log(JSON.stringify({ id: JSON.rawJSON("12345678901234567890") }));          // {"id":12345678901234567890}

const circular = { name: "loop" };
circular.self = circular;
try {
  JSON.stringify(circular);
} catch (err) {
  console.log("circular:", err.message.split("\n")[0]);
}

// Rich round-trip
const replacer = (k, v) => {
  if (v instanceof Map) return { __type: "Map", entries: [...v] };
  if (v instanceof Set) return { __type: "Set", values: [...v] };
  if (typeof v === "bigint") return { __type: "BigInt", value: v.toString() };
  return v;
};
const reviver = (k, v) => {
  if (v?.__type === "Map") return new Map(v.entries);
  if (v?.__type === "Set") return new Set(v.values);
  if (v?.__type === "BigInt") return BigInt(v.value);
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v)) return new Date(v);
  return v;
};
const payload = { when: new Date(0), tags: new Set(["a", "b"]), scores: new Map([["ada", 10n]]) };
const text = JSON.stringify(payload, replacer);
const back = JSON.parse(text, reviver);
console.log(text);
console.log(back.when instanceof Date, back.tags instanceof Set, back.scores.get("ada") === 10n);   // true true true

// Reviver deleting keys
console.log(JSON.parse('{"_secret":1,"public":2,"n":{"_x":3,"y":4}}', (k, v) => (k.startsWith("_") ? undefined : v)));
// { public: 2, n: { y: 4 } }

// __proto__ is a normal key via parse
const parsed = JSON.parse('{"__proto__":{"polluted":true}}');
console.log(Object.hasOwn(parsed, "__proto__"), ({}).polluted);       // true undefined

try {
  JSON.parse("{bad json}");
} catch (err) {
  console.log("parse:", err.name);
}


// ---------------------------------------------------------------------
// §7 structuredClone
// ---------------------------------------------------------------------
console.log("=== §7 structuredClone ===");

const original = { d: new Date(0), m: new Map([[1, { x: 1 }]]), s: new Set([1]), re: /x/g, nested: { arr: [1, 2] }, big: 5n };
original.self = original;
const copy = structuredClone(original);
console.log(copy.d instanceof Date, copy.m instanceof Map, copy.s instanceof Set, copy.re instanceof RegExp);   // all true
console.log(copy.self === copy, copy.nested !== original.nested, copy.m.get(1) !== original.m.get(1), copy.big);   // true true true 5n
class Point { constructor() { this.x = 1; } }
console.log(structuredClone(new Point()) instanceof Point, structuredClone(new Point()));   // false { x: 1 }
try {
  structuredClone({ fn() {} });
} catch (err) {
  console.log("clone function:", err.name);                           // DataCloneError
}


// ---------------------------------------------------------------------
// §8 Binary
// ---------------------------------------------------------------------
console.log("=== §8 binary ===");

const buf = new ArrayBuffer(8);
const u8 = new Uint8Array(buf);
const u32 = new Uint32Array(buf);
u8[0] = 255; u8[1] = 1;
console.log(u8, u32[0], buf.byteLength);                              // Uint8Array(8) [255,1,0,...] 511 8
console.log(new Uint8Array([1, 2, 300]));                             // [1, 2, 44]  (300 wraps mod 256)
console.log(new Uint8ClampedArray([300, -5]));                        // [255, 0]
console.log(Float64Array.from([1.5, 2.5]).map(x => x * 2));           // Float64Array(2) [ 3, 5 ]

const view = new DataView(new ArrayBuffer(9));
view.setUint32(0, 123456, true); view.setFloat32(4, 3.14, true); view.setUint8(8, 1);
console.log(view.getUint32(0, true), view.getFloat32(4, true).toFixed(2), view.getUint8(8));   // 123456 3.14 1

const bytes = new TextEncoder().encode("héllo");
console.log(bytes, bytes.length, "héllo".length);                     // Uint8Array(6) [...] 6 5
console.log(new TextDecoder().decode(bytes));                         // héllo

const nb = Buffer.from("hello", "utf8");
console.log(nb.toString("hex"), nb.toString("base64"), Buffer.from("aGVsbG8=", "base64").toString());   // 68656c6c6f aGVsbG8= hello
console.log(Buffer.concat([nb, Buffer.from("!")]).toString(), nb instanceof Uint8Array);   // hello! true
console.log(Buffer.from("€").length, "€".length);                     // 3 1


// ---------------------------------------------------------------------
// §8.5 node:crypto
// ---------------------------------------------------------------------
console.log("=== §8.5 crypto ===");

const crypto = require("node:crypto");
console.log(crypto.randomUUID().length, /^[0-9a-f-]{36}$/.test(crypto.randomUUID()));   // 36 true
console.log(crypto.randomInt(1, 7) >= 1, crypto.randomBytes(4).toString("hex").length);  // true 8
const normalize = s => s.trim().toLowerCase();
const h1 = crypto.createHash("sha256").update(normalize(" Ada@Example.com ")).digest("hex");
const h2 = crypto.createHash("sha256").update(normalize("ada@example.com")).digest("hex");
console.log(h1 === h2, h1.length, h1.slice(0, 16) + "…");             // true 64 (deterministic)
const sig = crypto.createHmac("sha256", "webhook-secret").update('{"id":1}').digest("hex");
console.log("hmac:", sig.slice(0, 16) + "…");
console.log(crypto.timingSafeEqual(Buffer.from("abc"), Buffer.from("abc")), crypto.timingSafeEqual(Buffer.from("abc"), Buffer.from("abd")));   // true false
(async () => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ada@example.com"));
  const hex = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
  console.log("subtle matches createHash:", hex === h2);               // true
  await deepDive();
  console.log("=== done ===");
})();


// =====================================================================
// DEEP DIVE (expert level). README §12–§19. Called at the end of the async block above.
// =====================================================================
async function deepDive() {
  const { spawnSync } = require("node:child_process");
  const path = require("node:path");
  const attempt = (fn) => { try { return fn(); } catch (e) { return `${e.constructor.name}: ${e.message}`; } };
  const median = (fn, runs = 5) => { fn(); const r = []; for (let k = 0; k < runs; k++) { const t0 = performance.now(); fn(); r.push(performance.now() - t0); } return +r.sort((a, b) => a - b)[Math.floor(runs / 2)].toFixed(1); };

  // §12 Map and Set: semantics, limits, performance
  console.log("=== §12 Map and Set internals ===");
  const m = new Map([[NaN, "nan"], [-0, "zero"], [1, "number one"], ["1", "string one"]]);
  const objKey = { id: 1 };
  m.set(objKey, "by identity");
  console.log("SameValueZero keys: get(NaN):", m.get(NaN), "| get(0) finds the -0 key:", m.get(0), "| 1 and '1' are different:", m.get(1), "/", m.get("1"), "| {id:1} lookalike:", m.get({ id: 1 }), "| same object:", m.get(objKey));
  const ordered = new Map([["b", 1], ["a", 2]]);
  ordered.set("b", 99);
  ordered.delete("a"); ordered.set("a", 3);
  console.log("insertion order: updating a key keeps its place, delete + set moves it to the end:", [...ordered.keys()]);
  console.log("plain objects reorder integer-like keys, Maps do not:", Object.keys({ b: 1, 10: 1, 2: 1 }), "vs", [...new Map([["b", 1], ["10", 1], ["2", 1]]).keys()]);
  console.log("maximum size (measured separately, child with a large heap): Map and Set stop at 16,777,216 = 2**24 entries with RangeError: Map maximum size exceeded");

  const N = 200_000;
  const keys = Array.from({ length: N }, (_, i) => `user:${(i * 7919) % N}`);
  const benches = {
    "insert 200k string keys": { Map: median(() => { const x = new Map(); for (const k of keys) x.set(k, 1); }), object: median(() => { const x = {}; for (const k of keys) x[k] = 1; }) },
    "lookup 200k string keys": (() => { const mm = new Map(keys.map((k) => [k, 1])); const oo = Object.fromEntries(keys.map((k) => [k, 1])); return { Map: median(() => { let s = 0; for (const k of keys) s += mm.get(k); return s; }), object: median(() => { let s = 0; for (const k of keys) s += oo[k]; return s; }) }; })(),
    "insert then delete half": { Map: median(() => { const x = new Map(); for (const k of keys) x.set(k, 1); for (let i = 0; i < N; i += 2) x.delete(keys[i]); }), object: median(() => { const x = {}; for (const k of keys) x[k] = 1; for (let i = 0; i < N; i += 2) delete x[keys[i]]; }) },
    "count size": (() => { const mm = new Map(keys.map((k) => [k, 1])); const oo = Object.fromEntries(keys.map((k) => [k, 1])); return { Map: median(() => mm.size), object: median(() => Object.keys(oo).length) }; })(),
  };
  console.table(Object.fromEntries(Object.entries(benches).map(([k, v]) => [k, { "Map ms": v.Map, "object ms": v.object }])));
  // Each structure measured in its own process; key strings are allocated before measuring, so only the structure counts
  const memoryOf = (kind) => Number(spawnSync(process.execPath, ["--expose-gc", "-e", `
    const heap = () => { gc(); gc(); return process.memoryUsage().heapUsed; };
    const N = 1e6; const keys = Array.from({ length: N }, (_, i) => "k" + i); const before = heap(); let x;
    if ("${kind}" === "Map int→int") { x = new Map(); for (let i = 0; i < N; i++) x.set(i, i); }
    if ("${kind}" === "Map string→int") { x = new Map(); for (let i = 0; i < N; i++) x.set(keys[i], i); }
    if ("${kind}" === "object string keys") { x = {}; for (let i = 0; i < N; i++) x[keys[i]] = i; }
    if ("${kind}" === "object integer keys") { x = {}; for (let i = 0; i < N; i++) x[i] = i; }
    if ("${kind}" === "Set of ints") { x = new Set(); for (let i = 0; i < N; i++) x.add(i); }
    if ("${kind}" === "array of ints") { x = []; for (let i = 0; i < N; i++) x.push(i); }
    console.log(Math.round((heap() - before) / N)); void x;`], { encoding: "utf8" }).stdout.trim());
  console.table(Object.fromEntries(["Map int→int", "Map string→int", "object string keys", "object integer keys", "Set of ints", "array of ints"].map((k) => [k, { "bytes per entry (1M entries)": memoryOf(k) }])));

  // Set methods with set-like arguments
  const a = new Set([1, 2, 3, 4]);
  const setLike = new Map([[3, "x"], [4, "y"], [5, "z"]]);     // anything with size, has(), keys()
  console.log("Set methods accept any set-like (here a Map): union", [...a.union(setLike)], "| intersection", [...a.intersection(setLike)], "| difference", [...a.difference(setLike)], "| symmetricDifference", [...a.symmetricDifference(setLike)]);
  console.log("isSubsetOf / isSupersetOf / isDisjointFrom:", new Set([3, 4]).isSubsetOf(a), a.isSupersetOf(new Set([1])), a.isDisjointFrom(new Set([9])), "| an array is not set-like:", attempt(() => a.union([5])));
  let hasCalls = 0;
  const counting = { size: 3, has: (x) => (hasCalls++, x < 100), keys: () => [1, 2, 3].values() };
  new Set(Array.from({ length: 1000 }, (_, i) => i)).intersection(counting);
  console.log("intersection iterates the SMALLER side: has() called", hasCalls, "times for a 1000-element set and a size-3 set-like", "(it iterated the set-like's keys and called this set's has instead)");

  // §13 WeakMap: ephemeron semantics (child process with --expose-gc)
  console.log("=== §13 WeakMap ephemerons ===");
  const eph = spawnSync(process.execPath, ["--expose-gc", "-e", `
    const collected = []; const reg = new FinalizationRegistry((l) => collected.push(l));
    const wm = new WeakMap(); const strongMap = new Map();
    (() => { const key = { name: "key A" }; reg.register(key, "key A (WeakMap value points back to it)"); wm.set(key, { backRef: key, big: new Array(1e5).fill(1) }); })();
    (() => { const key = { name: "key B" }; reg.register(key, "key B (Map)"); strongMap.set(key, { backRef: key }); })();
    setTimeout(() => { gc(); setTimeout(() => console.log(JSON.stringify({ collected, mapStillHolds: strongMap.size })), 20); }, 10);`], { encoding: "utf8" });
  console.log(JSON.parse(eph.stdout));

  // §14 Date: the time value, ranges, parsing
  console.log("=== §14 Date fundamentals ===");
  const max = 8.64e15;
  console.log("range: new Date(8.64e15) =", new Date(max).toISOString(), "| one ms more:", String(new Date(max + 1)), "| new Date(-8.64e15) =", new Date(-max).toISOString());
  const parsingProbe = spawnSync(process.execPath, ["-e", `
    const show = (s) => { const d = new Date(s); return isNaN(d) ? "Invalid Date" : d.toISOString(); };
    console.log(JSON.stringify({
      '"2024-03-10" (date-only ISO → UTC)': show("2024-03-10"),
      '"2024-03-10T00:00" (date-time, no offset → LOCAL)': show("2024-03-10T00:00"),
      '"2024-03-10T00:00Z"': show("2024-03-10T00:00Z"),
      '"2024-03-10T00:00+05:30"': show("2024-03-10T00:00+05:30"),
      '"03/10/2024" (non-ISO, implementation-defined)': show("03/10/2024"),
      '"10/03/2024"': show("10/03/2024"),
      '"2024-02-30" (impossible date)': show("2024-02-30"),
      '"March 10, 2024 5:00 PM"': show("March 10, 2024 5:00 PM"),
      '"tomorrow"': show("tomorrow"),
    }, null, 1));`], { encoding: "utf8", env: { ...process.env, TZ: "America/New_York" } });
  console.log("parsing in TZ=America/New_York:", parsingProbe.stdout.trim());
  console.log("two-digit years in the constructor: new Date(24, 0, 1).getFullYear() =", new Date(24, 0, 1).getFullYear(), "| setFullYear(24) =", (() => { const d = new Date(2000, 0, 1); d.setFullYear(24); return d.getFullYear(); })());
  console.log("month overflow normalises: new Date(2024, 0, 31) + setMonth(1) →", (() => { const d = new Date(2024, 0, 31); d.setMonth(1); return d.toDateString(); })(), "(31 February became 2 March)");
  const addMonthsClamped = (d, n) => { const r = new Date(d); const day = r.getDate(); r.setDate(1); r.setMonth(r.getMonth() + n); r.setDate(Math.min(day, new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate())); return r; };
  console.log("clamped month addition: 31 Jan + 1 month →", addMonthsClamped(new Date(2024, 0, 31), 1).toDateString(), "| 31 Mar + 1 month →", addMonthsClamped(new Date(2024, 2, 31), 1).toDateString());
  console.log("Date objects are mutable: const d = new Date(); a function calling d.setDate(...) changes the caller's date; compare with getTime(), not ===:", new Date(0) === new Date(0), new Date(0).getTime() === new Date(0).getTime());

  // §15 DST in a real time zone (child process with TZ=Europe/London)
  console.log("=== §15 daylight saving time (TZ=Europe/London) ===");
  console.log(spawnSync(process.execPath, [path.join(__dirname, "deep", "dst.js")], { encoding: "utf8", env: { ...process.env, TZ: "Europe/London" } }).stdout.trim());

  // §16 Formatting with Intl, in any time zone
  console.log("=== §16 Intl date formatting ===");
  const instant = new Date(Date.UTC(2024, 6, 15, 14, 30, 0));
  for (const tz of ["UTC", "Europe/London", "America/New_York", "Asia/Kolkata", "Australia/Adelaide", "Pacific/Chatham"]) {
    console.log(`  ${tz.padEnd(20)} ${new Intl.DateTimeFormat("en-GB", { timeZone: tz, dateStyle: "medium", timeStyle: "long" }).format(instant)}`);
  }
  console.log("offset of a zone at an instant (from formatToParts):", new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", timeZoneName: "longOffset" }).formatToParts(instant).find((p) => p.type === "timeZoneName").value);
  console.log("locales differ in order and calendar:", ["en-US", "en-GB", "de-DE", "ja-JP", "ar-SA", "fa-IR"].map((l) => `${l}: ${new Intl.DateTimeFormat(l, { dateStyle: "short", timeZone: "UTC" }).format(instant)}`).join(" | "));
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  console.log("RelativeTimeFormat:", rtf.format(-1, "day"), "|", rtf.format(2, "week"), "|", rtf.format(0, "year"), "|", new Intl.RelativeTimeFormat("es", { numeric: "auto" }).format(1, "day"));
  console.log("formatRange:", new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).formatRange(instant, new Date(Date.UTC(2024, 6, 19))));
  console.log("Intl.DurationFormat:", typeof Intl.DurationFormat === "function" ? new Intl.DurationFormat("en", { style: "long" }).format({ hours: 1, minutes: 46 }) : "not available", "| Temporal:", typeof globalThis.Temporal, "| supported time zones:", Intl.supportedValuesOf("timeZone").length);

  // §17 Storing and comparing time correctly
  console.log("=== §17 storing time ===");
  const stored = new Date(Date.UTC(2024, 9, 27, 0, 30)).toISOString();
  console.log("store instants as UTC ISO strings:", stored, "| ISO strings sort chronologically as text:", ["2024-10-27T00:30:00.000Z", "2023-12-31T23:59:59.000Z", "2024-01-01T00:00:00.000Z"].sort());
  console.log("but only with the same format and offset: '2024-01-01T01:00+01:00' < '2024-01-01T00:30Z' as text:", "2024-01-01T01:00+01:00" < "2024-01-01T00:30Z", "| as instants:", new Date("2024-01-01T01:00+01:00") < new Date("2024-01-01T00:30Z"));
  const startOfDayIn = (date, tz) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour12: false }).formatToParts(date).map((x) => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}`; };
  console.log("'what day is it' depends on the zone: 2024-07-15T23:30Z is", startOfDayIn(new Date("2024-07-15T23:30Z"), "Europe/London"), "in London and", startOfDayIn(new Date("2024-07-15T23:30Z"), "America/Los_Angeles"), "in Los Angeles");
}
