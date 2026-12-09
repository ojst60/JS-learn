"use strict";
// =====================================================================
// 03. NUMBERS AND MATH — runnable examples
// Run:  node 03-numbers-and-math/index.js
// =====================================================================


// ---------------------------------------------------------------------
// §1 One number type, floating point
// ---------------------------------------------------------------------
console.log("=== §1 one number type ===");

console.log(5 === 5.0);                        // true
console.log(typeof 5, typeof 5.5);             // number number

console.log(Number.MAX_SAFE_INTEGER);          // 9007199254740991
console.log(Number.MAX_SAFE_INTEGER + 1);      // 9007199254740992
console.log(Number.MAX_SAFE_INTEGER + 2);      // 9007199254740992  <- wrong!
console.log(Number.isSafeInteger(2 ** 53));    // false

console.log(0.1 + 0.2);                        // 0.30000000000000004
console.log(0.1 + 0.2 === 0.3);                // false
console.log(0.3 - 0.1);                        // 0.19999999999999998
console.log(1.1 * 3);                          // 3.3000000000000003
console.log((0.1).toFixed(20));                // 0.10000000000000000555

// Comparing with tolerance:
console.log(Math.abs((0.1 + 0.2) - 0.3) < Number.EPSILON);   // true

console.log(Number.MAX_VALUE);                 // 1.7976931348623157e+308
console.log(Number.MIN_VALUE);                 // 5e-324
console.log(Number.MAX_VALUE * 2);             // Infinity


// ---------------------------------------------------------------------
// §2 Literals
// ---------------------------------------------------------------------
console.log("=== §2 literals ===");

console.log(1e3, 1.5e-4);                      // 1000 0.00015
console.log(1_000_000);                        // 1000000
console.log(0xff, 0o17, 0b1010);               // 255 15 10
console.log((5).toFixed(2));                   // "5.00" (parentheses needed: 5.toFixed is a SyntaxError)
console.log(5..toFixed(2));                    // "5.00" (legal, ugly)


// ---------------------------------------------------------------------
// §3 Special values
// ---------------------------------------------------------------------
console.log("=== §3 special values ===");

console.log(1 / 0, -1 / 0);                    // Infinity -Infinity
console.log(Infinity - Infinity);              // NaN
console.log(Infinity > 1e308);                 // true

console.log("abc" * 2);                        // NaN
console.log(0 / 0);                            // NaN
console.log(Math.sqrt(-1));                    // NaN
console.log(undefined + 1);                    // NaN

console.log(typeof NaN);                       // number
console.log(NaN === NaN);                      // false
console.log(NaN + 5);                          // NaN  (contagious)

console.log(Number.isNaN(NaN));                // true
console.log(Number.isNaN("abc"));              // false (it's a string, not NaN)
console.log(isNaN("abc"));                     // true  (legacy: coerces first, misleading)
console.log(Object.is(NaN, NaN));              // true

console.log(0 === -0);                         // true
console.log(Object.is(0, -0));                 // false
console.log(1 / -0);                           // -Infinity
console.log(0 * -1);                           // -0


// ---------------------------------------------------------------------
// §4 Converting to numbers
// ---------------------------------------------------------------------
console.log("=== §4 conversion ===");

console.log(Number("42"), Number("3.14"), Number("  42  "));  // 42 3.14 42
console.log(Number("42px"), Number(""), Number("0x1F"));      // NaN 0 31
console.log(Number(true), Number(null), Number(undefined));   // 1 0 NaN
console.log(Number([]), Number([5]), Number([1, 2]), Number({})); // 0 5 NaN NaN

console.log(+"42", +"", +"abc");               // 42 0 NaN

console.log(parseInt("42px", 10));             // 42
console.log(parseInt("3.99", 10));             // 3
console.log(parseInt("abc", 10));              // NaN
console.log(parseInt("0x1F"));                 // 31
console.log(parseInt("1e3", 10));              // 1
console.log(parseInt("101", 2));               // 5
console.log(parseInt("ff", 16));               // 255

console.log(["1", "2", "3"].map(parseInt));    // [ 1, NaN, NaN ]  <- the classic trap
console.log(["1", "2", "3"].map(Number));      // [ 1, 2, 3 ]

