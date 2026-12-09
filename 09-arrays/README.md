# 09. Arrays

**What you will learn:** how arrays work, every way to create, read, add, remove, search, transform, sort, copy, and destructure them, the difference between methods that mutate and methods that return new arrays, `reduce` in depth, multidimensional arrays, and the standard algorithms you'll reuse forever.

**Prerequisites:** topics 01–08.

**How this topic is organised:** §1–§18 are the foundations, with their own cheat sheet and exercises. §19–§27 are the expert layer: arrays as exotic objects (indices, `length`), V8 elements kinds and their measured cost, how every method treats holes, TimSort and the comparator contract, generic methods and `Symbol.species`, typed arrays and binary data, and complexity traps measured on real sizes.

---

## 1. What an array is

An array is an **ordered list of values**. Each value has a numeric position (index) starting at 0.

```js
const fruits = ["apple", "banana", "cherry"];
//               [0]      [1]       [2]
fruits[0];        // "apple"
fruits.length;    // 3
```

Facts:

- Arrays are **objects** (`typeof [] === "object"`). Use `Array.isArray(x)` to check.
- They are **reference types**: copied by reference, compared by identity (topic 02).
- They can hold **any mix of types**: `[1, "two", true, null, [3], { four: 4 }, () => 5]`.
- Their length is **dynamic**: it grows and shrinks as you add and remove.
- They are **mutable**: you can change contents in place.
- Indexes are actually string property keys (`arr["0"]` works), but you always write numbers.

---

## 2. Creating arrays

```js
const a = [];                       // empty
const b = [1, 2, 3];                // literal (use this 99% of the time)
const c = new Array(3);             // [ <3 empty items> ]  — length 3, no elements (sparse!)
const d = new Array(1, 2, 3);       // [1, 2, 3]            — confusing: multiple args = elements
const e = Array.of(3);              // [3]                  — fixes the single-number confusion
const f = Array.from("abc");        // ["a", "b", "c"]      — from any iterable or array-like
const g = Array.from({ length: 3 }, (_, i) => i * 2);   // [0, 2, 4]  — build with a function
const h = new Array(3).fill(0);     // [0, 0, 0]
const i = [...b];                   // [1, 2, 3]            — copy via spread
const j = [...b, 4, ...[5, 6]];     // [1, 2, 3, 4, 5, 6]   — combine
```

**Gotcha: `new Array(3)` creates holes.** The array has length 3 but no actual elements. `map` skips holes, `forEach` skips holes, but `fill` and `Array.from` do fill them. Prefer `Array.from({ length: n })` or `new Array(n).fill(x)`.

**Gotcha: `fill` with an object fills with the same reference.** `new Array(3).fill([])` gives three references to one array. Use `Array.from({ length: 3 }, () => [])`.

### Range helper

```js
const range = (start, end, step = 1) =>
  Array.from({ length: Math.ceil((end - start) / step) }, (_, i) => start + i * step);
range(0, 5);      // [0, 1, 2, 3, 4]
range(1, 10, 3);  // [1, 4, 7]
```

---

## 3. Access and length

```js
const arr = ["a", "b", "c"];
arr[0];           // "a"
arr[2];           // "c"
arr[3];           // undefined   (no error for out of range)
arr[-1];          // undefined   ([] doesn't support negatives)
arr.at(-1);       // "c"         (at() does, ES2022)
arr.at(0);        // "a"
arr[arr.length - 1];   // "c"    (the old way to get last)

arr.length;       // 3
```

`length` is writable:

```js
arr.length = 1;   // arr is now ["a"]     (truncates)
arr.length = 3;   // arr is now ["a", <2 empty>]
arr.length = 0;   // empties the array in place
```

Assigning past the end creates holes:

```js
const x = [1];
x[3] = 4;         // [1, <2 empty>, 4], length 4
```

Don't do that. Use `push`.

---

## 4. Adding and removing (mutating)

These **change the array in place** and return something useful.

| Method | Does | Returns |
|--------|------|---------|
| `push(...items)` | add to end | new length |
| `pop()` | remove from end | removed item |
| `unshift(...items)` | add to start | new length |
| `shift()` | remove from start | removed item |
| `splice(start, deleteCount, ...items)` | remove/insert anywhere | array of removed items |

```js
const a = [1, 2, 3];
a.push(4);          // a = [1, 2, 3, 4], returns 4
a.push(5, 6);       // a = [1, 2, 3, 4, 5, 6]
a.pop();            // a = [1, 2, 3, 4, 5], returns 6
a.unshift(0);       // a = [0, 1, 2, 3, 4, 5], returns 6
a.shift();          // a = [1, 2, 3, 4, 5], returns 0
```

`push`/`pop` are fast (O(1)). `shift`/`unshift` are slow on big arrays (every element must move). For a queue of thousands of items, consider a different structure.

### `splice` (the Swiss army knife)

```js
const s = ["a", "b", "c", "d", "e"];
s.splice(1, 2);             // removes 2 items from index 1 → returns ["b", "c"], s = ["a", "d", "e"]
s.splice(1, 0, "X", "Y");   // removes 0, inserts at index 1 → s = ["a", "X", "Y", "d", "e"]
s.splice(2, 1, "Z");        // replaces 1 item at index 2 → s = ["a", "X", "Z", "d", "e"]
s.splice(-1);               // removes last → s = ["a", "X", "Z", "d"]
s.splice(1);                // removes everything from index 1 → s = ["a"]
```

Remove a single known element:

```js
const idx = arr.indexOf(value);
if (idx !== -1) arr.splice(idx, 1);
```

### Other mutators

| Method | Does |
|--------|------|
| `sort(cmp)` | sorts in place (§8) |
| `reverse()` | reverses in place |
| `fill(value, start, end)` | sets a range to value |
| `copyWithin(target, start, end)` | copies a range within the array (rare) |

### The full list of mutating methods

`push pop shift unshift splice sort reverse fill copyWithin`. Everything else returns a new array or a value and leaves the original alone. Memorize this list; "did this change my array?" is a constant question.

---

## 5. Non-mutating alternatives

These return a **new array**, leaving the original untouched.

```js
const a = [1, 2, 3];
a.slice(1);              // [2, 3]          copy a portion (start, end exclusive)
a.slice(-2);             // [2, 3]
a.slice();               // [1, 2, 3]       full shallow copy
a.concat([4, 5]);        // [1, 2, 3, 4, 5]
[...a, 4, 5];            // same, modern
a.toSorted();            // sorted copy (ES2023)
a.toReversed();          // reversed copy (ES2023)
a.toSpliced(1, 1);       // [1, 3]  spliced copy (ES2023)
a.with(0, 99);           // [99, 2, 3]  copy with one index replaced (ES2023)
```

Pre-ES2023 idioms for the same: `[...a].sort()`, `[...a].reverse()`, `a.filter((_, i) => i !== 1)`, `a.map((v, i) => i === 0 ? 99 : v)`.

Prefer non-mutating when the array might be shared or when you want to keep the old version (undo, React state, pure functions).

---

## 6. Searching

```js
const nums = [10, 20, 30, 20];

nums.indexOf(20);          // 1       first index, or -1
nums.lastIndexOf(20);      // 3
nums.includes(30);         // true
nums.includes(99);         // false
[NaN].includes(NaN);       // true    (includes uses SameValueZero)
[NaN].indexOf(NaN);        // -1      (indexOf uses ===)
```

`indexOf`/`includes` compare with `===`, so they can't find objects by content:

```js
[{ id: 1 }].includes({ id: 1 });   // false (different object)
```

For objects or any condition, use the callback-based finders:

```js
const users = [{ id: 1, name: "Ada" }, { id: 2, name: "Linus" }];

users.find(u => u.id === 2);          // { id: 2, name: "Linus" }   first match or undefined
users.findIndex(u => u.id === 2);     // 1                          or -1
users.findLast(u => u.id < 3);        // { id: 2, ... }             from the end (ES2023)
users.findLastIndex(u => u.id < 3);   // 1
users.some(u => u.name === "Ada");    // true    at least one matches
users.every(u => u.id > 0);           // true    all match
[].every(x => false);                 // true    (vacuous truth: no elements fail)
[].some(x => true);                   // false
```

---

## 7. Iteration methods

All take a callback `(element, index, array)`. The callback receives up to three arguments; you usually use only the first.

### `forEach`: do something for each element

```js
[1, 2, 3].forEach((n, i) => console.log(i, n));
```

Returns `undefined`. **Cannot `break` or `continue`** (use `for...of` if you need to stop early; `return` inside the callback only skips that one iteration). Use it for side effects only.

### `map`: transform each element → new array of same length

```js
[1, 2, 3].map(n => n * 2);                    // [2, 4, 6]
["a", "b"].map((s, i) => `${i}:${s}`);        // ["0:a", "1:b"]
users.map(u => u.name);                       // ["Ada", "Linus"]  (pluck a field)
```

**Gotcha:** `["1", "2", "3"].map(parseInt)` gives `[1, NaN, NaN]` because `map` passes `(element, index)` and `parseInt` reads the index as the radix. Use `.map(Number)` or `.map(s => parseInt(s, 10))`.

### `filter`: keep elements where callback is truthy → new array

```js
[1, 2, 3, 4].filter(n => n % 2 === 0);        // [2, 4]
users.filter(u => u.id > 1);
[0, 1, "", "a", null].filter(Boolean);        // [1, "a"]  (remove falsy)
```

### `reduce`: boil the array down to one value

```js
arr.reduce((accumulator, element, index, array) => newAccumulator, initialValue)
```

The callback returns the next accumulator. The final accumulator is the result.

```js
[1, 2, 3, 4].reduce((sum, n) => sum + n, 0);        // 10
// step by step: acc=0,n=1 → 1;  acc=1,n=2 → 3;  acc=3,n=3 → 6;  acc=6,n=4 → 10
```

**Always pass the initial value.** Without it, the first element becomes the accumulator and the callback starts from the second, which breaks on empty arrays (`TypeError`) and surprises you with objects.

### `flat` and `flatMap`

```js
[1, [2, [3, [4]]]].flat();        // [1, 2, [3, [4]]]   one level
[1, [2, [3, [4]]]].flat(2);       // [1, 2, 3, [4]]
[1, [2, [3, [4]]]].flat(Infinity); // [1, 2, 3, 4]

["a b", "c"].flatMap(s => s.split(" "));   // ["a", "b", "c"]   map then flat(1)
[1, 2, 3].flatMap(n => [n, n * 10]);       // [1, 10, 2, 20, 3, 30]
[1, 2, 3].flatMap(n => n % 2 ? [n] : []);  // [1, 3]   filter+map in one pass
```

### `entries`, `keys`, `values`

Return iterators (use with `for...of` or spread).

```js
for (const [i, v] of ["a", "b"].entries()) console.log(i, v);   // 0 a, 1 b
[...["a", "b"].keys()];     // [0, 1]
[...["a", "b"].values()];   // ["a", "b"]
```

