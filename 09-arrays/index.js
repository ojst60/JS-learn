"use strict";
// =====================================================================
// 09. ARRAYS — runnable examples
// Run:  node 09-arrays/index.js
// =====================================================================


// ---------------------------------------------------------------------
// §2 Creating
// ---------------------------------------------------------------------
console.log("=== §2 creating ===");

console.log([], [1, 2, 3]);                                   // [] [ 1, 2, 3 ]
console.log(new Array(3), new Array(3).length);               // [ <3 empty items> ] 3
console.log(new Array(1, 2, 3), Array.of(3));                 // [ 1, 2, 3 ] [ 3 ]
console.log(Array.from("abc"));                               // [ 'a', 'b', 'c' ]
console.log(Array.from({ length: 3 }, (_, i) => i * 2));      // [ 0, 2, 4 ]
console.log(new Array(3).fill(0));                            // [ 0, 0, 0 ]
console.log([...[1, 2], 3, ...[4, 5]]);                       // [ 1, 2, 3, 4, 5 ]

// Holes: map skips them
console.log(new Array(3).map(() => "x"));                     // [ <3 empty items> ]
console.log(Array.from({ length: 3 }, () => "x"));            // [ 'x', 'x', 'x' ]

// fill with object = shared reference
const shared = new Array(2).fill([]);
shared[0].push("oops");
console.log("shared fill:", shared);                          // [ [ 'oops' ], [ 'oops' ] ]
const separate = Array.from({ length: 2 }, () => []);
separate[0].push("ok");
console.log("separate:", separate);                           // [ [ 'ok' ], [] ]

const range = (start, end, step = 1) =>
  Array.from({ length: Math.ceil((end - start) / step) }, (_, i) => start + i * step);
console.log(range(0, 5), range(1, 10, 3));                    // [ 0, 1, 2, 3, 4 ] [ 1, 4, 7 ]


// ---------------------------------------------------------------------
// §3 Access and length
// ---------------------------------------------------------------------
console.log("=== §3 access ===");

const letters = ["a", "b", "c"];
console.log(letters[0], letters[2], letters[3], letters[-1]);   // a c undefined undefined
console.log(letters.at(-1), letters.at(0), letters[letters.length - 1]);   // c a c

const trunc = [1, 2, 3, 4, 5];
trunc.length = 2;
console.log(trunc);                                           // [ 1, 2 ]
const holes = [1];
holes[3] = 4;
console.log(holes, holes.length);                             // [ 1, <2 empty items>, 4 ] 4


// ---------------------------------------------------------------------
// §4 Mutating: add/remove
// ---------------------------------------------------------------------
console.log("=== §4 mutators ===");

const m = [1, 2, 3];
console.log(m.push(4), m);           // 4 [ 1, 2, 3, 4 ]
console.log(m.pop(), m);             // 4 [ 1, 2, 3 ]
console.log(m.unshift(0), m);        // 4 [ 0, 1, 2, 3 ]
console.log(m.shift(), m);           // 0 [ 1, 2, 3 ]

const s = ["a", "b", "c", "d", "e"];
console.log(s.splice(1, 2), s);              // [ 'b', 'c' ] [ 'a', 'd', 'e' ]
console.log(s.splice(1, 0, "X", "Y"), s);    // [] [ 'a', 'X', 'Y', 'd', 'e' ]
console.log(s.splice(2, 1, "Z"), s);         // [ 'Y' ] [ 'a', 'X', 'Z', 'd', 'e' ]
console.log(s.splice(-1), s);                // [ 'e' ] [ 'a', 'X', 'Z', 'd' ]

const rm = [10, 20, 30];
const idx = rm.indexOf(20);
if (idx !== -1) rm.splice(idx, 1);
console.log(rm);                             // [ 10, 30 ]

const rev = [1, 2, 3];
console.log(rev.reverse(), rev);             // [ 3, 2, 1 ] [ 3, 2, 1 ]  (same array)
console.log([1, 2, 3, 4].fill(0, 1, 3));     // [ 1, 0, 0, 4 ]


// ---------------------------------------------------------------------
// §5 Non-mutating
// ---------------------------------------------------------------------
console.log("=== §5 non-mutating ===");

