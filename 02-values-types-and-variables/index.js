"use strict";
// =====================================================================
// 02. VALUES, TYPES, AND VARIABLES — runnable examples
// Run:  node 02-values-types-and-variables/index.js
// =====================================================================


// ---------------------------------------------------------------------
// §1 The eight types and typeof
// ---------------------------------------------------------------------
console.log("=== §1 typeof ===");

console.log(typeof 42);              // number
console.log(typeof 3.14);            // number
console.log(typeof "hi");            // string
console.log(typeof true);            // boolean
console.log(typeof undefined);       // undefined
console.log(typeof 10n);             // bigint
console.log(typeof Symbol("id"));    // symbol
console.log(typeof {});              // object
console.log(typeof []);              // object   <- arrays are objects
console.log(typeof null);            // object   <- the 1995 bug
console.log(typeof function () {});  // function <- functions are objects, but typeof says "function"

// typeof on an undeclared name does NOT throw:
console.log(typeof doesNotExistAnywhere);  // undefined

// Array check done right:
console.log(Array.isArray([]));      // true
console.log(Array.isArray({}));      // false


// ---------------------------------------------------------------------
// §2 Primitives in brief
// ---------------------------------------------------------------------
console.log("=== §2 primitives ===");

console.log(0.1 + 0.2);              // 0.30000000000000004
console.log("abc" * 2);              // NaN
console.log(NaN === NaN);            // false  <- the only value not equal to itself
console.log(1 / 0);                  // Infinity

// Sources of undefined:
let unset;
console.log(unset);                  // undefined
console.log({}.missing);             // undefined
function noReturn() {}
console.log(noReturn());             // undefined
function oneParam(p) { return p; }
console.log(oneParam());             // undefined
console.log([1, 2][5]);              // undefined

// null is assigned on purpose:
let currentUser = null;
console.log(currentUser);            // null
console.log(null == undefined);      // true   (loose equality)
console.log(null === undefined);     // false  (strict equality)


// ---------------------------------------------------------------------
// §3 Variables
// ---------------------------------------------------------------------
console.log("=== §3 variables ===");

let count;                 // declaration
count = 0;                 // assignment
let total = 10;            // declaration + initialization
total = 20;                // reassignment
console.log(count, total); // 0 20

const PI = 3.14159;
// PI = 3;                 // TypeError: Assignment to constant variable.
// const empty;            // SyntaxError: Missing initializer in const declaration

// const protects the BINDING, not the contents:
const list = [1, 2, 3];
list.push(4);
console.log(list);         // [ 1, 2, 3, 4 ]
// list = [9];             // TypeError

const person = { name: "Ada" };
person.name = "Grace";
console.log(person);       // { name: 'Grace' }

// var leaks out of blocks; let does not:
if (true) {
  var leaked = "I escaped the block";
  let contained = "I did not";
  console.log(contained);  // I did not
}
console.log(leaked);       // I escaped the block
// console.log(contained); // ReferenceError: contained is not defined

// var is hoisted to undefined; let throws before its line:
console.log(hoistedVar);   // undefined  (no error!)
var hoistedVar = "set now";
// console.log(hoistedLet); // ReferenceError: Cannot access 'hoistedLet' before initialization
let hoistedLet = "set now";


// ---------------------------------------------------------------------
// §4 Primitives vs references
// ---------------------------------------------------------------------
console.log("=== §4 primitives vs references ===");

// Primitives: copied by value
let a = 10;
let b = a;
b = 20;
console.log(a, b);         // 10 20

let s1 = "hello";
let s2 = s1;
s2 = s2 + " world";
console.log(s1, "|", s2);  // hello | hello world

// Objects: copied by reference
let obj1 = { count: 10 };
let obj2 = obj1;
obj2.count = 20;
console.log(obj1.count);   // 20   <- same object

const arr1 = [1, 2, 3];
const arr2 = arr1;
arr2.push(4);
console.log(arr1);         // [ 1, 2, 3, 4 ]

// === on objects compares identity, not contents
console.log({ a: 1 } === { a: 1 });   // false
const same = { a: 1 };
console.log(same === same);           // true
console.log([1, 2] === [1, 2]);       // false

// Making a real copy of an array (shallow):
const original = [1, 2, 3];
const copy1 = [...original];          // spread
const copy2 = original.slice();       // slice
copy1.push(99);
copy2.push(77);
console.log(original, copy1, copy2);  // [1,2,3] [1,2,3,99] [1,2,3,77]

// Primitives are immutable: methods return NEW values
let word = "hello";
word.toUpperCase();
console.log(word);                    // hello    (unchanged)
word = word.toUpperCase();
console.log(word);                    // HELLO    (reassigned to the new value)

