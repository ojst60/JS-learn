"use strict";
// =====================================================================
// 05. OPERATORS AND COERCION — runnable examples
// Run:  node 05-operators-and-coercion/index.js
// =====================================================================


// ---------------------------------------------------------------------
// §3 Assignment is an expression
// ---------------------------------------------------------------------
console.log("=== §3 assignment ===");

let a, b, c;
a = b = c = 7;                  // right to left
console.log(a, b, c);           // 7 7 7

let x = 10;
x += 5; x -= 3; x *= 2; x /= 4; x %= 5; x **= 2;
console.log(x);                 // 1   ((10+5-3)*2/4 = 6, 6%5 = 1, 1**2 = 1)

// The classic bug: assignment in a condition
let flag = false;
if ((flag = true)) {            // assigns true, then tests true. Always runs.
  console.log("this always runs, flag is now", flag);
}


// ---------------------------------------------------------------------
// §4 Comparison
// ---------------------------------------------------------------------
console.log("=== §4 comparison ===");

console.log(5 === 5, 5 === "5", null === undefined, NaN === NaN, 0 === -0);  // true false false false true
console.log({} === {}, [] === []);                                              // false false

// Loose equality: conversion first
console.log(5 == "5", 0 == "", 0 == "0", "" == "0");          // true true true false
console.log(false == "0", false == "", false == [], false == null);  // true true true false
console.log(null == 0, null == undefined);                     // false true
console.log([] == "", [1] == 1, [1, 2] == "1,2");              // true true true
console.log(NaN == NaN);                                       // false

console.log(Object.is(NaN, NaN), Object.is(0, -0));            // true false
console.log([NaN].includes(NaN), [NaN].indexOf(NaN));          // true -1

// Relational
console.log(5 < 10, "5" < "10", "5" < 10);                     // true false true
console.log(null < 1, undefined < 1, NaN < 1, NaN >= 1);       // true false false false
console.log(null >= 0, null == 0);                             // true false


// ---------------------------------------------------------------------
// §5 Logical operators return operands
// ---------------------------------------------------------------------
console.log("=== §5 logical ===");

console.log(!true, !0, !"hello", !!"hello");          // false true false true

console.log(true && "yes", false && "yes", 0 && "yes", "a" && "b", "a" && 0);  // yes false 0 b 0
console.log(true || "no", false || "default", 0 || "default", "value" || "default", null || undefined);
// true default default value undefined

// Short-circuit: right side never runs
function expensive() {
  console.log("  expensive() ran");
  return true;
}
console.log("false && expensive():");
console.log(false && expensive());     // false  (expensive never printed)
console.log("true || expensive():");
console.log(true || expensive());      // true   (expensive never printed)

// || default vs ?? default
const zero = 0;
const empty = "";
console.log(zero || 10, zero ?? 10);         // 10 0
console.log(empty || "x", empty ?? "x");     // x ""
console.log(null ?? "d", undefined ?? 5, false ?? true);  // d 5 false

// Optional chaining
const user = { profile: { address: { city: "Lagos" } }, tags: ["a"] };
const nobody = null;
console.log(user?.profile?.address?.city);       // Lagos
console.log(user?.profile?.phone?.number);       // undefined
console.log(nobody?.profile);                    // undefined
console.log(user.getName?.());                   // undefined (no call, no error)
console.log(user.tags?.[0], nobody?.[0]);        // a undefined
console.log(user?.profile?.phone?.number ?? "N/A");   // N/A
try {
  nobody.profile;
} catch (err) {
  console.log("without ?. :", err.message);
}

// Logical assignment
const settings = { theme: undefined, retries: 0, verbose: true };
settings.theme ??= "light";       // nullish → assign
settings.retries ||= 3;           // 0 is falsy → assign (probably not what you want!)
settings.verbose &&= false;       // truthy → assign
console.log(settings);            // { theme: 'light', retries: 3, verbose: false }

const cache = {};
function compute(key) {
  console.log("  computing", key);
  return key.length;
}
cache.hello ??= compute("hello");  // computes
cache.hello ??= compute("hello");  // does not compute again
console.log(cache);                // { hello: 5 }


// ---------------------------------------------------------------------
// §6 Ternary
// ---------------------------------------------------------------------
console.log("=== §6 ternary ===");

