# 06. Control Flow

**What you will learn:** how to make programs decide and repeat. `if`/`else`, `switch`, every kind of loop, `break`, `continue`, labels, and the patterns that use them. After this you can express any algorithm's structure.

**Prerequisites:** topics 01–05.

**How this topic is organised:** §1–§12 are the foundations, with their own cheat sheet and exercises. §13–§21 are the expert layer: completion values and how `finally` overrides them, `switch` evaluation rules, the iterator protocol behind `for...of` (including cleanup on early exit), mutation during iteration, the exact `for...in` order, measured loop performance, stack limits and the absence of tail calls in V8, and state machines as an alternative to tangled conditions.

---

## 1. Why control flow

So far every program ran top to bottom, once. Real programs **branch** (do different things depending on data) and **repeat** (do the same thing many times). Control flow statements are how you express that.

There are only three fundamental structures in all of programming:

1. **Sequence**: do A, then B, then C. (Default.)
2. **Selection**: if X, do A, otherwise do B.
3. **Iteration**: while X, keep doing A.

Everything else is a convenience built on these.

---

## 2. Blocks

A **block** is zero or more statements inside `{ }`. Control flow statements operate on blocks.

```js
{
  const inner = 1;
  console.log(inner);
}
// inner is not visible here (block scope, topic 08)
```

Variables declared with `let`/`const` inside a block are visible only inside it.

---

## 3. `if`, `else if`, `else`

```js
if (condition) {
  // runs if condition is truthy
}

if (condition) {
  // ...
} else {
  // runs if condition is falsy
}

if (a) {
  // ...
} else if (b) {
  // checked only if a was falsy
} else if (c) {
  // checked only if a and b were falsy
} else {
  // none matched
}
```

The condition is any expression. It's converted to boolean using the truthy/falsy rules (topic 05). You don't need to write `=== true`.

```js
if (user) { ... }              // user is not null/undefined/""/0/false/NaN
if (items.length) { ... }      // array is non-empty
if (!name) { ... }             // name is falsy
if (count > 0 && isReady) { ... }
```

### 3.1 Braces

Braces are optional for a single statement:

```js
if (x > 5) console.log("big");
```

**Always use braces.** The no-brace form causes real bugs when someone adds a second line:

```js
if (x > 5)
  console.log("big");
  cleanup();         // NOT part of the if. Always runs. Indentation lies.
```

### 3.2 Guard clauses (early return)

Deeply nested ifs are hard to read. Flip the condition and return early instead:

```js
// Nested:
function processUser(user) {
  if (user) {
    if (user.isActive) {
      if (user.balance > 0) {
        return charge(user);
      }
    }
  }
  return null;
}

// Guard clauses:
function processUser(user) {
  if (!user) return null;
  if (!user.isActive) return null;
  if (user.balance <= 0) return null;
  return charge(user);
}
```

Same logic, flat structure. Handle the exceptional cases first, then the main path with no indentation.

### 3.3 `if` is a statement, not an expression

You cannot write `const x = if (...) ...`. For choosing a value, use the ternary (topic 05) or assign inside branches:

```js
let label;
if (score >= 50) {
  label = "pass";
} else {
  label = "fail";
}
// or
const label = score >= 50 ? "pass" : "fail";
```

---

## 4. `switch`

Compares one value against several cases using `===`.

```js
switch (expression) {
  case value1:
    // runs if expression === value1
    break;
  case value2:
    // runs if expression === value2
    break;
  default:
    // runs if nothing matched
}
```

### 4.1 Fallthrough

Without `break`, execution **falls through** into the next case's code, regardless of whether it matches. This is the number one switch bug.

```js
const day = "tue";
switch (day) {
  case "mon":
    console.log("Monday");
  case "tue":
    console.log("Tuesday");     // runs
  case "wed":
    console.log("Wednesday");   // ALSO runs (fell through)
    break;
  case "thu":
    console.log("Thursday");    // doesn't run (break above)
}
```

Fallthrough is occasionally used on purpose to group cases:

```js
switch (day) {
  case "sat":
  case "sun":
    console.log("weekend");
    break;
  default:
    console.log("weekday");
}
```

If you fall through deliberately, add a comment `// falls through` so readers know it's intentional.

### 4.2 `default` placement

`default` is usually last but can go anywhere. It's only reached if no case matched (or by fallthrough).

### 4.3 Block scope in cases