// In strict mode, trying to mutate a string throws:
try {
  word[0] = "X";
} catch (err) {
  console.log("Cannot mutate a string:", err.message);
}


// ---------------------------------------------------------------------
// §5 Dynamic typing
// ---------------------------------------------------------------------
console.log("=== §5 dynamic typing ===");

let thing = 42;
console.log(typeof thing);   // number
thing = "now a string";
console.log(typeof thing);   // string
thing = true;
console.log(typeof thing);   // boolean


// ---------------------------------------------------------------------
// §6 Explicit conversion
// ---------------------------------------------------------------------
console.log("=== §6 conversion ===");

console.log(Number("42"));        // 42
console.log(Number("4.5"));       // 4.5
console.log(Number(""));          // 0
console.log(Number("  12  "));    // 12   (whitespace trimmed)
console.log(Number("abc"));       // NaN
console.log(Number(true));        // 1
console.log(Number(false));       // 0
console.log(Number(null));        // 0
console.log(Number(undefined));   // NaN
console.log(Number([]));          // 0
console.log(Number([7]));         // 7
console.log(Number([1, 2]));      // NaN

console.log(String(42));          // "42"
console.log(String(true));        // "true"
console.log(String(null));        // "null"
console.log(String(undefined));   // "undefined"
console.log(String([1, 2]));      // "1,2"
console.log(String({}));          // "[object Object]"

console.log(Boolean(0));          // false
console.log(Boolean(""));         // false
console.log(Boolean(null));       // false
console.log(Boolean(undefined));  // false
console.log(Boolean(NaN));        // false
console.log(Boolean("0"));        // true  <- non-empty string
console.log(Boolean("false"));    // true  <- non-empty string
console.log(Boolean([]));         // true  <- objects are always truthy
console.log(Boolean({}));         // true

// Safe object check (handles the typeof null bug):
function isObject(v) {
  return v !== null && typeof v === "object";
}
console.log(isObject({}), isObject([]), isObject(null), isObject(5));  // true true false false


