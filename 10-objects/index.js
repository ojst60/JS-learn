"use strict";
// =====================================================================
// 10. OBJECTS — runnable examples
// Run:  node 10-objects/index.js
// =====================================================================


// ---------------------------------------------------------------------
// §2 Creating
// ---------------------------------------------------------------------
console.log("=== §2 creating ===");

const name = "Ada", age = 36;
const field = "email";
const user = {
  name,                              // shorthand
  age,
  [field]: "ada@x.com",              // computed key
  [`${field}Verified`]: true,
  [1 + 1]: "two",
  greet() { return `Hi, I'm ${this.name}`; },   // method shorthand
  address: { city: "London" },
  tags: ["math", "cs"],
};
console.log(user);
console.log(user.greet());                                   // Hi, I'm Ada
console.log(Object.fromEntries([["a", 1], ["b", 2]]));       // { a: 1, b: 2 }
const dict = Object.create(null);
console.log("toString" in {}, "toString" in dict);           // true false


// ---------------------------------------------------------------------
// §3–4 Reading and writing
// ---------------------------------------------------------------------
console.log("=== §3-4 read / write ===");

console.log(user.name, user["name"], user.address.city);     // Ada Ada London
const key = "age";
console.log(user[key]);                                      // 36
console.log(user.phone);                                     // undefined
try {
  console.log(user.phone.number);
} catch (err) {
  console.log("missing nested:", err.message);
}
console.log(user.phone?.number);                             // undefined

console.log("name" in user, Object.hasOwn(user, "name"));    // true true
console.log("toString" in user, Object.hasOwn(user, "toString"));   // true false
const withUndef = { a: undefined };
console.log(withUndef.a, "a" in withUndef, "b" in withUndef);   // undefined true false

const mutable = { a: 1 };
mutable.b = 2;
mutable["c"] = 3;
mutable.a = 10;
console.log(delete mutable.b, mutable);                      // true { a: 10, c: 3 }


// ---------------------------------------------------------------------
// §5 Keys
// ---------------------------------------------------------------------
console.log("=== §5 keys ===");

const o = {};
o[1] = "one";
o[true] = "yes";
o[{}] = "obj";
console.log(o["1"], o["true"], o["[object Object]"]);        // one yes obj
console.log(Object.keys(o));                                 // [ '1', 'true', '[object Object]' ]

const ordered = { b: 1, 2: 1, a: 1, 1: 1 };
console.log(Object.keys(ordered));                           // [ '1', '2', 'b', 'a' ]


// ---------------------------------------------------------------------
// §6 Iterating and transforming
// ---------------------------------------------------------------------
console.log("=== §6 iterate ===");

const small = { name: "Ada", age: 36 };
console.log(Object.keys(small), Object.values(small), Object.entries(small));
for (const [k, v] of Object.entries(small)) process.stdout.write(`${k}=${v} `);
console.log();
try {
  for (const v of small) console.log(v);
} catch (err) {
  console.log("for...of on object:", err.message);
}

const prices = { apple: 1, pear: 2, melon: 5 };
const doubled = Object.fromEntries(Object.entries(prices).map(([k, v]) => [k, v * 2]));
const cheap = Object.fromEntries(Object.entries(prices).filter(([, v]) => v < 3));
const inverted = Object.fromEntries(Object.entries(prices).map(([k, v]) => [v, k]));
console.log(doubled, cheap, inverted);
// { apple: 2, pear: 4, melon: 10 } { apple: 1, pear: 2 } { '1': 'apple', '2': 'pear', '5': 'melon' }


// ---------------------------------------------------------------------
// §7 Copying and merging
// ---------------------------------------------------------------------
console.log("=== §7 copy / merge ===");

const ref1 = { x: 1 };
const ref2 = ref1;
ref2.x = 2;
console.log(ref1.x);                                         // 2

const orig = { n: 1, nested: { m: 1 } };
const shallow = { ...orig };
shallow.n = 2;
shallow.nested.m = 2;
console.log(orig);                                           // { n: 1, nested: { m: 2 } }

const orig2 = { n: 1, nested: { m: 1 }, when: new Date(0) };
const deep = structuredClone(orig2);
deep.nested.m = 99;
console.log(orig2.nested.m, deep.when instanceof Date);      // 1 true
try {
  structuredClone({ fn() {} });
} catch (err) {
  console.log("structuredClone of function:", err.name);   // DataCloneError
}