### Chaining

Methods that return arrays can be chained. Read top to bottom as a pipeline.

```js
const result = orders
  .filter(o => o.status === "paid")
  .map(o => o.total)
  .reduce((sum, t) => sum + t, 0);
```

Each step creates a new array. For arrays of millions of elements, a single loop may be faster. For everything else, chaining wins on clarity.

### Method selection guide

| I want to… | Use |
|------------|-----|
| transform every element | `map` |
| keep some elements | `filter` |
| one value from all elements | `reduce` |
| first element matching | `find` / `findIndex` |
| does any / do all match | `some` / `every` |
| is a value present | `includes` |
| side effect per element | `forEach` or `for...of` |
| transform and flatten | `flatMap` |
| stop early | `for...of` with `break`, or `some`/`find` |

---

## 8. Sorting

`sort()` sorts **in place** and returns the same array. The default comparison converts elements to **strings** and compares them by UTF-16 code units.

```js
[10, 9, 1, 100].sort();           // [1, 10, 100, 9]   ← WRONG for numbers
["b", "a", "C"].sort();           // ["C", "a", "b"]   ← uppercase first
```

Always pass a **comparator** `(a, b) => number`:

- Return **negative** → `a` comes before `b`.
- Return **positive** → `b` comes before `a`.
- Return **0** → keep relative order (sort is stable since ES2019).

```js
[10, 9, 1, 100].sort((a, b) => a - b);        // [1, 9, 10, 100]  ascending
[10, 9, 1, 100].sort((a, b) => b - a);        // [100, 10, 9, 1]  descending

["b", "a", "C"].sort((a, b) => a.localeCompare(b));   // ["a", "b", "C"]  human order

users.sort((a, b) => a.age - b.age);                   // by number field
users.sort((a, b) => a.name.localeCompare(b.name));    // by string field

// Multi-key: by age, then by name
users.sort((a, b) => a.age - b.age || a.name.localeCompare(b.name));

// Booleans: true first
items.sort((a, b) => Number(b.done) - Number(a.done));

// Dates
events.sort((a, b) => a.date - b.date);      // Date objects subtract to ms
```

**Gotcha:** `(a, b) => a > b` is wrong. It returns `true`/`false` (1/0), never negative. Results are inconsistent. Always return a signed number.

To sort without mutating: `arr.toSorted(cmp)` or `[...arr].sort(cmp)`.

---

## 9. Copying: shallow vs deep

```js
const original = [1, 2, [3, 4]];

// Shallow copies: new outer array, same inner objects
const s1 = [...original];
const s2 = original.slice();
const s3 = Array.from(original);
const s4 = original.concat();

s1[0] = 99;         // original[0] is still 1   ✓
s1[2].push(5);      // original[2] is now [3, 4, 5]  ✗ — shared inner array
```

A **shallow copy** duplicates the top level only. Nested arrays and objects are still shared references.

A **deep copy** duplicates everything:

```js
const deep = structuredClone(original);     // modern, handles nested arrays/objects/dates/maps/sets
deep[2].push(5);                             // original untouched

const viaJson = JSON.parse(JSON.stringify(original));   // older trick; loses functions, undefined, Dates become strings
```

Use `structuredClone`. It's built into Node 17+ and all modern browsers.

---

## 10. Destructuring

Extract values from an array into variables in one statement.

```js
const [first, second] = [10, 20, 30];        // first=10, second=20
const [, , third] = [10, 20, 30];            // skip with commas: third=30
const [head, ...tail] = [1, 2, 3, 4];        // head=1, tail=[2, 3, 4]
const [a = 5, b = 6] = [1];                  // a=1, b=6 (default used)
const [x, y] = [];                           // both undefined, no error
const [[p, q], r] = [[1, 2], 3];             // nested: p=1, q=2, r=3

// Swap variables
let m = 1, n = 2;
[m, n] = [n, m];                              // m=2, n=1

// Function returning multiple values
function minMax(arr) { return [Math.min(...arr), Math.max(...arr)]; }
const [min, max] = minMax([3, 1, 4]);

// In loops
for (const [i, v] of arr.entries()) { ... }
for (const [key, val] of Object.entries(obj)) { ... }

// In parameters
const sumPair = ([a, b]) => a + b;
```

Destructuring works on any iterable, not just arrays: `const [c1, c2] = "hi"`.

---

## 11. Multidimensional arrays

An array of arrays. Access with two indexes: `grid[row][col]`.

```js
const grid = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
];
grid[1][2];        // 6  (row 1, column 2)
grid.length;       // 3 rows
grid[0].length;    // 3 columns
```

### Creating a grid

```js
// WRONG: every row is the same array
const bad = new Array(3).fill(new Array(3).fill(0));
bad[0][0] = 1;     // changes ALL rows

// RIGHT: a fresh array per row
const rows = 3, cols = 3;
const grid = Array.from({ length: rows }, () => new Array(cols).fill(0));
```

### Iterating

```js
for (let r = 0; r < grid.length; r++) {
  for (let c = 0; c < grid[r].length; c++) {
    console.log(r, c, grid[r][c]);
  }
}
// or
for (const row of grid) for (const cell of row) { ... }
// or
grid.forEach((row, r) => row.forEach((cell, c) => { ... }));
```

### Transpose

```js
const transposed = grid[0].map((_, c) => grid.map(row => row[c]));
```

---

## 12. Array-likes and iterables