const orig = [3, 1, 2];
console.log(orig.slice(1), orig.slice(-2), orig.slice());     // [ 1, 2 ] [ 1, 2 ] [ 3, 1, 2 ]
console.log(orig.concat([4, 5]), [...orig, 4]);               // [ 3, 1, 2, 4, 5 ] [ 3, 1, 2, 4 ]
console.log(orig.toSorted(), orig.toReversed());              // [ 1, 2, 3 ] [ 2, 1, 3 ]
console.log(orig.toSpliced(1, 1), orig.with(0, 99));          // [ 3, 2 ] [ 99, 1, 2 ]
console.log("original untouched:", orig);                     // [ 3, 1, 2 ]


// ---------------------------------------------------------------------
// §6 Searching
// ---------------------------------------------------------------------
console.log("=== §6 searching ===");

const nums = [10, 20, 30, 20];
console.log(nums.indexOf(20), nums.lastIndexOf(20), nums.indexOf(99));   // 1 3 -1
console.log(nums.includes(30), nums.includes(99));                       // true false
console.log([NaN].includes(NaN), [NaN].indexOf(NaN));                    // true -1
console.log([{ id: 1 }].includes({ id: 1 }));                            // false

const users = [
  { id: 1, name: "Ada", age: 36, role: "admin", email: "ada@x.com" },
  { id: 2, name: "Linus", age: 28, role: "user", email: "linus@x.com" },
  { id: 3, name: "Grace", age: 45, role: "user", email: "grace@x.com" },
  { id: 4, name: "Tim", age: 17, role: "guest" },
];
console.log(users.find(u => u.id === 2).name);               // Linus
console.log(users.findIndex(u => u.id === 3));               // 2
console.log(users.find(u => u.id === 99));                   // undefined
console.log(users.findLast(u => u.age > 30).name);           // Grace
console.log(users.some(u => u.age < 18), users.every(u => u.email));   // true false
console.log([].every(() => false), [].some(() => true));     // true false


// ---------------------------------------------------------------------
// §7 Iteration methods
// ---------------------------------------------------------------------
console.log("=== §7 iteration ===");

[1, 2, 3].forEach((n, i) => process.stdout.write(`${i}:${n} `));
console.log("(forEach)");
console.log([1, 2, 3].forEach(n => n));                      // undefined

console.log([1, 2, 3].map(n => n * 2));                      // [ 2, 4, 6 ]
console.log(users.map(u => u.name));                         // [ 'Ada', 'Linus', 'Grace', 'Tim' ]
console.log(["1", "2", "3"].map(parseInt), ["1", "2", "3"].map(Number));   // [ 1, NaN, NaN ] [ 1, 2, 3 ]

console.log([1, 2, 3, 4].filter(n => n % 2 === 0));          // [ 2, 4 ]
console.log([0, 1, "", "a", null, undefined].filter(Boolean)); // [ 1, 'a' ]

console.log([1, 2, 3, 4].reduce((sum, n) => sum + n, 0));    // 10
console.log([1, 2, 3, 4].reduce((acc, n) => {
  process.stdout.write(`(acc=${acc},n=${n}) `);
  return acc + n;
}, 0));                                                       // 10 with trace
try {
  [].reduce((a, b) => a + b);
} catch (err) {
  console.log("reduce no initial on empty:", err.message);
}
console.log([].reduce((a, b) => a + b, 0));                   // 0

console.log([1, [2, [3, [4]]]].flat(), [1, [2, [3, [4]]]].flat(Infinity));   // [ 1, 2, [ 3, [ 4 ] ] ] [ 1, 2, 3, 4 ]
console.log(["a b", "c"].flatMap(str => str.split(" ")));    // [ 'a', 'b', 'c' ]
console.log([1, 2, 3].flatMap(n => (n % 2 ? [n] : [])));     // [ 1, 3 ]

for (const [i, v] of ["a", "b"].entries()) process.stdout.write(`${i}=${v} `);
console.log("(entries)");
console.log([...["a", "b"].keys()]);                         // [ 0, 1 ]