const defaults = { theme: "light", fontSize: 14, lang: "en" };
const userPrefs = { theme: "dark" };
console.log({ ...defaults, ...userPrefs });                  // { theme: 'dark', fontSize: 14, lang: 'en' }
console.log({ ...userPrefs, ...defaults });                  // defaults win: wrong order

const a = { opts: { x: 1, y: 2 } };
const b = { opts: { y: 3 } };
console.log({ ...a, ...b });                                 // { opts: { y: 3 } }
console.log({ ...a, opts: { ...a.opts, ...b.opts } });       // { opts: { x: 1, y: 3 } }

const target = { p: 1 };
const returned = Object.assign(target, { q: 2 });
console.log(target, returned === target);                    // { p: 1, q: 2 } true


// ---------------------------------------------------------------------
// §8 Destructuring
// ---------------------------------------------------------------------
console.log("=== §8 destructuring ===");

const person = { name: "Ada", age: 36, address: { city: "London" }, email: "a@x.com" };
const { name: n1, age: a1 } = person;
const { email: contact } = person;
const { phone = "none" } = person;
const { phone: tel = "none" } = person;
const { address: { city } } = person;
const { name: n2, ...rest } = person;
console.log(n1, a1, contact, phone, tel, city);              // Ada 36 a@x.com none none London
console.log(rest);                                           // { age: 36, address: {...}, email: ... }

function greet({ name, greeting = "Hello" }) { return `${greeting}, ${name}`; }
console.log(greet(person), greet({ name: "Bob", greeting: "Hi" }));   // Hello, Ada Hi, Bob
function configure({ host = "localhost", port = 80 } = {}) { return `${host}:${port}`; }
console.log(configure(), configure({ port: 3000 }));         // localhost:80 localhost:3000

let x, y;
({ x, y } = { x: 1, y: 2 });
console.log(x, y);                                           // 1 2

try {
  const { address: { zip } } = {};
} catch (err) {
  console.log("nested destructure of missing:", err.message);
}
const { address: { zip } = {} } = {};
console.log(zip);                                            // undefined


// ---------------------------------------------------------------------
// §9 Methods and this (preview)
// ---------------------------------------------------------------------
console.log("=== §9 methods ===");

const counter = {
  count: 0,
  increment() { this.count++; return this; },
};
counter.increment().increment();
console.log(counter.count);                                  // 2

const badArrow = {
  label: "x",
  getLabel: () => this?.label,     // arrow: no own this
  getLabelOk() { return this.label; },
};
console.log(badArrow.getLabel(), badArrow.getLabelOk());     // undefined x


// ---------------------------------------------------------------------
// §10 Getters and setters
// ---------------------------------------------------------------------
console.log("=== §10 getters / setters ===");

const temp = {
  _celsius: 25,
  get fahrenheit() { return this._celsius * 9 / 5 + 32; },
  set fahrenheit(f) { this._celsius = (f - 32) * 5 / 9; },
};
console.log(temp.fahrenheit);                                // 77
temp.fahrenheit = 212;
console.log(temp._celsius);                                  // 100

const named = {
  first: "Ada", last: "Lovelace",
  get fullName() { return `${this.first} ${this.last}`; },
};
console.log(named.fullName);                                 // Ada Lovelace
try {
  named.fullName = "x";
} catch (err) {
  console.log("assign to getter-only:", err.message);
}


// ---------------------------------------------------------------------
// §11 Descriptors
// ---------------------------------------------------------------------
console.log("=== §11 descriptors ===");

const d = { a: 1 };
console.log(Object.getOwnPropertyDescriptor(d, "a"));
// { value: 1, writable: true, enumerable: true, configurable: true }

Object.defineProperty(d, "hidden", { value: "secret", enumerable: false, writable: false, configurable: false });
console.log(d.hidden, Object.keys(d), JSON.stringify(d));    // secret [ 'a' ] {"a":1}
try {
  d.hidden = "x";
} catch (err) {
  console.log("write non-writable:", err.message);
}
try {
  delete d.hidden;                                           // strict mode: throws. Sloppy mode: returns false.
} catch (err) {
  console.log("delete non-configurable:", err.message);
}
console.log(Object.getOwnPropertyNames(d));                  // [ 'a', 'hidden' ]