console.log(parseFloat("3.14abc"));            // 3.14
console.log(parseFloat("3.14.15"));            // 3.14
console.log(parseFloat("1e3"));                // 1000

// To integer:
console.log(Math.trunc(4.7), Math.trunc(-4.7));   // 4 -4
console.log(Math.floor(4.7), Math.floor(-4.7));   // 4 -5
console.log(Math.ceil(4.2), Math.ceil(-4.2));     // 5 -4
console.log(Math.round(4.5), Math.round(-4.5));   // 5 -4
console.log(Math.round(4.49));                    // 4


// ---------------------------------------------------------------------
// §5 Arithmetic operators
// ---------------------------------------------------------------------
console.log("=== §5 arithmetic ===");

console.log(10 / 3);                           // 3.3333333333333335
console.log(10 % 3, -7 % 3, 7 % -3, 5.5 % 2);  // 1 -1 1 1.5
console.log(2 ** 10, 2 ** 3 ** 2);             // 1024 512 (right-assoc: 2 ** 9)
console.log((-2) ** 2);                        // 4

function mod(a, n) {
  return ((a % n) + n) % n;
}
console.log(mod(-7, 3));                       // 2

let i = 5;
let post = i++;                                // post = 5, i = 6
let pre = ++i;                                 // pre = 7, i = 7
console.log(post, pre, i);                     // 5 7 7

let x = 10;
x += 5; x -= 3; x *= 2; x /= 4; x %= 4; x **= 3;
console.log(x);                                // 8   ((10+5-3)*2/4 = 6, 6%4 = 2, 2**3 = 8)


// ---------------------------------------------------------------------
// §6 Math
// ---------------------------------------------------------------------
console.log("=== §6 Math ===");

console.log(Math.PI, Math.E);
console.log(Math.abs(-5), Math.sign(-5), Math.sign(0));       // 5 -1 0
console.log(Math.sqrt(16), Math.cbrt(27), Math.hypot(3, 4));  // 4 3 5
console.log(Math.log10(1000), Math.log2(8));                  // 3 3

console.log(Math.max(3, 7, 2), Math.min(3, 7, 2));            // 7 2
console.log(Math.max(), Math.min());                          // -Infinity Infinity
const nums = [3, 7, 2];
console.log(Math.max(nums));                                  // NaN  <- wrong
console.log(Math.max(...nums));                               // 7    <- spread

console.log(Math.sin(Math.PI / 2));                           // 1

// Random
console.log(Math.random());                                   // some decimal in [0, 1)
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
console.log(randomInt(1, 6), randomInt(1, 6), randomInt(1, 6));

// Proving the Math.round bias: count results over many rolls
const counts = { round: {}, floor: {} };
for (let k = 0; k < 60000; k++) {
  const r1 = Math.round(Math.random() * 6);
  const r2 = Math.floor(Math.random() * 6) + 1;
  counts.round[r1] = (counts.round[r1] || 0) + 1;
  counts.floor[r2] = (counts.floor[r2] || 0) + 1;
}
console.log("round (biased, 0 and 6 get half):", counts.round);
console.log("floor (fair):", counts.floor);


// ---------------------------------------------------------------------
// §7 Rounding to decimals
// ---------------------------------------------------------------------
console.log("=== §7 rounding ===");

console.log((3.14159).toFixed(2));             // "3.14"
console.log(typeof (3.14159).toFixed(2));      // string
console.log((2).toFixed(2));                   // "2.00"
console.log((1.005).toFixed(2));               // "1.00"  <- floating point
console.log(Math.round(3.14159 * 100) / 100);  // 3.14
console.log(Math.round(1.005 * 100) / 100);    // 1       <- same problem
console.log(1.005 * 100);                      // 100.49999999999999

function roundTo(value, decimals) {
  return Number(Math.round(value + "e" + decimals) + "e-" + decimals);
}
console.log(roundTo(1.005, 2));                // 1.01
console.log(roundTo(3.14159, 3));              // 3.142

console.log((123.456).toPrecision(4));         // "123.5"
console.log((123456).toPrecision(2));          // "1.2e+5"


// ---------------------------------------------------------------------
// §8 BigInt
// ---------------------------------------------------------------------
console.log("=== §8 BigInt ===");