// Chaining
const orders = [
  { id: 1, status: "paid", total: 50 },
  { id: 2, status: "pending", total: 20 },
  { id: 3, status: "paid", total: 30 },
];
const revenue = orders.filter(o => o.status === "paid").map(o => o.total).reduce((a, b) => a + b, 0);
console.log("revenue:", revenue);                            // 80


// ---------------------------------------------------------------------
// §8 Sorting
// ---------------------------------------------------------------------
console.log("=== §8 sorting ===");

console.log([10, 9, 1, 100].sort());                         // [ 1, 10, 100, 9 ]  WRONG
console.log([10, 9, 1, 100].sort((a, b) => a - b));          // [ 1, 9, 10, 100 ]
console.log([10, 9, 1, 100].sort((a, b) => b - a));          // [ 100, 10, 9, 1 ]
console.log(["b", "a", "C"].sort());                         // [ 'C', 'a', 'b' ]
console.log(["b", "a", "C"].sort((a, b) => a.localeCompare(b)));   // [ 'a', 'b', 'C' ]

console.log(users.toSorted((a, b) => a.age - b.age).map(u => u.name));   // [ 'Tim', 'Linus', 'Ada', 'Grace' ]
const people = [{ n: "B", age: 30 }, { n: "A", age: 30 }, { n: "C", age: 25 }];
console.log(people.toSorted((a, b) => a.age - b.age || a.n.localeCompare(b.n)));
// [ { n: 'C', age: 25 }, { n: 'A', age: 30 }, { n: 'B', age: 30 } ]

// Boolean comparator is wrong
console.log([3, 1, 2, 5, 4].sort((a, b) => a > b));          // inconsistent (may look right by luck)
console.log([3, 1, 2, 5, 4].sort((a, b) => a - b));          // [ 1, 2, 3, 4, 5 ]


// ---------------------------------------------------------------------
// §9 Copying
// ---------------------------------------------------------------------
console.log("=== §9 copying ===");

const original = [1, 2, [3, 4]];
const shallow = [...original];
shallow[0] = 99;
shallow[2].push(5);
console.log(original, shallow);        // [ 1, 2, [ 3, 4, 5 ] ] [ 99, 2, [ 3, 4, 5 ] ]

const original2 = [1, 2, [3, 4]];
const deep = structuredClone(original2);
deep[2].push(5);
console.log(original2, deep);          // [ 1, 2, [ 3, 4 ] ] [ 1, 2, [ 3, 4, 5 ] ]

const withDate = [new Date(0), undefined, () => 1];
console.log(JSON.parse(JSON.stringify(withDate)));   // [ '1970-01-01T00:00:00.000Z', null, null ]  (lossy)


// ---------------------------------------------------------------------
// §10 Destructuring
// ---------------------------------------------------------------------
console.log("=== §10 destructuring ===");

const [first, second] = [10, 20, 30];
const [, , third] = [10, 20, 30];
const [head, ...tail] = [1, 2, 3, 4];
const [da = 5, db = 6] = [1];
const [ex, ey] = [];
const [[p, q], r] = [[1, 2], 3];
console.log(first, second, third, head, tail, da, db, ex, ey, p, q, r);
// 10 20 30 1 [ 2, 3, 4 ] 1 6 undefined undefined 1 2 3

let sw1 = 1, sw2 = 2;
[sw1, sw2] = [sw2, sw1];
console.log(sw1, sw2);                 // 2 1

function minMax(arr) { return [Math.min(...arr), Math.max(...arr)]; }
const [mn, mx] = minMax([3, 1, 4]);
console.log(mn, mx);                   // 1 4
const [c1, c2] = "hi";
console.log(c1, c2);                   // h i


// ---------------------------------------------------------------------
// §11 Multidimensional
// ---------------------------------------------------------------------
console.log("=== §11 2D ===");

const grid = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
];
console.log(grid[1][2], grid.length, grid[0].length);   // 6 3 3