// =====================================================================
// DEEP DIVE (expert level). README §11–§19. Every quoted output in the README comes from here.
// Wrapped in a block so its names cannot collide with the foundation examples above.
// =====================================================================
{
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const vm = require("node:vm");
const util = require("node:util");
const deepDir = path.join(__dirname, "deep");
const attempt = (fn) => { try { return fn(); } catch (e) { return `${e.constructor.name}: ${e.message}`; } };
const sloppyRun = (body) => attempt(() => String(new Function(body)()));

// ---------------------------------------------------------------------
// §11 typeof precisely, and a type-checking toolbox
// ---------------------------------------------------------------------
console.log("=== §11 typeof and type checks ===");
const tag = (v) => Object.prototype.toString.call(v);
const samples = [undefined, null, true, 1, 1n, "s", Symbol("s"), {}, [], () => {}, class {}, new Date(0), /x/, new Map(), Promise.resolve(), new Error("e"), Math, JSON, globalThis, new (class Foo {})(), { [Symbol.toStringTag]: "Custom" }];
const label = (v) => typeof v === "symbol" ? "Symbol(s)" : typeof v === "bigint" ? "1n" : v === globalThis ? "globalThis" : v instanceof Error ? "new Error('e')" : util.inspect(v, { depth: 0, breakLength: Infinity }).slice(0, 28);
console.table(samples.map((v) => ({ value: label(v), typeof: typeof v, toStringTag: tag(v) })));

const otherRealmArray = vm.runInNewContext("[1, 2]");
console.log("array from another realm (vm context): instanceof Array:", otherRealmArray instanceof Array, "| Array.isArray:", Array.isArray(otherRealmArray));   // false true
const isPlainObject = (v) => v !== null && typeof v === "object" && [Object.prototype, null].includes(Object.getPrototypeOf(v));
console.log("isPlainObject: {}", isPlainObject({}), "| Object.create(null)", isPlainObject(Object.create(null)), "| []", isPlainObject([]), "| new Date()", isPlainObject(new Date()), "| class instance", isPlainObject(new (class {})()));
const isPrimitive = (v) => Object(v) !== v;
console.log("isPrimitive via Object(v) !== v:", [1, "s", null, undefined, 1n, Symbol(), {}, []].map(isPrimitive).join(" "));   // true×6 false false
const isClass = (fn) => typeof fn === "function" && /^class[\s{]/.test(Function.prototype.toString.call(fn));
console.log("isClass(class {}):", isClass(class {}), "| isClass(function () {}):", isClass(function () {}), "| calling a class without new:", attempt(() => (class K {})()));
const isThenable = (v) => v !== null && (typeof v === "object" || typeof v === "function") && typeof v.then === "function";
console.log("isThenable(Promise.resolve()):", isThenable(Promise.resolve()), "| ({ then() {} }):", isThenable({ then() {} }), "| 5:", isThenable(5));

// ---------------------------------------------------------------------
// §12 Bindings: environments, script scope, TDZ, loops, redeclaration
// ---------------------------------------------------------------------
console.log("=== §12 bindings ===");
vm.runInThisContext("var scriptVar = 1; let scriptLet = 2; function scriptFn() {}");
console.log("classic script top level: var → globalThis property:", globalThis.scriptVar, "| let → NOT a property:", globalThis.scriptLet, "| but visible to later scripts:", vm.runInThisContext("scriptLet"), "| function → property:", typeof globalThis.scriptFn);
console.log("Reflect.deleteProperty(globalThis, 'scriptVar') (var-created, non-configurable):", Reflect.deleteProperty(globalThis, "scriptVar"), "| descriptor:", JSON.stringify(Object.getOwnPropertyDescriptor(globalThis, "scriptVar")), "| plain `delete` in strict mode:", attempt(() => delete globalThis.scriptVar));
console.log("redeclaring the script-scope let in a later script:", attempt(() => vm.runInThisContext("let scriptLet = 3")));
sloppyRun("implicitGlobal = 1");
console.log("implicit global (sloppy assignment) is configurable → delete:", Reflect.deleteProperty(globalThis, "implicitGlobal"));

console.log("TDZ read:", sloppyRun("{ value; let value = 1; }"));
console.log("typeof in the TDZ throws (unlike an undeclared name):", sloppyRun("{ typeof value; let value = 1; }"), "| typeof undeclared:", sloppyRun("return typeof neverDeclared"));
console.log("TDZ is temporal, not positional:", sloppyRun("function read() { return later; } let later = 'initialised'; return read()"));
console.log("calling it before the let line:", sloppyRun("function read() { return later; } const r = read(); let later = 1; return r"));
console.log("default parameters see earlier params only:", sloppyRun("function f(a = b, b = 1) { return a } return f()"));
console.log("class declarations are in the TDZ too:", sloppyRun("new C(); class C {}"));
console.log("var hoisting:", sloppyRun("const before = typeof hoisted; var hoisted = 1; return before"), "| function declaration hoisting:", sloppyRun("return early(); function early() { return 'called before its line' }"));

const viaVar = [], viaLet = [];
for (var vi = 0; vi < 3; vi++) viaVar.push(() => vi);
for (let li = 0; li < 3; li++) viaLet.push(() => li);
console.log("closures over a for-loop counter: var →", viaVar.map((f) => f()).join(","), "| let →", viaLet.map((f) => f()).join(","));   // 3,3,3 | 0,1,2
console.log("for (const i = 0; i < 3; i++):", sloppyRun("const seen = []; for (const i = 0; i < 3; i++) seen.push(i); return seen"));
console.log("for (const x of [1, 2, 3]) is fine:", sloppyRun("const seen = []; for (const x of [1, 2, 3]) seen.push(x); return seen.join(',')"));

const redeclare = {
  "var x; var x;": "var x = 1; var x = 2; return x",
  "let x; var x;": "let x = 1; var x = 2; return x",
  "function f(){} var f;": "function f() {} var f; return typeof f",
  "function f(){} let f;": "function f() {} let f; return typeof f",
  "parameter + let": "function g(p) { let p = 1; } return 'ok'",
  "parameter + var": "function g(p) { var p; return p } return g(5)",
  "let in two switch cases": "switch (1) { case 0: let s = 0; break; case 1: let s = 1; } return 'ok'",
  "switch cases with braces": "switch (1) { case 0: { let s = 0; break; } case 1: { let s = 1; return s; } }",
  "catch param + let of same name": "try { throw 1 } catch (e) { let e = 2; } return 'ok'",
  "catch param + var of same name": "try { throw 1 } catch (e) { var e = 2; return e }",
};
console.table(Object.fromEntries(Object.entries(redeclare).map(([k, body]) => [k, sloppyRun(body).slice(0, 60)])));

// ---------------------------------------------------------------------
// §13 How V8 represents values
// ---------------------------------------------------------------------
console.log("=== §13 representation in V8 ===");
const rep = spawnSync(process.execPath, ["--allow-natives-syntax", "representation.js"], { cwd: deepDir, encoding: "utf8" }).stdout.split("\n");
let current = null;
for (const line of rep) {
  if (line.startsWith("LABEL ")) current = line.slice(6);
  else if (current && /^ - type: /.test(line)) { console.log(`  ${current.padEnd(36)} ${line.replace(" - type: ", "")}`); current = null; }
  else if (current && /^DebugPrint: .*Smi/.test(line)) { console.log(`  ${current.padEnd(36)} Smi (no heap object)`); current = null; }
}

// Pass by sharing: the reference is copied, so reassignment does not reach the caller, mutation does
function reassign(obj) { obj = { replaced: true }; }
function mutate(obj) { obj.mutated = true; }
const shared = { original: true };
reassign(shared);
mutate(shared);
console.log("call by sharing:", shared);   // { original: true, mutated: true }
function swap(a, b) { const t = a; a = b; b = t; }
let s1 = "first", s2 = "second";
swap(s1, s2);
console.log("swap(a, b) cannot affect the caller:", s1, s2, "| destructuring swap does:", ([s1, s2] = [s2, s1], `${s1} ${s2}`));

// ---------------------------------------------------------------------
// §14 Equality algorithms and -0
// ---------------------------------------------------------------------
console.log("=== §14 equality and -0 ===");
const eq = (a, b) => ({ "===": a === b, "Object.is": Object.is(a, b), "[a].includes(b)": [a].includes(b), "[a].indexOf(b) >= 0": [a].indexOf(b) >= 0, "new Set([a]).has(b)": new Set([a]).has(b) });
console.table({ "NaN, NaN": eq(NaN, NaN), "0, -0": eq(0, -0), '"a", "a"': eq("a", "a"), "{}, {}": eq({}, {}) });
const negZero = -0;
console.log("producing -0:", [0 * -1, Math.round(-0.4), -0 / 1, JSON.parse("-0"), Math.sign(-0), Math.min(0, -0)].map((v) => (Object.is(v, -0) ? "-0" : String(v))).join(" "));
console.log("printing -0: String →", String(negZero), "| template →", `${negZero}`, "| JSON.stringify →", JSON.stringify(negZero), "| console.log →", negZero, "| toFixed(1) →", negZero.toFixed(1));
console.log("detecting -0: Object.is(x, -0) →", Object.is(negZero, -0), "| 1 / x →", 1 / negZero, "| x === 0 →", negZero === 0);
console.log("why it exists: Math.atan2(0, -0) =", Math.atan2(0, -0).toFixed(4), "vs Math.atan2(0, 0) =", Math.atan2(0, 0), "(the sign keeps direction information)");
console.log("where it bites: USD format of -0 →", new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(-0), "| (-0.001).toFixed(2) →", (-0.001).toFixed(2), "| signDisplay 'negative' →", new Intl.NumberFormat("en-GB", { signDisplay: "negative" }).format(-0));
const m = new Map([[-0, "zero"]]);
console.log("Map keys use SameValueZero: get(0) →", m.get(0), "| stored key is", Object.is([...m.keys()][0], -0) ? "-0" : "+0 (normalised)");

// ---------------------------------------------------------------------
// §15 Primitive wrappers and autoboxing
// ---------------------------------------------------------------------
console.log("=== §15 wrappers ===");
console.log('"abc".length works through a temporary String object; typeof new String("abc"):', typeof new String("abc"), "| truthiness of new Boolean(false):", Boolean(new Boolean(false)));
console.log('new String("a") === "a":', new String("a") === "a", '| == "a":', new String("a") == "a", "| two wrappers ===:", new String("a") === new String("a"));
console.log("property on a primitive — sloppy:", sloppyRun("const s = 'abc'; s.extra = 1; return s.extra"), "| strict:", attempt(() => new Function("'use strict'; const s = 'abc'; s.extra = 1;")()));
console.log("this is boxed in sloppy methods on primitives:", sloppyRun("String.prototype.kind = function () { return typeof this }; const r = 'x'.kind(); delete String.prototype.kind; return r"));
console.log("new Symbol():", attempt(() => new Symbol("x")), "| new BigInt(1):", attempt(() => new BigInt(1)), "| Object(Symbol('x')):", typeof Object(Symbol("x")), "| Object(1n):", typeof Object(1n));
console.log("Number('5') vs new Number('5'):", typeof Number("5"), typeof new Number("5"), "| new Number(5) + 1 =", new Number(5) + 1, "(valueOf unwraps)");

// ---------------------------------------------------------------------
// §16 undefined and null in depth
// ---------------------------------------------------------------------
console.log("=== §16 undefined and null ===");
console.log("undefined is a read-only global:", JSON.stringify(Object.getOwnPropertyDescriptor(globalThis, "undefined")));
console.log("...but can be shadowed locally:", sloppyRun("function f(undefined) { return undefined } return f(42)"), "| void 0 always gives the real one:", void 0);
const holder = { present: undefined };
console.log("absent vs present-but-undefined: 'present' in →", "present" in holder, "| 'absent' in →", "absent" in holder, "| Object.hasOwn →", Object.hasOwn(holder, "present"), Object.hasOwn(holder, "absent"), "| keys →", Object.keys(holder));
console.log("JSON.stringify drops undefined properties:", JSON.stringify({ a: undefined, b: null }), "| and turns undefined in arrays into null:", JSON.stringify([undefined, () => {}]));
const withDefault = (x = "default") => x;
console.log("default parameters fire for undefined only:", withDefault(undefined), withDefault(null), "| ?? fires for both:", undefined ?? "fallback", null ?? "fallback");
const { d1 = "dflt", d2 = "dflt" } = { d1: undefined, d2: null };
console.log("destructuring defaults also only for undefined:", d1, d2);
console.log("holes vs undefined: [ , 1] →", [, 1], "| 0 in [ , 1]:", 0 in [, 1], "| 0 in [undefined, 1]:", 0 in [undefined, 1], "| map skips holes:", [, 1].map(() => "x"));
console.log("APIs and their 'nothing': find →", [1].find((x) => x > 5), "| Map.get →", new Map().get("k"), "| match →", "abc".match(/z/), "| JSON.parse('null') →", JSON.parse("null"), "| Object.getPrototypeOf(Object.prototype) →", Object.getPrototypeOf(Object.prototype));

// ---------------------------------------------------------------------
// §17 Immutability and copying
// ---------------------------------------------------------------------
console.log("=== §17 immutability and copying ===");
const frozen = Object.freeze({ top: 1, nested: { inner: 1 } });
frozen.nested.inner = 99;
console.log("Object.freeze is shallow:", frozen, "| isFrozen(nested):", Object.isFrozen(frozen.nested));
const deepFreeze = (o) => { Object.values(o).forEach((v) => typeof v === "object" && v !== null && deepFreeze(v)); return Object.freeze(o); };
const deep = deepFreeze({ a: { b: { c: 1 } } });
console.log("deepFreeze then write in strict mode:", attempt(() => { "use strict"; deep.a.b.c = 2; }));
const levels = { preventExtensions: Object.preventExtensions({ x: 1 }), seal: Object.seal({ x: 1 }), freeze: Object.freeze({ x: 1 }) };
console.table(Object.fromEntries(Object.entries(levels).map(([k, o]) => [k, { "add prop": Reflect.set(o, "y", 1), "change x": Reflect.set(o, "x", 2), "delete x": Reflect.deleteProperty(o, "x") }])));

const original = { date: new Date(0), map: new Map([["k", 1]]), set: new Set([1]), nested: { arr: [1, { deep: true }] }, undef: undefined, nan: NaN, inf: Infinity, re: /ab+c/gi, big: 1n };
original.self = original;   // a cycle
const shallow = { ...original };
console.log("spread is shallow: nested shared?", shallow.nested === original.nested);
const cloned = structuredClone(original);
console.log("structuredClone: Date kept:", cloned.date instanceof Date, "| Map kept:", cloned.map.get("k"), "| cycle kept:", cloned.self === cloned, "| deep copy:", cloned.nested !== original.nested, "| RegExp:", cloned.re, "| BigInt:", cloned.big, "| NaN:", cloned.nan);
console.log("JSON round trip (without the cycle):", JSON.stringify((({ self, big, ...rest }) => rest)(original)));
console.log("structuredClone of a function:", attempt(() => structuredClone({ f() {} })), "| of a class instance loses the prototype:", Object.getPrototypeOf(structuredClone(new (class Point { constructor() { this.x = 1; } })())) === Object.prototype, "| of a symbol:", attempt(() => structuredClone(Symbol("s"))));

// ---------------------------------------------------------------------
// §18 Names and identity: labels, shadowing, global name collisions
// ---------------------------------------------------------------------
console.log("=== §18 shadowing and globals ===");
const name = "module-level";
{ const name = "block-level"; console.log("shadowed inside the block:", name); }
console.log("outside again:", name);
console.log("in Node there is no global `name` property:", typeof globalThis.name, "(in a browser, top-level `var name = 1` in a classic script writes window.name, which coerces to the string '1')");
console.log("window properties that do NOT exist in Node:", ["status", "length", "top", "self", "event", "name"].filter((n) => !(n in globalThis)).join(", "), "→ a script-level var with one of these names misbehaves only in browsers");
}

console.log("=== done ===");