An **array-like** is an object with `length` and indexed properties but none of the array methods: `arguments`, DOM `NodeList`, strings. An **iterable** is anything with `[Symbol.iterator]`: arrays, strings, Maps, Sets, generators.

Convert either to a real array:

```js
Array.from(arrayLike);
[...iterable];               // spread (iterables only)
Array.prototype.slice.call(arrayLike);   // old trick
```

---

## 13. Equality and comparison

```js
[1, 2] === [1, 2];           // false (different objects)
```

To compare contents:

```js
const equal = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
// deep: JSON.stringify(a) === JSON.stringify(b) (works for simple nested data, order-sensitive)
```

---

## 14. Standard algorithms

```js
// Remove duplicates
const unique = arr => [...new Set(arr)];

// Remove duplicates by key (objects)
const uniqueBy = (arr, key) => [...new Map(arr.map(x => [x[key], x])).values()];

// Chunk into groups of n
const chunk = (arr, n) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));

// Zip two arrays
const zip = (a, b) => a.map((v, i) => [v, b[i]]);

// Shuffle (Fisher–Yates, unbiased)
const shuffle = arr => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
// (arr.sort(() => Math.random() - 0.5) is biased. Don't.)

// Sum, average, min, max
const sum = arr => arr.reduce((s, n) => s + n, 0);
const avg = arr => arr.length ? sum(arr) / arr.length : 0;
const max = arr => Math.max(...arr);          // spread fails above ~124k elements (measured, default stack)
const maxSafe = arr => arr.reduce((m, n) => n > m ? n : m, -Infinity);

// Object with max field
const oldest = people.reduce((best, p) => p.age > best.age ? p : best);

// Count occurrences
const counts = arr => arr.reduce((acc, x) => { acc[x] = (acc[x] ?? 0) + 1; return acc; }, {});

// Group by
const groupBy = (arr, fn) => arr.reduce((acc, x) => { (acc[fn(x)] ??= []).push(x); return acc; }, {});
// ES2024: Object.groupBy(arr, fn)

// Index by key
const indexBy = (arr, key) => Object.fromEntries(arr.map(x => [x[key], x]));

// Partition into [pass, fail]
const partition = (arr, pred) => arr.reduce(([p, f], x) => pred(x) ? [[...p, x], f] : [p, [...f, x]], [[], []]);

// Set operations
const intersection = (a, b) => a.filter(x => b.includes(x));
const difference = (a, b) => a.filter(x => !b.includes(x));
const union = (a, b) => [...new Set([...a, ...b])];

// Rotate left by k
const rotate = (arr, k) => [...arr.slice(k % arr.length), ...arr.slice(0, k % arr.length)];

// Flatten deep
const flatten = arr => arr.flat(Infinity);

// Last n
const lastN = (arr, n) => arr.slice(-n);

// Range
const range = (n) => Array.from({ length: n }, (_, i) => i);

// Is sorted
const isSorted = arr => arr.every((v, i) => i === 0 || arr[i - 1] <= v);

// Binary search (sorted array)
const binarySearch = (arr, target) => {
  let lo = 0, hi = arr.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] === target) return mid;
    arr[mid] < target ? (lo = mid + 1) : (hi = mid - 1);
  }
  return -1;
};
```

---

## 15. Performance notes

- `push`/`pop`: O(1). `shift`/`unshift`/`splice` at the front: O(n).
- `indexOf`/`includes`/`find`: O(n). For repeated lookups, build a `Set` or `Map` first.
- Chained `map().filter()` creates intermediate arrays. Fine for thousands of elements. For millions, one `for` loop or a single `reduce`.
- `Math.max(...hugeArray)` throws `RangeError: Maximum call stack size exceeded` once the array is large enough (124,313 elements was the largest that worked in Node 24 with the default stack; every argument occupies a stack slot). Use `reduce` or a loop.
- Sparse arrays (holes) are slow and confusing. Avoid.
- Don't use arrays as maps with string keys (`arr["name"] = 1`). Use objects or `Map`.

---

## 16. Common mistakes

- `arr.sort()` on numbers without a comparator.
- Comparator returning boolean instead of a signed number.
- Thinking `map`/`filter`/`slice` mutate. They don't.
- Thinking `sort`/`reverse`/`splice` return a copy. They mutate.
- `forEach` with `return` expecting to break.
- `reduce` without an initial value.
- `new Array(3).fill([])` or `.fill({})`: shared reference.
- Shallow copy when a deep copy was needed.
- Checking `arr.includes(obj)` for an object with equal contents.
- `for...in` on arrays.
- Modifying an array while iterating it forward with an index.
- `arr.length = 0` vs `arr = []`: the first clears the shared array; the second rebinds the variable (other references still see the old array).
- `[...arr].map(parseInt)`.
- Comparing arrays with `===`.

---

## 17. Cheat sheet

```
Create:    [a, b]  Array.from({length: n}, (_, i) => ...)  new Array(n).fill(v)  [...iter]
Read:      arr[i]  arr.at(-1)  arr.length
MUTATE:    push pop shift unshift splice sort reverse fill copyWithin
Copy/new:  slice concat [...arr] toSorted toReversed toSpliced with  structuredClone (deep)
Search:    indexOf lastIndexOf includes find findIndex findLast findLastIndex some every
Iterate:   forEach map filter reduce reduceRight flat flatMap entries keys values
Sort:      arr.sort((a, b) => a - b)   strings: (a, b) => a.localeCompare(b)
Destructure: const [a, , c = 3, ...rest] = arr;   [x, y] = [y, x];
2D:        Array.from({length: r}, () => Array(c).fill(0));   grid[row][col]
Check:     Array.isArray(x)
Dedupe:    [...new Set(arr)]
```