const bad = new Array(2).fill(new Array(2).fill(0));
bad[0][0] = 1;
console.log("shared rows bug:", bad);                   // [ [ 1, 0 ], [ 1, 0 ] ]
const good = Array.from({ length: 2 }, () => new Array(2).fill(0));
good[0][0] = 1;
console.log("independent rows:", good);                 // [ [ 1, 0 ], [ 0, 0 ] ]

const transposed = grid[0].map((_, c) => grid.map(row => row[c]));
console.log(transposed);                                // [ [ 1, 4, 7 ], [ 2, 5, 8 ], [ 3, 6, 9 ] ]
for (const row of grid) console.log(row.join(" "));


// ---------------------------------------------------------------------
// §12–13 Array-likes, equality
// ---------------------------------------------------------------------
console.log("=== §12-13 array-likes / equality ===");

function argsToArray() { return Array.from(arguments); }
console.log(argsToArray(1, 2, 3));                      // [ 1, 2, 3 ]
console.log([1, 2] === [1, 2]);                         // false
const equal = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
console.log(equal([1, 2], [1, 2]));                     // true


// ---------------------------------------------------------------------
// §14 Algorithms
// ---------------------------------------------------------------------
console.log("=== §14 algorithms ===");

const unique = arr => [...new Set(arr)];
const uniqueBy = (arr, key) => [...new Map(arr.map(x => [x[key], x])).values()];
const chunk = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
const zip = (a, b) => a.map((v, i) => [v, b[i]]);
const shuffle = arr => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const sum = arr => arr.reduce((acc, n) => acc + n, 0);
const avg = arr => (arr.length ? sum(arr) / arr.length : 0);
const maxSafe = arr => arr.reduce((best, n) => (n > best ? n : best), -Infinity);
const counts = arr => arr.reduce((acc, x) => { acc[x] = (acc[x] ?? 0) + 1; return acc; }, {});
const groupBy = (arr, fn) => arr.reduce((acc, x) => { (acc[fn(x)] ??= []).push(x); return acc; }, {});
const indexBy = (arr, key) => Object.fromEntries(arr.map(x => [x[key], x]));
const partition = (arr, pred) => arr.reduce(([pass, fail], x) => (pred(x) ? [[...pass, x], fail] : [pass, [...fail, x]]), [[], []]);
const intersection = (a, b) => a.filter(x => b.includes(x));
const difference = (a, b) => a.filter(x => !b.includes(x));
const union = (a, b) => [...new Set([...a, ...b])];
const rotate = (arr, k) => [...arr.slice(k % arr.length), ...arr.slice(0, k % arr.length)];
const isSorted = arr => arr.every((v, i) => i === 0 || arr[i - 1] <= v);
const binarySearch = (arr, target) => {
  let lo = 0, hi = arr.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) lo = mid + 1; else hi = mid - 1;
  }
  return -1;
};

console.log(unique([1, 2, 2, 3, 1]));                                  // [ 1, 2, 3 ]
console.log(uniqueBy([{ id: 1, v: "a" }, { id: 1, v: "b" }, { id: 2, v: "c" }], "id"));   // keeps last per id
console.log(chunk([1, 2, 3, 4, 5], 2));                                // [ [ 1, 2 ], [ 3, 4 ], [ 5 ] ]
console.log(zip([1, 2], ["a", "b"]));                                  // [ [ 1, 'a' ], [ 2, 'b' ] ]
console.log(shuffle([1, 2, 3, 4, 5]).length);                          // 5
console.log(sum([1, 2, 3]), avg([1, 2, 3]), avg([]), maxSafe([3, 9, 2]));   // 6 2 0 9
console.log(counts(["a", "b", "a", "c", "b", "a"]));                   // { a: 3, b: 2, c: 1 }
console.log(groupBy(users, u => u.role));
console.log(Object.groupBy(users, u => u.role).admin.length);          // 1  (ES2024)
console.log(Object.keys(indexBy(users, "id")));                        // [ '1', '2', '3', '4' ]
console.log(partition([1, 2, 3, 4, 5], n => n % 2 === 0));             // [ [ 2, 4 ], [ 1, 3, 5 ] ]
console.log(intersection([1, 2, 3], [2, 3, 4]), difference([1, 2, 3], [2, 3, 4]), union([1, 2], [2, 3]));
// [ 2, 3 ] [ 1 ] [ 1, 2, 3 ]
console.log(rotate([1, 2, 3, 4, 5], 2));                               // [ 3, 4, 5, 1, 2 ]
console.log(isSorted([1, 2, 2, 3]), isSorted([3, 1]));                 // true false
console.log(binarySearch([1, 3, 5, 7, 9, 11], 7), binarySearch([1, 3, 5], 4));   // 3 -1