All cases share one scope. Declaring `const x` in two cases is a SyntaxError. Wrap case bodies in braces if you need local variables:

```js
switch (op) {
  case "add": {
    const result = a + b;
    return result;
  }
  case "sub": {
    const result = a - b;
    return result;
  }
}
```

### 4.4 `switch (true)` pattern

For range checks, some people write:

```js
switch (true) {
  case score >= 90: grade = "A"; break;
  case score >= 80: grade = "B"; break;
  default: grade = "F";
}
```

It works (each case is compared `=== true`) but an if/else chain is clearer. Know the pattern; don't adopt it.

### 4.5 When to use switch

When you compare **one value** against **many constant alternatives** (string commands, enum-like codes, status values). For ranges, complex conditions, or two or three branches, use if/else. An object lookup is often cleaner than switch for simple mappings:

```js
const messages = { 200: "OK", 404: "Not Found", 500: "Server Error" };
const msg = messages[status] ?? "Unknown";
```

---

## 5. Loops

### 5.1 `while`

Repeats while the condition is truthy. The condition is checked **before** each iteration, so the body might run zero times.

```js
let i = 0;
while (i < 3) {
  console.log(i);
  i++;
}
// 0, 1, 2
```

Use `while` when you don't know in advance how many iterations you need: reading input until a sentinel, retrying until success, walking a linked structure.

**Infinite loop:** if the condition never becomes falsy, the program hangs. Every `while` needs something inside that moves it toward the exit (or a `break`).

```js
while (true) {
  const input = getNext();
  if (input === "quit") break;
  handle(input);
}
```

`while (true)` with `break` is a legitimate idiom for "loop until I say stop."

### 5.2 `do...while`

Like `while`, but the condition is checked **after** the body, so the body always runs at least once.

```js
let attempt = 0;
do {
  attempt++;
  console.log("attempt", attempt);
} while (attempt < 3);
```

Use when the body must run once before you can decide whether to continue (prompting a user, generating a value then checking it). Note the semicolon after `while (...)`.

### 5.3 `for`

The counting loop. Three parts separated by semicolons:

```js
for (initialization; condition; update) {
  body
}

for (let i = 0; i < 5; i++) {
  console.log(i);
}
// 0 1 2 3 4
```

Execution order:
1. `initialization` runs once.
2. `condition` is checked. If falsy, exit.
3. `body` runs.
4. `update` runs.
5. Back to step 2.

Any part can be omitted (keep the semicolons): `for (;;)` is an infinite loop.

Common forms:

```js
for (let i = 0; i < arr.length; i++)        // forward through array
for (let i = arr.length - 1; i >= 0; i--)   // backward
for (let i = 0; i < 10; i += 2)             // step by 2
for (let i = 0, j = 9; i < j; i++, j--)     // two counters (comma operator)
```

The `let i` is scoped to the loop; each iteration gets a fresh `i` (matters for closures, topic 08). `var i` would leak out of the loop.

**Off-by-one:** `i < arr.length` visits indexes 0 to length−1 (correct). `i <= arr.length` visits one past the end (`undefined`). The most common loop bug in existence. When you see `<=`, check it twice.

### 5.4 `for...of`

Iterates over the **values** of any iterable: arrays, strings, Maps, Sets, generators, NodeLists.

```js
for (const item of [10, 20, 30]) {
  console.log(item);
}
// 10 20 30

for (const ch of "abc") {
  console.log(ch);
}
// a b c

for (const [key, value] of Object.entries({ a: 1, b: 2 })) {
  console.log(key, value);
}
// a 1, b 2
```

**This is the loop to use for arrays** when you don't need the index. It's clearer than `for (let i...)` and has no off-by-one risk.

If you need the index too:

```js
for (const [i, item] of arr.entries()) {
  console.log(i, item);
}
```

