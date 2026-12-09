# 07. Functions

**What you will learn:** how to define functions in all three syntaxes, how parameters and arguments work including defaults, rest, and destructuring, how `return` works, why functions are values, higher-order functions, callbacks, pure functions, recursion, and the differences between arrow functions and regular ones. This is the most important topic in the course.

**Prerequisites:** topics 01–06.

**How this topic is organised:** §1–§15 are the foundations, with their own cheat sheet and exercises. §16–§24 are the expert layer: function objects (`length`, `name` inference, `toString`), the internal differences between every kind of function, the separate parameter scope and how defaults are evaluated, `call`/`apply`/`bind` details and argument limits, compose/curry/once/memoize, debounce and throttle tested with an injected clock, purity and idempotence, and API design. Every output quoted there comes from the "DEEP DIVE" block at the end of `index.js`.

---

## 1. What a function is

A function is a reusable block of code with a name (usually), inputs (parameters), and an output (return value). You **define** it once and **call** it as many times as you like.

```js
function add(a, b) {       // definition: name is add, parameters are a and b
  return a + b;            // body: computes and returns
}

add(2, 3);                 // call: arguments are 2 and 3, evaluates to 5
```

Why functions matter:

- **Reuse**: write logic once, use it everywhere.
- **Abstraction**: name a chunk of work so you can think at a higher level. `calculateTax(order)` instead of fifteen lines.
- **Testing**: small functions with clear inputs and outputs are easy to verify.
- **Composition**: build complex behaviour from simple functions.

Vocabulary that people mix up:

- **Parameter**: the variable name in the definition (`a`, `b`).
- **Argument**: the actual value passed in a call (`2`, `3`).
- **Call / invoke**: run the function with `()`.
- **Return value**: what the call evaluates to.

---

## 2. Three ways to define a function

### 2.1 Function declaration

```js
function greet(name) {
  return `Hello, ${name}`;
}
```

- Has a name.
- Is **hoisted**: you can call it before the line where it's defined (the whole function is moved to the top of its scope at parse time).
- Creates a binding `greet` in the enclosing scope.

```js
sayHi();                        // works, because of hoisting
function sayHi() { console.log("hi"); }
```

### 2.2 Function expression

A function assigned to a variable (or passed somewhere) as a value.

```js
const greet = function (name) {
  return `Hello, ${name}`;
};
```

- The function itself is anonymous (no name after `function`), though the engine infers `greet` as its `.name` for stack traces.
- **Not hoisted** in a usable way: the `const greet` binding exists but is in the TDZ until this line runs (topic 08). Calling it earlier throws.
- Can be given an internal name: `const greet = function greetFn(name) {...}`. The internal name is visible only inside the function (useful for recursion) and improves stack traces.

### 2.3 Arrow function (ES2015)

A shorter syntax for function expressions.

```js
const greet = (name) => {
  return `Hello, ${name}`;
};

// Shortcuts:
const greet = name => `Hello, ${name}`;     // one param: parens optional; one expression: braces and return optional
const add = (a, b) => a + b;                // two params need parens
const noParams = () => 42;                  // zero params need empty parens
const getObj = () => ({ a: 1 });            // returning an object literal needs parens, else {} is read as a block
```

The "concise body" form (no braces) **implicitly returns** the expression. The "block body" form (braces) needs an explicit `return`.

Arrow functions differ from regular functions in important ways (§9): no own `this`, no `arguments`, can't be used with `new`. For now: use arrows for short callbacks and when you need lexical `this`; use declarations for top-level named functions.

### 2.4 Which to use

| Situation | Use |
|-----------|-----|
| Top-level, named, reusable logic | function declaration |
| Callback passed to another function | arrow |
| Needs `this` from enclosing scope (topic 11) | arrow |
| Method on an object/class | method shorthand (topic 10) |
| Recursive function expression | named function expression |

Consistency within a codebase matters more than the choice.

---

## 3. Parameters and arguments

### 3.1 Basics

```js
function f(a, b, c) {
  console.log(a, b, c);
}
f(1, 2, 3);     // 1 2 3
f(1, 2);        // 1 2 undefined   (missing arguments are undefined)
f(1, 2, 3, 4);  // 1 2 3           (extra arguments are ignored, but see rest)
```

JavaScript never complains about argument count.

### 3.2 Default parameters (ES2015)

```js
function greet(name = "stranger", greeting = "Hello") {
  return `${greeting}, ${name}`;
}
greet();                   // "Hello, stranger"
greet("Ada");              // "Hello, Ada"
greet("Ada", "Hi");        // "Hi, Ada"
greet(undefined, "Hi");    // "Hi, stranger"   (undefined triggers the default)
greet(null, "Hi");         // "Hi, null"       (null does NOT trigger the default)
```

Rules:
- A default is used only when the argument is `undefined` (missing or explicitly undefined).
- Defaults can be expressions, including function calls, and can reference earlier parameters:
  ```js
  function makeRect(width, height = width) { ... }   // square by default
  function log(msg, time = Date.now()) { ... }       // evaluated at each call
  ```
- Defaults are evaluated at call time, left to right, in their own scope.
- Put parameters with defaults last, so callers can omit them.