---

## 18. Exercises

### Beginner

1. **CRUD.** Start with `["a", "b", "c"]`. Push `"d"`, unshift `"z"`, pop, shift, then insert `"m"` at index 1 with `splice`. Print the array and the return value after each step.
2. **Access.** Given `[5, 10, 15, 20, 25]`, print the first, last (using `at`), middle, and an out-of-range index.
3. **Map, filter, reduce.** With `[1, 2, 3, 4, 5, 6]`: square every number, keep only evens, sum everything. Then chain all three: sum of squares of evens.
4. **Find.** Given the `users` array in the file, find the user named `"Grace"`, find the index of the user with id 3, check whether any user is under 18, check whether all users have an email.
5. **Sort numbers.** Sort `[100, 25, 3, 1000, 7]` ascending and descending. Show the wrong result of a bare `sort()` first.
6. **Sort strings.** Sort `["banana", "Apple", "cherry", "apple"]` alphabetically, case-insensitive, using `localeCompare`.
7. **Destructure.** From `[1, 2, 3, 4, 5]` get the first element, skip the second, get the third, and collect the rest. Swap two variables with destructuring.
8. **Copy.** Make a copy of `[1, [2, 3]]`, modify the copy's inner array, and show the original changed. Then do it with `structuredClone` and show it didn't.

### Intermediate

9. **Implement the methods.** Write `myMap`, `myFilter`, `myReduce`, `myFind`, `mySome`, `myEvery` as standalone functions using only `for` loops. Test each against the built-in.
10. **Reduce patterns.** Using `reduce` only: find the max, count occurrences of each element in `["a", "b", "a", "c", "b", "a"]`, group the `users` by role, and flatten `[[1, 2], [3], [4, 5]]`.
11. **Sort objects.** Sort `users` by age ascending, then by name within the same age. Then by role, with `"admin"` first regardless of alphabetical order.
12. **Dedupe.** Remove duplicates from `[1, 2, 2, 3, 1, 4]` two ways (Set and filter+indexOf). Then remove duplicate objects by `id` from an array of users.
13. **Chunk and zip.** Implement `chunk(arr, size)` and `zip(a, b)`. `chunk([1,2,3,4,5], 2)` → `[[1,2],[3,4],[5]]`.
14. **Grid.** Create a 4×4 grid of zeros correctly, set the diagonal to 1, print it as rows. Then show the `fill` shared-reference bug.
15. **Shuffle.** Implement Fisher–Yates. Shuffle `[1,2,3,4,5]` 10,000 times and count how often `1` lands in each position; verify it's roughly uniform. Then do the same with `sort(() => Math.random() - 0.5)` and observe the bias.
16. **Pipeline.** Given an array of orders `{ id, customer, items: [{ price, qty }], status }`, compute total revenue from `"paid"` orders using a single chain of `filter`/`flatMap`/`reduce`.
17. **Matrix ops.** Write `transpose(grid)`, `rotate90(grid)`, and `spiral(grid)` (returns elements in spiral order).

### Advanced

18. **Stable sort proof.** Create an array of 20 objects `{ group: 0|1, order: i }`, sort by `group`, and verify that within each group the `order` is still ascending. Explain what stable means.
19. **Binary search variants.** Implement `lowerBound(sortedArr, x)` (first index where `arr[i] >= x`) and `upperBound` (first index where `arr[i] > x`). Use them to count occurrences of `x` in O(log n).
20. **Two-sum and three-sum.** `twoSum(nums, target)` returns indexes of two numbers summing to target, in O(n) using a Map. `threeSum(nums)` returns all unique triplets summing to 0.
21. **Sliding window.** `maxSubarraySum(arr, k)`: the maximum sum of any `k` consecutive elements, in O(n). Then `longestUniqueSubstring(s)` using the same technique on characters.
22. **Merge intervals.** `[[1,3],[2,6],[8,10],[15,18]]` → `[[1,6],[8,10],[15,18]]`. Sort first.
23. **Kadane.** Maximum sum of any contiguous subarray (can be negative numbers). `[-2,1,-3,4,-1,2,1,-5,4]` → 6.
24. **Immutable update helpers.** Write `insertAt(arr, i, v)`, `removeAt(arr, i)`, `updateAt(arr, i, fn)`, `move(arr, from, to)`, all returning new arrays. Prove the originals are untouched.
25. **Deep equal.** Write `deepEqual(a, b)` that compares nested arrays and plain objects by content. Handle `NaN`, different key orders, and `null` vs `undefined`.
26. **Sparse arrays.** Show, with code, three differences between `[1, , 3]` and `[1, undefined, 3]` (hint: `in`, `forEach`, `map`, `length`, `Object.keys`).

---

# Expert layer

Every output below comes from the "DEEP DIVE" block at the end of `index.js` (Node 24.21).

## 19. Arrays are exotic objects

An array is an object with string keys, plus one special rule: the `length` property is kept in sync with **array indices**, which are the canonical string forms of integers from 0 to 2³² − 2.