// ---------------------------------------------------------------------
// §12 Immutability
// ---------------------------------------------------------------------
console.log("=== §12 freeze ===");

const frozen = Object.freeze({ a: 1, nested: { b: 2 } });
try {
  frozen.a = 99;
} catch (err) {
  console.log("mutate frozen:", err.message);
}
try {
  frozen.c = 3;
} catch (err) {
  console.log("add to frozen:", err.message);
}
frozen.nested.b = 99;                                        // shallow: works
console.log(frozen, Object.isFrozen(frozen));                // { a: 1, nested: { b: 99 } } true

function deepFreeze(obj) {
  for (const value of Object.values(obj)) {
    if (typeof value === "object" && value !== null) deepFreeze(value);
  }
  return Object.freeze(obj);
}
const deepFrozen = deepFreeze({ a: { b: { c: 1 } } });
try {
  deepFrozen.a.b.c = 2;
} catch (err) {
  console.log("deep frozen:", err.message);
}

const sealed = Object.seal({ s: 1 });
sealed.s = 2;                                                // allowed
try { sealed.t = 1; } catch (err) { console.log("seal add:", err.message); }
console.log(sealed);                                         // { s: 2 }


// ---------------------------------------------------------------------
// §13 JSON
// ---------------------------------------------------------------------
console.log("=== §13 JSON ===");

const data = {
  name: "Ada",
  when: new Date(0),
  nothing: undefined,
  fn() {},
  nan: NaN,
  list: [1, undefined, () => 1],
  set: new Set([1]),
};
console.log(JSON.stringify(data));
// {"name":"Ada","when":"1970-01-01T00:00:00.000Z","nan":null,"list":[1,null,null],"set":{}}
console.log(JSON.stringify({ a: 1, b: [2] }, null, 2));
console.log(JSON.stringify({ a: 1, b: 2, c: 3 }, ["a", "c"]));           // {"a":1,"c":3}
console.log(JSON.stringify({ a: 1, b: 2 }, (k, v) => (typeof v === "number" ? v * 10 : v)));   // {"a":10,"b":20}

const withToJSON = { secret: "x", toJSON() { return { public: "only this" }; } };
console.log(JSON.stringify(withToJSON));                     // {"public":"only this"}

try {
  JSON.stringify({ big: 10n });
} catch (err) {
  console.log("BigInt:", err.message);
}
const circular = {};
circular.self = circular;
try {
  JSON.stringify(circular);
} catch (err) {
  console.log("circular:", err.constructor.name);
}

console.log(JSON.parse('{"a":1,"b":[true,null]}'));          // { a: 1, b: [ true, null ] }
try {
  JSON.parse("{a:1}");
} catch (err) {
  console.log("parse error:", err.constructor.name);         // SyntaxError
}
const revived = JSON.parse('{"when":"2024-01-01T00:00:00.000Z"}', (k, v) => (k === "when" ? new Date(v) : v));
console.log(revived.when instanceof Date);                   // true


// ---------------------------------------------------------------------
// §14 Comparing
// ---------------------------------------------------------------------
console.log("=== §14 compare ===");

function shallowEqual(p, q) {
  const kp = Object.keys(p), kq = Object.keys(q);
  return kp.length === kq.length && kp.every(k => Object.hasOwn(q, k) && p[k] === q[k]);
}
function deepEqual(p, q) {
  if (Object.is(p, q)) return true;
  if (typeof p !== "object" || typeof q !== "object" || p === null || q === null) return false;
  if (Array.isArray(p) !== Array.isArray(q)) return false;
  const kp = Object.keys(p), kq = Object.keys(q);
  if (kp.length !== kq.length) return false;
  return kp.every(k => Object.hasOwn(q, k) && deepEqual(p[k], q[k]));
}
console.log({ a: 1 } === { a: 1 });                                        // false
console.log(shallowEqual({ a: 1, b: 2 }, { b: 2, a: 1 }));                 // true
console.log(shallowEqual({ a: { x: 1 } }, { a: { x: 1 } }));               // false (nested refs differ)
console.log(deepEqual({ a: { x: [1, NaN] } }, { a: { x: [1, NaN] } }));    // true
console.log(deepEqual({ a: 1 }, { a: 1, b: undefined }));                  // false