### 3.3 Rest parameters `...`

Collects all remaining arguments into a real array.

```js
function sum(...numbers) {
  let total = 0;
  for (const n of numbers) total += n;
  return total;
}
sum();              // 0
sum(1);             // 1
sum(1, 2, 3, 4);    // 10

function logAll(first, ...rest) {
  console.log(first, rest);
}
logAll(1, 2, 3);    // 1 [ 2, 3 ]
```

Rest must be the last parameter. Only one per function.

### 3.4 The `arguments` object (legacy)

Inside a regular (non-arrow) function, `arguments` is an array-like object holding all passed arguments. It predates rest parameters.

```js
function old() {
  console.log(arguments.length, arguments[0]);
}
old("a", "b");    // 2 a
```

It's not a real array (no `map`, `filter`). Use rest parameters instead. Arrow functions don't have `arguments`.

### 3.5 Spread in calls `...`

The opposite of rest: expands an array into individual arguments.

```js
const nums = [3, 7, 2];
Math.max(...nums);        // 7      same as Math.max(3, 7, 2)
sum(...nums, 10);         // 22     can mix with regular arguments
const copy = [...nums];   // spread in array literal (topic 09)
```

Same `...` syntax, opposite direction: in a parameter list it **gathers**; in a call or literal it **spreads**.

### 3.6 Destructuring parameters

Pull fields out of an object or array argument directly in the parameter list.

```js
function printUser({ name, age, city = "Unknown" }) {
  console.log(`${name}, ${age}, ${city}`);
}
printUser({ name: "Ada", age: 36 });        // Ada, 36, Unknown

function firstTwo([a, b]) {
  return a + b;
}
firstTwo([10, 20, 30]);                      // 30
```

This is the standard way to accept "options" objects. It documents the expected fields and gives defaults in one place. Add `= {}` so the function works with no argument:

```js
function connect({ host = "localhost", port = 80 } = {}) { ... }
connect();     // works: destructures {}, applies defaults
```

Topics 09 and 10 cover destructuring in depth.

### 3.7 How arguments are passed

**By value, always.** But remember topic 02: for objects, the "value" is a reference.

- Pass a primitive: the function gets a copy. Changing it inside doesn't affect the caller.
- Pass an object: the function gets a copy of the reference. **Mutating** the object inside affects the caller. **Reassigning** the parameter does not.

```js
function tryChange(num, obj) {
  num = 100;              // local copy changed; caller unaffected
  obj.x = 100;            // SAME object mutated; caller sees it
  obj = { x: 999 };       // parameter now points elsewhere; caller unaffected
}
let n = 1;
const o = { x: 1 };
tryChange(n, o);
console.log(n, o.x);      // 1 100
```

---

## 4. Return

`return` ends the function and sends a value back to the caller.

```js
function square(x) {
  return x * x;
  console.log("never runs");   // unreachable
}
```

Rules:

- A function with no `return`, or a bare `return;`, returns `undefined`.
- Only one value can be returned. To return several, return an array or object:
  ```js
  function minMax(arr) {
    return { min: Math.min(...arr), max: Math.max(...arr) };
  }
  const { min, max } = minMax([3, 1, 4]);
  ```
- `return` can appear anywhere, multiple times (guard clauses, topic 06).
- **Gotcha:** a newline after `return` inserts a semicolon (ASI). This returns `undefined`:
  ```js
  return
    { a: 1 };
  ```
  Put the opening bracket on the same line as `return`.

### 4.1 Printing vs returning

```js
function addPrint(a, b) { console.log(a + b); }      // shows result, returns undefined
function addReturn(a, b) { return a + b; }            // gives result to caller

const x = addPrint(1, 2);     // prints 3, x is undefined
const y = addReturn(1, 2);    // prints nothing, y is 3
```

Functions should almost always **return** values. Printing is for the final output of a program or for debugging. A function that prints can't be reused in a calculation.

---

## 5. Functions are values

In JavaScript, functions are objects. You can do everything with a function that you can do with any other value:

```js
const fn = function () { return 1; };   // assign to a variable
const list = [fn, fn];                  // put in an array
const obj = { method: fn };             // put in an object
function run(f) { return f(); }         // pass as an argument
run(fn);                                // 1
function make() { return () => 2; }     // return from a function
make()();                               // 2
fn.description = "returns 1";           // attach properties
typeof fn;                              // "function"
```

This is called having **first-class functions**, and it's the foundation of callbacks, higher-order functions, closures, event handling, promises, and almost every pattern in the language.

### 5.1 Calling vs referencing

```js
fn      // the function itself (a value)
fn()    // CALL the function, evaluates to its return value
```

A classic bug: `setTimeout(doSomething(), 1000)` calls `doSomething` immediately and passes its return value. You wanted `setTimeout(doSomething, 1000)`: pass the function, let `setTimeout` call it later.

### 5.2 Function properties

```js
function example(a, b, c) {}
example.name;      // "example"
example.length;    // 3   (number of declared parameters before the first default/rest)
example.toString(); // the source code
```

---

## 6. Higher-order functions and callbacks

A **higher-order function** takes a function as an argument, returns a function, or both. A **callback** is a function you pass to another function to be called later.