- `arr["1"]` and `arr[1]` are the same property (property keys are strings; topic 05 §14).
- `arr[-1]`, `arr["01"]` and `arr[4294967295]` are **ordinary properties**, not elements: they do not change `length` and array methods ignore them (`Object.keys` showed `'-1'` and `'4294967295'` as non-index keys). `arr.at(-1)` is the way to read from the end.
- **Writing `length`** truncates (`[1, 2, 3, 4, 5]` → `[ 1, 2 ]` with `length = 2`) or adds holes (`length = 4` → `[ 1, 2, <2 empty items> ]`). Truncation deletes elements irreversibly.
- **Limits**: `length` is at most 2³² − 1 (`new Array(2 ** 32 - 1)` is legal and empty; `new Array(2 ** 32)` and `arr.length = -1` throw `RangeError: Invalid array length`).
- **The `Array` constructor is overloaded**: `Array(3)` is three holes, `Array(3, 4)` is `[3, 4]`, `Array("3")` is `['3']`. `Array.of(3)` always means "an array containing these values". `Array.from({ length: 3 })` gives three real `undefined`s, and `Array.from` accepts any array-like or iterable plus a mapping function.

---

## 20. Elements kinds: how V8 stores arrays

V8 tracks the **elements kind** of every array: what it contains and whether it has holes. `deep/elements-kinds.js` prints it after each operation:

| Array | Elements kind |
|-------|---------------|
| `[1, 2, 3]` | `PACKED_SMI_ELEMENTS` |
| after `push(4.5)` | `PACKED_DOUBLE_ELEMENTS` |
| after `push('x')` | `PACKED_ELEMENTS` (any value) |
| after popping both back off | `PACKED_ELEMENTS`: **transitions never go back** |
| `new Array(3)` | `HOLEY_SMI_ELEMENTS` |
| `new Array(3).fill(0)` | `PACKED_SMI_ELEMENTS` |
| `Array.from({ length: 3 }, (_, i) => i)` | `PACKED_SMI_ELEMENTS` |
| `[1, 2, 3]` then `arr[10] = 4` | `HOLEY_SMI_ELEMENTS` |
| `[1, 2, 3]` then `delete arr[1]` | `HOLEY_SMI_ELEMENTS` |
| `[1, -0, 3]`, `[1, NaN, 3]`, `[1, 2 ** 31, 3]` | `PACKED_DOUBLE_ELEMENTS` (none of these is a Smi) |
| `Float64Array.from([1, 2, 3])` | a typed array: fixed element type, no kinds |

The kinds form a lattice: SMI → DOUBLE → anything, and PACKED → HOLEY. Moves are one-way. A far-away write (`arr[50_000_000] = 1` on a million-element array) makes V8 switch to **`DICTIONARY_ELEMENTS`**, a hash table.

What it costs, summing a million small integers (median of seven runs):

| Storage | Time |
|---------|------|
| `PACKED_SMI_ELEMENTS` | 6.0 ms |
| `HOLEY_SMI_ELEMENTS` (created with `new Array(n)`, then fully filled) | 6.0 ms |
| `DICTIONARY_ELEMENTS` | **79 ms** (13×) |

So in this V8, holey-but-full arrays cost nothing measurable for a simple loop, but dictionary mode is a cliff. The practical rules: build arrays by `push` or `Array.from`/`map` rather than writing far-out indices, never use arrays as sparse maps (use `Map`), and keep element types uniform in hot numeric arrays.

---

## 21. Holes: every method has an opinion

For `const sparse = [1, , 3]`:

| Operation | Behaviour |
|-----------|-----------|
| `forEach`, `reduce`, `some`, `every` | **skip** holes (callback indices `0,2`) |
| `map` | skips the callback **and keeps the hole**: `[ 10, <1 empty item>, 30 ]` |
| `filter` | removes holes: `[ 1, 3 ]` |
| `find`, `findIndex`, `findLast` | **visit** holes as `undefined` (indices `0,1,2`) |
| `for...of`, spread, `Array.from`, `entries()` | produce `undefined` |
| `indexOf(undefined)` | `-1` (skips holes) |
| `includes(undefined)` | `true` (SameValueZero over every index) |
| `join('-')` | `'1--3'` (empty string) |
| `Object.keys` | `[ '0', '2' ]` |
| `JSON.stringify` | `[1,null,3]` |
| `flat()` | removes holes: `[1, , 2], , [3]` → `[ 1, 2, 3 ]` |
| `sort()` | sorts values, then all `undefined`s, then holes at the very end: `[ 1, 3, undefined, <1 empty item> ]` |
| `toSorted()` (and other ES2023 copying methods) | treat holes as `undefined`: `[ 1, 3, undefined, undefined ]` |

The inconsistency is historical (ES5 methods skip, ES2015+ methods do not). The only robust policy is **never create holes**: no `new Array(n)` without filling, no `delete arr[i]`, no `length` growth.

---

## 22. Sorting in depth

- **Algorithm**: V8 uses **TimSort** (since 2018): stable, O(n log n) worst case, and very fast on partially sorted data because it detects existing runs. Sorting 1,000 shuffled numbers called the comparator **8,525** times (n·log₂n ≈ 9,966); sorting the *already sorted* array called it **999** times.
- **Stability** (guaranteed since ES2019): equal elements keep their original order. Sorting `Ann 30, Bob 25, Cid 30, Dee 25` by age gives `Bob Dee Ann Cid`. Multi-key sorting can therefore be done as successive stable sorts (least significant key first) or one comparator (`a.age - b.age || a.name.localeCompare(b.name)`).
- **`undefined` goes last without consulting the comparator** (✔ no comparator call ever received `undefined`); holes go after that.
- **The comparator contract**: return negative, zero or positive, consistently (`cmp(a, b)` and `cmp(b, a)` have opposite signs; transitivity holds). A boolean comparator (`(a, b) => a > b`) returns `true`/`false`, i.e. 1 or 0, never negative: it left `[3, 1, 2, 5, 4]` completely unsorted and failed on 20 shuffled values. An inconsistent comparator gives an *implementation-defined* order, which means different results in different engines.
- **Expensive keys**: a comparator that computes a key (`toLowerCase().normalize()`, a date parse, a regex) recomputes it on every comparison: **36,364** key computations for 2,000 words. **Decorate–sort–undecorate** (the Schwartzian transform: map to `[key, item]`, sort by key, map back) computes each key **once** (2,000).
- **Locale-aware strings**: use a shared `Intl.Collator` (topic 04 §21.2), not `localeCompare` with options on every call.
- `toSorted(cmp)` (ES2023) returns a new array; `sort` mutates and returns the same array.