// ---------------------------------------------------------------------
// §15 Objects as dictionaries
// ---------------------------------------------------------------------
console.log("=== §15 dictionaries ===");

const counts = {};
for (const w of ["a", "b", "a"]) counts[w] = (counts[w] ?? 0) + 1;
console.log(counts);                                         // { a: 2, b: 1 }
console.log("toString" in counts, typeof counts["constructor"]);   // true function  <- inherited!

const safeCounts = Object.create(null);
console.log("toString" in safeCounts);                       // false

const polluted = {};
polluted["__proto__"] = { hacked: true };                    // sets the prototype, not a key!
console.log(Object.keys(polluted), polluted.hacked);         // [] true


// ---------------------------------------------------------------------
// §16 toString / valueOf
// ---------------------------------------------------------------------
console.log("=== §16 toString / valueOf ===");

const money = {
  amount: 42,
  currency: "USD",
  toString() { return `${this.amount} ${this.currency}`; },
  valueOf() { return this.amount; },
};
console.log(`${money}`, money + 1, money > 40, String({}));  // 42 USD 43 true [object Object]


// =====================================================================
// DEEP DIVE (expert level). README §20–§29. Block-scoped: names here cannot collide with the code above.
// =====================================================================
{
const util = require("node:util");
const attempt = (fn) => { try { return fn(); } catch (e) { return `${e.constructor.name}: ${e.message}`; } };
const sloppy = (body) => attempt(() => new Function(body)());

// ---------------------------------------------------------------------
// §20 Internal methods and Reflect
// ---------------------------------------------------------------------
console.log("=== §20 internal methods and Reflect ===");
const frozen = Object.freeze({ x: 1 });
console.log("Object.defineProperty on a frozen object:", attempt(() => Object.defineProperty(frozen, "y", { value: 1 })), "| Reflect.defineProperty:", Reflect.defineProperty(frozen, "y", { value: 1 }));
console.log("Reflect.set:", Reflect.set(frozen, "x", 2), "| Reflect.deleteProperty:", Reflect.deleteProperty(frozen, "x"), "| Reflect.ownKeys:", Reflect.ownKeys({ a: 1, [Symbol("s")]: 2 }), "| Reflect.has (in):", Reflect.has([], "length"));
const withGetter = { _v: "own", get v() { return this._v; } };
console.log("Reflect.get with a different receiver runs the getter with that this:", Reflect.get(withGetter, "v", { _v: "receiver" }));

// ---------------------------------------------------------------------
// §21 How assignment really works ([[Set]] walks the prototype chain)
// ---------------------------------------------------------------------
console.log("=== §21 [[Set]] ===");
const log = [];
const protoWithSetter = { set name(v) { log.push(`inherited setter got ${v}`); } };
const child = Object.create(protoWithSetter);
child.name = "Ada";
console.log("assigning to a name with an INHERITED setter calls it and creates no own property:", log[0], "| own keys:", Object.keys(child));
const readOnlyProto = Object.freeze({ color: "red" });
const inheritor = Object.create(readOnlyProto);
console.log("the override mistake — assign over an inherited read-only property: sloppy:", sloppy("const p = Object.freeze({ color: 'red' }); const o = Object.create(p); o.color = 'blue'; return o.color"), "| strict:", attempt(() => { "use strict"; inheritor.color = "blue"; }));
Object.defineProperty(inheritor, "color", { value: "blue", writable: true, enumerable: true, configurable: true });
console.log("defineProperty bypasses it (defines an own property):", inheritor.color, "| proto still:", readOnlyProto.color);
const shadowed = Object.create({ count: 1 });
shadowed.count++;
console.log("count++ on an inherited data property creates an own copy:", Object.hasOwn(shadowed, "count"), shadowed.count, "| proto unchanged:", Object.getPrototypeOf(shadowed).count);

// ---------------------------------------------------------------------
// §22 Property attributes: defaults and one-way changes
// ---------------------------------------------------------------------
console.log("=== §22 attributes ===");
const viaAssign = {}; viaAssign.a = 1;
const viaDefine = Object.defineProperty({}, "a", { value: 1 });
console.log("assignment defaults:", JSON.stringify(Object.getOwnPropertyDescriptor(viaAssign, "a")), "| defineProperty defaults:", JSON.stringify(Object.getOwnPropertyDescriptor(viaDefine, "a")));
const lockable = Object.defineProperty({}, "k", { value: 1, writable: true, enumerable: true, configurable: false });
console.log("non-configurable but writable → can still make it read-only:", Reflect.defineProperty(lockable, "k", { writable: false }), "| and back to writable:", Reflect.defineProperty(lockable, "k", { writable: true }), "| change enumerable:", Reflect.defineProperty(lockable, "k", { enumerable: false }));
const flexible = Object.defineProperty({}, "k", { value: 1, writable: false, configurable: true });
console.log("read-only but configurable → can be redefined freely:", Reflect.defineProperty(flexible, "k", { value: 2 }), flexible.k);
const acc = Object.defineProperty({}, "both", { get() { return 1; } });
console.log("accessor descriptor:", util.inspect(Object.getOwnPropertyDescriptor(acc, "both")), "| mixing value and get:", attempt(() => Object.defineProperty({}, "x", { value: 1, get() {} })));
console.log("getOwnPropertyDescriptors + defineProperties = a copy that keeps getters:", (() => { const src = { get now() { return "computed"; } }; const copy = Object.defineProperties({}, Object.getOwnPropertyDescriptors(src)); return typeof Object.getOwnPropertyDescriptor(copy, "now").get; })());

// ---------------------------------------------------------------------
// §23 Prototypes, null-prototype dictionaries, and prototype pollution
// ---------------------------------------------------------------------
console.log("=== §23 prototype pollution ===");
const literalProto = { __proto__: null, a: 1 };
console.log("{ __proto__: null } in a LITERAL sets the prototype:", Object.getPrototypeOf(literalProto), "| own keys:", Object.keys(literalProto));
const computedKey = { ["__proto__"]: "just a key" };
console.log("a COMPUTED __proto__ key is an ordinary property:", Object.hasOwn(computedKey, "__proto__"));
const parsed = JSON.parse('{ "__proto__": { "polluted": "yes" }, "safe": 1 }');
console.log("JSON.parse creates an OWN __proto__ property (harmless by itself):", Object.hasOwn(parsed, "__proto__"), "| ({}).polluted:", ({}).polluted);
function naiveMerge(target, source) {
  for (const key in source) {
    if (typeof source[key] === "object" && source[key] !== null) { target[key] ??= {}; naiveMerge(target[key], source[key]); }
    else target[key] = source[key];
  }
  return target;
}
naiveMerge({}, parsed);
console.log("after a naive deep merge of that JSON: ({}).polluted =", ({}).polluted, "| every object in the process is affected:", [].polluted, new Date().polluted);
delete Object.prototype.polluted;
console.log("cleaned up:", ({}).polluted);
const BLOCKED = new Set(["__proto__", "constructor", "prototype"]);
function safeMerge(target, source) {
  for (const key of Object.keys(source)) {
    if (BLOCKED.has(key)) continue;
    const value = source[key];
    if (value && typeof value === "object" && !Array.isArray(value)) { if (!Object.hasOwn(target, key)) target[key] = {}; safeMerge(target[key], value); }
    else target[key] = value;
  }
  return target;
}
safeMerge({}, parsed);
console.log("safe merge (own keys only, dangerous keys skipped): ({}).polluted =", ({}).polluted);
const dict = Object.create(null);
dict.toString = "fine"; dict.__proto__ = "also fine";
console.log("null-prototype dictionary keeps any key as data:", Object.keys(dict), "| 'hasOwnProperty' in dict:", "hasOwnProperty" in dict, "| lookup of 'constructor':", dict.constructor);
const plainLookup = {};
console.log("a plain {} 'finds' inherited keys:", "constructor" in plainLookup, typeof plainLookup.toString);
const hardened = require("node:child_process").spawnSync(process.execPath, ["--frozen-intrinsics", "-e", "try { Object.prototype.polluted = 1; console.log('assignment silently ignored:', ({}).polluted) } catch (e) { console.log(e.constructor.name) }"], { encoding: "utf8" });
console.log("node --frozen-intrinsics (experimental) freezes built-ins so pollution cannot stick:", (hardened.stdout + hardened.stderr).split("\n").find((l) => /ignored|Error/.test(l) && !/Warning/.test(l)));

// ---------------------------------------------------------------------
// §24 Which API sees which keys
// ---------------------------------------------------------------------
console.log("=== §24 enumeration APIs ===");
const base = { inherited: 1 };
const subject = Object.create(base);
subject.own = 1;
subject[Symbol("sym")] = 1;
Object.defineProperty(subject, "hidden", { value: 1, enumerable: false });
const forIn = []; for (const k in subject) forIn.push(k);
const assigned = Object.assign({}, subject), spread = { ...subject };
console.table({
  "Object.keys": Object.keys(subject).join(","),
  "Object.getOwnPropertyNames": Object.getOwnPropertyNames(subject).join(","),
  "Object.getOwnPropertySymbols": Object.getOwnPropertySymbols(subject).map(String).join(","),
  "Reflect.ownKeys": Reflect.ownKeys(subject).map(String).join(","),
  "for...in": forIn.join(","),
  "JSON.stringify": JSON.stringify(subject),
  "Object.assign copies": Reflect.ownKeys(assigned).map(String).join(","),
  "spread copies": Reflect.ownKeys(spread).map(String).join(","),
  "structuredClone copies": Reflect.ownKeys(structuredClone(subject)).map(String).join(","),
});

// ---------------------------------------------------------------------
// §25 Object.assign vs spread: setters, getters, targets
// ---------------------------------------------------------------------
console.log("=== §25 assign vs spread ===");
const setterLog = [];
const target = { set status(v) { setterLog.push(`setter received ${v}`); } };
Object.assign(target, { status: "active" });
const spreadResult = { ...target, ...{ status: "active" } };
console.log("Object.assign INVOKES setters on the target:", setterLog, "| spread DEFINES a new data property:", Object.getOwnPropertyDescriptor(spreadResult, "status").value);
let reads = 0;
const source = { get computed() { reads++; return "value-at-copy-time"; } };
const copied = { ...source };
console.log("copying a getter calls it once and stores the result:", copied.computed, "reads:", reads, "| copy has a getter?", typeof Object.getOwnPropertyDescriptor(copied, "computed").get);
console.log("spread ignores null/undefined sources:", { ...null, ...undefined, a: 1 }, "| spreading a string:", { ..."hi" }, "| spreading an array:", { ...["x", "y"] });

// ---------------------------------------------------------------------
// §26 JSON in depth
// ---------------------------------------------------------------------
console.log("=== §26 JSON ===");
const withToJSON = { secret: "s", toJSON(key) { return { exported: true, key }; } };
console.log("toJSON decides the output (and receives its key):", JSON.stringify({ nested: withToJSON }));
console.log("replacer array whitelists AND orders keys:", JSON.stringify({ b: 2, a: 1, c: 3 }, ["c", "a"]));
const replacerCalls = [];
JSON.stringify({ a: { b: 1 } }, function (key, value) { replacerCalls.push(`${JSON.stringify(key)} holder=${util.inspect(this, { depth: 0, breakLength: Infinity })}`); return value; });
console.log("replacer call order (top-down, this = holder):", replacerCalls);
const reviverOrder = [];
JSON.parse('{"a": {"b": 1}, "c": [2]}', (key, value) => { reviverOrder.push(key || "(root)"); return value; });
console.log("reviver order (bottom-up, root last):", reviverOrder.join(" → "));
console.log("indent is capped at 10:", JSON.stringify({ a: 1 }, null, 20).split("\n")[1].length - '"a": 1'.length, "spaces | string indent:", JSON.stringify({ a: [1] }, null, "--"));
const cyclic = { name: "root" }; cyclic.self = cyclic;
console.log("cycles:", attempt(() => JSON.stringify(cyclic)).replace(/\n\s*/g, " "));
const safeStringify = (value) => { const seen = new WeakSet(); return JSON.stringify(value, (k, v) => { if (v && typeof v === "object") { if (seen.has(v)) return "[Circular]"; seen.add(v); } return v; }); };
console.log("cycle-safe stringify:", safeStringify(cyclic));
console.log("top-level values: JSON.stringify(undefined) →", JSON.stringify(undefined), "(not a string!) | (() => {}) →", JSON.stringify(() => {}), "| Symbol →", JSON.stringify(Symbol("s")), "| NaN →", JSON.stringify(NaN), "| -0 →", JSON.stringify(-0));
console.log("objects: Date →", JSON.stringify(new Date(0)), "| Map →", JSON.stringify(new Map([["k", 1]])), "| Set →", JSON.stringify(new Set([1])), "| Error →", JSON.stringify(new Error("boom")), "| typed array →", JSON.stringify(Uint8Array.of(1, 2)));
console.log("JSON.parse strictness: trailing comma:", attempt(() => JSON.parse("[1,]")), "| single quotes:", attempt(() => JSON.parse("{'a':1}")), "| duplicate keys (last wins):", JSON.parse('{"a":1,"a":2}'));
console.log("JSON.parse revives Dates only if you ask:", typeof JSON.parse(JSON.stringify({ d: new Date(0) })).d, "| with a reviver:", JSON.parse(JSON.stringify({ d: new Date(0) }), (k, v) => (typeof v === "string" && /^\d{4}-\d\d-\d\dT/.test(v) ? new Date(v) : v)).d instanceof Date);

// ---------------------------------------------------------------------
// §27 The cost of delete and of shape changes
// ---------------------------------------------------------------------
console.log("=== §27 delete and shapes ===");
const makeObjs = (n) => Array.from({ length: n }, (_, i) => ({ id: i, name: "x", score: i % 10, temp: true }));
const withDelete = makeObjs(200_000); for (const o of withDelete) delete o.temp;
const withUndefined = makeObjs(200_000); for (const o of withUndefined) o.temp = undefined;
const withoutField = makeObjs(200_000).map(({ temp, ...rest }) => rest);
const sumScores = (arr) => { let s = 0; for (const o of arr) s += o.score; return s; };
const bench = (arr) => { for (let w = 0; w < 5; w++) sumScores(arr); const runs = []; for (let r = 0; r < 7; r++) { const t0 = performance.now(); sumScores(arr); runs.push(performance.now() - t0); } return runs.sort((a, b) => a - b)[3].toFixed(2) + " ms"; };
console.table({ "delete o.temp": { "sum 200k scores": bench(withDelete) }, "o.temp = undefined": { "sum 200k scores": bench(withUndefined) }, "rebuilt without temp (rest)": { "sum 200k scores": bench(withoutField) } });

// ---------------------------------------------------------------------
// §28 Deep equality
// ---------------------------------------------------------------------
console.log("=== §28 deep equality ===");
const { isDeepStrictEqual } = util;
class P { constructor(x) { this.x = x; } }
console.table({
  "{a:1} vs {a:1}": { isDeepStrictEqual: isDeepStrictEqual({ a: 1 }, { a: 1 }), "JSON compare": JSON.stringify({ a: 1 }) === JSON.stringify({ a: 1 }) },
  "{a:1,b:2} vs {b:2,a:1}": { isDeepStrictEqual: isDeepStrictEqual({ a: 1, b: 2 }, { b: 2, a: 1 }), "JSON compare": JSON.stringify({ a: 1, b: 2 }) === JSON.stringify({ b: 2, a: 1 }) },
  "NaN vs NaN": { isDeepStrictEqual: isDeepStrictEqual(NaN, NaN), "JSON compare": JSON.stringify(NaN) === JSON.stringify(NaN) },
  "0 vs -0": { isDeepStrictEqual: isDeepStrictEqual(0, -0), "JSON compare": JSON.stringify(0) === JSON.stringify(-0) },
  "{a: undefined} vs {}": { isDeepStrictEqual: isDeepStrictEqual({ a: undefined }, {}), "JSON compare": JSON.stringify({ a: undefined }) === JSON.stringify({}) },
  "new P(1) vs {x:1}": { isDeepStrictEqual: isDeepStrictEqual(new P(1), { x: 1 }), "JSON compare": JSON.stringify(new P(1)) === JSON.stringify({ x: 1 }) },
  "Map{a:1} vs Map{a:1}": { isDeepStrictEqual: isDeepStrictEqual(new Map([["a", 1]]), new Map([["a", 1]])), "JSON compare": JSON.stringify(new Map([["a", 1]])) === JSON.stringify(new Map([["a", 2]])) },
  "Date(0) vs Date(1)": { isDeepStrictEqual: isDeepStrictEqual(new Date(0), new Date(1)), "JSON compare": JSON.stringify(new Date(0)) === JSON.stringify(new Date(1)) },
});
console.log("(the JSON column for Maps compares Map{a:1} with Map{a:2} and still says equal: both serialise to {})");
}

console.log("=== done ===");