```js
function repeat(n, action) {
  for (let i = 0; i < n; i++) action(i);
}
repeat(3, i => console.log("iteration", i));
// or with a named function:
function logIt(i) { console.log("iteration", i); }
repeat(3, logIt);
```

`repeat` doesn't know what `action` does. It just calls it. This separates "how to loop" from "what to do each time."

Built-in higher-order functions you'll use constantly (topic 09):

```js
[1, 2, 3].map(x => x * 2);          // [2, 4, 6]
[1, 2, 3].filter(x => x > 1);       // [2, 3]
[1, 2, 3].forEach(x => console.log(x));
[3, 1, 2].sort((a, b) => a - b);    // [1, 2, 3]
setTimeout(() => console.log("later"), 1000);
```

### 6.1 Functions that return functions

```js
function multiplier(factor) {
  return function (x) {
    return x * factor;
  };
}
const double = multiplier(2);
const triple = multiplier(3);
double(5);   // 10
triple(5);   // 15
```

`multiplier` is a **function factory**. The returned function "remembers" `factor` even after `multiplier` has finished. That memory is a **closure** (topic 08).

### 6.2 Common higher-order utilities

```js
// Compose: apply right to left
const compose = (...fns) => x => fns.reduceRight((acc, f) => f(acc), x);
const addOne = x => x + 1;
const dbl = x => x * 2;
compose(dbl, addOne)(5);   // dbl(addOne(5)) = 12

// Pipe: apply left to right
const pipe = (...fns) => x => fns.reduce((acc, f) => f(acc), x);
pipe(addOne, dbl)(5);      // dbl(addOne(5)) = 12

// Partial application
const partial = (f, ...preset) => (...later) => f(...preset, ...later);
const add3 = (a, b, c) => a + b + c;
partial(add3, 1, 2)(3);    // 6

// Curry (one argument at a time)
const curry = f => a => b => f(a, b);
curry((a, b) => a + b)(1)(2);   // 3

// Once: run only the first time
const once = f => {
  let done = false, result;
  return (...args) => {
    if (!done) { done = true; result = f(...args); }
    return result;
  };
};

// Memoize: cache results by argument
const memoize = f => {
  const cache = new Map();
  return x => {
    if (!cache.has(x)) cache.set(x, f(x));
    return cache.get(x);
  };
};
```

---

## 7. Pure functions and side effects

A **pure function**:

1. Returns the same output for the same inputs, every time.
2. Has no **side effects**: doesn't modify anything outside itself (no changing globals, no mutating arguments, no I/O, no printing, no randomness, no reading the clock).

```js
// Pure
function add(a, b) { return a + b; }
function withTax(price, rate) { return price * (1 + rate); }

// Impure
let total = 0;
function addToTotal(x) { total += x; }            // modifies external state
function addItem(cart, item) { cart.push(item); } // mutates argument
function now() { return Date.now(); }             // different each call
function log(x) { console.log(x); }               // I/O
```

Pure functions are easier to test, reason about, reuse, cache, and run in parallel. You can't make every function pure (programs need to print and save things), but **push impurity to the edges**: do the computation in pure functions, do the I/O in a thin outer layer.

Prefer returning new values over mutating inputs:

```js
// Mutates (impure)
function addItem(cart, item) { cart.push(item); return cart; }

// Returns new array (pure)
function addItem(cart, item) { return [...cart, item]; }
```

---

## 8. Recursion

A function that calls itself. Every recursive function needs:

1. A **base case**: an input simple enough to answer directly, without recursing.
2. A **recursive case**: reduce the problem toward the base case and call itself.

```js
function factorial(n) {
  if (n <= 1) return 1;            // base case
  return n * factorial(n - 1);     // recursive case
}
factorial(5);   // 5 * 4 * 3 * 2 * 1 = 120
```

How it executes: `factorial(5)` can't finish until `factorial(4)` returns, which waits for `factorial(3)`… Each pending call sits on the **call stack**. When `factorial(1)` returns 1, the stack unwinds: `factorial(2)` returns 2, `factorial(3)` returns 6, and so on.

### 8.1 Classic examples

```js
// Sum of an array
function sum(arr) {
  if (arr.length === 0) return 0;
  return arr[0] + sum(arr.slice(1));
}

// Fibonacci (naive: exponential time, for illustration)
function fib(n) {
  if (n < 2) return n;
  return fib(n - 1) + fib(n - 2);
}

// Countdown
function countdown(n) {
  if (n === 0) { console.log("done"); return; }
  console.log(n);
  countdown(n - 1);
}

// Power
function power(base, exp) {
  if (exp === 0) return 1;
  return base * power(base, exp - 1);
}

// Reverse a string
function reverse(s) {
  if (s.length <= 1) return s;
  return reverse(s.slice(1)) + s[0];
}

// Flatten nested arrays
function flatten(arr) {
  const out = [];
  for (const item of arr) {
    if (Array.isArray(item)) out.push(...flatten(item));
    else out.push(item);
  }
  return out;
}

// Walk a tree
function countNodes(node) {
  if (!node) return 0;
  let count = 1;
  for (const child of node.children ?? []) count += countNodes(child);
  return count;
}
```