---

## 23. Method semantics you can rely on

- **Generic methods**: most array methods only need `length` and indexed access, so they work on any array-like via `call`: `Array.prototype.map.call("abc", (c) => c.toUpperCase())` → `[ 'A', 'B', 'C' ]`; `Array.prototype.join.call({ length: 2, 0: 'x', 1: 'y' }, '+')` → `'x+y'`.
- **`Symbol.species`**: on a subclass (`class TaggedArray extends Array`), `map`, `filter`, `slice`, `splice`, `flat`, `flatMap` and `concat` return the **subclass** (✔ `TaggedArray`, and its `tag()` method works on the result), while the ES2023 copying methods (`toSorted`, `toReversed`, `toSpliced`, `with`) deliberately return plain `Array`s.
- **Iteration bounds**: `forEach`, `map`, `filter` and friends fix the range (the original `length`) when they start, but read each element **when they reach it**: pushing during `forEach` adds nothing to the loop, while changing a later element is seen (`1,2,30` visited; array ended as `[ 1, 2, 30, 99 ]`). `for...of` instead checks `length` live (topic 06 §15.3).
- **`reduce` edges**: an empty array with no initial value throws `TypeError: Reduce of empty array with no initial value`; a one-element array with no initial value returns that element **without calling the reducer**. Always pass an initial value unless you have proven the array is non-empty.
- **`fill` with an object** puts **one** object in every slot (`[ { shared: true } ×3 ]`); use `Array.from({ length }, () => ({}))`.
- **ES2022–ES2023 additions**: `at(-1)`, `findLast`/`findLastIndex`, and copying versions `toSorted`, `toReversed`, `toSpliced(1, 1)`, `with(1, 'x')`; plus `copyWithin(0, 3)` (`[ 4, 5, 3, 4, 5 ]`) for in-place block moves.
- **Grouping (ES2024)**: `Object.groupBy` returns a **null-prototype** object (no `toString`, safe for any key), and `Map.groupBy` returns a `Map`, so keys can be any value.
- **`Array.isArray`** sees through proxies (`new Proxy([], {})` → `true`), returns `true` for `Array.prototype` itself (it is an array), and `false` for array-likes.

---

## 24. Typed arrays and binary data

A **typed array** is a fixed-length view of a raw **`ArrayBuffer`** with one numeric element type (`Int8`, `Uint8`, `Uint8Clamped`, `Int16`, `Uint16`, `Int32`, `Uint32`, `Float16`, `Float32`, `Float64`, `BigInt64`, `BigUint64`).

- **Views share memory**: writing `0x0102` through a `Uint16Array` and reading the same buffer through a `Uint8Array` gave bytes `2, 1`: this machine is **little-endian** (x86 and ARM are). The float64 `1` is stored as `00 00 00 00 00 00 f0 3f`. Use `DataView` with an explicit endianness when reading or writing file formats and network protocols.
- **Overflow wraps or clamps**: `Uint8Array.of(256, -1, 300)` is `[ 0, 255, 44 ]` (modulo 256), `Uint8ClampedArray.of(256, -1, 300)` is `[ 255, 0, 255 ]` (what canvas pixel data uses), `Int8Array.of(128)` is `[ -128 ]`.
- **Fixed length**: no `push`/`pop`. `subarray` creates a view on the same memory (changes show through); `slice` copies.
- **Resizable buffers (ES2024)**: `new ArrayBuffer(4, { maxByteLength: 16 })` can `resize(12)`, and views created without a length track it (the view grew to 12). `buffer.transfer()` moves the memory to a new buffer and **detaches** the old one (`byteLength` 0, `detached: true`), the zero-copy way to hand data to a worker.
- **Memory for one million numbers** (heap plus array buffers, measured):

| Representation | MB |
|----------------|----|
| `Array` of small integers (Smi) | 7.6 |
| `Array` of doubles (unboxed double storage) | 7.6 |
| `Array` of `{ x }` objects | **53.4** |
| `Float64Array` | 7.6 |
| `Int32Array` | 3.8 |
| `Uint8Array` | 1.0 |

  Wrapping numbers in objects costs about 7×. Typed arrays win when the element type is narrower than 64 bits, when data must be passed to WebGL, WebAssembly, workers, files or sockets, and when you want guaranteed unboxed storage that no stray string can de-optimise.

---

## 25. Complexity traps, measured