const big = 9007199254740993n;
console.log(typeof big);                       // bigint
console.log(big + 1n);                         // 9007199254740994n
console.log(2n ** 100n);                       // 1267650600228229401496703205376n
console.log(10n / 3n, 10n % 3n);               // 3n 1n
console.log(BigInt("12345678901234567890"));
try {
  console.log(1n + 1);
} catch (err) {
  console.log("Mixing error:", err.message);   // Cannot mix BigInt and other types
}
console.log(1n + BigInt(1));                   // 2n
console.log(1n == 1, 1n === 1, 2n > 1);        // true false true


// ---------------------------------------------------------------------
// §9 Checking numbers
// ---------------------------------------------------------------------
console.log("=== §9 checks ===");

console.log(Number.isInteger(5), Number.isInteger(5.0), Number.isInteger(5.5), Number.isInteger("5"));
// true true false false
console.log(Number.isFinite(5), Number.isFinite(Infinity), Number.isFinite(NaN), Number.isFinite("5"));
// true false false false


// ---------------------------------------------------------------------
// §10 Formatting
// ---------------------------------------------------------------------
console.log("=== §10 formatting ===");

console.log((255).toString(16), (255).toString(2));                  // ff 11111111
console.log((1234567.891).toLocaleString("en-US"));                  // 1,234,567.891
console.log((1234567.891).toLocaleString("de-DE"));                  // 1.234.567,891
console.log((1234.5).toLocaleString("en-US", { style: "currency", currency: "USD" }));  // $1,234.50
console.log((0.256).toLocaleString("en-US", { style: "percent", maximumFractionDigits: 1 })); // 25.6%
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
console.log(usd.format(99.9));                                       // $99.90


// ---------------------------------------------------------------------
// §11 Patterns
// ---------------------------------------------------------------------
console.log("=== §11 patterns ===");

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
console.log(clamp(15, 0, 10), clamp(-5, 0, 10), clamp(5, 0, 10));   // 10 0 5

function sumDigits(n) {
  let sum = 0;
  n = Math.abs(n);
  while (n > 0) {
    sum += n % 10;
    n = Math.floor(n / 10);
  }
  return sum;
}
console.log(sumDigits(1234));                  // 10