### 8.2 Stack overflow

Each call uses stack space. Too deep and you get `RangeError: Maximum call stack size exceeded`. In Node the limit is around 10,000 frames (varies). A missing base case always overflows.

For deep recursion, convert to a loop or use an explicit stack (array). JavaScript engines do not reliably optimize tail calls (only Safari does), so don't rely on that.

### 8.3 When to use recursion

Recursion shines for **naturally recursive data**: trees, nested objects/arrays, file systems, JSON, expression parsing. For linear things (summing an array, counting), a loop is simpler and safer.

---

## 9. Arrow functions vs regular functions

| | Regular `function` | Arrow `=>` |
|---|---|---|
| Own `this` | yes, set by how it's called (topic 11) | no, inherits from enclosing scope |
| `arguments` object | yes | no (use rest) |
| Can be a constructor (`new`) | yes | no |
| Can be a generator (`function*`) | yes | no |
| Hoisted (declaration form) | yes | no |
| `.prototype` property | yes | no |
| Syntax | longer | shorter, implicit return |
| Can be a method with `this` | yes | no (use for callbacks inside methods) |

The `this` difference is the big one. Preview:

```js
const counter = {
  count: 0,
  startBad() {
    setInterval(function () { this.count++; }, 1000);   // `this` is NOT counter here
  },
  startGood() {
    setInterval(() => { this.count++; }, 1000);         // arrow inherits `this` = counter
  },
};
```

Full explanation in topic 11.

---

## 10. IIFE (Immediately Invoked Function Expression)

A function defined and called in one go.

```js
(function () {
  const private = "not visible outside";
  console.log("ran immediately");
})();

(() => {
  console.log("arrow IIFE");
})();
```

Before modules existed, IIFEs were the way to create a private scope. Today they're mostly replaced by modules and block scope, but you'll see them in older code and in a few places like running async code at top level in CommonJS.

---

## 11. Function hoisting and the TDZ (preview)

```js
hoisted();            // works
function hoisted() {}

notHoisted();         // TypeError: notHoisted is not a function (var) or
                      // ReferenceError: Cannot access before initialization (let/const)
const notHoisted = () => {};
```

Declarations are fully hoisted. Expressions and arrows follow the rules of the variable they're assigned to. Topic 08 covers the mechanism.

---

## 12. Writing good functions

- **One job.** If you need "and" to describe it, split it.
- **Small.** Most should fit on one screen. Many fit in five lines.
- **Name by what it returns or does.** `getUser`, `isValid`, `calculateTotal`, `sendEmail`. Verbs for actions, `is/has/can` for booleans.
- **Few parameters.** Three is a lot. Beyond that, pass an options object.
- **No surprise mutations.** If a function changes its argument, make it obvious in the name or avoid it.
- **Return early.** Guard clauses over nesting.
- **Avoid boolean flags.** `render(true)` is unreadable. Two functions or an options object.
- **Prefer pure.** Push side effects outward.

---

## 13. Common mistakes

- Calling instead of passing: `setTimeout(fn(), 100)`.
- Forgetting `return`: function prints or computes but gives back `undefined`.
- `return` followed by a newline.
- Returning an object from an arrow without parentheses: `() => { a: 1 }` is a block with a label, returns undefined.
- Expecting `null` to trigger a default parameter.
- Mutating an argument object and surprising the caller.
- Missing base case in recursion.
- Using `arguments` in an arrow function.
- Defining a function inside a loop when it doesn't need to be (performance and closure confusion).
- Reassigning a parameter and expecting the caller to see it.

---

## 14. Cheat sheet

```
function name(a, b = 1, ...rest) { return a + b; }    declaration (hoisted)
const name = function (a) { ... };                     expression
const name = (a, b) => a + b;                          arrow, implicit return
const name = a => { ...; return x; };                  arrow, block body
const name = () => ({ key: 1 });                       arrow returning object

f(...arr)             spread array into args
function f(...args)   gather args into array
function f({ a, b = 2 } = {}) {}   destructure options with defaults

Missing args → undefined.  Defaults fire on undefined only.
Primitives passed by value; objects by reference (mutations visible, reassignment not).
No return → undefined.  return on its own line → undefined (ASI).

Higher-order: takes or returns functions.  Callback: function passed to be called later.
Pure: same in → same out, no side effects.
Recursion: base case + recursive case.  Deep → RangeError.
Arrow: no this, no arguments, no new.
IIFE: (function(){ ... })();
```

---

## 15. Exercises

### Beginner

1. **Three syntaxes.** Write `square(x)` as a declaration, a function expression, and an arrow. Call each.
2. **Defaults.** Write `greet(name = "World", punctuation = "!")` and call it with 0, 1, and 2 arguments, and with `undefined` as the first argument.
3. **Rest.** Write `average(...nums)` that returns the mean, and `0` if called with no arguments.
4. **Return vs print.** Write `doubleReturn(x)` and `doublePrint(x)`. Assign each call's result to a variable and print the variables. Explain the difference in a comment.
5. **Multiple values.** Write `stats(arr)` returning `{ min, max, sum }` and destructure the result.
6. **Pass by value.** Write a function that takes a number and an array, tries to change both, and demonstrate which change the caller sees.
7. **Callback basics.** Write `applyTwice(f, x)` that returns `f(f(x))`. Test with `x => x + 3` and `x => x * x`.