const oldest = users.reduce((best, u) => (u.age > best.age ? u : best));
console.log("oldest:", oldest.name);                                   // Grace

// Math.max spread limit
const huge = Array.from({ length: 200_000 }, (_, i) => i);
try {
  console.log(Math.max(...huge));
} catch (err) {
  console.log("Math.max spread on 200k:", err.constructor.name);        // RangeError
}
console.log("reduce instead:", maxSafe(huge));                         // 199999


// =====================================================================
// DEEP DIVE (expert level). README §19–§27. Block-scoped: names here cannot collide with the code above.
// =====================================================================
{
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const util = require("node:util");
const attempt = (fn) => { try { return fn(); } catch (e) { return `${e.constructor.name}: ${e.message}`; } };
const show = (v) => util.inspect(v, { breakLength: Infinity });

// ---------------------------------------------------------------------
// §19 Arrays are exotic objects: indices, length, limits
// ---------------------------------------------------------------------
console.log("=== §19 indices and length ===");
const arr = ["a", "b", "c"];
arr["1"] = "B";
arr[-1] = "minus one";
arr["01"] = "zero-one";
arr[4294967295] = "max uint32";
console.log('arr["1"] is arr[1]:', arr[1], "| length:", arr.length, "| non-index keys are plain properties:", Object.keys(arr).filter((k) => !/^\d+$/.test(k) || +k >= 2 ** 32 - 1));
const t = [1, 2, 3, 4, 5];
t.length = 2;
console.log("setting length truncates:", show(t));
t.length = 4;
console.log("growing length adds holes:", show(t));
console.log("length limits: new Array(2 ** 32 - 1).length =", new Array(2 ** 32 - 1).length, "| new Array(2 ** 32):", attempt(() => new Array(2 ** 32)), "| arr.length = -1:", attempt(() => { arr.length = -1; }));
console.log("Array(3) vs Array.of(3) vs Array(3, 4):", show(Array(3)), show(Array.of(3)), show(Array(3, 4)), "| Array('3'):", show(Array("3")));
console.log("Array.from({ length: 3 }):", Array.from({ length: 3 }), "| Array.from({ length: 2, 0: 'x', 1: 'y' }):", Array.from({ length: 2, 0: "x", 1: "y" }));

// ---------------------------------------------------------------------
// §20 Elements kinds (V8's storage modes)
// ---------------------------------------------------------------------
console.log("=== §20 elements kinds ===");
const out = spawnSync(process.execPath, ["--allow-natives-syntax", path.join(__dirname, "deep", "elements-kinds.js")], { encoding: "utf8" }).stdout.split("\n");
let label = null;
for (const line of out) {
  if (line.startsWith("LABEL ")) label = line.slice(6);
  else if (label && /^ - elements kind: /.test(line)) { console.log(`  ${label.padEnd(58)} ${line.replace(" - elements kind: ", "")}`); label = null; }
  else if (label && /^ - type: /.test(line) && /TYPED_ARRAY/.test(line)) { console.log(`  ${label.padEnd(58)} ${line.replace(" - type: ", "")}`); label = null; }
}
const packed = Array.from({ length: 1_000_000 }, (_, i) => i % 100);
const holeyArr = new Array(1_000_000);                     // HOLEY_SMI_ELEMENTS from birth...
for (let i = 0; i < holeyArr.length; i++) holeyArr[i] = i % 100;   // ...and stays holey even when fully filled
const dictArr = Array.from({ length: 1_000_000 }, (_, i) => i % 100);
dictArr[50_000_000] = 1; dictArr.length = 1_000_000;      // a far-out write switches to DICTIONARY_ELEMENTS
const sumLoop = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] ?? 0; return s; };
for (let w = 0; w < 5; w++) { sumLoop(packed); sumLoop(holeyArr); sumLoop(dictArr); }
const time = (fn) => { const runs = []; for (let r = 0; r < 7; r++) { const t0 = performance.now(); fn(); runs.push(performance.now() - t0); } return runs.sort((x, y) => x - y)[3].toFixed(2); };
console.log("summing 1M small ints (median of 7): PACKED_SMI", time(() => sumLoop(packed)), "ms | HOLEY_SMI", time(() => sumLoop(holeyArr)), "ms | DICTIONARY", time(() => sumLoop(dictArr)), "ms");