const age = 20;
console.log(age >= 18 ? "adult" : "minor");    // adult
const n = 55;
const size =
  n < 10 ? "small" :
  n < 100 ? "medium" :
  "large";
console.log(size);                              // medium


// ---------------------------------------------------------------------
// §7 Other operators
// ---------------------------------------------------------------------
console.log("=== §7 other ===");

console.log([] instanceof Array, [] instanceof Object, "s" instanceof String);  // true true false
console.log("name" in { name: "Ada" }, "toString" in {}, 0 in [10], 5 in [10]);  // true true true false
const o = { p: 1, q: 2 };
delete o.p;
console.log(o);                                  // { q: 2 }
console.log(void 0);                             // undefined
console.log((1, 2, 3));                          // 3

console.log(5 & 3, 5 | 3, 5 ^ 3, ~5, 1 << 3, 8 >> 1);   // 1 7 6 -6 8 4


// ---------------------------------------------------------------------
// §8 Precedence
// ---------------------------------------------------------------------
console.log("=== §8 precedence ===");

console.log(2 + 3 * 4, (2 + 3) * 4);            // 14 20
console.log(2 ** 3 ** 2, (2 ** 3) ** 2);        // 512 64
console.log(10 - 5 - 2);                        // 3
console.log(!true === false);                   // true   ((!true) === false)
console.log(true || false && false);            // true   (true || (false && false))
console.log((true || false) && false);          // false
console.log(typeof 5 + "x");                    // numberx  ((typeof 5) + "x")
console.log(typeof (5 + "x"));                  // string


// ---------------------------------------------------------------------
// §9 Coercion tables
// ---------------------------------------------------------------------
console.log("=== §9 coercion ===");

const samples = [0, 1, "", "0", "1", " ", null, undefined, NaN, [], [0], [1, 2], {}, true, false];
console.table(
  samples.map(v => ({
    value: Array.isArray(v) ? `[${v}]` : typeof v === "object" && v !== null ? "{}" : String(v),
    type: typeof v,
    Boolean: Boolean(v),
    Number: Number(v),
    String: String(v),
  }))
);

// The + algorithm
console.log(1 + 2, "1" + 2, 1 + "2");              // 3 12 12
console.log(1 + 2 + "3", "1" + 2 + 3);             // 33 123
console.log(1 + true, 1 + null, 1 + undefined);    // 2 1 NaN
console.log("a" + null, [1] + 1, 1 + {});          // anull 11 1[object Object]

// Other arithmetic: always numeric
console.log("10" - 5, "10" * "2", "10" / "abc");   // 5 20 NaN
console.log(true + true, null * 5, undefined * 5); // 2 0 NaN

// ToPrimitive on objects
console.log([] + [], [] + {}, [1] + [2], [1, 2] + 1);   // "" [object Object] 12 1,21
console.log(({}) + []);                                 // [object Object]
console.log([] == false, [0] == false, [] == ![]);      // true true true

// Custom valueOf / toString
const money = {
  amount: 42,
  valueOf() { return this.amount; },
  toString() { return `$${this.amount}`; },
};
console.log(money + 1);          // 43           (hint default → valueOf)
console.log(`${money}`);         // $42          (hint string → toString)
console.log(money * 2);          // 84           (hint number → valueOf)
console.log(String(money));      // $42
console.log(money > 40);         // true


// ---------------------------------------------------------------------
// §10 The famous weird ones
// ---------------------------------------------------------------------
console.log("=== §10 weird ===");

console.log("b" + "a" + +"a" + "a");      // baNaNa
console.log([1, 2] + [3, 4]);             // 1,23,4
console.log(Math.max() > Math.min());     // false
console.log((!+[] + [] + ![]).length);    // 9   ("truefalse")
console.log(parseInt(0.0000005));         // 5   ("5e-7")
console.log([10, 9, 1].sort());           // [ 1, 10, 9 ]