### Intermediate

8. **Function factory.** Write `makeCounter()` that returns a function; each call to that function returns the next integer starting at 1. Create two independent counters and show they don't interfere.
9. **Options object.** Write `createUser({ name, age = 18, role = "user", active = true } = {})` returning an object. Call it with partial options and with no arguments.
10. **Higher-order filter.** Without using `.filter`, write `myFilter(arr, predicate)` that returns a new array of items where `predicate(item)` is truthy. Then write `myMap(arr, fn)` and `myReduce(arr, fn, initial)` the same way.
11. **Compose and pipe.** Implement `compose(...fns)` and `pipe(...fns)`. Use them to build `slugify` from `trim`, `toLowerCase`, and `replaceSpaces` functions.
12. **Recursion basics.** Implement `factorial`, `sumArray`, `reverseString`, and `countdown` recursively. Identify the base case in a comment for each.
13. **Fibonacci three ways.** Implement `fib(n)` (a) naive recursive, (b) with memoization, (c) iteratively. Time each for n = 35 with `console.time`. Explain the difference.
14. **Pure vs impure.** You're given an impure `addToCart(cart, item)` that mutates. Rewrite it as a pure function. Then write a comment explaining one concrete bug the impure version could cause.
15. **Arrow pitfalls.** Write three arrow functions that each demonstrate a mistake: returning an object literal without parens, using `arguments`, and trying to use `new`. Comment each with the error or wrong result.

### Advanced

16. **Memoize.** Implement a general `memoize(fn)` that works for functions with multiple primitive arguments (hint: build a cache key with `JSON.stringify(args)` or `args.join("|")`). Verify a memoized slow function runs fast the second time.
17. **Once and debounce.** Implement `once(fn)` (runs at most once, returns the first result thereafter) and `debounce(fn, ms)` (calls `fn` only after `ms` milliseconds have passed with no new calls). Test debounce with `setTimeout`.
18. **Curry.** Implement `curry(fn)` that works for any number of parameters using `fn.length`: `curry((a, b, c) => a + b + c)(1)(2)(3)` → 6 and `curry(f)(1, 2)(3)` → 6.
19. **Deep flatten and deep count.** Write `flatten(arr)` recursively for arbitrarily nested arrays, and `deepCount(obj)` that counts all primitive values in a nested object/array structure.
20. **Tree traversal.** Given a tree `{ value, children: [...] }`, write recursive `sumTree`, `maxDepth`, `find(tree, predicate)` (returns the first node matching), and `toList(tree)` (flattens to an array of values in depth-first order).
21. **Recursion to iteration.** Take your recursive `flatten` and rewrite it with an explicit stack so it handles 100,000 levels of nesting without a stack overflow. Build such a deeply nested array in a loop and prove the recursive version crashes while yours succeeds.
22. **Partial application with placeholders.** Implement `partial(fn, ...args)` where a special `_` value in `args` means "fill this from the later call": `partial(divide, _, 2)(10)` → 5.
23. **Function introspection.** Write `describe(fn)` that returns `{ name, paramCount, isArrow, source }`. Detect arrows by inspecting `fn.toString()` or by checking for `prototype`. Test on all three syntaxes.

---

# Expert layer

Every output below comes from the "DEEP DIVE" block at the end of `index.js` (Node 24.21).

## 16. The function object

A function is an object with internal behaviour (`[[Call]]`, sometimes `[[Construct]]`) plus ordinary properties you can read and, within limits, change.

### 16.1 `length`: the expected argument count

`length` counts parameters **before the first one with a default or a rest**:

| Definition | `length` |
|-----------|----------|
| `(a, b, c) => {}` | 3 |
| `(a, b = 1, c) => {}` | **1** |
| `(...rest) => {}` | 0 |
| `(a, ...rest) => {}` | 1 |
| `({ x }, [y]) => {}` | 2 (destructured parameters count) |
| `function () { arguments }` | 0 (`arguments` does not count) |

Libraries read `length` to decide behaviour: a `curry` helper waits until `length` arguments arrive, Express treats middleware with `length === 4` as an error handler (topic 26), Mocha passes `done` only to tests declared with a parameter. Adding a default parameter silently changes `length` and can change which branch such a library takes.

### 16.2 `name`: inferred, and used by stack traces

| Definition | `name` |
|-----------|--------|
| `function named() {}` | `"named"` |
| `const anonymousAssigned = function () {}` | `"anonymousAssigned"` (inferred from the binding) |
| `const x = function inner() {}` | `"inner"` (an explicit name wins) |
| `obj.method()`, `obj.arrowProp = () => {}` in a literal | `"method"`, `"arrowProp"` |
| `[Symbol("secret")]() {}` | `"[secret]"` |
| `["computed" + 1]() {}` | `"computed1"` (computed at definition) |
| getter / setter `size` | `"get size"`, `"set size"` |
| `named.bind(null)` / bound twice | `"bound named"` / `"bound bound named"` |
| `class Widget {}` | `"Widget"` |
| `new Function("")` | `"anonymous"` |
| `[() => {}][0]`, an arrow passed straight to a call | `""` (no inference outside assignments, initialisers and property definitions) |