| Task (sizes as stated) | Slow way | Fast way |
|------------------------|----------|----------|
| drain a 20,000-element queue | `shift()` each time: **36.9 ms** (O(n) per shift) | `pop()`: 1.0 ms, or keep a head index: 0.8 ms |
| 10,000 membership tests in 10,000 items | `includes`: **13.7 ms** (O(n·m)) | build a `Set` once, then `has`: 0.4 ms |
| build a 10,000-element array in `reduce` | `[...acc, x]`: **47.2 ms** (copies everything each step: O(n²)) | `acc.push(x)`: 0.3 ms |
| deduplicate 20,000 values | `filter` + `indexOf`: **38.4 ms** (O(n²)) | `[...new Set(arr)]`: 0.8 ms |
| map → filter → reduce over 1,000,000 | chained array methods: 36.5 ms | one loop: 31.7 ms; iterator helpers `arr.values().map().filter().reduce()`: 38.7 ms |

The first four are algorithmic and grow without bound; they are the ones that take production pages down when data grows. The last row shows that intermediate arrays matter much less than people fear for a single chain: about 15% here. Iterator helpers (ES2025) avoid the intermediate arrays but did not run faster in this V8; their advantage is laziness (stop early, infinite sources).

---

## 26. Expert cheat sheet

```
indices      canonical integers 0 … 2**32-2 · arr["1"] === arr[1] · arr[-1], arr["01"] are plain props · at(-1) for the end
length       writable: shrinks (deletes) or grows (holes) · max 2**32-1 · Array(3) holes vs Array.of(3) vs Array.from({ length })
kinds        PACKED_SMI → PACKED_DOUBLE → PACKED_ELEMENTS; PACKED → HOLEY; never back · -0, NaN, 2**31 → DOUBLE
             far-out index writes → DICTIONARY (13× slower sum) · holey-but-full cost ~nothing here
holes        skipped: forEach/reduce/some/every/indexOf · kept: map · removed: filter/flat · undefined: for-of/spread/find/includes/toSorted
             sort: values, then undefineds, then holes · JSON → null · policy: never create holes
sorting      TimSort, stable · ~n log n comparisons, n-1 on sorted input · undefined last without comparator calls
             comparator must return a signed number consistently (a > b is broken) · decorate-sort-undecorate for costly keys
methods      generic via call on array-likes · species: map/filter/slice/concat return subclasses, toSorted/with return Array
             forEach/map fix the range at start, read values live · reduce: [] throws without init, [x] skips the reducer
             fill(obj) shares one object · Object.groupBy → null-prototype object · Map.groupBy → Map
typed        views share an ArrayBuffer · little-endian here · Uint8 wraps, Uint8Clamped clamps · subarray shares, slice copies
             resizable ArrayBuffer + transfer() · 1M numbers: Array 7.6 MB, objects 53 MB, Int32Array 3.8 MB, Uint8Array 1 MB
traps        shift in loops · includes in loops → Set · [...acc, x] in reduce · filter+indexOf dedupe · spread > ~124k args
```

---

## 27. Expert exercises

19. **Kinds detective.** Using `--allow-natives-syntax` and `%DebugPrint`, find operations that produce each of these kinds from a `PACKED_SMI` start: `PACKED_DOUBLE`, `PACKED_ELEMENTS`, `HOLEY_SMI`, `HOLEY_DOUBLE`, `HOLEY_ELEMENTS`, `DICTIONARY`. Then find the threshold write index at which a 1,000-element array switches to dictionary mode.
20. **Hole policy linter.** Write `findHoles(value)` that walks any nested data (arrays inside objects inside arrays) and reports the path of every hole. Then write `densify(value)` that replaces holes with `undefined` without changing anything else, and test both against every row of §21's table.
21. **Sort correctness.** Write `checkComparator(cmp, samples)` that tests antisymmetry, transitivity and consistency on all pairs and triples of `samples`, and use it to catch three broken comparators (boolean return, `a.name > b.name ? 1 : -1` without the equal case, a comparator that reads `Date.now()`).
22. **Schwartzian transform helper.** Write `sortBy(array, keyFn, compareKeys)` that computes each key once, is stable, handles `undefined` keys (last), and returns a new array. Benchmark against an inline comparator for 100,000 items with an expensive key.
23. **Species surprise.** Create `class Money extends Array` whose constructor requires a currency argument. Show which methods break (`map`, `filter`) because of `Symbol.species`, and fix it with `static get [Symbol.species]() { return Array; }`. Explain the trade-off.
24. **Binary reader.** Using `DataView`, parse a hand-built buffer containing a little-endian `uint32` record count followed by records of `{ id: uint32, price: float64, flags: uint8 }`. Write the matching writer and round-trip 1,000 random records.
25. **Queue without shift.** Implement a `Queue` class backed by an array and a head index that compacts itself occasionally, with `enqueue`, `dequeue`, `peek`, `size` all O(1) amortised. Benchmark one million operations against an array using `push`/`shift`.
26. **Typed-array statistics.** Store one million prices in a `Float64Array` and compute mean, variance (Welford's online algorithm), min, max and a 100-bucket histogram in one pass. Compare memory and time against the same with an array of `{ price }` objects.

---

## Further reading

- V8 blog, "Elements kinds in V8": https://v8.dev/blog/elements-kinds
- V8 blog, "Getting things sorted in V8" (TimSort): https://v8.dev/blog/array-sort
- MDN Typed arrays: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Typed_arrays
- MDN `ArrayBuffer.prototype.resize` / `transfer`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/ArrayBuffer
- ECMAScript array exotic objects: https://tc39.es/ecma262/#sec-array-exotic-objects

## Further reading (foundations)

- MDN Array: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array
- MDN Destructuring: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Destructuring_assignment
- MDN structuredClone: https://developer.mozilla.org/en-US/docs/Web/API/structuredClone
- Array method cheat sheet (does it mutate?): https://doesitmutate.xyz/