// ---------------------------------------------------------------------
// §21 Holes: every method has an opinion
// ---------------------------------------------------------------------
console.log("=== §21 holes ===");
const sparse = [1, , 3];
const visits = (fn) => { const seen = []; fn((v, i) => { seen.push(i); return v; }); return seen.join(",") || "none"; };
console.table({
  "forEach callback indices": { result: visits((cb) => sparse.forEach(cb)) },
  "map result": { result: show(sparse.map((v) => v * 10)) },
  "filter result": { result: show(sparse.filter(() => true)) },
  "reduce callback indices": { result: visits((cb) => sparse.reduce((acc, v, i) => (cb(v, i), acc), 0)) },
  "some / every skip holes": { result: `${sparse.some((v) => v === undefined)} / ${sparse.every((v) => v !== undefined)}` },
  "find callback indices": { result: visits((cb) => sparse.find((v, i) => (cb(v, i), false))) },
  "for...of values": { result: show([...sparse]) },
  "Array.from": { result: show(Array.from(sparse)) },
  "entries()": { result: show([...sparse.entries()]) },
  "indexOf(undefined)": { result: sparse.indexOf(undefined) },
  "includes(undefined)": { result: sparse.includes(undefined) },
  "join('-')": { result: sparse.join("-") },
  "Object.keys": { result: show(Object.keys(sparse)) },
  "JSON.stringify": { result: JSON.stringify(sparse) },
  "flat()": { result: show([[1, , 2], , [3]].flat()) },
  "sort() with undefined and holes": { result: show([3, undefined, , 1].sort()) },
  "toSorted() fills holes": { result: show([3, undefined, , 1].toSorted()) },
});

// ---------------------------------------------------------------------
// §22 Sorting: algorithm, comparator calls, stability, consistency
// ---------------------------------------------------------------------
console.log("=== §22 sorting ===");
let cmpCalls = 0;
const random = Array.from({ length: 1000 }, (_, i) => (i * 7919) % 1000);
[...random].sort((a, b) => (cmpCalls++, a - b));
const sortedCalls = (() => { let c = 0; [...random].sort((a, b) => a - b).sort((a, b) => (c++, a - b)); return c; })();
console.log(`comparator calls for 1,000 elements: shuffled ${cmpCalls} (n·log2 n ≈ ${Math.round(1000 * Math.log2(1000))}), already sorted ${sortedCalls} (TimSort detects runs)`);
const people = [{ n: "Ann", age: 30 }, { n: "Bob", age: 25 }, { n: "Cid", age: 30 }, { n: "Dee", age: 25 }];
console.log("stable sort by age keeps original order within ties:", people.toSorted((a, b) => a.age - b.age).map((p) => p.n).join(" "));
const undefCalls = [];
[3, undefined, 1, undefined].sort((a, b) => { undefCalls.push([a, b]); return a - b; });
console.log("undefined is moved to the end WITHOUT calling the comparator:", undefCalls.every(([a, b]) => a !== undefined && b !== undefined));
console.log("boolean comparator (a > b) on [3, 1, 2, 5, 4]:", [3, 1, 2, 5, 4].sort((a, b) => a > b), "| on 20 shuffled values sorted?", (() => { const r = Array.from({ length: 20 }, (_, i) => (i * 7) % 20).sort((a, b) => a > b); return r.every((v, i) => i === 0 || r[i - 1] <= v); })());
let keyCalls = 0;
const expensiveKey = (s) => (keyCalls++, s.toLowerCase().normalize("NFD"));
const words = Array.from({ length: 2000 }, (_, i) => `Word${(i * 31) % 2000}`);
[...words].sort((a, b) => expensiveKey(a).localeCompare(expensiveKey(b)));
const naiveKeyCalls = keyCalls;
keyCalls = 0;
words.map((w) => [expensiveKey(w), w]).sort((a, b) => a[0].localeCompare(b[0])).map(([, w]) => w);
console.log(`expensive key: computed ${naiveKeyCalls} times inside the comparator vs ${keyCalls} times with decorate-sort-undecorate`);