Name inference is why stack traces show useful names for arrow functions assigned to variables, and why inline callbacks show `<anonymous>`. `name` is non-writable but **configurable** (`{"writable":false,"enumerable":false,"configurable":true}`), so `Object.defineProperty(fn, "name", { value })` renames a generated function for clearer traces.

### 16.3 `toString` returns the source

Since ES2019, `Function.prototype.toString` returns the **exact source text**, including comments and whitespace (✔ `"function /* c */ add(a, /* b */ b) { return a + b; }"`). Built-ins and bound functions return `function max() { [native code] }`. Some frameworks parse function sources (old Angular dependency injection read parameter names this way, which broke under minification). Do not rely on it for behaviour.

---

## 17. Kinds of functions

Every kind of function is a `Function` object, but they differ in which internal methods they have and what they set up per call:

| Kind | Callable | `new`-able | Own `.prototype` | Own `this` / `arguments` / `new.target` |
|------|----------|-----------|------------------|------------------------------------------|
| function declaration / expression | yes | yes | yes | yes |
| arrow function | yes | **no** | no | **no** (lexical, from the enclosing scope) |
| method shorthand `{ m() {} }` | yes | **no** | no | yes, plus `super` |
| `class` | **no** (TypeError without `new`) | yes | yes | — |
| generator `function*` | yes | **no** | **yes** (the prototype of its generator objects) | yes |
| `async function` / async arrow | yes | no | no | function: yes; arrow: lexical |
| bound function | yes | if the target is | no | fixed `this`, delegates to target |
| `new Function(...)` | yes | yes | yes | yes |
| built-in `Math.max` / `Date` | yes / yes | no / yes | no / yes | — |

Practical consequences:

- **Arrows cannot be constructors** and do not have their own `this`, `arguments`, `super` or `new.target`. That is what makes them right for callbacks inside methods (✔ `arrowInside()` returned `"outer"`) and wrong as object methods that need `this`. Inside an arrow, `arguments` refers to the enclosing function's (✔ `"outer arg"`).
- **Method shorthand is not a constructor** and has a `[[HomeObject]]` that makes `super.method()` work inside object literals and classes.
- **`new.target`** is the constructor `new` was applied to, or `undefined` for a plain call: use it to reject calls without `new` (✔ `TypeError: Strict must be called with new`) or to detect subclass construction (`new.target !== Base`).
- **What `new F()` does**: create an object whose prototype is `F.prototype`, call `F` with `this` bound to it, and return it, **unless `F` returns an object**, which then replaces it (✔ `{ replaced: true }`); a returned primitive is ignored (✔ `ReturnsPrimitive { kept: true }`).

---

## 18. Parameters, exactly

### 18.1 The parameter scope

When a function has default parameters (or any non-simple parameter list), its parameters live in **their own scope**, between the outer scope and the body:

```js
function paramScope(getY = () => y, y = 1) {
  var y = 2;
  return { fromDefaultClosure: getY(), fromBody: y };
}
paramScope();   // { fromDefaultClosure: 1, fromBody: 2 }
```

The closure created in the default sees the **parameter** `y` (1); the body's `var y` is a separate binding (2). This rarely matters, but it explains why defaults cannot see variables declared in the body.

### 18.2 Default values

- **Evaluated on every call**, at call time, and only when the argument is `undefined` (✔ a default `[]` was created twice for two calls). Python evaluates defaults once at definition, which causes the famous shared-mutable-default bug; JavaScript does not have it.
- **Evaluated left to right**, and later defaults can use earlier parameters (`b = a + 1` ✔ `[1, 2, 3]` evaluated `a → b → c`); an explicit argument skips that default's evaluation entirely (`leftToRight(10, undefined, 0)` → `[ 10, 11, 0 ]`).
- **A function with any default, rest, or destructured parameter gets an unmapped `arguments` object**, even in sloppy mode: `arguments[0] = 9` changes `a` with simple parameters (`9`) but not with `a = 0` (`1`). Use rest parameters instead of `arguments` everywhere.
- The **required-argument trick**: `function f({ name = required("name") } = {})` throws `TypeError: missing required argument: name` when the value is missing, because the default calls a function that throws.
- **Options objects** (`createUser({ name, role = "viewer", tags = [] } = {})`) beat long positional lists: self-documenting call sites, optional fields in any order, easy to extend. The `= {}` default lets callers omit the object entirely.
- Extra arguments are silently ignored and missing ones are `undefined`; JavaScript never checks arity. TypeScript does.

---

## 19. `call`, `apply`, `bind`, and argument limits

