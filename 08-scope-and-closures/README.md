# 08. Scope and Closures

**What you will learn:** where a variable can be seen from (scope), how JavaScript decides which variable a name refers to (the scope chain), what hoisting and the temporal dead zone really are, why `var` behaves strangely in loops, and closures: functions that remember the variables around them. Closures are the mechanism behind callbacks, private state, module patterns, and most of what makes JavaScript powerful.

**Prerequisites:** topics 01–07.

**How this topic is organised:** §1–§14 are the foundations, with their own cheat sheet and exercises. §15–§24 are the expert layer: how V8 stores captured variables and the shared-context leak (measured), dynamic scope through `eval` and `with`, Annex B block-function hoisting, closures versus classes in memory, stale closures, observing garbage collection, finding leaks with heap snapshots, and production closure patterns.

---

## 1. What scope is

**Scope** is the region of code where a variable is accessible. Every variable lives in exactly one scope. Code inside that scope can see it; code outside cannot.

```js
function outer() {
  const a = 1;          // a lives in outer's scope
  if (true) {
    const b = 2;        // b lives in this block's scope
    console.log(a, b);  // 1 2  — both visible here
  }
  console.log(a);       // 1
  console.log(b);       // ReferenceError: b is not defined
}
```

JavaScript uses **lexical scoping** (also called static scoping): scope is determined by **where the code is written**, not by where or when it's called. You can work out every variable's scope by reading the source, without running it.

---

## 2. The kinds of scope

### 2.1 Global scope

The outermost scope. Variables declared here are visible everywhere.

In a browser, `var` and function declarations at the top level become properties of `window`. `let`/`const` at top level are global but **not** on `window`.