// ---------------------------------------------------------------------
// §23 Method semantics: generic, species, live length, reduce edges
// ---------------------------------------------------------------------
console.log("=== §23 method semantics ===");
console.log("generic methods on array-likes: map over a string:", Array.prototype.map.call("abc", (c) => c.toUpperCase()), "| on { length: 2, 0: 'x', 1: 'y' }:", Array.prototype.join.call({ length: 2, 0: "x", 1: "y" }, "+"));
class TaggedArray extends Array { tag() { return `tagged(${this.length})`; } }
const tagged = TaggedArray.from([1, 2, 3]);
console.log("Symbol.species: map/filter on a subclass return the subclass:", tagged.map((x) => x * 2).constructor.name, tagged.filter(Boolean).tag(), "| toSorted does not:", tagged.toSorted().constructor.name);
const live = [1, 2, 3];
const visitedValues = [];
live.forEach((v, i) => { visitedValues.push(v); if (i === 0) { live.push(99); live[2] = 30; } });
console.log("forEach fixes the range at the start but reads values live:", visitedValues.join(","), "| array is now", live);
console.log("[].reduce((a, b) => a + b):", attempt(() => [].reduce((a, b) => a + b)), "| [7].reduce(f) never calls f:", [7].reduce(() => { throw new Error("called"); }));
const filled = new Array(3).fill({});
filled[0].shared = true;
console.log("fill with an object shares ONE object:", filled, "| use Array.from({ length }, () => ({}))");
console.log("copyWithin(0, 3):", [1, 2, 3, 4, 5].copyWithin(0, 3), "| with(1, 'x'):", [1, 2, 3].with(1, "x"), "| toSpliced(1, 1):", [1, 2, 3].toSpliced(1, 1), "| findLast(odd):", [1, 2, 3, 4].findLast((n) => n % 2), "| at(-1):", [1, 2, 3].at(-1));
const grouped = Object.groupBy(["apple", "avocado", "banana"], (w) => w[0]);
console.log("Object.groupBy returns a null-prototype object:", grouped, "| prototype is null:", Object.getPrototypeOf(grouped) === null, "| Map.groupBy keys can be objects:", Map.groupBy([1, 2, 3, 4], (n) => (n % 2 ? "odd" : "even")).get("odd"));
console.log("Array.isArray(new Proxy([], {})):", Array.isArray(new Proxy([], {})), "| Array.isArray(Array.prototype):", Array.isArray(Array.prototype), "| Array.isArray({ length: 0 }):", Array.isArray({ length: 0 }));