- `fn.call(thisArg, a, b)` and `fn.apply(thisArg, [a, b])` call with an explicit `this`; `fn.bind(thisArg, a)` returns a new function with `this` and leading arguments fixed (**partial application**: `greet.bind(ada, "Hey")(".")` → `Hey, Ada.`).
- **`new` on a bound function** ignores the bound `this` (a fresh object is created as usual) but keeps the bound arguments: `new (Point.bind(obj, 1))(2)` is `Point { x: 1, y: 2 }`, an `instanceof Point`. Bound functions have no `prototype` of their own.
- **Binding is permanent**: `fn.bind(a).bind(b)` still uses `a` (✔ `Hi, Ada!`).
- **uncurryThis**: `const hasOwn = Function.prototype.call.bind(Object.prototype.hasOwnProperty)` turns a method into a plain function `hasOwn(obj, key)`. Node's own code and security-sensitive libraries use this to keep working even if user code later overwrites `Object.prototype.hasOwnProperty`.
- **Argument-count limits**: spreading an array into a call (`Math.max(...arr)` or `Math.max.apply(null, arr)`) pushes every element onto the stack. It worked at 120,000 elements and threw `RangeError: Maximum call stack size exceeded` at 1,000,000 (✔). For unbounded arrays use a loop or `reduce`. The same limit hits `arr.push(...other)` and `String.fromCharCode(...bytes)` on large inputs; chunk them.

---

## 20. Higher-order utilities, properly

### 20.1 Composition and currying

```js
const compose = (...fns) => (x) => fns.reduceRight((acc, f) => f(acc), x);   // right to left
const pipe    = (...fns) => (x) => fns.reduce((acc, f) => f(acc), x);        // left to right
compose(inc, dbl)(5);   // 11  = inc(dbl(5))
pipe(inc, dbl)(5);      // 12  = dbl(inc(5))
```

A `curry` helper based on `fn.length` lets `add3(1)(2)(3)` and `add3(1, 2)(3)` both return 6, and breaks silently for functions with defaults or rest parameters (`length` of `(a, b = 1)` is 1). Use currying where it clarifies (configuration-first functions, point-free pipelines) and pass all arguments where it does not. `once(fn)` (runs once, then returns the cached result) is the standard guard for initialisation code.

### 20.2 Memoization

`memoize(fn, { key, max })` caches results by a key:

- **Benefit when calls repeat**: naive recursive `fib(30)` made **2,692,537** calls in 10 ms; memoized it made **31** calls in 0.07 ms (✔). Memoization turns exponential recursion into linear time; that is dynamic programming.
- **Key strategy is the hard part**: `JSON.stringify(args)` is convenient but slow, ignores key order differences only by accident, and fails for `undefined`, functions, BigInt and cycles. Objects compared by **identity** need a `Map` (keeps them alive forever: two equal-looking objects produced two entries) or a `WeakMap` (lets them be garbage-collected, but only object keys).
- **Bound the cache**: an unbounded memo is a memory leak. The `max` option above keeps an **LRU** (least recently used) order by deleting and re-inserting on every hit, relying on `Map` preserving insertion order; after calls `1, 2, 1, 3` with `max: 2` it kept keys `1` and `3`.
- **Only memoize pure functions** (§21): a memoized function with side effects or time-dependent results returns stale answers.

### 20.3 Time-based utilities, tested with a fake clock

`debounce` and `throttle` are easy to get subtly wrong and impossible to test with real timers. The expert technique is to **inject the clock**: `makeClock()` in `index.js` provides `now`, `setTimeout`, `clearTimeout` and `advance(ms)`, so tests are instant and deterministic (Jest's and Vitest's fake timers do the same, topic 24).

Events at 0, 30, 60, 90, 300 and 330 ms, with a 100 ms wait:

| Utility | Calls fire as | Use for |
|---------|---------------|---------|
| debounce (trailing) | `e90@190 e330@430`: once per burst, after the burst goes quiet, with the **last** arguments | search-as-you-type, autosave, resize handlers |
| debounce (leading) | `e0@0 e300@300`: immediately at the start of a burst, then ignore the rest | button double-click protection |
| throttle | `e0@0 e90@100 e300@300 e330@400`: at most once per 100 ms, first call immediately, last call of a burst delivered at the end | scroll position, analytics on continuous events, rate-limited APIs |

Details that production implementations add: cancelling (`debounced.cancel()`), flushing on page hide, a `maxWait` so a never-ending burst still fires, and preserving `this`.

---

## 21. Purity, idempotence and determinism

A **pure function** returns a value computed only from its arguments and changes nothing observable outside itself. Properties that follow, all shown in `index.js`:

- **Deterministic**: `totalPure(cart)` gives `1250` every time; the impure version that accumulates into an outer variable returned `1250` then `2500`.
- **No hidden mutation**: `addDiscountPure` returns a new cart (`500 → 450`) and leaves the original intact; the mutating version changed the caller's data.
- **Idempotence** (applying twice equals applying once) is a different property that matters for retries: a mutating discount applied twice compounded to `405`. Operations that may be retried (HTTP handlers, message consumers, payment webhooks) must be idempotent, usually via idempotency keys.
- **Referential transparency**: a pure call can be replaced by its result. That is what makes memoization, caching, parallelisation, and React's rendering model safe.

Practical architecture: keep a **pure core** (calculations, validation, transformations, reducers) and a thin **imperative shell** (I/O, time, randomness, DOM). Pass time and randomness in as parameters (the injected clock above) so even "impure" behaviour becomes testable.