// =====================================================================
// DEEP DIVE (expert level). README §14–§22. Block-scoped: names here cannot collide with the code above.
// =====================================================================
{
const attempt = (fn) => { try { return fn(); } catch (e) { return `${e.constructor.name}: ${e.message}`; } };
const sloppy = (body) => attempt(() => new Function(body)());

// ---------------------------------------------------------------------
// §14 Watching the abstract operations: which hook runs, with which hint
// ---------------------------------------------------------------------
console.log("=== §14 ToPrimitive, traced ===");
const log = [];
const spy = (name) => ({
  valueOf() { log.push(`${name}.valueOf`); return 42; },
  toString() { log.push(`${name}.toString`); return "str"; },
});
const hinted = (name) => ({ [Symbol.toPrimitive](hint) { log.push(`${name}[toPrimitive](${hint})`); return hint === "number" ? 42 : "str"; } });
const trace = (label, fn) => { log.length = 0; let result; try { result = fn(); } catch (e) { result = `${e.constructor.name}: ${e.message}`; } return { expression: label, result: typeof result === "string" ? JSON.stringify(result) : String(result), calls: log.join(" → ") }; };
const o = spy("o"), h = hinted("h");
const store = {};
console.table([
  trace("+o", () => +o),
  trace("o + ''", () => o + ""),
  trace("`${o}`", () => `${o}`),
  trace("String(o)", () => String(o)),
  trace("o == 42", () => o == 42),
  trace("o < 50", () => o < 50),
  trace("store[o] = 1 (property key)", () => { store[o] = 1; return Object.keys(store)[0]; }),
  trace("+h", () => +h),
  trace("h + ''", () => h + ""),
  trace("`${h}`", () => `${h}`),
  trace("h == 'str'", () => h == "str"),
  trace("[o, h].join()", () => [o, h].join()),
]);
const d = new Date(0);
console.log("Date's default hint is 'string': d + 1 =", JSON.stringify(d + 1).slice(0, 30) + "…", "| d - 1 =", d - 1, "| d == d.toString():", d == d.toString());
const objectOnly = { valueOf() { return {}; }, toString() { return {}; } };
console.log("both hooks return objects:", attempt(() => objectOnly + ""), "| null-prototype object:", attempt(() => `${Object.create(null)}`));
const vOnlyObj = { valueOf() { return {}; }, toString() { return "fallback"; } };
console.log("valueOf returning an object falls through to toString: +vOnlyObj =", +vOnlyObj, "| vOnlyObj + '' =", vOnlyObj + "");
console.log("Symbols refuse implicit string conversion:", attempt(() => `${Symbol("s")}`), "| but String(Symbol('s')) =", String(Symbol("s")), "| and as a key:", Object.getOwnPropertySymbols({ [Symbol("k")]: 1 }).length);

// ---------------------------------------------------------------------
// §15 The complete == table
// ---------------------------------------------------------------------
console.log("=== §15 the == table ===");
const vals = [["true", true], ["false", false], ["1", 1], ["0", 0], ["-1", -1], ['"true"', "true"], ['"false"', "false"], ['"1"', "1"], ['"0"', "0"], ['"-1"', "-1"], ['""', ""], ["null", null], ["undefined", undefined], ["Infinity", Infinity], ["-Infinity", -Infinity], ["[]", []], ["{}", {}], ["[[]]", [[]]], ["[0]", [0]], ["[1]", [1]], ["NaN", NaN]];
const width = 10;
console.log(" ".repeat(width) + vals.map(([n]) => n.slice(0, 4).padStart(5)).join(""));
for (const [na, a] of vals) console.log(na.padEnd(width) + vals.map(([, b]) => (a == b ? "  ✓  " : "  ·  ")).join(""));
const trueCount = vals.reduce((n, [, a]) => n + vals.filter(([, b]) => a == b).length, 0);
const strictCount = vals.reduce((n, [, a]) => n + vals.filter(([, b]) => a === b).length, 0);
console.log(`true cells: == ${trueCount}, === ${strictCount} (the === table is just the diagonal, minus NaN, minus the separate [] and {} objects)`);
console.log("BigInt and ==: 1n == 1:", 1n == 1, "| 1n == '1':", 1n == "1", "| 1n == '1.0':", 1n == "1.0", "| 1n == 'x':", 1n == "x", "| 2n ** 64n == 2 ** 64:", 2n ** 64n == 2 ** 64);

// ---------------------------------------------------------------------
// §16 Relational comparison: conversion order and the <= trick
// ---------------------------------------------------------------------
console.log("=== §16 relational comparison ===");
const L = spy("left"), R = spy("right");
console.log("left < right converts:", trace("", () => L < R).calls, "| left > right converts:", trace("", () => L > R).calls, "(still left first, although the spec evaluates it as right < left)");
console.log("null > 0:", null > 0, "| null == 0:", null == 0, "| null >= 0:", null >= 0, "(>= is defined as NOT <, so it is true)");
console.log("undefined >= 0:", undefined >= 0, "| NaN <= NaN:", NaN <= NaN, "| [2] > 1:", [2] > 1, "| [1, 2] > 1:", [1, 2] > 1, "| 'b' > 'a':", "b" > "a", "| '2' > '10':", "2" > "10", "| '2' > 10:", "2" > 10);
console.log("BigInt vs string: 1n < '2':", 1n < "2", "| 10n > '9':", 10n > "9", "| 1n < 'x':", 1n < "x", "| 1n >= 'x':", 1n >= "x");

// ---------------------------------------------------------------------
// §17 Evaluation order
// ---------------------------------------------------------------------
console.log("=== §17 evaluation order ===");
const order = [];
const step = (label, value) => { order.push(label); return value; };
const target = {};
step("object", target)[step("key", "k")] = step("value", 1);
console.log("obj[key] = value evaluates:", order.join(" → "));
order.length = 0;
step("callee", (a, b) => a + b)(step("arg1", 1), step("arg2", 2));
console.log("f(a, b) evaluates:", order.join(" → "));
order.length = 0;
const r = step("a", 1) + step("b", 2) * step("c", 3);
console.log("a + b * c evaluates", order.join(" → "), "even though * binds tighter (result", r + ")");
let x = 1;
x += (x = 10, 5);
console.log("let x = 1; x += (x = 10, 5) →", x, "(the old x was read before the right side ran)");
let i = 0;
const arr = [];
arr[i++] = i;
console.log("arr[i++] = i →", arr, "(the index was computed before the value)");
let a = { n: 1 };
const b = a;
a.x = a = { n: 2 };
console.log("a.x = a = { n: 2 }: a.x →", a.x, "| b.x →", b.x, "(the target a.x was resolved against the OLD a)");

// ---------------------------------------------------------------------
// §18 Short-circuiting: ?., ??, logical assignment
// ---------------------------------------------------------------------
console.log("=== §18 short-circuiting ===");
const nothing = null;
let sideEffects = 0;
const bump = () => (sideEffects++, "x");
console.log("?. short-circuits the WHOLE chain: nothing?.a.b.c →", nothing?.a.b.c, "| args are not evaluated: nothing?.f(bump()) →", nothing?.f(bump()), "side effects:", sideEffects);
const objM = { name: "obj", method() { return this === objM; } };
console.log("obj.method?.() keeps this:", objM.method?.(), "| obj.missing?.() →", objM.missing?.(), "| obj.name?.() →", attempt(() => objM.name?.()));
console.log("?. on the left of =:", sloppy("const o = {}; o?.a = 1"), "| new a?.():", sloppy("new a?.()"), "| delete o?.a:", sloppy("const o = { a: 1 }; return delete o?.a"));
console.log("mixing ?? with || without parentheses:", sloppy("return null ?? 0 || 1"), "| with parentheses:", sloppy("return (null ?? 0) || 1"));
const counted = { _v: "set", sets: 0, get v() { return this._v; }, set v(val) { this.sets++; this._v = val; } };
counted.v ||= "fallback";
console.log("obj.v ||= x when v is truthy calls the setter", counted.sets, "times");
counted.v = counted.v || "fallback";
console.log("obj.v = obj.v || x calls it", counted.sets, "time (always writes)");
const frozen = Object.freeze({ v: "keep" });
console.log("so ||= on a frozen object with a truthy value does not throw:", attempt(() => { "use strict"; frozen.v ||= "x"; return "ok"; }), "| plain assignment does:", attempt(() => { "use strict"; frozen.v = frozen.v || "x"; }));
console.log("0 || 'd' →", 0 || "d", "| 0 ?? 'd' →", 0 ?? "d", "| '' || 'd' →", JSON.stringify("" || "d"), "| '' ?? 'd' →", JSON.stringify("" ?? "d"), "| NaN ?? 'd' →", NaN ?? "d");

// ---------------------------------------------------------------------
// §19 Precedence corner cases (each parsed for real)
// ---------------------------------------------------------------------
console.log("=== §19 precedence corners ===");
class Outer { static Inner = class { constructor() { this.kind = "Inner"; } }; constructor() { this.kind = "Outer"; } method() { return "method of a new Outer"; } }
globalThis.__Outer = Outer;
console.log("new Outer.Inner() →", new Outer.Inner().kind, "| new Outer().method() →", new Outer().method());
const factory = () => Outer;
console.log("new factory() news the arrow itself:", attempt(() => new factory()), "| new (factory())() news what it returns:", new (factory())().kind);
delete globalThis.__Outer;
const AsyncFunction = (async () => {}).constructor;
console.log("-x ** 2:", sloppy("const x = 2; return -x ** 2"), "| await x ** 2:", attempt(() => { new AsyncFunction("const x = 2; return await x ** 2"); return "parses"; }), "| (await x) ** 2:", attempt(() => { new AsyncFunction("const x = 2; return (await x) ** 2"); return "parses"; }));
console.log("typeof a + 'b' →", sloppy("const a = 1; return typeof a + 'b'"), "| !'k' in {} →", sloppy("return !'k' in {}"), "| !('k' in {}) →", sloppy("return !('k' in {})"));
console.log("() => {} returns", sloppy("return (() => {})()"), "| () => ({}) returns", JSON.stringify(sloppy("return (() => ({}))()")), "| () => { a: 1 } returns", sloppy("return (() => { a: 1 })()"), "(a block with a label)");
console.log("a = b ? c : d = e parses as:", sloppy("let a, b = 0, c = 1, d, e = 2; a = b ? c : d = e; return JSON.stringify({ a, d })"));
console.log("for-init with 'in' needs parentheses:", sloppy("for (let k = 'a' in {}; false;); return 'ok'"), "| with them:", sloppy("for (let k = ('a' in {}); false;); return 'ok'"));

// ---------------------------------------------------------------------
// §20 The less common operators
// ---------------------------------------------------------------------
console.log("=== §20 other operators ===");
class Even { static [Symbol.hasInstance](n) { return Number.isInteger(n) && n % 2 === 0; } }
console.log("Symbol.hasInstance: 4 instanceof Even →", 4 instanceof Even, "| 3 instanceof Even →", 3 instanceof Even);
function Animal() {}
const BoundAnimal = Animal.bind(null);
console.log("instanceof a bound function delegates to its target:", new Animal() instanceof BoundAnimal, "| primitive instanceof Number:", 5 instanceof Number, "| instanceof a non-callable:", attempt(() => ({}) instanceof {}));
class Point { #x = 1; static isPoint(o) { return #x in o; } }
console.log("#x in obj (private brand check):", Point.isPoint(new Point()), Point.isPoint({ x: 1 }), "| 'length' in [] (own or inherited):", "length" in [], "| 'toString' in {}:", "toString" in {}, "| in on a primitive:", attempt(() => "length" in "abc"));
const holes = [1, 2, 3];
console.log("delete arr[1] →", delete holes[1], holes, "length still", holes.length, "| delete missing prop →", delete ({}).nope, "| delete a variable (sloppy):", sloppy("var v = 1; return delete v"), "| strict:", attempt(() => new Function("'use strict'; var v = 1; delete v")));
const objThis = { who() { return this === objThis ? "objThis" : String(this); } };
console.log("(0, obj.method)() drops this:", (0, objThis.who)(), "| (obj.method)() keeps it:", (objThis.who)(), "| (obj.method = obj.method)() drops it:", (objThis.who = objThis.who)());
console.log("void expression → undefined:", void "anything", "| void used to discard a promise deliberately: void Promise.resolve() →", void Promise.resolve());
const READ = 1 << 0, WRITE = 1 << 1, EXEC = 1 << 2;
let perms = READ | WRITE;
console.log("bit flags: perms =", perms.toString(2).padStart(3, "0"), "| can write:", (perms & WRITE) !== 0, "| can exec:", (perms & EXEC) !== 0);
perms &= ~WRITE; perms |= EXEC; perms ^= READ;
console.log("after &= ~WRITE, |= EXEC, ^= READ:", perms.toString(2).padStart(3, "0"), "| isPowerOfTwo(64):", (64 & 63) === 0, "| legacy ~indexOf idiom: ~[1,2].indexOf(3) →", ~[1, 2].indexOf(3));
}

console.log("=== done ===");