// ---------------------------------------------------------------------
// §24 Typed arrays and ArrayBuffer
// ---------------------------------------------------------------------
console.log("=== §24 typed arrays ===");
const buf = new ArrayBuffer(8);
const bytes = new Uint8Array(buf), words16 = new Uint16Array(buf), f64 = new Float64Array(buf);
words16[0] = 0x0102;
console.log("views share memory: Uint16 0x0102 seen as bytes", bytes[0], bytes[1], "→ this machine is", bytes[0] === 2 ? "little-endian" : "big-endian");
f64[0] = 1;
console.log("the same 8 bytes as a float64 of 1:", [...bytes].map((b) => b.toString(16).padStart(2, "0")).join(" "));
console.log("overflow wraps: Uint8Array.of(256, -1, 300) =", Uint8Array.of(256, -1, 300), "| Uint8ClampedArray.of(256, -1, 300) =", Uint8ClampedArray.of(256, -1, 300), "| Int8Array.of(128) =", Int8Array.of(128));
console.log("typed arrays are fixed-length: push exists?", typeof new Uint8Array(1).push, "| subarray shares, slice copies:", (() => { const base = Uint8Array.of(1, 2, 3); const sub = base.subarray(0, 2), sl = base.slice(0, 2); base[0] = 9; return `subarray[0]=${sub[0]} slice[0]=${sl[0]}`; })());
const rab = new ArrayBuffer(4, { maxByteLength: 16 });
const tracking = new Uint8Array(rab);
rab.resize(12);
console.log("resizable ArrayBuffer (ES2024): length-tracking view grew to", tracking.length, "| transfer() detaches the old buffer:", (() => { const b = new ArrayBuffer(4); const moved = b.transfer(); return `old.byteLength=${b.byteLength} detached=${b.detached} new=${moved.byteLength}`; })());
const memChild = spawnSync(process.execPath, ["--expose-gc", "-e", `
  const heap = () => { gc(); gc(); return process.memoryUsage(); };
  const N = 1_000_000, MB = 1024 * 1024; const keep = [];
  const m = (make) => { const a = heap(); keep.push(make()); const b = heap(); return +(((b.heapUsed - a.heapUsed) + (b.arrayBuffers - a.arrayBuffers)) / MB).toFixed(1); };
  console.log(JSON.stringify({
    "Array of small ints (Smi)": m(() => Array.from({ length: N }, (_, i) => i % 1000)),
    "Array of doubles": m(() => Array.from({ length: N }, (_, i) => i + 0.5)),
    "Array of { x } objects": m(() => Array.from({ length: N }, (_, i) => ({ x: i + 0.5 }))),
    "Float64Array": m(() => new Float64Array(N)),
    "Int32Array": m(() => new Int32Array(N)),
    "Uint8Array": m(() => new Uint8Array(N)),
  }));`], { encoding: "utf8" });
console.log("memory for 1,000,000 numbers (MB):", JSON.parse(memChild.stdout));

// ---------------------------------------------------------------------
// §25 Complexity traps, measured
// ---------------------------------------------------------------------
console.log("=== §25 complexity traps ===");
const timed = (fn) => { const t0 = performance.now(); fn(); return (performance.now() - t0).toFixed(1); };
const N = 20_000;
console.log(`shift() all ${N}: ${timed(() => { const q = Array.from({ length: N }, (_, i) => i); while (q.length) q.shift(); })} ms | pop() all: ${timed(() => { const q = Array.from({ length: N }, (_, i) => i); while (q.length) q.pop(); })} ms | queue with a head index: ${timed(() => { const q = Array.from({ length: N }, (_, i) => i); let head = 0; while (head < q.length) head++; })} ms`);
const haystack = Array.from({ length: 10_000 }, (_, i) => i * 2);
const needles = Array.from({ length: 10_000 }, (_, i) => i);
const asSet = new Set(haystack);
console.log(`10k lookups in 10k items: includes ${timed(() => needles.filter((n) => haystack.includes(n)))} ms vs Set.has ${timed(() => needles.filter((n) => asSet.has(n)))} ms`);
console.log(`build a 10k array: reduce with spread [...acc, x] ${timed(() => needles.reduce((acc, x) => [...acc, x], []))} ms vs push ${timed(() => needles.reduce((acc, x) => (acc.push(x), acc), []))} ms (spread copies the whole array every step: O(n²))`);
console.log(`unique of 10k: filter + indexOf ${timed(() => needles.concat(needles).filter((x, i, a) => a.indexOf(x) === i))} ms vs [...new Set()] ${timed(() => [...new Set(needles.concat(needles))])} ms`);
console.log(`chained map/filter/reduce on 1M ${timed(() => packed.map((x) => x * 2).filter((x) => x % 3 === 0).reduce((a, x) => a + x, 0))} ms vs one loop ${timed(() => { let s = 0; for (const x of packed) { const y = x * 2; if (y % 3 === 0) s += y; } return s; })} ms vs iterator helpers ${timed(() => packed.values().map((x) => x * 2).filter((x) => x % 3 === 0).reduce((a, x) => a + x, 0))} ms`);
}

console.log("=== done ===");