---

## 22. Designing function APIs

- **Arity**: 0–2 positional parameters is comfortable; beyond 3, use an options object.
- **Avoid boolean parameters** at call sites: `render(true, false)` is unreadable; `render({ animate: true, cache: false })` is not.
- **Return one type**: a function that returns an array, `null` or a string depending on input forces every caller to branch. Return an empty array instead of `null` for "no results".
- **Errors**: throw for programmer mistakes and broken invariants; return a value (or a result object `{ ok, value, error }`) for expected outcomes such as validation failures. Be consistent within a module.
- **Names**: verbs for actions (`fetchUser`, `applyDiscount`), predicates for booleans (`isValid`, `hasAccess`), nouns for factories and getters (`createClient`, `total`).
- **Document contracts** with JSDoc (`@param {number} amountMinor`), which editors read even in plain JavaScript, or with TypeScript.
- **Do one thing**: if the name needs "and", split it.

---

## 23. Expert cheat sheet

```
length       params before the first default/rest · destructured params count · libraries branch on it (Express error handlers)
name         inferred from bindings and keys · "bound f", "get x", "[sym]" · "" for inline arrows · configurable → defineProperty
toString     exact source text (ES2019) · [native code] for built-ins and bound functions
kinds        arrow: no new, no own this/arguments/super/new.target · method shorthand: no new, has super
             class: new only · generator: no new but has .prototype · bound: new-able if target is, keeps bound args
new          prototype = F.prototype · this = new object · an object return value replaces it · new.target guards
parameters   separate parameter scope · defaults evaluated per call, left to right, only for undefined
             any non-simple param list → unmapped arguments · required("x") default trick · options objects with = {}
call/apply   explicit this · bind = fixed this + partial args, permanent · uncurryThis via call.bind
limits       f(...bigArray) overflows the stack (fine at 120k, RangeError at 1M here) → loop / reduce / chunk
HOF          compose (right→left) · pipe (left→right) · curry via length · once · memoize (key strategy, LRU, WeakMap)
time         inject a clock · debounce trailing (last call after quiet) · leading (first call) · throttle (≤ 1 per window + trailing)
purity       deterministic + no side effects → memoizable, cacheable, testable · idempotence for retries · pure core, imperative shell
```

---

## 24. Expert exercises

18. **Name and length audit.** For 15 function definitions of your own (default exports, class static methods, object getters, generators, functions returned from factories), predict `name` and `length`, verify, and explain each from the rules in §16.
19. **Constructor detector.** Write `isConstructor(fn)` without calling `fn` (hint: `Reflect.construct` with a `Proxy` whose `construct` trap is never reached, or `new.target` tricks). Test it on every row of §17's table.
20. **Safe `new`.** Write a function `Money(amount, currency)` that works identically with and without `new`, using `new.target`, and a version that throws when called without `new`. Compare with a `class` and explain which you would choose.
21. **Parameter scope puzzle.** Predict, then verify: `function f(a = b, b = 2) {}`, `function g(a, b = a) { var a = 5; return b }` called as `g(1)`, `function h(x = () => arguments.length) { return x() }` called as `h(undefined, 1, 2)`.
22. **Robust memoize.** Extend `memoize` with: a `WeakMap` for single-object arguments, a TTL (time to live) using an injected clock, `max` with LRU eviction, `memo.clear()`, and correct handling of functions that throw (do not cache errors, or cache them for a short TTL: decide and justify).
23. **Debounce and throttle, complete.** Implement both with `leading`, `trailing`, `maxWait`, `cancel()` and `flush()`, preserving `this` and arguments. Write fake-clock tests for at least ten event sequences, including calls exactly at the boundaries.
24. **Argument limits.** Find the exact largest array length that `Math.max(...arr)` accepts on your machine (binary search), then show how it changes with `--stack-size`. Write `maxOf(arr)` and `pushAll(target, source)` that work for any size.
25. **Pure core.** Take topic 20's shopping-cart or todo project (or write a small one) and refactor it into a pure core (all calculations and state transitions as pure functions) and an imperative shell. Add tests for the core that need no mocks.
26. **Retry with idempotence.** Write `withRetry(fn, { retries, backoffMs, clock })` for async functions, and a fake "payment API" that charges twice if a request is retried after a timeout. Fix it with idempotency keys so retries are safe, and prove it with tests.

---

## Further reading

- ECMAScript function objects and `[[Call]]`/`[[Construct]]`: https://tc39.es/ecma262/#sec-ecmascript-function-objects
- MDN `Function.prototype.name`, `length`, `bind`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function
- "Debouncing and Throttling Explained" (CSS-Tricks): https://css-tricks.com/debouncing-throttling-explained-examples/
- "Functional Core, Imperative Shell" (Gary Bernhardt): https://www.destroyallsoftware.com/screencasts/catalog/functional-core-imperative-shell

## Further reading (foundations)

- MDN Functions guide: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Functions
- MDN Arrow functions: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Arrow_functions
- MDN Default parameters: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Default_parameters
- MDN Rest parameters: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/rest_parameters
- Eloquent JavaScript, chapter 3: https://eloquentjavascript.net/03_functions.html