`for...of` does **not** work on plain objects (they aren't iterable). Use `Object.keys/values/entries`.

### 5.5 `for...in`

Iterates over the **enumerable property keys** of an object, including inherited ones. Keys are strings.

```js
const obj = { a: 1, b: 2 };
for (const key in obj) {
  console.log(key, obj[key]);
}
// a 1, b 2
```

**Don't use `for...in` on arrays.** It gives string indexes (`"0"`, `"1"`), includes any extra properties added to the array, and order isn't guaranteed by spec for non-index keys.

```js
const arr = [10, 20];
arr.extra = "oops";
for (const k in arr) console.log(k);   // "0", "1", "extra"  — and k is a string
```

In practice `for...in` is rarely needed. `for (const key of Object.keys(obj))` does the same without inherited properties, and `Object.entries` gives key and value together.

### 5.6 Comparison

| Loop | Use when |
|------|----------|
| `for (let i...)` | you need the index, or a numeric range, or to step by more than 1 |
| `for...of` | iterating values of an array/string/iterable (default choice) |
| `for...in` | iterating keys of a plain object (prefer `Object.keys`) |
| `while` | unknown iteration count, condition-driven |
| `do...while` | body must run at least once |
| array methods (`forEach`, `map`, `filter`…) | transforming data (topic 09) |

---

## 6. `break` and `continue`

**`break`** exits the innermost loop (or switch) immediately.

```js
for (const n of [1, 3, 5, 6, 7]) {
  if (n % 2 === 0) {
    console.log("first even:", n);
    break;          // stop looking
  }
}
```

**`continue`** skips the rest of the current iteration and moves to the next.

```js
for (let i = 0; i < 5; i++) {
  if (i === 2) continue;   // skip 2
  console.log(i);
}
// 0 1 3 4
```

Both work in all loop types. In a `for` loop, `continue` still runs the update expression.

### 6.1 Labels

A label names a loop so `break`/`continue` can target an **outer** loop from inside an inner one.

```js
outer: for (let i = 0; i < 3; i++) {
  for (let j = 0; j < 3; j++) {
    if (j === 1) continue outer;   // next i, skipping rest of inner loop
    if (i === 2) break outer;      // exit both loops
    console.log(i, j);
  }
}
// 0 0
// 1 0
```

Without a label, `break` only exits the inner loop. Labels are rare; a function with `return` is often cleaner. But know they exist.

---

## 7. Nested loops

A loop inside a loop. The inner loop runs completely for each iteration of the outer.

```js
for (let row = 1; row <= 3; row++) {
  for (let col = 1; col <= 3; col++) {
    process.stdout.write(`${row * col}\t`);
  }
  console.log();
}
// 1  2  3
// 2  4  6
// 3  6  9
```

Total iterations = outer × inner. Three nested loops of 1000 is a billion iterations. Be aware of cost.

Common uses: 2D grids, comparing every pair in an array (`for i, for j > i`), generating combinations.

---

## 8. Loop patterns

Memorize these. They're the building blocks of nearly every algorithm.

### Accumulate

```js
let sum = 0;
for (const n of nums) sum += n;

let longest = "";
for (const w of words) if (w.length > longest.length) longest = w;
```

### Count matching

```js
let count = 0;
for (const n of nums) if (n > 10) count++;
```

### Find first (with early exit)

```js
let found = null;
for (const user of users) {
  if (user.id === target) {
    found = user;
    break;
  }
}
```

### Build a new collection

```js
const doubled = [];
for (const n of nums) doubled.push(n * 2);

const evens = [];
for (const n of nums) if (n % 2 === 0) evens.push(n);
```

### Check all / check any

```js
let allPositive = true;
for (const n of nums) {
  if (n <= 0) { allPositive = false; break; }
}

let anyNegative = false;
for (const n of nums) {
  if (n < 0) { anyNegative = true; break; }
}
```

### Index-based with lookahead/lookbehind

```js
for (let i = 1; i < arr.length; i++) {
  if (arr[i] < arr[i - 1]) console.log("not sorted at", i);
}
```

### Retry loop

```js
let attempts = 0;
let success = false;
while (!success && attempts < 3) {
  attempts++;
  success = tryOperation();
}
```

### Process until sentinel

```js
let line;
while ((line = readNextLine()) !== null) {
  handle(line);
}
```

### Countdown

```js
for (let i = 10; i > 0; i--) console.log(i);
```

### Two-pointer

```js
let left = 0, right = arr.length - 1;
while (left < right) {
  // compare arr[left] and arr[right], move pointers
  left++;
  right--;
}
```

Topic 09 shows how array methods (`map`, `filter`, `reduce`, `find`, `some`, `every`) express most of these in one line. Learn the loop version first so you understand what the methods do.

---

## 9. Truthiness in conditions (recap)

Every condition is converted to a boolean. Falsy: `false 0 -0 0n "" null undefined NaN`. Everything else truthy.

Idioms that rely on this:

```js
if (str)             // non-empty string
if (arr.length)      // non-empty array  (NOT `if (arr)`: empty array is truthy)
if (obj)             // not null/undefined
if (!value)          // value is "missing" in the loose sense
if (n)               // n is non-zero  (careful: 0 might be valid)
```

When `0` or `""` are valid values, check explicitly: `if (n !== undefined)`, `if (str !== null)`.

---

## 10. Common mistakes

- `=` instead of `===` in a condition.
- Missing `break` in `switch` causing fallthrough.
- `i <= arr.length` (off-by-one). Should be `<`.
- Modifying an array while looping over it with an index (elements shift, items get skipped). Loop backwards or build a new array.
- Infinite `while` because the loop variable isn't updated.
- `for...in` on arrays.
- `for...of` on a plain object (TypeError: not iterable).
- No braces on `if` with a second line that's visually indented but not part of the if.
- Deep nesting instead of guard clauses.
- `continue` in a `do...while` jumping to the condition check, not to the top (that's correct behaviour but surprises people).
- Declaring `const` in two `switch` cases without braces.

---

## 11. Cheat sheet

```
if (c) {...} else if (c2) {...} else {...}
cond ? a : b                          expression form

switch (v) { case x: ...; break; default: ... }   uses ===, needs break

for (let i = 0; i < n; i++) {...}     index / count
for (const v of iterable) {...}       values (arrays, strings, Map, Set)
for (const k in obj) {...}            keys of object (prefer Object.keys)
while (c) {...}                       check first
do {...} while (c);                   run once, then check

break           exit loop/switch
continue        next iteration
label: for ...  break label / continue label for outer loops

Falsy: false 0 -0 0n "" null undefined NaN
```

---

## 12. Exercises

### Beginner

1. **FizzBuzz.** Print 1 to 30, but for multiples of 3 print `Fizz`, multiples of 5 print `Buzz`, multiples of both print `FizzBuzz`.
2. **Sum and average.** Loop over `[4, 8, 15, 16, 23, 42]` and print the sum and the average.
3. **Countdown.** Print 10 down to 1 with a `while` loop, then "Liftoff!".
4. **Day of week.** Write `dayName(n)` using `switch`: 0 → Sunday … 6 → Saturday, anything else → "Invalid".
5. **Grade.** Write `grade(score)` with if/else if: 90+ A, 80+ B, 70+ C, 60+ D, else F. Handle scores outside 0–100 by returning "Invalid".
6. **Characters.** Loop over the string `"hello world"` with `for...of` and count the vowels.
7. **Multiplication table.** Print a 5×5 multiplication table using nested loops.

### Intermediate

8. **Primes.** Print all prime numbers below 100. Use a nested loop and `break` as soon as a divisor is found.
9. **First duplicate.** Given an array, find the first value that appears twice using nested loops and labels (or a flag) to exit both loops as soon as it's found.
10. **Collatz.** Write `collatzSteps(n)`: while n ≠ 1, if even n = n/2, else n = 3n+1. Return the step count. Use a `while` loop. Test with 27 (111 steps).
11. **Pattern.** Print this pyramid with nested loops and `repeat`:
    ```
        *
       ***
      *****
     *******
    ```
12. **Skip and stop.** Loop over `[3, -1, 7, 0, 12, -5, 8, 100, 4]`. Skip negatives with `continue`, stop entirely when you hit a value over 50 with `break`, and sum the rest. Print the sum and how many values were included.
13. **Digit reversal.** Reverse an integer using `%` and `Math.floor` in a `while` loop (no strings): 1234 → 4321.
14. **do...while.** Simulate rolling two dice until you get doubles. Count the rolls. Explain in a comment why `do...while` fits better than `while` here.
15. **Object iteration.** Given `{ apples: 3, pears: 0, plums: 7 }`, use `for...in` to print each fruit and count, skipping fruits with zero count. Then do it again with `for...of` and `Object.entries`.

### Advanced

16. **Matrix operations.** Given a 2D array (3×3), write loops to: print it as a grid, compute the sum of each row, the sum of each column, and the two diagonals. Then transpose it (swap rows and columns) into a new array.
17. **Binary search.** Implement `binarySearch(sortedArr, target)` with a `while` loop and two pointers. Return the index or −1. Count how many iterations it takes for an array of 1000 elements and explain why it's so few.
18. **Bubble sort.** Implement bubble sort with nested loops. Add an optimization: if a full pass makes no swaps, stop early. Count the swaps.
19. **Sieve of Eratosthenes.** Find all primes below 1000 using the sieve algorithm (array of booleans, mark multiples). Compare the time with the trial-division approach from exercise 8 using `console.time`.
20. **State machine.** Implement a traffic light simulator with `switch`: states `green → yellow → red → green`. Run it for 10 ticks, printing the state each tick. Then add a "flashing" state entered by an `emergency` flag that returns to `red` after 2 ticks.
21. **Flatten without recursion.** Given a nested array like `[1, [2, [3, [4]]]]`, flatten it completely using a `while` loop and a stack (array used with `push`/`pop`), no recursion and no `.flat()`.
22. **Loop invariant.** Take your bubble sort and add `console.assert` calls inside the loops that check an invariant (e.g. after pass k, the last k elements are sorted). Explain in a comment what an invariant is and why it helps prove correctness.

---

# Expert layer

Every output below comes from the "DEEP DIVE" block at the end of `index.js` (Node 24.21).

## 13. Completion values and `finally`

### 13.1 Every statement has a result

The specification evaluates statements to **completion records**: a type (`normal`, `return`, `break`, `continue`, `throw`), an optional value, and an optional label. You never handle them directly, but they surface in two places: `eval` (and the REPL, and the browser console) prints the **completion value** of the last statement, and `try`/`finally` combines completion records in ways that surprise people.

| Script (via indirect `eval`) | Completion value |
|------------------------------|------------------|
| `if (true) 1; else 2` | `1` |
| `for (let i = 0; i < 3; i++) i * 10` | `20` (the last iteration's value) |
| `1; for (;false;);` | `undefined` (a loop that never runs produces `undefined`, not the previous `1`) |
| `1; { }` | `1` (an empty block keeps the previous value) |
| `switch (2) { case 2: 'two'; }` | `"two"` |
| `try { 'try' } finally { 'finally' }` | `"try"` (a normally-completing `finally` does not replace the value) |
| `let x = 5` | `undefined` (declarations have no value) |
| `do { 'body' } while (false)` | `"body"` |

This is why the REPL prints `undefined` after `let x = 5` and why the stage-1 "do expressions" proposal (`let x = do { if (a) 1; else 2 }`) can turn statements into expressions: the values already exist in the spec.

### 13.2 How `finally` combines completions

`finally` always runs, and **if `finally` itself completes abruptly (with `return`, `throw`, `break` or `continue`), its completion replaces the one from `try`/`catch`**:

| Code | Result |
|------|--------|
| `try { return "from try" } finally { return "from finally" }` | `"from finally"` |
| `try { throw new Error("lost") } finally { return "…" }` | returns normally; **the error vanishes** |
| `for (;;) { try { throw … } finally { break } }` | the loop exits normally; the exception is cancelled |
| `let v = "original"; try { return v } finally { v = "changed" }` | returns `"original"`: the return value was evaluated before `finally` ran (order: return expression → finally) |

Never `return`, `break` or `continue` out of a `finally` block (ESLint's `no-unsafe-finally`): it silently discards errors. `finally` is for cleanup only: releasing locks, closing files, restoring state, stopping timers.

---

## 14. `switch` in depth

- **Case expressions are evaluated lazily, in order, until one matches** (✔ `case A → case B → B body`; `case C` was never evaluated). They can be any expressions, including calls with side effects, which is legal and a terrible idea.
- **Matching uses `===`**: `switch ('1') { case 1: }` does not match, and `switch (NaN) { case NaN: }` never matches.
- **`default` is tested last but executes from its position**: with `case 1: …; default: …; case 2: …; break;`, the value 2 runs only `case 2`, while 3 runs `default` *and falls through* into `case 2` (✔ `3:default, 3:two`). Put `default` last.
- **All cases share one block** (topic 02 §12.4): a `let x` declared in `case 0` is in scope but uninitialised in `case 1`, so `x = 1` there throws `ReferenceError: Cannot access 'x' before initialization`. Wrap each case body that declares variables in `{ }`.
- **Performance**: V8 compiles dense integer cases into a jump table and string cases into comparisons; for a handful of cases the choice between `switch`, `if` chains and a lookup object is about readability, not speed.
- **Lookup tables** (`handlers[kind](shape)`) replace long switches and are open to extension, but plain objects inherit from `Object.prototype`: `handlers["toString"]` exists. Check with `Object.hasOwn`, use `Object.create(null)`, or use a `Map`.
- **Exhaustiveness**: end every `switch` over a closed set of values with `default: throw new Error(\`unhandled kind: ${s.kind}\`)`, and in TypeScript assign the value to a `never`-typed variable there so the compiler reports a missing case (topic 21).

---

## 15. Loops: the semantics behind the syntax

### 15.1 Per-iteration bindings, the fine print

`for (let i = …; …; …)` copies `i` into a fresh binding for each iteration (topic 02 §12.3). The copying starts **after** the initialiser runs, so a closure created **in the initialiser** captures the initial binding forever:

```js
for (let i = 0, f = () => i; i < 3; i++) { captured = f; }
captured();   // 0, not 3
```

Closures created in the body see their own iteration's copy (`0,1,2`).

### 15.2 `for...of` is the iterator protocol

`for (const v of x)` calls `x[Symbol.iterator]()`, then `next()` until `done`. Crucially, if the loop exits **early** (via `break`, `return`, or an exception), it calls the iterator's **`return()`** method so the iterator can clean up: close a file, release a database cursor, stop a generator.

| How the loop ends | Calls observed |
|-------------------|----------------|
| `break` after 2 values | `next() #1 → next() #2 → return()` |
| an exception on the first value | `next() #1 → return()` |
| runs to completion | 6 × `next()`, **no** `return()` (nothing to clean up) |
| `const [first] = iterable` | destructuring also calls `return()` after taking what it needs |

Generators get this for free: `return()` resumes the generator as if `return` were executed at the paused `yield`, so its `finally` blocks run (topic 15).

### 15.3 Mutating what you iterate

| Collection | Change during the loop | Observed behaviour |
|------------|-----------------------|-------------------|
| Array (`for...of`, `for` with live `length`) | `push` | the loop **sees** new elements (6 visits for 3 + 3 pushed); unbounded pushing never ends |
| Array | `splice` / remove | indexes shift: skipped elements (the foundations' backward-removal example) |
| `Map` | `delete` an unvisited key, `set` a new key | deleted entries are skipped, new entries **are** visited (`a,c,d`) |
| `Set` | delete the current value, add another | the loop continues as long as there is something new (5 visits) |
| object with `for...in` | delete an unvisited property | not visited; added properties may or may not be visited (unspecified) |

Safe patterns: iterate over a snapshot (`[...map.keys()]`), build a new collection (`filter`), or iterate backwards when removing by index.

### 15.4 `for...in`, precisely

`for...in` visits **enumerable string-keyed** properties, own **and inherited**, in this order (✔ for an object created with `b, 2, a, 1, -1, 01, 10` and a symbol):

1. **Integer-like keys** ("array indices": canonical non-negative integers below 2³² − 1) in **ascending numeric order**: `1, 2, 10`.
2. Other string keys in **insertion order**: `b, a, -1, 01` (`"-1"` and `"01"` are not canonical integers).
3. Then the prototype's enumerable keys: `inherited`.

Symbols and non-enumerable properties are skipped (`Reflect.ownKeys` showed 9 own keys including the symbol and the hidden one). `Object.keys` has the same order but stops at own properties. Two consequences: objects used as maps with numeric-looking IDs **reorder** them (use `Map`), and `for...in` over an array yields **string** indices plus anything enumerable added to `Array.prototype` (✔ `0, 1, polluted`). Use `for...of`, `Object.keys`, or `Object.entries` instead.

### 15.5 Labels

A label can mark any statement. `break label` works on **blocks** too (✔ a labelled block exited early with `'jumped'`), which is occasionally cleaner than a flag variable. `continue label` must target a loop (`SyntaxError: Illegal continue statement: 'lbl' does not denote an iteration statement`). A labelled `break outer` out of nested loops is the idiomatic way to stop a 2-D search (✔ found at `[1, 1]`), though extracting a function and using `return` is usually clearer.

---

## 16. Loop performance, measured

Summing 2 million numbers, after three warm-up runs, median of five:

| Loop | Median |
|------|--------|
| `for (let i = 0; i < a.length; i++)` | 2.0 ms |
| `while` with an index | 1.9 ms |
| `for` over a `Float64Array` | 2.0 ms |
| `for...of` | 15.3 ms |
| `forEach` | 17.1 ms |
| `reduce` | 17.0 ms |

What to take from it:

- In this run, on this V8, the indexed loops were about **7× faster** than `for...of`, `forEach` and `reduce` for a tight numeric reduction over 2 million elements. The gap comes from iterator and callback overhead that the optimiser did not fully remove here; it changes between V8 versions and element kinds, so measure your own hot path.
- For everyday code (tens to thousands of elements, real work in the body) the difference is noise. Choose by **readability and capability**: `for...of` for most iteration, array methods for transformations, `for` with an index when you need the index, a step other than 1, backward iteration, or the last drop of speed.
- Real differences come from algorithms (an O(n²) nested search vs a `Set` lookup), allocation in the loop body, and data layout (typed arrays for numeric work).
- `forEach` cannot `break`, does not await promises (topic 13), and skips holes.
- Caching `a.length` in a variable (`for (let i = 0, n = a.length; …)`) is a habit from old engines; V8 hoists it already.

Benchmarking rules applied here: warm up first (JIT tiers, topic 01 §11.2), take the median of several runs, return or use the result so the work cannot be eliminated, and keep the machine otherwise idle.

---

## 17. Recursion, stack limits and the missing tail calls

- Each call adds a frame to the call stack. A trivial recursive function overflowed after **10,370** frames here: `RangeError: Maximum call stack size exceeded`. The limit depends on frame size (more locals, fewer frames) and the stack size, which `node --stack-size=4000` raised to about **42,500** frames for the same function. Raising it beyond what the operating system gives the main thread crashes the process with a segmentation fault instead of a catchable error.
- **No proper tail calls in V8**: ES2015 specified that calls in tail position in strict mode should not grow the stack, but only Safari's JavaScriptCore implements it. A strict-mode tail-recursive `sum(100000)` still overflows in Node (✔). Do not rely on tail recursion.
- **Workarounds**: rewrite as a loop (`sumLoop(100000)` is `5000050000`); use a **trampoline** (the function returns a thunk instead of calling itself, and a loop keeps calling thunks: same result without stack growth); or manage an **explicit stack** for tree and graph traversal. A 50,001-node-deep chain overflowed the recursive tree sum but summed fine with an explicit stack (✔ `50001`).
- Recursion remains the clearest way to express naturally recursive algorithms (parsers, tree walks, divide and conquer) when depth is bounded (balanced trees, nested JSON from a trusted source). Untrusted, unbounded depth (user-supplied nested JSON, linked lists) needs an iterative version or a depth limit.

---

## 18. State machines instead of flag soup

Control flow that depends on several booleans (`isPaid && !isShipped && !isRefunded…`) grows into impossible combinations. A **finite state machine** makes the legal states and transitions explicit data:

```js
const orderMachine = {
  initial: "cart",
  states: {
    cart:            { placeOrder: "awaitingPayment", abandon: "abandoned" },
    awaitingPayment: { paymentSucceeded: "paid", paymentFailed: "cart", timeout: "abandoned" },
    paid:            { ship: "shipped", refund: "refunded" },
    shipped:         { deliver: "delivered", returnRequested: "returning" },
    returning:       { received: "refunded" },
    delivered: {}, refunded: {}, abandoned: {},
  },
};
function transition(machine, state, event) {
  const next = machine.states[state]?.[event];
  if (!next) throw new Error(`event "${event}" is not allowed in state "${state}"`);
  return next;
}
```

Running the events `placeOrder, paymentFailed, placeOrder, paymentSucceeded, ship, deliver` gives `cart → awaitingPayment → cart → awaitingPayment → paid → shipped → delivered`; shipping a delivered order throws. Because the machine is data, you can **analyse** it: `index.js` computes the terminal states (`delivered, refunded, abandoned`) and proves every state is reachable from `cart`. Libraries such as XState add guards, actions, nested and parallel states, and visualisers. Checkout flows, UI wizards, connection lifecycles and payment processing are all state machines whether or not the code admits it.

---

## 19. Writing control flow for readers

- **Guard clauses first**: handle invalid input and edge cases at the top with early `return`/`throw`, so the main path is not nested.
- **One level of abstraction per function**: a loop whose body is ten lines usually wants a named helper.
- **Prefer expressions where the language allows**: ternaries for value selection, array methods for transformations, lookup tables for mappings, but never nested ternaries more than one level deep.
- **Make impossible states unrepresentable**: a `status` field with a fixed set of values (a state machine, a TypeScript union) instead of several booleans.
- **Avoid flag variables to exit loops**: return from a helper, `break` with a label, or use `find`/`some`/`every`.
- **Loop invariants**: for non-trivial loops (two pointers, binary search), write down what is true at the start of each iteration; most off-by-one bugs are a broken invariant.

---

## 20. Expert cheat sheet

```
completion   statements have values (eval/REPL show them) · empty loop → undefined · declarations → undefined
finally      always runs · abrupt finally (return/throw/break) REPLACES try's result and swallows errors → cleanup only
             return value is evaluated before finally runs; changing the variable in finally does not change it
switch       case exprs evaluated lazily in order · === (NaN never matches) · default tested last, falls through from position
             one shared block → wrap declaring cases in { } · lookup tables: Object.hasOwn or Map · default: throw for exhaustiveness
for (let)    fresh binding per iteration · closures made in the INITIALISER see the first copy
for...of     [Symbol.iterator]() + next() · early exit (break/return/throw/destructuring) calls return() for cleanup
mutation     arrays see pushes (can loop forever) · Map/Set visit added entries, skip deleted · snapshot with [...x] to be safe
for...in     enumerable string keys, own then inherited · integer keys ascending, then insertion order · string indices on arrays
labels       break label works on blocks · continue label only on loops
speed        indexed for ≈ 7× faster than for...of/forEach/reduce in a tight 2M-element sum here · choose by clarity elsewhere
recursion    ~10k frames by default · --stack-size risky · no tail calls in V8 → loop, trampoline, explicit stack
design       guard clauses · state machines over boolean flags · invariants for tricky loops
```

---

## 21. Expert exercises

19. **Completion values.** Predict the completion value of 12 scripts of your own (loops with `break`, `continue` inside `if`, labelled blocks, `try/catch/finally` combinations), then check them with indirect `eval`. Explain the rule behind each surprise.
20. **`finally` audit.** Write a function that acquires a fake lock, does work that may throw, and releases the lock. Show three broken versions (release not in `finally`, `return` inside `finally`, release before the awaited work finishes) and the correct one. Add tests that prove the lock is always released and errors always propagate.
21. **Iterator cleanup.** Write a `readLines(file)` generator over `fs.readFileSync(...).split("\n")` that logs "opened" and, in a `finally`, "closed". Show that `break`, `throw`, destructuring `const [a, b] = readLines(f)` and `Array.from(take(readLines(f), 2))` all log "closed", and find a way of consuming it that does not.
22. **Safe mutation.** For an array, a `Map`, a `Set` and a plain object, write a loop that removes entries matching a predicate *while* iterating, and prove correctness on adversarial input (consecutive matches, all matches, none). Then rewrite each without in-place mutation.
23. **Key order.** Build an object whose keys are `"10"`, `"9"`, `"-1"`, `"1.5"`, `"01"`, `"4294967294"`, `"4294967295"`, `"b"`, `"a"` and a symbol. Predict the `for...in`, `Object.keys` and `JSON.stringify` order, verify, and explain why `"4294967295"` behaves differently from `"4294967294"`.
24. **Benchmark honestly.** Re-run §16 with arrays of 100, 10,000 and 2,000,000 elements, with integer and double elements, and with a heavier loop body. Plot (or tabulate) when the loop style matters and when it does not.
25. **Deep data.** Write `depth(json)` that returns the maximum nesting depth of a parsed JSON value without recursion, and `safeStringify(value, maxDepth)` that throws a descriptive error instead of overflowing the stack. Test with a 100,000-level nested array.
26. **Trampoline library.** Implement `trampoline(fn)` and use it to write mutually recursive `isEven`/`isOdd` that work for `n = 1_000_000`. Then show the equivalent with an explicit loop and compare speed.
27. **State machine engine.** Extend §18 with guards (`paymentSucceeded` only if `amount > 0`), entry/exit actions, and a `can(state, event)` query. Generate a Mermaid `stateDiagram` text from the machine definition, and write a test that every non-terminal state has at least one way to reach a terminal state.

---

## Further reading

- ECMAScript, "Completion Record Specification Type": https://tc39.es/ecma262/#sec-completion-record-specification-type
- ECMAScript, `for-in` and property order (`OrdinaryOwnPropertyKeys`): https://tc39.es/ecma262/#sec-ordinaryownpropertykeys
- MDN Iteration protocols: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols
- Statecharts and XState: https://stately.ai/docs
- ESLint `no-unsafe-finally`: https://eslint.org/docs/latest/rules/no-unsafe-finally

## Further reading (foundations)

- MDN Control flow and error handling: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Control_flow_and_error_handling
- MDN Loops and iteration: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Loops_and_iteration
- MDN switch: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/switch