In Node.js CommonJS files (what you've been running), **the top level of a file is not global**. Node wraps each file in a function, so top-level `const x` is local to that file. True globals are things like `console`, `process`, `setTimeout`, available in every file via `globalThis`.

```js
globalThis.console === console;   // true (everywhere)
globalThis.myVar;                  // undefined, even if you wrote `const myVar` at top level in Node
```

`globalThis` is the standard name for the global object in any environment (`window` in browsers, `global` in Node, `self` in workers).

### 2.2 Implicit globals (sloppy mode only)

Assigning to an undeclared name in sloppy mode silently creates a global. In strict mode it throws. This is the single best reason to use strict mode.

```js
function leak() {
  oops = 5;      // no let/const/var
}
leak();
console.log(oops);   // 5 in sloppy mode; ReferenceError in strict mode
```

### 2.3 Function scope

Each function call creates a new scope. Parameters and variables declared inside are local to that call.

```js
function f() {
  const local = "only here";
}
f();
console.log(local);   // ReferenceError
```

Every **call** gets its own fresh scope. Calling `f()` twice creates two separate `local` variables.

### 2.4 Block scope

Any `{ }` block (if, for, while, bare block) creates a scope for `let`, `const`, and `class`. `var` ignores blocks.

```js
if (true) {
  let a = 1;
  const b = 2;
  var c = 3;
}
console.log(a);   // ReferenceError
console.log(b);   // ReferenceError
console.log(c);   // 3   <- var escaped
```

`for` loop headers are special: `for (let i = 0; ...)` creates a new `i` for **each iteration** (§7).

### 2.5 Module scope

ES modules (topic 14) have their own top-level scope. Nothing leaks to global. Variables are shared only via `export`/`import`.

---

## 3. The scope chain

Scopes nest. When code references a name, the engine looks in the **current scope**, then the **enclosing scope**, then its enclosing scope, and so on up to global. The first match wins. If nothing matches, `ReferenceError`.

```js
const a = "global";
function outer() {
  const b = "outer";
  function inner() {
    const c = "inner";
    console.log(a, b, c);   // finds c locally, b in outer, a in global
  }
  inner();
}
outer();   // global outer inner
```

Lookup goes **outward only**. `outer` cannot see `c`. Global cannot see `b`.

Each function's scope chain is fixed by where the function is **defined**, not where it's called:

```js
const x = "global";
function show() { console.log(x); }
function caller() {
  const x = "caller";
  show();     // prints "global", not "caller"
}
caller();
```

`show` was defined in global scope, so its chain is [show's scope → global]. `caller`'s scope isn't in that chain. This is lexical scoping in action.

---

## 4. Shadowing

An inner scope can declare a variable with the same name as an outer one. The inner one **shadows** the outer within that scope. The outer variable is untouched.

```js
const name = "outer";
function f() {
  const name = "inner";   // shadows
  console.log(name);      // inner
}
f();
console.log(name);        // outer
```

Shadowing is legal but confusing. Avoid it unless deliberate. Note that the bug in topic 06 (a function named `process` shadowing Node's global `process`) is exactly this.

---

## 5. Hoisting

Before executing any scope, the engine scans it for declarations and sets them up. This is **hoisting**. The declarations are conceptually "moved to the top," but with different behaviour per keyword.

### 5.1 `function` declarations: fully hoisted

The entire function, body included, is available from the start of the scope.

```js
greet();                    // works
function greet() { console.log("hi"); }
```

### 5.2 `var`: hoisted, initialized to `undefined`

The name exists from the start, but its value is `undefined` until the assignment line runs.

```js
console.log(x);   // undefined (no error!)
var x = 5;
console.log(x);   // 5
```

Mentally the engine rewrites it as:

```js
var x;            // hoisted declaration
console.log(x);   // undefined
x = 5;            // assignment stays in place
```

Function **expressions** assigned to `var` follow `var` rules: the name is `undefined` until assignment, so calling early gives `TypeError: x is not a function`.

### 5.3 `let`, `const`, `class`: hoisted, but in the Temporal Dead Zone

The name is reserved from the start of the scope, but accessing it before the declaration line throws `ReferenceError`. The region from the start of the scope to the declaration is the **Temporal Dead Zone (TDZ)**.

```js
console.log(y);   // ReferenceError: Cannot access 'y' before initialization
let y = 5;
```

Proof that `let` is hoisted (not just "doesn't exist yet"):

```js
const z = "outer";
{
  console.log(z);   // ReferenceError, NOT "outer"
  let z = "inner";  // this declaration reserved `z` for the whole block
}
```

If `let z` weren't hoisted, the inner `console.log` would find the outer `z`. Instead, the block's `z` exists from the block's start, in the TDZ.

The TDZ is a feature. It turns "used before defined" from a silent `undefined` into a loud error.

### 5.4 Summary

| Declaration | Hoisted? | Before the line | Scope |
|-------------|----------|-----------------|-------|
| `function f() {}` | yes, entirely | callable | function/block |
| `var x` | yes | `undefined` | function |
| `let x` | yes | ReferenceError (TDZ) | block |
| `const x` | yes | ReferenceError (TDZ) | block |
| `class X` | yes | ReferenceError (TDZ) | block |
| `const f = () => {}` | as `const` | ReferenceError | block |

---

## 6. `var` vs `let` in detail

| | `var` | `let` / `const` |
|---|---|---|
| Scope | function | block |
| Hoisting | to `undefined` | TDZ |
| Redeclaration in same scope | allowed | SyntaxError |
| Global: attaches to `window` (browser) | yes | no |
| In `for` loop | one variable shared by all iterations | fresh variable per iteration |

Use `const` by default, `let` when reassigning, never `var`. You need to understand `var` only to read old code and to understand the loop problem below.

---

## 7. The loop closure problem

The most famous JavaScript interview question. It combines scope, hoisting, and closures.

```js
for (var i = 0; i < 3; i++) {
  setTimeout(function () { console.log(i); }, 0);
}
// prints: 3 3 3
```

Why: `var i` is function-scoped. There's **one** `i`. All three callbacks reference that same `i`. By the time they run (after the loop finishes), `i` is 3.

```js
for (let i = 0; i < 3; i++) {
  setTimeout(function () { console.log(i); }, 0);
}
// prints: 0 1 2
```

Why: `let` in a `for` header creates a **new `i` for each iteration**. Each callback closes over its own `i`.

Pre-ES2015 fix (you'll see this in old code):

```js
for (var i = 0; i < 3; i++) {
  (function (j) {
    setTimeout(function () { console.log(j); }, 0);
  })(i);
}
```

The IIFE creates a new scope per iteration with its own `j`.

---

## 8. Closures

### 8.1 Definition

A **closure** is a function together with the variables from its surrounding scope that it references. When a function is created, it captures a reference to its enclosing scope. That scope stays alive as long as the function does, even after the outer function has returned.

Every function in JavaScript is a closure. The term usually refers to the interesting case: a function that outlives the scope it was created in and still uses variables from it.

```js
function makeCounter() {
  let count = 0;                 // local to this call of makeCounter
  return function () {
    count++;                     // still accessible after makeCounter returns
    return count;
  };
}

const counter = makeCounter();
counter();   // 1
counter();   // 2
counter();   // 3
```

`makeCounter` has finished. Normally its local `count` would be gone. But the returned function references `count`, so the engine keeps that scope alive. `count` is now **private state**: nothing outside can read or modify it except by calling `counter`.

### 8.2 Each call creates a new scope

```js
const c1 = makeCounter();
const c2 = makeCounter();
c1(); c1();    // 2
c2();          // 1   <- independent
```

Each call to `makeCounter` creates a new `count`. The closures don't share.

### 8.3 Closures capture variables, not values

The closure holds a reference to the **variable**, not a snapshot of its value at creation time. If the variable changes later, the closure sees the new value.

```js
let x = 1;
const getX = () => x;
x = 2;
getX();   // 2, not 1
```

This is why the `var` loop prints `3 3 3`: all closures see the one variable `i` at its final value.

### 8.4 Multiple closures sharing a scope

Functions created in the same scope share the same variables.

```js
function makeAccount(initial) {
  let balance = initial;
  return {
    deposit(amount) { balance += amount; return balance; },
    withdraw(amount) {
      if (amount > balance) throw new Error("Insufficient funds");
      balance -= amount;
      return balance;
    },
    getBalance() { return balance; },
  };
}
const acct = makeAccount(100);
acct.deposit(50);      // 150
acct.withdraw(30);     // 120
acct.balance;          // undefined — no direct access
```

`deposit`, `withdraw`, and `getBalance` all close over the same `balance`. This is **encapsulation** without classes.

### 8.5 Where closures appear

You already use closures constantly:

- **Callbacks** that reference outer variables: `arr.filter(x => x > threshold)` closes over `threshold`.
- **Event handlers**: `button.onclick = () => count++` closes over `count`.
- **Function factories**: `multiplier(2)` from topic 07.
- **Async code**: `setTimeout(() => console.log(msg), 1000)` closes over `msg`.
- **Memoize, once, debounce**: all keep state in a closure.
- **Module pattern**: §9.

### 8.6 Closures in practice: patterns

```js
// Private counter with reset
function createCounter() {
  let n = 0;
  return {
    increment: () => ++n,
    reset: () => { n = 0; },
    value: () => n,
  };
}

// Once
function once(fn) {
  let called = false, result;
  return (...args) => {
    if (!called) { called = true; result = fn(...args); }
    return result;
  };
}

// Memoize
function memoize(fn) {
  const cache = new Map();
  return arg => {
    if (!cache.has(arg)) cache.set(arg, fn(arg));
    return cache.get(arg);
  };
}

// Debounce: run fn only after `ms` of silence
function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

// Throttle: run fn at most once per `ms`
function throttle(fn, ms) {
  let last = 0;
  return (...args) => {
    const now = Date.now();
    if (now - last >= ms) { last = now; fn(...args); }
  };
}

// Generate unique IDs
const nextId = (() => {
  let id = 0;
  return () => ++id;
})();

// Partial application
function partial(fn, ...preset) {
  return (...later) => fn(...preset, ...later);
}
```

---

## 9. The module pattern

Before ES modules, closures via IIFE were how you built modules with private state and a public API.

```js
const cart = (function () {
  const items = [];                        // private

  function total() {                       // private helper
    return items.reduce((s, i) => s + i.price, 0);
  }

  return {                                 // public API
    add(item) { items.push(item); },
    count() { return items.length; },
    total,
  };
})();

cart.add({ name: "book", price: 10 });
cart.total();     // 10
cart.items;       // undefined — private
```

Today you'd write this as an ES module file with `export`. The idea is the same: closures create privacy.

---

## 10. Closures and memory

A closure keeps its entire enclosing scope alive, not just the variables it uses (engines optimize this partially, but don't rely on it). If a closure references a large object and the closure lives forever (e.g. a global event listener), that object is never garbage collected.

```js
function setup() {
  const hugeArray = new Array(1e6).fill(0);
  return () => hugeArray.length;   // keeps hugeArray alive as long as this function exists
}
const getLen = setup();   // hugeArray cannot be collected while getLen exists
```

This is only a problem for long-lived closures holding big data. For normal code, don't worry. When it matters: set the reference to `null` when done, or remove the listener.

---

## 11. Debugging scope

- `ReferenceError: x is not defined` → `x` isn't in any enclosing scope. Typo, or declared in a sibling scope, or declared later with `let`/`const` (TDZ: message says "before initialization").
- `undefined` where you expected a value → likely `var` hoisting or an uninitialized `let`.
- Callbacks all seeing the same final value → `var` in a loop. Use `let`.
- Variable changed unexpectedly → something else closes over it and mutated it. Search for other references.
- In Chrome/Node DevTools, pause in a function and look at the **Scope** panel. It shows Local, Closure, and Global scopes with their current values.

---

## 12. Common mistakes

- `var` in loops with async callbacks.
- Expecting a closure to snapshot a value. It references the variable.
- Shadowing a variable accidentally (`const data` inside a function that also receives `data`).
- Relying on hoisting to call a function expression before its line.
- Forgetting that each function call creates a new scope, so a `let count = 0` inside the function resets every call. Move it outside (into a closure) to persist.
- Creating closures in a loop that all capture the same loop variable (with `var`), or creating thousands of identical closures unnecessarily.
- Assuming top-level `const` in a Node file is global. It's module-local.
- Assigning without declaring (sloppy mode) and accidentally creating a global.

---

## 13. Cheat sheet

```
Scope kinds:    global, module, function, block
Lookup:         current → enclosing → … → global; outward only; ReferenceError if not found
Lexical:        scope fixed by where code is WRITTEN, not where it's called

Hoisting:       function decl → fully usable
                var → undefined until assigned
                let/const/class → TDZ (ReferenceError) until the line runs

var vs let:     function-scoped vs block-scoped; one loop var vs one per iteration

Closure:        function + its enclosing variables; variables stay alive while function lives
                captures VARIABLES (live), not values (snapshot)
                each outer call → new scope → independent closures

Patterns:       counter, private state, once, memoize, debounce, throttle, module (IIFE)
```

---

## 14. Exercises

### Beginner

1. **Predict scope.** For the nested-function snippet in the file, write what each `console.log` prints (or what error) before running.
2. **Block scope.** Write a block with `let`, `const`, and `var` inside; show which are visible after the block.
3. **Hoisting.** Write three snippets that use a `function`, a `var`, and a `let` before their declaration lines. Record what each does (value or error type).
4. **TDZ proof.** Write the example from §5.3 that proves `let` is hoisted (inner `console.log` throws instead of finding the outer variable). Explain in a comment.
5. **Shadowing.** Create an outer variable and shadow it in a function. Print both inside and outside.
6. **Counter.** Implement `makeCounter()` returning a function that counts 1, 2, 3…. Make two counters and prove they're independent.

### Intermediate

7. **Loop problem.** Write the `var` loop with `setTimeout` and observe `3 3 3`. Fix it three ways: `let`, IIFE, and by passing `i` as an extra `setTimeout` argument (`setTimeout(fn, 0, i)`).
8. **Bank account.** Implement `makeAccount(initial)` from §8.4 with `deposit`, `withdraw`, `getBalance`, and a `history()` method returning an array of all transactions. Balance and history must be inaccessible from outside.
9. **Once.** Implement `once(fn)`. Wrap a function that logs "initialized" and call it five times.
10. **Memoize with stats.** Implement `memoize(fn)` that also exposes `.hits` and `.misses` counters on the returned function.
11. **Debounce and throttle.** Implement both. Test debounce by calling it 5 times in a tight loop and verifying the function runs once. Test throttle with `setInterval` calling it every 10ms and verify it runs roughly every 100ms.
12. **ID generator.** Using an IIFE, create `nextId()` that returns `"id-1"`, `"id-2"`, … with the counter hidden.
13. **Closure captures variables.** Write code that demonstrates a closure seeing a variable's *later* value, not the value at closure creation. Then show how to capture a snapshot instead (hint: pass it as a parameter or use `const` inside a block).

### Advanced

14. **Module pattern.** Build a `todoList` module via IIFE with private `items` array and public `add(text)`, `complete(id)`, `remove(id)`, `list()` (returns copies, not the internal array), and `stats()` returning `{ total, done }`. Prove the internal array can't be modified from outside, even via what `list()` returns.
15. **Closure-based iterator.** Write `makeIterator(arr)` returning an object with `next()` (returns `{ value, done }`) and `reset()`. Don't use generators.
16. **Rate limiter.** Implement `rateLimit(fn, maxCalls, windowMs)` that allows at most `maxCalls` invocations per rolling window; extra calls return `null` and are not forwarded. Keep the timestamps in a closure.
17. **Scope chain diagram.** For the three-level nested function in the file, draw (in a comment) the scope chain for the innermost function as a list of scopes with their variables. Then explain why a variable with the same name at two levels resolves to the inner one.
18. **Memory leak demo.** Write a function that returns a closure holding a reference to a large array. Create 100 such closures and keep them in an array; measure `process.memoryUsage().heapUsed` before and after. Then set the array to `null`, call `global.gc?.()` (run node with `--expose-gc`), and measure again. Explain the result.
19. **Private methods via closures vs. `#` fields.** Implement the same `Stack` with private storage twice: once with a closure-based factory function, once with a class using `#items` (topic 11 preview). Compare in a comment: which is more memory-efficient when creating 10,000 instances, and why? (Hint: closures create new function objects per instance; class methods are shared.)
20. **Lexical vs dynamic.** Write a snippet that would print differently under dynamic scoping (where the caller's scope is searched) than under JavaScript's lexical scoping. Annotate what each scoping rule would print.

---

# Expert layer

Every output below comes from the "DEEP DIVE" block in `index.js` (Node 24.21). The memory measurements run in child processes started with `--expose-gc` (files in `deep/`) so garbage collection can be forced and measured.

## 15. How closures are stored, and the shared-context leak

### 15.1 Stack slots and context objects

When V8 compiles a function it decides, per variable, where the variable lives:

- A variable that **no inner function captures** lives in a register or stack slot and disappears when the call returns.
- A variable that **some inner function captures** is allocated in a heap object called a **context**. Each closure keeps a pointer to the context of the scope it was created in, and contexts link to their parent contexts: that chain *is* the scope chain at runtime.

The important consequence: **all closures created in the same scope share that scope's single context object.** If any one of them captures a large value, the value is in the context, and *every* closure from that scope keeps it alive, including closures that never mention it.

### 15.2 Measured

`deep/shared-context-leak.js` builds a 16 MB array in a function, creates one closure that reads it (and throws that closure away), and returns a *different* closure that only returns `"small"`:

```js
function makeLeaky() {
  const big = new Array(2_000_000).fill(1.5);
  const usesBig = () => big.length;    // forces big into the shared context
  void usesBig;
  return () => "small";                // never mentions big, still retains it
}
```

| Scenario | Heap retained after forced GC |
|----------|------------------------------|
| keep 5 of the `"small"` closures from `makeLeaky` | **76.3 MB** |
| drop them | 0 MB |
| keep 5 closures from `makeClean` (copies `big.length` into a local and captures only that) | 0 MB |

This is the mechanism behind a well-known class of leaks (first described publicly by the Meteor team): an event handler or timer callback that is harmless on its own retains a huge object because a sibling closure in the same function once needed it. Fixes: capture only what you need (copy primitives out), null out large variables when done (`big = null` after use), or move the big work into a separate function so it has its own scope.

---

## 16. Dynamic scope: `eval`, `with`, and `this`

JavaScript is **lexically** scoped: the code's position decides what a name refers to. Three things bend that rule:

- **Direct `eval`** runs code in the *calling* scope: `eval("secret")` inside a function reads its local `secret`, while **indirect** eval `(0, eval)("secret")` runs in the global scope and throws `ReferenceError: secret is not defined`. In sloppy mode direct eval can even *create* variables in the caller (`eval("var injected = 1")` → `typeof injected` is `"number"`); in strict mode eval gets its own scope (`"undefined"`). Because the compiler cannot know which names eval will touch, a function containing direct eval must keep **all** its variables in a context object, defeating the stack-slot optimisation and the minifier's renaming. In this micro-benchmark the cost was small (3.9 ms vs 4.5 ms for 200,000 calls of a tiny function containing a never-executed `eval`), but the readability and security costs are not.
- **`with (obj)`** makes every unqualified name inside it first look up a property of `obj`: `f({ x: 'from object' })` and `f({})` resolved the same `x` to different variables (`from object | outer`). Forbidden in strict mode and modules.
- **`this`** is the one dynamically bound name in everyday code: determined by how a function is *called*, not where it is written (`regular()` → `"obj"`, the same function detached → `undefined`), except in arrows, which take it lexically (topic 11).

Never use `eval` or `with`. If you need to evaluate untrusted expressions, use a parser for that language; `new Function` and `vm` are not sandboxes.

---

## 17. Hoisting edge cases

### 17.1 Function declarations in blocks (Annex B)

ES2015 made function declarations inside blocks **block-scoped**. To avoid breaking old websites, Annex B adds a second, function-scoped `var`-like binding **in sloppy mode only**, assigned when the block's declaration is evaluated:

| Code | Sloppy | Strict |
|------|--------|--------|
| `{ function f() {} }` then `typeof f` | `"function"` (leaked out) | `"undefined"` (block-scoped) |
| `typeof f` *before* the block | `"undefined"` (the outer binding exists but is not yet assigned) | `"undefined"` |
| `if (false) { function g() {} }` then `typeof g` | `"undefined"` (the block never ran) | `"undefined"` |

Conditionally declared functions are therefore a portability trap in sloppy scripts. Use `const g = function () {}` or declare functions at the top level of a function body.

### 17.2 Name collisions

| Code | `typeof x` |
|------|-----------|
| `var x; function x() {}` | `"function"`: a `var` **without** an initialiser does not overwrite the hoisted function |
| `var x = 1; function x() {}` | `"number"`: the function is hoisted first, then the assignment runs in place |
| `function x() { return 1 } function x() { return 2 }` | the last declaration wins (`x()` is `2`), even in strict mode; in a module or with `let` this would be an error |

Lint rules `no-redeclare`, `no-func-assign` and `no-inner-declarations` flag all of these.

---

## 18. Closures vs classes

Both give you private state. They differ in cost and capabilities:

| | Closure factory (`makeCounter()`) | `class` with `#private` | `Object.create(proto)` |
|---|---|---|---|
| Bytes per instance (100,000 counters, measured) | **264** | **40** | 64 |
| Methods | new function objects per instance | one copy on the prototype | one copy on the prototype |
| Privacy | total (nothing reachable from outside) | total (`#count` not in `Object.keys`) | none |
| Brand check | impossible | `#count in obj` | `Object.getPrototypeOf` |
| `this` pitfalls | none (methods use the closure, safe to detach) | methods need `this` (detaching breaks them) | same as class |
| Inheritance / `instanceof` | no | yes | yes |

Closures cost about **6.6×** more memory per instance here because every instance allocates its own method objects and context. For a handful of long-lived objects (a store, a service, a module), closures are perfect. For thousands of instances (rows, particles, nodes), use classes or prototypes.

---

## 19. Stale closures

A closure captures **variables**, but if the variable is a per-render snapshot, the closure sees that snapshot forever. `index.js` models React's rendering:

```js
function render() {
  const count = state;                               // this render's snapshot
  const onClick = () => { state = count + 1; };      // captures the snapshot
  const onClickFunctional = () => { state = state + 1; };  // reads the live value
}
```

Clicking the first render's `onClick` three times leaves `state` at **1**, not 3: every call computes `0 + 1`. The functional form reaches 3. This is exactly React's stale-closure bug (`setCount(count + 1)` inside a `setInterval` or an effect with missing dependencies), fixed with `setCount((c) => c + 1)`, correct effect dependencies, or a ref (topic 22). The same bug appears in any long-lived callback that captured a value which later changes: event listeners registered once, `setInterval` callbacks, cached handlers.

---

## 20. Closures and memory over time

### 20.1 What keeps closures alive

A closure is reachable (and so is everything in its context chain) while anything references it:

- **Event listeners and subscriptions** until removed (`removeEventListener`, the unsubscribe function).
- **Timers**: `setInterval` callbacks forever until `clearInterval`; `setTimeout` callbacks until they run.
- **Caches and registries**: memo tables, global maps keyed by ID.
- **Promises** that never settle keep their reaction callbacks alive.
- **DOM nodes** referenced from closures stay in memory after removal from the page ("detached DOM trees").

### 20.2 Observing collection

`WeakRef` and `FinalizationRegistry` (ES2021) let you **observe** garbage collection. `deep/observe-gc.js` subscribes two handlers that each close over a payload, unsubscribes one, weakly references a third object, forces GC, and reports:

```
collected: [ 'C (only weakly held)', 'A (unsubscribed)' ]
weakRefStillAlive: false
handlersStillRegistered: 1
```

The unsubscribed handler's payload was collected; the never-unsubscribed one (`B`) was not, because the handler array still references its closure. Use these APIs for **diagnostics and caches** only: the specification makes no promise about when, or whether, finalisers run, so program logic must never depend on them.

### 20.3 Finding leaks

1. Reproduce with a repeated action (open and close a modal 50 times).
2. Take a **heap snapshot** before and after (Chrome DevTools Memory panel, or `node --inspect`; in Node also `v8.writeHeapSnapshot()` or `--heapsnapshot-signal=SIGUSR2`).
3. Use the **Comparison** view to find object counts that grew; follow the **Retainers** panel up to a root. A retainer path through `(closure)` → `context` → your variable names the leaking scope.
4. Fix by removing the reference (unsubscribe, clear the timer, bound the cache, capture less).

---

## 21. Closure patterns at expert level

- **Rate limiter (token bucket)**: capacity, refill rate and timestamps live privately in a closure with an injected clock. With capacity 3 refilling 1 per second, requests at 0, 0, 0, 0, 500, 1000, 1000, 3000 ×4 ms gave `ok ok ok no no ok no ok ok no no` (✔).
- **Store**: a 10-line Redux (`createStore(reducer, initial)`) keeps `state` and a `Set` of listeners private and returns `getState`, `dispatch`, `subscribe` (which returns its own unsubscribe closure). The listener saw `[ 2 ]` and nothing after unsubscribing; final state `5`.
- **Generators of IDs** from an IIFE: `order-1 order-2 order-3`.
- **Partial application, memoization, once, debounce** (topic 07 §20) are all closures over private state.
- **Module-scope state is a closure too**: a module's top-level variables are captured by its exported functions and shared by every importer (a singleton, topic 14 §2.4). That is convenient for configuration and caches and painful for tests, which then need a reset function or dependency injection.

---

## 22. Tools for scope problems

- **DevTools Scope pane** (paused at a breakpoint) lists `Local`, `Closure (functionName)`, `Script`, `Module` and `Global` scopes separately: the fastest way to see what a closure captured.
- **ESLint**: `no-shadow`, `no-use-before-define`, `block-scoped-var`, `no-implicit-globals`, `no-inner-declarations`, `no-eval`, `no-with` (and React's `react-hooks/exhaustive-deps` for stale closures).
- **TypeScript** reports use-before-assignment and unreachable code.

---

## 23. Expert cheat sheet

```
storage      captured variables → heap context objects; uncaptured → stack/registers
             all closures from one scope share ONE context → a sibling's capture keeps big values alive (76 MB measured)
             fix: capture only what you need, null out big locals, split functions
dynamic      direct eval reads/creates locals (sloppy) and pessimises the whole function · indirect (0, eval) is global
             with: names resolved against an object at runtime (strict-mode error) · this: bound by the call, except arrows
hoisting     block functions: block-scoped in strict; sloppy also leaks an outer var-binding assigned when the block runs
             var x; function x(){} → function · var x = 1; function x(){} → number · duplicate function decls: last wins
cost         closure factory 264 B/instance vs class 40 B vs Object.create 64 B (100k counters)
stale        closures over per-render snapshots → use functional updates / correct deps / refs
lifetime     listeners, intervals, caches, unsettled promises, detached DOM keep closures alive
observe      WeakRef + FinalizationRegistry for diagnostics only · heap snapshots → Comparison → Retainers
patterns     token bucket, store with unsubscribe, ID generators, module singletons (reset for tests)
```

---

## 24. Expert exercises

16. **Reproduce and fix the shared-context leak.** Write an "image viewer" module where `open(imageData)` registers a small `onKeyDown` handler and also creates a `getStats` closure that uses `imageData`. Show with `--expose-gc` and `process.memoryUsage()` that closing the viewer leaves the data alive while the handler is registered, then fix it two different ways.
17. **Heap snapshot drill.** Run a server or script with a deliberate leak (a `setInterval` that pushes closures into an array). Take two heap snapshots with `v8.writeHeapSnapshot()` a few seconds apart, load them in Chrome DevTools, and write down the retainer path that leads to your array.
18. **Eval detector.** Write `analyzeFunction(fn)` that reads `fn.toString()` and reports whether it contains direct `eval`, `with`, or `arguments`, and explain why a bundler would refuse to rename the variables of such functions.
19. **Annex B table.** Extend the §17 table with five more cases (function in `switch` case, in a labelled block, in a `try`, a block function with the same name as a parameter, a block function inside an arrow). Predict, verify in sloppy and strict mode, and write the rule.
20. **Closures vs classes, your numbers.** Re-run `deep/closure-vs-class-memory.js` with 5 methods instead of 3, and with each method capturing a different variable. Plot bytes per instance against the number of methods and explain the slope.
21. **Stale-closure lab.** Write a `setInterval` counter that logs every second using a captured value updated elsewhere, and show three fixes: a functional update, a mutable ref object, and re-creating the interval when the value changes. Write fake-clock tests for each (topic 07 §20.3).
22. **WeakRef cache.** Build `createImageCache()` that holds decoded "images" (large arrays) with `WeakRef` values in a `Map`, plus a `FinalizationRegistry` that removes dead entries. Show with forced GC that unused images are dropped while used ones stay, and explain why this cache can never be the only owner of an image.
23. **Module singleton testing.** Write a module with top-level state (a cache and a counter) and two test files that interfere through it. Fix the interference three ways: an exported `reset()`, a factory function, and `jest.isolateModules`/`vi.resetModules` (topic 24).

---

## Further reading

- "An interesting kind of JavaScript memory leak" (Meteor blog): https://blog.meteor.com/an-interesting-kind-of-javascript-memory-leak-8b47d2e7f156
- V8 blog, "Blazingly fast parsing, part 2: lazy parsing" (context allocation): https://v8.dev/blog/preparser
- MDN `WeakRef` and `FinalizationRegistry`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakRef
- Chrome DevTools, "Fix memory problems": https://developer.chrome.com/docs/devtools/memory-problems
- "A Complete Guide to useEffect" (stale closures in React): https://overreacted.io/a-complete-guide-to-useeffect/

## Further reading (foundations)

- MDN Closures: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Closures
- MDN Hoisting: https://developer.mozilla.org/en-US/docs/Glossary/Hoisting
- You Don't Know JS: Scope & Closures: https://github.com/getify/You-Dont-Know-JS/tree/2nd-ed/scope-closures
- MDN Temporal dead zone: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let#temporal_dead_zone_tdz