function toHMS(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${h}h ${m}m ${s}s`;
}
console.log(toHMS(3725));                      // 1h 2m 5s

const avg = ns => ns.reduce((a, b) => a + b, 0) / ns.length;
console.log(avg([1, 2, 3, 4]));                // 2.5


// =====================================================================
// DEEP DIVE (expert level). README §15–§24. Block-scoped so names cannot collide with the code above.
// =====================================================================
{
const attempt = (fn) => { try { return fn(); } catch (e) { return `${e.constructor.name}: ${e.message}`; } };

// ---------------------------------------------------------------------
// §15 IEEE 754 binary64, bit by bit
// ---------------------------------------------------------------------
console.log("=== §15 IEEE 754 bits ===");
const view = new DataView(new ArrayBuffer(8));
function bits(x) {
  view.setFloat64(0, x);
  const hi = view.getUint32(0), lo = view.getUint32(4);
  const all = hi.toString(2).padStart(32, "0") + lo.toString(2).padStart(32, "0");
  const sign = all[0], expBits = all.slice(1, 12), mant = all.slice(12);
  const e = parseInt(expBits, 2);
  const kind = e === 0 ? (/1/.test(mant) ? "subnormal" : "zero") : e === 2047 ? (/1/.test(mant) ? "NaN" : "infinity") : "normal";
  return { sign, exponent: `${expBits} (${e}${kind === "normal" ? `, unbiased ${e - 1023}` : ""})`, mantissa: mant.slice(0, 20) + "…", kind };
}
const showBits = { "1": 1, "2": 2, "0.5": 0.5, "0.1": 0.1, "-0": -0, "Infinity": Infinity, "NaN": NaN, "2**53": 2 ** 53, "Number.MIN_VALUE": Number.MIN_VALUE, "Number.MAX_VALUE": Number.MAX_VALUE };
console.table(Object.fromEntries(Object.entries(showBits).map(([k, v]) => [k, bits(v)])));

console.log("exact value stored for 0.1:", (0.1).toFixed(55));
console.log("exact value stored for 0.2:", (0.2).toFixed(55));
console.log("exact value stored for 0.3:", (0.3).toFixed(55));
console.log("exact value of 0.1 + 0.2: ", (0.1 + 0.2).toFixed(55));

function nextUp(x) {                     // the next representable double above x (x > 0)
  view.setFloat64(0, x);
  view.setBigUint64(0, view.getBigUint64(0) + 1n);
  return view.getFloat64(0);
}
const ulp = (x) => nextUp(x) - x;        // unit in the last place: the gap to the next double
console.log("gap above 1 (Number.EPSILON):", ulp(1), "=== EPSILON:", ulp(1) === Number.EPSILON);
console.log("gap above 1e6:", ulp(1e6), "| above 2**52:", ulp(2 ** 52), "| above 2**53:", ulp(2 ** 53), "| above 1e300:", ulp(1e300));
console.log("so 2**53 + 1 === 2**53:", 2 ** 53 + 1 === 2 ** 53, "| and the MAX_SAFE_INTEGER boundary:", Number.MAX_SAFE_INTEGER === 2 ** 53 - 1);
console.log("subnormals: MIN_VALUE =", Number.MIN_VALUE, "= 2**-1074:", Number.MIN_VALUE === 2 ** -1074, "| smallest NORMAL = 2**-1022 =", 2 ** -1022);
console.log("tolerance must be relative: |(1e16 + 2) - 1e16 - 2| =", Math.abs((1e16 + 2) - 1e16 - 2), "but EPSILON test on (0.1*3) vs 0.3:", Math.abs(0.1 * 3 - 0.3) < Number.EPSILON);
const nearlyEqual = (a, b, rel = 1e-9, abs = 1e-12) => Math.abs(a - b) <= Math.max(rel * Math.max(Math.abs(a), Math.abs(b)), abs);
console.log("relative comparison: nearlyEqual(0.1 + 0.2, 0.3):", nearlyEqual(0.1 + 0.2, 0.3), "| nearlyEqual(1e20 + 1e5, 1e20):", nearlyEqual(1e20 + 1e5, 1e20), "| nearlyEqual(1, 1.0001):", nearlyEqual(1, 1.0001));

// NaN has many bit patterns, but JS exposes a single NaN value
const f64 = new Float64Array(1), u8 = new Uint8Array(f64.buffer);
f64[0] = NaN;
const canonical = [...u8].reverse().map((b) => b.toString(16).padStart(2, "0")).join("");
console.log("bits of NaN in this engine (hex, big-endian):", canonical);

// ---------------------------------------------------------------------
// §16 Number → string: shortest round-trip and the exponent thresholds
// ---------------------------------------------------------------------
console.log("=== §16 number to string ===");
console.log("shortest round-trip: String(0.1) =", String(0.1), "| String(0.1 + 0.2) =", String(0.1 + 0.2), "| round-trips:", Number(String(0.1 + 0.2)) === 0.1 + 0.2);
for (const n of [1e20, 1e21, 123456789012345680000, 0.000001, 0.0000001, 1.5e-7, -1e21]) console.log(`  String(${n.toExponential()}) → ${String(n)}`);
console.log("toFixed above 1e21 falls back to String():", (1e21).toFixed(2), "| toFixed(100) allowed:", (0.5).toFixed(100).length, "chars | toFixed(101):", attempt(() => (0.5).toFixed(101)));
console.log("toString(2) of 0.1:", (0.1).toString(2));
console.log("toString(36) of 123456789:", (123456789).toString(36), "| toString(16) of -255.5:", (-255.5).toString(16), "| toString(37):", attempt(() => (1).toString(37)));
console.log("toExponential(3) of 123456:", (123456).toExponential(3), "| toPrecision(3) of 0.000123456:", (0.000123456).toPrecision(3), "| toPrecision(2) of 123456:", (123456).toPrecision(2));

// ---------------------------------------------------------------------
// §17 String → number: the exact grammars
// ---------------------------------------------------------------------
console.log("=== §17 parsing ===");
const inputs = ["42", " \n42\t ", "", "   ", "0x10", "0b101", "0o17", "-0x10", "1_000", "1e3", ".5", "5.", "Infinity", "infinity", "-Infinity", "12px", "1.2.3", "0.0000005", "00042", "+42", "٤٢"];
console.table(inputs.map((s) => ({ input: JSON.stringify(s), "Number(s)": Number(s), "parseInt(s, 10)": parseInt(s, 10), "parseInt(s)": parseInt(s), "parseFloat(s)": parseFloat(s) })));
console.log("parseInt converts its argument to a STRING first: parseInt(0.0000005) =", parseInt(0.0000005), "because String(0.0000005) =", String(0.0000005));
console.log("parseInt(null, 36) =", parseInt(null, 36), "(the string 'null' read in base 36) | parseInt('ff', 16) =", parseInt("ff", 16), "| parseInt('z', 37) =", parseInt("z", 37));
console.log("['1', '2', '3'].map(parseInt) =", ["1", "2", "3"].map(parseInt), "(called as parseInt('2', 1), parseInt('3', 2))");
console.log("Number of objects: Number([]) =", Number([]), "| Number([5]) =", Number([5]), "| Number([1, 2]) =", Number([1, 2]), "| Number(new Date(0)) =", Number(new Date(0)), "| Number({ valueOf: () => 7 }) =", Number({ valueOf: () => 7 }));
console.log("Number(1n) =", Number(1n), "| Number(2n ** 64n) =", Number(2n ** 64n), "| +1n:", attempt(() => +1n), "| Number(Symbol()):", attempt(() => Number(Symbol())));

// ---------------------------------------------------------------------
// §18 Arithmetic semantics: order, cancellation, %, **, bitwise conversions
// ---------------------------------------------------------------------
console.log("=== §18 arithmetic ===");
console.log("addition is not associative: (0.1 + 0.2) + 0.3 =", (0.1 + 0.2) + 0.3, "| 0.1 + (0.2 + 0.3) =", 0.1 + (0.2 + 0.3));
console.log("catastrophic cancellation: (1e16 + 1) - 1e16 =", (1e16 + 1) - 1e16, "| (1 + 1e-16) - 1 =", (1 + 1e-16) - 1);
const values = Array.from({ length: 1e6 }, () => 0.1);
const naive = values.reduce((a, b) => a + b, 0);
function kahan(xs) { let sum = 0, c = 0; for (const x of xs) { const y = x - c; const t = sum + y; c = (t - sum) - y; sum = t; } return sum; }
console.log("sum of a million 0.1s: naive =", naive, "| Kahan =", kahan(values), "| exact would be 100000");
const big1 = [1e16, 1, -1e16];
function neumaier(xs) { let sum = 0, c = 0; for (const x of xs) { const t = sum + x; c += Math.abs(sum) >= Math.abs(x) ? (sum - t) + x : (x - t) + sum; sum = t; } return sum + c; }
console.log("[1e16, 1, -1e16] (true sum 1): left to right:", big1.reduce((a, b) => a + b, 0), "| sorted by magnitude:", [...big1].sort((a, b) => Math.abs(a) - Math.abs(b)).reduce((a, b) => a + b, 0), "| Kahan:", kahan(big1), "| Neumaier:", neumaier(big1), "| Math.sumPrecise available:", typeof Math.sumPrecise === "function");
console.log("% follows the dividend's sign and works on fractions:", -5 % 2, 5 % -2, 5.5 % 2, -0 % 5, "| x % 0 =", 5 % 0, "| Infinity % 2 =", Infinity % 2, "| 5 % Infinity =", 5 % Infinity);
console.log("** is right-associative: 2 ** 3 ** 2 =", 2 ** 3 ** 2, "| -2 ** 2 is a", attempt(() => new Function("return -2 ** 2")()).split(":")[0], "| (-2) ** 2 =", (-2) ** 2, "| (-8) ** (1/3) =", (-8) ** (1 / 3), "vs Math.cbrt(-8) =", Math.cbrt(-8));
console.log("0 ** 0 =", 0 ** 0, "| NaN ** 0 =", NaN ** 0, "| 1 ** Infinity =", 1 ** Infinity, "(Math.pow agrees:", Math.pow(1, Infinity) + ")");
console.log("bitwise ops convert to INT32: 2**31 | 0 =", 2 ** 31 | 0, "| 2**32 + 5 | 0 =", (2 ** 32 + 5) | 0, "| 3.9 | 0 =", 3.9 | 0, "| -3.9 | 0 =", -3.9 | 0, "| ~~1e10 =", ~~1e10, "vs Math.trunc(1e10) =", Math.trunc(1e10));
console.log(">>> 0 converts to UINT32: -1 >>> 0 =", -1 >>> 0, "| 1 << 31 =", 1 << 31, "| 1 << 32 =", 1 << 32, "(shift counts are taken mod 32)");
console.log("Math.imul(0x7fffffff, 2) =", Math.imul(0x7fffffff, 2), "vs 0x7fffffff * 2 =", 0x7fffffff * 2, "| Math.clz32(1) =", Math.clz32(1), "| Math.fround(0.1) =", Math.fround(0.1));
console.log("Math.hypot(1e200, 1e200) =", Math.hypot(1e200, 1e200), "vs Math.sqrt(1e200**2 * 2) =", Math.sqrt(1e200 ** 2 * 2));
console.log("near zero: Math.exp(1e-10) - 1 =", Math.exp(1e-10) - 1, "| Math.expm1(1e-10) =", Math.expm1(1e-10), "| Math.log(1 + 1e-17) =", Math.log(1 + 1e-17), "| Math.log1p(1e-17) =", Math.log1p(1e-17));

// ---------------------------------------------------------------------
// §19 Rounding modes, precisely
// ---------------------------------------------------------------------
console.log("=== §19 rounding ===");
const halves = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5];
console.table(halves.map((x) => ({ x, "Math.round": Math.round(x), "toFixed(0)": x.toFixed(0), trunc: Math.trunc(x), floor: Math.floor(x), ceil: Math.ceil(x), "Intl default (halfExpand)": new Intl.NumberFormat("en", { maximumFractionDigits: 0 }).format(x), "Intl halfEven": new Intl.NumberFormat("en", { maximumFractionDigits: 0, roundingMode: "halfEven" }).format(x) })));
console.log("toFixed rounds the EXACT binary value:");
for (const x of [1.005, 1.255, 8.335, 8.345, 0.125]) console.log(`  (${x}).toFixed(2) = ${x.toFixed(2)}   because ${x} is stored as ${x.toFixed(25)}`);
console.log("Intl rounds the DECIMAL string: 1.005 to 2 dp =", new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(1.005), "| roundingIncrement 5 (cash rounding to 0.05):", new Intl.NumberFormat("en", { minimumFractionDigits: 2, maximumFractionDigits: 2, roundingIncrement: 5 }).format(1.23));
const roundHalfEven = (x, dp = 0) => { const m = 10 ** dp, y = x * m, r = Math.round(y), diff = Math.abs(y % 1); return (diff === 0.5 ? (r % 2 === 0 ? r : r - 1) : r) / m; };
console.log("hand-written banker's rounding:", halves.map((x) => roundHalfEven(x)).join(" "));

// ---------------------------------------------------------------------
// §20 Randomness: quality, bias, seeding, shuffling
// ---------------------------------------------------------------------
console.log("=== §20 randomness ===");
const crypto = require("node:crypto");
console.log("crypto.randomInt(1, 7):", crypto.randomInt(1, 7), "| crypto.randomUUID():", crypto.randomUUID().replace(/[0-9a-f]/g, "x"), "| getRandomValues(Uint32Array(2)) length:", crypto.getRandomValues(new Uint32Array(2)).length);
// Modulo bias: 256 byte values mapped onto 0..99 with % favour 0..55
const counts = new Array(100).fill(0);
for (let b = 0; b < 256; b++) counts[b % 100]++;
console.log("byte % 100: values 0–55 can be produced", counts[0], "ways, values 56–99 only", counts[99], "ways → a", ((counts[0] / counts[99] - 1) * 100).toFixed(0) + "% bias");
function mulberry32(seed) { return function () { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r1 = mulberry32(42), r2 = mulberry32(42);
console.log("seeded PRNG is reproducible:", [r1(), r1(), r1()].map((x) => x.toFixed(6)).join(" "), "===", [r2(), r2(), r2()].map((x) => x.toFixed(6)).join(" "));
function shuffleFY(arr, rand) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const tally = (shuffle) => { const c = {}; const rand = mulberry32(7); for (let k = 0; k < 60000; k++) { const key = shuffle(["a", "b", "c"], rand).join(""); c[key] = (c[key] || 0) + 1; } return c; };
const sortShuffle = (arr, rand) => [...arr].sort(() => rand() - 0.5);
console.table({ "Fisher–Yates": tally(shuffleFY), "sort(() => random - 0.5)": tally(sortShuffle) });

// ---------------------------------------------------------------------
// §21 BigInt in depth, and big integers in JSON
// ---------------------------------------------------------------------
console.log("=== §21 BigInt ===");
console.log("division truncates toward zero: -7n / 2n =", -7n / 2n, "| -7n % 2n =", -7n % 2n, "| 7n / 0n:", attempt(() => 7n / 0n));
console.log("BigInt.asIntN(64, 2n ** 63n) =", BigInt.asIntN(64, 2n ** 63n), "| asUintN(64, -1n) =", BigInt.asUintN(64, -1n), "| asUintN(8, 257n) =", BigInt.asUintN(8, 257n));
console.log("BigInt64Array wraps:", new BigInt64Array([2n ** 63n])[0], "| 1n >>> 0n:", attempt(() => 1n >>> 0n), "| Math.max(1n):", attempt(() => Math.max(1n)));
console.log("comparisons mix fine: 2n > 1 =", 2n > 1, "| 1n == 1 =", 1n == 1, "| [3n, 1, 2n].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)) =", [3n, 1, 2n].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
console.log("BigInt(1e21) =", BigInt(1e21), "(the double's exact value) | BigInt('0x1f') =", BigInt("0x1f"), "| BigInt('1.5'):", attempt(() => BigInt("1.5")), "| BigInt(' 42 ') =", BigInt(" 42 "));
const bigJson = '{"id": 9007199254740993, "orderId": 1234567890123456789}';
console.log("JSON.parse loses big integers:", JSON.parse(bigJson));
const exact = JSON.parse(bigJson, (key, value, context) => (typeof value === "number" && context && !Number.isSafeInteger(value) ? BigInt(context.source) : value));
console.log("reviver with context.source (source text access) keeps them:", exact, "| context supported:", typeof exact.id === "bigint");
console.log("JSON.stringify(1n):", attempt(() => JSON.stringify({ id: 1n })), "| JSON.rawJSON available:", typeof JSON.rawJSON === "function");
if (typeof JSON.rawJSON === "function") console.log("stringify with rawJSON:", JSON.stringify({ id: 9007199254740993n }, (k, v) => (typeof v === "bigint" ? JSON.rawJSON(v.toString()) : v)));
let t0 = process.hrtime.bigint(); let accN = 0; for (let k = 0; k < 2e6; k++) accN += k; const tNum = process.hrtime.bigint() - t0;
t0 = process.hrtime.bigint(); let accB = 0n; for (let k = 0n; k < 2000000n; k++) accB += k; const tBig = process.hrtime.bigint() - t0;
console.log(`2 million additions: number ${(Number(tNum) / 1e6).toFixed(1)} ms, BigInt ${(Number(tBig) / 1e6).toFixed(1)} ms (BigInt is roughly ${Math.round(Number(tBig) / Number(tNum))}× slower here)`);

// ---------------------------------------------------------------------
// §22 Money: minor units, currency exponents, allocation
// ---------------------------------------------------------------------
console.log("=== §22 money ===");
for (const cur of ["USD", "JPY", "KWD", "BHD", "CLF"]) {
  const nf = new Intl.NumberFormat("en-US", { style: "currency", currency: cur });
  console.log(`  ${cur}: ${nf.resolvedOptions().maximumFractionDigits} decimal places → ${nf.format(1234.5678)}`);
}
function allocate(totalMinor, parts) {                  // largest-remainder: shares always add up to the total
  const base = Math.floor(totalMinor / parts);
  const shares = new Array(parts).fill(base);
  for (let k = 0; k < totalMinor - base * parts; k++) shares[k]++;
  return shares;
}
console.log("$100.00 split 3 ways in cents:", allocate(10000, 3), "sum:", allocate(10000, 3).reduce((a, b) => a + b));
console.log("naive 100 / 3 rounded to 2dp three times:", [1, 2, 3].map(() => Number((100 / 3).toFixed(2))).reduce((a, b) => a + b), "(a cent vanished)");
const salesTax = (net) => Math.round(net * 0.2);
console.log("sales tax on 1999¢:", salesTax(1999), "¢ | 20% of $19.99 as floats:", 19.99 * 0.2);

// ---------------------------------------------------------------------
// §23 Intl.NumberFormat beyond the basics
// ---------------------------------------------------------------------
console.log("=== §23 Intl.NumberFormat ===");
const demo = [
  ["en-GB compact short", new Intl.NumberFormat("en-GB", { notation: "compact" }), 1234567],
  ["en-GB compact long", new Intl.NumberFormat("en-GB", { notation: "compact", compactDisplay: "long" }), 1234567],
  ["engineering", new Intl.NumberFormat("en", { notation: "engineering" }), 123456],
  ["scientific", new Intl.NumberFormat("en", { notation: "scientific", maximumSignificantDigits: 3 }), 123456],
  ["unit km/h long", new Intl.NumberFormat("en-GB", { style: "unit", unit: "kilometer-per-hour", unitDisplay: "long" }), 50],
  ["unit kilobyte narrow", new Intl.NumberFormat("en", { style: "unit", unit: "kilobyte", unitDisplay: "narrow" }), 512],
  ["percent signDisplay always", new Intl.NumberFormat("en", { style: "percent", signDisplay: "always" }), 0.042],
  ["currency accounting", new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", currencySign: "accounting" }), -12.5],
  ["currency code / name", new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", currencyDisplay: "name" }), 3],
  ["en-IN grouping", new Intl.NumberFormat("en-IN"), 1234567.89],
  ["de-CH grouping", new Intl.NumberFormat("de-CH"), 1234567.89],
  ["fr-FR grouping", new Intl.NumberFormat("fr-FR"), 1234567.89],
  ["ar-EG digits", new Intl.NumberFormat("ar-EG"), 1234567.89],
  ["minimumIntegerDigits 3", new Intl.NumberFormat("en", { minimumIntegerDigits: 3 }), 7],
  ["useGrouping false", new Intl.NumberFormat("en", { useGrouping: false }), 1234567],
  ["maximumSignificantDigits 2", new Intl.NumberFormat("en", { maximumSignificantDigits: 2 }), 0.012345],
];
console.table(demo.map(([name, nf, v]) => ({ format: name, input: v, output: nf.format(v) })));
console.log("formatRange:", new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).formatRange(10, 25));
console.log("formatToParts:", new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).formatToParts(1234.5).map((p) => `${p.type}:${JSON.stringify(p.value)}`).join(" "));
const fr = new Intl.NumberFormat("fr-FR").format(1234.5);
console.log("fr-FR separators are non-breaking spaces:", JSON.stringify(fr), "→ code points", [...fr].map((ch) => ch.codePointAt(0).toString(16)).join(" "));
function parseLocaleNumber(text, locale) {     // the reverse of format, built from formatToParts
  const parts = new Intl.NumberFormat(locale).formatToParts(-12345.6);
  const group = parts.find((p) => p.type === "group").value, decimal = parts.find((p) => p.type === "decimal").value;
  return Number(text.split(group).join("").replace(decimal, ".").replace(/[−]/g, "-"));
}
console.log("parseLocaleNumber('1.234,5', 'de-DE') =", parseLocaleNumber("1.234,5", "de-DE"), "| parseLocaleNumber(fr output) =", parseLocaleNumber(fr, "fr-FR"));
let t1 = performance.now(); for (let k = 0; k < 20000; k++) (k).toLocaleString("en-US", { style: "currency", currency: "USD" }); const tLocale = performance.now() - t1;
const shared = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
t1 = performance.now(); for (let k = 0; k < 20000; k++) shared.format(k); const tShared = performance.now() - t1;
console.log(`20,000 formats: toLocaleString with options ${tLocale.toFixed(0)} ms vs one shared Intl.NumberFormat ${tShared.toFixed(0)} ms`);
}

console.log("=== done ===");
