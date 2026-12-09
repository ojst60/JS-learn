# 01. Getting Started

**What you will learn:** what JavaScript is, where it runs, how to run it, how the language is written, how to print things, and how to read error messages. After this you will be able to run any JavaScript file and understand what happens when it breaks.

**Prerequisites:** none.

**How this topic is organised:** §1–§10 are the foundations, with their own cheat sheet and exercises; read them first. §11–§21 are the expert layer: how engines actually execute JavaScript, the specification and its process, every corner of the `node` command, the lexical grammar and semicolon insertion rule by rule, the complete strict-mode catalogue, console and stack-trace internals, debugging and profiling. Every output quoted in the expert layer was produced by running `index.js` (the "DEEP DIVE" half) on Node 24.21 / V8 13.6, using small helper files in `deep/`.

---

## 1. What JavaScript is

JavaScript (JS) is a programming language created in 1995 by Brendan Eich at Netscape in about ten days. It was built to make web pages interactive. Today it runs in every browser, on servers, in mobile apps, desktop apps, and embedded devices. It is the most widely used programming language in the world.

Some facts that clear up early confusion:

- **JavaScript has nothing to do with Java.** The name was a marketing decision. The two languages are unrelated.
- **The official name of the language standard is ECMAScript.** JavaScript is the common name. When you read "ES6" or "ES2015" or "ES2024", these are versions of the standard. The standard is maintained by a committee called TC39.
- **The language gets a new version every year** since 2015. ES2015 (also called ES6) was the biggest update and introduced most of what you'll consider "modern JS": `let`, `const`, arrow functions, classes, template literals, modules, promises, destructuring.
- **JS is dynamically typed.** You do not declare the type of a variable. A variable can hold a number now and a string later.
- **JS is single-threaded** (in the ordinary sense). It runs one thing at a time, but it has a clever model for handling waiting (covered in the async topic).
- **JS is interpreted / JIT-compiled.** You don't compile it to a binary first. You hand the source code to an engine and it runs.

### Engines and runtimes

An **engine** is the program that reads and executes JavaScript. The major ones:

| Engine | Made by | Used in |
|--------|---------|---------|
| V8 | Google | Chrome, Edge, Node.js, Deno |
| SpiderMonkey | Mozilla | Firefox |
| JavaScriptCore | Apple | Safari, Bun |

A **runtime** is an engine plus the extra tools the environment provides:

- **Browser runtime**: engine + the DOM (the web page), `window`, `fetch`, `localStorage`, etc.
- **Node.js**: engine (V8) + file system access, networking, process control, npm. Lets you run JS outside a browser, on your computer or a server.
- **Deno** and **Bun**: newer alternatives to Node.js. Same language, different tooling.

The *language* is identical across all of these. Only the extra built-in tools differ. A browser has `document`; Node has `fs`. Everything in this course up to topic 17 works in Node.js and in browsers. Topic 18 is browser-specific.

---

## 2. Running JavaScript

You have Node.js 24 installed. There are four ways to run JS with it.

### 2.1 Run a file

```
node path/to/file.js
```

This is what you will use 95% of the time. Node reads the file top to bottom and executes it.

### 2.2 The REPL

Type `node` with no arguments. You get an interactive prompt (REPL = Read, Evaluate, Print, Loop). Type an expression, press Enter, see the result:

```
> 2 + 2
4
> "hello".toUpperCase()
'HELLO'
> .exit
```

Use the REPL for quick experiments. Note it prints the *value* of each expression automatically, which a file does not do.

### 2.3 One-liners

```
node -e "console.log(2 ** 10)"
```

`-e` means "evaluate this string". Useful for a quick check.

### 2.4 Watch mode

```
node --watch path/to/file.js
```

Reruns the file every time you save it. Great for working through exercises: keep this running in a terminal, edit, save, see output.

### 2.5 In the browser

Open any web page, press F12 (or Cmd+Option+I on Mac), click the **Console** tab. It's a REPL inside the browser. You can type JS there and it runs against the current page. Topic 18 covers this properly.

---

## 3. Anatomy of a JavaScript file

### 3.1 Statements

A program is a sequence of **statements**. A statement is an instruction: declare this, print that, if this then that. Statements usually go one per line.

```js
const x = 5;
console.log(x);
```

Two statements. Each ends with a semicolon.

### 3.2 Expressions

An **expression** is anything that produces a value. `2 + 2` is an expression (value 4). `"hi"` is an expression. `x * 3` is an expression. A function call like `Math.max(1, 2)` is an expression.

The distinction matters: **expressions can go anywhere a value is expected; statements cannot.**

```js
const a = 2 + 2;          // 2 + 2 is an expression, the whole line is a statement
console.log(a > 3);       // a > 3 is an expression that produces true
```

You cannot write `const b = if (a) {...}` because `if` is a statement, not an expression. You will learn which constructs are which as you go.

### 3.3 Semicolons

JavaScript statements end with `;`. However, JS has a feature called **Automatic Semicolon Insertion (ASI)**: if you leave a semicolon out, the engine usually guesses where it should go.

"Usually" is the problem. There are a few cases where ASI guesses wrong:

```js
const a = 1
const b = 2
[a, b].forEach(console.log)   // BREAKS: JS reads this as `2[a, b].forEach(...)`
```

Rule for this course: **always write semicolons.** It removes a whole class of bugs and matches most professional style guides. Many teams use a formatter (Prettier) that adds them for you.

### 3.4 Comments

```js
// Single-line comment. Everything after // on this line is ignored.

/*
  Multi-line comment.
  Everything between the markers is ignored.
*/

/**
 * This style (two stars) is a "doc comment".
 * Tools can read these to generate documentation.
 * @param {number} x - the number to double
 */
```


Use comments to explain *why*, not *what*. The code already says what it does.

### 3.5 Whitespace and case

- Whitespace (spaces, tabs, newlines) is mostly ignored. Use it for readability.
- JS is **case-sensitive**. `myVar`, `myvar`, and `MYVAR` are three different names. `console.log` works; `Console.Log` does not.

### 3.6 Identifiers (names)

Names of variables and functions:

- Can contain letters, digits, `_`, and `$`.
- Cannot start with a digit.
- Cannot be a reserved word (`if`, `for`, `class`, `return`, `let`, etc.).
- Convention: `camelCase` for variables and functions, `PascalCase` for classes, `SCREAMING_SNAKE_CASE` for constants that are truly fixed (like `MAX_RETRIES`).

---

## 4. The console

`console` is an object available everywhere (browser and Node) with methods for printing. You will use it constantly for learning and debugging.

| Method | What it does |
|--------|--------------|
| `console.log(...)` | Print values. Accepts any number of arguments, separated by spaces. |
| `console.error(...)` | Same, but to the error stream (shows red in browsers). |
| `console.warn(...)` | Same, as a warning (yellow in browsers). |
| `console.info(...)` | Same as log in practice. |
| `console.table(data)` | Print an array or object as a table. Brilliant for arrays of objects. |
| `console.dir(obj, {depth: null})` | Print an object fully expanded (Node collapses deep objects by default). |
| `console.group(label)` / `console.groupEnd()` | Indent everything printed in between. |
| `console.time(label)` / `console.timeEnd(label)` | Measure elapsed time between the two calls. |
| `console.count(label)` | Print how many times this line has been hit. |
| `console.assert(condition, msg)` | Print msg only if condition is false. |
| `console.trace()` | Print the current call stack. |
| `console.clear()` | Clear the console. |

### Formatting

```js
console.log("a", 1, true);       // a 1 true    (joined with spaces)
console.log("Name: %s, Age: %d", "Ada", 36);  // printf-style placeholders
```

Placeholders: `%s` string, `%d` or `%i` integer, `%f` float, `%o` object, `%j` JSON (Node only).

Mostly you'll use template literals instead (topic 4): `` console.log(`Name: ${name}`) ``.

### Gotcha: console.log is not "return"

Beginners confuse printing a value with producing a value. `console.log(5)` shows `5` on screen but the expression `console.log(5)` itself evaluates to `undefined`. Printing is a side effect for humans to see. Returning (topic 7) is how code gives values to other code.

---

## 5. Strict mode

Old JavaScript allowed a lot of sloppy things: assigning to undeclared variables, duplicate parameter names, silently failing operations. In ES5, **strict mode** was added to turn these into errors.

Enable it by putting this string as the very first statement of a file or function:

```js
"use strict";
```

Effects you'll notice:

- Assigning to an undeclared variable throws instead of silently creating a global.
- `this` inside a plain function is `undefined` instead of the global object (topic 11).
- Writing to read-only properties throws instead of silently doing nothing.
- Some reserved words are enforced.

**ES modules and classes are always in strict mode automatically.** CommonJS files (the default `.js` in Node without `"type": "module"`) are sloppy unless you add the directive. Put `"use strict";` at the top of every file in this course until we switch to modules in topic 14.

---

## 6. Reading error messages

You will see errors constantly. This is normal and good. An error is the engine telling you precisely what went wrong and where. Learn to read them now.

A Node error looks like this:

```
/Users/you/JsLearn/01-getting-started/index.js:12
console.log(undefinedVariable);
            ^

ReferenceError: undefinedVariable is not defined
    at Object.<anonymous> (/Users/you/JsLearn/01-getting-started/index.js:12:13)
    at Module._compile (node:internal/modules/cjs/loader:1234:14)
    ...
```

Read it in this order:

1. **The error type and message** (`ReferenceError: undefinedVariable is not defined`). This is the most important line.
2. **The file and line number** (`index.js:12`). The `:13` after it is the column.
3. **The caret `^`** points at the exact spot.
4. **The stack trace** (the `at ...` lines) shows the chain of function calls that led there. Top line is where it happened; lines below are who called that. Lines mentioning `node:internal` are Node's own code, ignore them.

### The error types you will meet

| Error | Meaning | Typical cause |
|-------|---------|---------------|
| `SyntaxError` | The code isn't valid JS. Nothing ran at all. | Missing bracket, typo in keyword, unclosed string. |
| `ReferenceError` | You used a name that doesn't exist in scope. | Typo in variable name, using a variable before declaring it, forgot to declare. |
| `TypeError` | A value isn't the type the operation needs. | Calling something that isn't a function, reading a property of `undefined`/`null`, reassigning a `const`. |
| `RangeError` | A number is outside its allowed range. | Infinite recursion ("Maximum call stack size exceeded"), `new Array(-1)`, `toFixed(200)`. |

The single most common error in all of JavaScript:

```
TypeError: Cannot read properties of undefined (reading 'x')
```

It means: you wrote `something.x` and `something` was `undefined`. Find out why `something` is undefined. Usually a typo, a missing return, or data that hasn't loaded yet.

### SyntaxError is special

A `SyntaxError` happens *before* any code runs. The engine parses the whole file first. If the file isn't valid, nothing executes, not even line 1. So if your `console.log("start")` on line 1 doesn't print, look for a syntax error anywhere in the file.

---

## 7. How to learn programming (the method)

This matters more than any single topic.

1. **Predict, then run.** Before running any code, write down what you think it prints. Then run it. If you were wrong, that gap is exactly what you need to learn. Code you only read teaches you little. Code you predicted wrong teaches you a lot.
2. **Break things on purpose.** Remove a semicolon. Misspell a name. Reassign a const. See the error. Now you'll recognize it in the wild.
3. **Type the code, don't copy it.** Muscle memory is real.
4. **Change the examples.** Every example in `index.js` is a starting point. Change values, add lines, see what happens.
5. **Explain it back.** If you can't explain a concept in your own words, you don't know it yet. Explain it to Claude and ask if it's right.
6. **Don't memorize method names.** Memorize that methods exist and roughly what they do. Look up exact names on MDN (the reference site, developer.mozilla.org). Professionals look things up constantly.

---

## 8. Common mistakes at this stage

- Running `node file.js` from the wrong folder. Paths are relative to where your terminal is. Use `pwd` to see where you are.
- Forgetting that a `SyntaxError` means nothing ran.
- Writing `console.log "hi"` without parentheses. Function calls always need `()`.
- Using `Console.log` (capital C). Case matters.
- Mismatched quotes: `"hello'`.
- Unbalanced brackets. Every `(` `[` `{` needs its partner. Editors highlight the match when your cursor is next to one.

---

## 9. Cheat sheet

```
node file.js            run a file
node                    open REPL (.exit to quit)
node -e "code"          run a one-liner
node --watch file.js    rerun on save

console.log(a, b, c)    print values
console.table(arr)      print as table
console.error(msg)      print error
console.time("x") ... console.timeEnd("x")   measure time

"use strict";           at the top of files

// comment
/* comment */

SyntaxError     code is malformed, nothing ran
ReferenceError  name doesn't exist
TypeError       wrong type for operation
RangeError      number out of range
```

---

## 10. Exercises

Write your answers in `exercises.js`. Run it with `node 01-getting-started/exercises.js`.

### Beginner

1. **Hello.** Print your name, your age, and whether you've programmed before (a boolean), each on its own line.
2. **Multi-arg.** Print all three of those values in a single `console.log` call.
3. **Predict.** Without running, write what each of these prints. Then uncomment and run.
   ```js
   console.log(10 / 4);
   console.log("10" + 4);
   console.log(typeof "10");
   console.log(typeof 10);
   ```
4. **Table.** Make an array of three objects with `name` and `score` properties and print it with `console.table`. (Objects and arrays are covered later; copy the pattern given in the file.)

### Intermediate

5. **Deliberate errors.** Write four lines, each commented out, that would produce a `SyntaxError`, a `ReferenceError`, a `TypeError`, and a `RangeError`. Add a comment after each explaining why. Uncomment one at a time to confirm.
6. **Timing.** Use `console.time` and `console.timeEnd` to measure how long a loop that counts to 10 million takes. (Loop syntax is given in the file.)
7. **Group.** Use `console.group` to print a nested outline: a "Fruits" group containing three fruit names, and a "Vegetables" group containing three vegetable names.
8. **Strict mode.** Write a line that works in sloppy mode but throws in strict mode. Explain in a comment what the difference is.

### Advanced

9. **ASI trap.** Write a short program *without* semicolons that produces a bug due to automatic semicolon insertion. Add a comment explaining exactly how the engine misread it. Then write the fixed version.
10. **Stack trace reading.** The file contains three nested function calls where the innermost throws. Run it, read the stack trace, and write a comment listing the chain of calls from outermost to innermost using only the information in the trace.
11. **REPL vs file.** In the REPL, typing `5 + 5` prints `10`. In a file, the line `5 + 5;` prints nothing. Explain in a comment why, using the words "expression", "statement", and "side effect".
12. **Research.** Look up what `console.log` does differently in Node vs. the browser when printing a nested object (hint: Node collapses after a certain depth). Write a one-paragraph comment summarizing it and show the fix.

---

# Expert layer

## 11. How an engine executes your code

"JavaScript is interpreted" is a statement about early implementations, not the language. Modern engines interpret, then compile the hot parts to machine code while the program runs (**just-in-time**, JIT), then throw that machine code away when its assumptions break. Knowing the pipeline explains performance advice you will otherwise have to take on faith.

### 11.1 From text to bytecode

1. **Scanning**: the source (a sequence of Unicode code points) is split into tokens: identifiers, keywords, punctuators, literals, template pieces, comments, line terminators (§15).
2. **Parsing**: tokens become an **abstract syntax tree** (AST). Syntax errors are detected here, for the whole file, before anything runs (that is why §6 says a `SyntaxError` means nothing ran). V8 parses **lazily**: inner functions are only *pre-parsed* (checked for errors, scanned for variables they capture) and fully parsed the first time they are called. Functions wrapped in parentheses (`(function () {...})()`) are a hint to parse eagerly.
3. **Bytecode generation**: V8's interpreter, **Ignition**, compiles the AST to compact bytecode for a register machine with an accumulator. `index.js` prints the real bytecode for `function add(a, b) { return a + b; }`:

```
[generated bytecode for function: add]
Parameter count 3          (this + a + b)
  Ldar a1                  load argument b into the accumulator
  Add a0, [0]              accumulator = a + accumulator; [0] is feedback slot 0
  Return                   return the accumulator
```

The `[0]` matters: every operation that can see different types has a **feedback slot** in the function's feedback vector. While Ignition runs, it records what it actually saw there ("both operands were small integers"). That record drives everything below.

### 11.2 Tiers of compilation and deoptimisation

V8 has four tiers in Node 24 / Chrome:

| Tier | Kind | Trade-off |
|------|------|-----------|
| **Ignition** | interpreter | starts instantly, slowest per operation, collects type feedback |
| **Sparkplug** | baseline compiler | translates bytecode to machine code without optimising; cheap, removes interpreter overhead |
| **Maglev** | mid-tier optimising compiler | uses feedback, compiles fast, good code |
| **TurboFan** | top-tier optimising compiler | speculative, aggressive (inlining, escape analysis), expensive to compile |

A function moves up as it gets hot. `deep/optimize.js` calls `add` 300,000 times with small integers, then once with strings. With `--trace-opt --trace-deopt`, V8 reports:

```
[completed compiling <JSFunction add> (target MAGLEV) - took 0.000, 0.083, 0.000 ms]
[completed compiling <JSFunction add> (target TURBOFAN_JS) - took 0.041, 0.667, 0.000 ms]
[bailout (kind: deopt-eager, reason: not a Smi): begin. deoptimizing <JSFunction add>, ...]
```

The optimised code assumed "`a` and `b` are **Smis**" (small integers stored directly in a pointer-sized slot instead of as heap objects) and checked that assumption with a cheap guard. The string call failed the guard, so V8 **deoptimised**: it reconstructed the interpreter's frame, threw the optimised code away and continued in Ignition. If the function stays hot it will be re-optimised with the wider feedback (now "Smi or string"), which is slower code.

`deep/shapes.js` (run with `--allow-natives-syntax`, a flag that exposes V8 internals for experiments only) shows the Smi range in **Node**: `2**31 - 1` is a Smi, `2**31` is not, `-0` and `1.5` are not (they are heap numbers). Chrome enables **pointer compression**, which shrinks Smis to 31 bits (`2**30 - 1` is the largest); Node is built without it, which is why the range differs between your browser and your server.

### 11.3 Hidden classes and inline caches

JavaScript objects look like hash maps, but V8 gives each object a **hidden class** (V8 calls it a *Map*, unrelated to the `Map` collection) describing its layout: which properties, in what order, at what offset. Objects built the same way share a hidden class, and a property access site remembers the hidden classes it has seen (an **inline cache**). `deep/shapes.js` prints:

```
same constructor → same hidden class: true
same keys, different insertion order → same hidden class: false
after delete → same hidden class: false | fell back to dictionary mode: true
```

An access site that has seen one hidden class is **monomorphic** (fastest: one comparison, then a fixed-offset load), up to four is **polymorphic**, more is **megamorphic** (a generic hash lookup). The practical rules that follow:

- Initialise every property in the constructor (or class field list), always in the same order, even if the value is `null` for now.
- Do not add properties to objects after creation in hot code, and do not `delete` properties (it drops the object into slow "dictionary mode"; assign `undefined` or build a new object instead).
- Keep a variable or parameter to one type. A function that sometimes receives a number and sometimes a string is polymorphic everywhere inside.
- Arrays have similar "elements kinds" (packed small integers, packed doubles, packed objects, holey variants). Holes (`new Array(100)`, `arr[1000] = x`) and mixing types downgrade them permanently (topic 09).

These are tie-breakers, not design principles. Write clear code, **measure** (§18.6), and only then reshape hot paths.

### 11.4 Memory and garbage collection

Primitives in local variables usually live in registers or on the stack; objects, closures, strings and heap numbers live on the **heap**. Memory is reclaimed by a garbage collector when objects become **unreachable** from roots (globals, the current stack, active handles). V8's collector (Orinoco) is **generational**:

- The **young generation** is small and collected often by the **Scavenger**, which copies survivors between two semi-spaces. Most objects die young, so this is cheap.
- Survivors are promoted to the **old generation**, collected by **mark-sweep-compact**, mostly concurrently and incrementally on helper threads so pauses stay short.

A **memory leak** in JavaScript is memory that is still reachable but no longer needed: a growing cache, listeners never removed, closures holding large objects, timers never cleared. `node --max-old-space-size=4096` raises the heap limit (in MB); `--heap-prof` and DevTools heap snapshots find what is holding memory. Topics 08 (closures) and 16 (`WeakMap`, `WeakRef`) return to this.

### 11.5 Runtimes around the engine

| Runtime | Engine | Notes |
|---------|--------|-------|
| Browsers | V8, SpiderMonkey, JavaScriptCore | engine + Web APIs (DOM, `fetch`, storage) + rendering + an event loop defined by the HTML spec |
| Node.js | V8 | + **libuv** (event loop, thread pool for file system, DNS, crypto, compression) + C++ bindings + its JS standard library (`node:*`) |
| Deno | V8 | Rust core, TypeScript built in, permission system (`--allow-net`), web-standard APIs first |
| Bun | JavaScriptCore | Zig core, bundler/test runner/package manager in one binary |
| Edge (Cloudflare Workers, Vercel Edge) | V8 **isolates** | many lightweight sandboxes per process; web-standard APIs only (the WinterTC "minimum common API") |
| React Native | Hermes | compiles JS to bytecode ahead of time to start fast on phones |
| Embedded | QuickJS, Duktape, Espruino | tiny interpreters for devices and plugin systems |

`index.js` prints the versions inside your Node: `V8 13.6.233.17-node.53 | Node 24.21.0 | libuv 1.52.1`. Language features arrive with the V8 version; Node APIs arrive with the Node version.

---

## 12. The specification, TC39, and versions

- **ECMA-262** is the language specification ("ECMAScript"). **ECMA-402** specifies `Intl` (internationalisation). **ECMA-404** specifies JSON's syntax. A new edition of ECMA-262 is published every June.
- **TC39** is the committee (browser vendors, companies, invited experts) that evolves it. Proposals move through stages: **0** (idea), **1** (problem accepted for exploration), **2** (draft design chosen), **2.7** (spec text complete and approved, waiting for tests and implementation feedback; added in 2024), **3** (implementations under way), **4** (two shipping implementations plus **test262** conformance tests: merged into the next edition).
- **test262** is the official conformance test suite; every engine runs it.
- **What the language does *not* include**: input/output of any kind. `console`, `setTimeout`, `fetch`, the DOM, modules' file loading, `process` are all **host** APIs, specified elsewhere (WHATWG/W3C standards for browsers, the Node documentation, WinterTC for server runtimes). ECMA-262 defines hooks ("host-defined" operations) where hosts plug in: how jobs are queued, how modules are fetched, how uncaught errors are reported.
- **Annex B** of the spec lists legacy features browsers must keep for old websites: HTML-like comments, legacy octal literals, `escape`/`unescape`, `__proto__`, odd RegExp syntax, sloppy-mode block functions. Node implements them too (§15 shows two).

### 12.1 Reading the specification

You will eventually want to settle an argument by reading the spec (https://tc39.es/ecma262/). The notation:

- **Abstract operations** are internal algorithms written like functions: `ToNumber(value)`, `ToPrimitive(input, hint)`, `OrdinaryGetPrototypeOf(O)`. They are not callable from JavaScript; they describe behaviour.
- **Internal slots** are written in double brackets: `[[Prototype]]`, `[[Extensible]]`, `[[PromiseState]]`.
- **Completion records** model control flow: every step returns either a normal value or an "abrupt completion" (a throw, return, break). `? Op()` means "if this throws, propagate the throw" and `! Op()` asserts it cannot throw.
- Each syntax construct has **Runtime Semantics: Evaluation**. Looking up `+` (ApplyStringOrNumericBinaryOperator) tells you exactly why `[] + {}` is `"[object Object]"`: both sides go through `ToPrimitive`, and if either result is a string the operation is concatenation. Topic 05 walks through it.

### 12.2 What arrived when

| Edition | Highlights |
|---------|-----------|
| ES3 (1999) | regular expressions, `try`/`catch` |
| ES5 (2009) | strict mode, JSON, `Array.prototype.forEach/map/filter/reduce`, getters/setters, `Object.create/defineProperty/freeze` |
| ES2015 (ES6) | `let`/`const`, arrows, classes, modules, promises, template literals, destructuring, default/rest/spread, `Map`/`Set`/`WeakMap`, symbols, iterators/generators, `Proxy`/`Reflect` |
| ES2016 | `**`, `Array.prototype.includes` |
| ES2017 | `async`/`await`, `Object.values/entries`, `padStart/padEnd`, shared memory and `Atomics` |
| ES2018 | object rest/spread, async iteration (`for await`), `Promise.prototype.finally`, regex named groups, lookbehind, `s` flag |
| ES2019 | `flat`/`flatMap`, `Object.fromEntries`, optional `catch` binding, U+2028/U+2029 allowed in string literals |
| ES2020 | `BigInt`, `?.`, `??`, `Promise.allSettled`, `globalThis`, dynamic `import()` |
| ES2021 | `\|\|=`, `&&=`, `??=`, numeric separators `1_000`, `replaceAll`, `Promise.any`, `WeakRef` |
| ES2022 | class fields and `#private`, static blocks, top-level `await`, `.at()`, `Object.hasOwn`, `Error` `cause`, regex `d` flag |
| ES2023 | `toSorted`/`toReversed`/`toSpliced`/`with`, `findLast`, hashbang comments, symbols as `WeakMap` keys |
| ES2024 | `Object.groupBy`/`Map.groupBy`, `Promise.withResolvers`, regex `v` flag, resizable `ArrayBuffer`, `String.prototype.isWellFormed` |
| ES2025 | iterator helpers, `Set` methods (`union`, `intersection`…), import attributes and JSON modules, `RegExp.escape`, regex modifiers, duplicate named groups, `Promise.try`, `Float16Array` |

Newer proposals reach engines before the edition that includes them is published. `index.js` §12 **feature-detects** a set of them on your Node 24: `Array.fromAsync`, `Error.isError` and explicit resource management (`using`, `DisposableStack`) are present; `Math.sumPrecise`, `Uint8Array.fromBase64`, `Map.prototype.getOrInsert` and `Temporal` are not yet. Always detect features (`typeof Promise.try === "function"`) rather than checking version numbers, and look up support on MDN's compatibility tables or node.green.

---

## 13. The `node` command in depth

### 13.1 Ways to run code

| Command | Effect (all verified) |
|---------|------------------------|
| `node file.js` | run a file |
| `node -e "code"` | evaluate a string |
| `node -p "6 * 7"` | evaluate and **print** the result: `42` |
| `echo 'console.log(1 + 1)' \| node` | run code from standard input |
| `node - a b` | read the program from stdin and still receive arguments (`process.argv.slice(2)` is `[ 'a', 'b' ]`) |
| `node -i` | force the REPL even when stdin is not a terminal |
| `node --check file.js` / `-c` | **parse only**, never execute; exit 1 with the `SyntaxError` if invalid (a cheap CI check) |
| `./file.js` | with a first line `#!/usr/bin/env node` (a **hashbang**, part of the language since ES2023) and the execute bit set, the OS starts Node for you (`deep/shebang.js`) |
| `node --run build` | run a `package.json` script (topic 14 §6.5) |

### 13.2 Flags worth knowing

| Flag | Purpose |
|------|---------|
| `--watch`, `--watch-path=src` | restart on file changes |
| `--env-file=.env`, `--env-file-if-exists=.env` | load `KEY=value` lines into `process.env` (`deep/.env` → `hello from .env`) |
| `--inspect`, `--inspect-brk`, `--inspect-wait` | open the debugger port (§18.5); `-brk` pauses on the first line |
| `--enable-source-maps` | map stack traces from compiled output back to TypeScript/original sources |
| `--stack-trace-limit=N` | frames per stack trace (default 10). It is a V8 flag; `--stack-trace-limit=2` gives 2 frames |
| `--trace-warnings`, `--trace-deprecation`, `--trace-uncaught` | show where a warning, deprecation or throw originated |
| `--unhandled-rejections=throw\|strict\|warn\|none\|warn-with-error-code` | what an unhandled promise rejection does (§13.4) |
| `--max-old-space-size=MB` | heap limit |
| `--cpu-prof`, `--heap-prof`, `--prof` | write profiles (§18.6) |
| `--test` | run the built-in test runner (topic 19) |
| `--import mod`, `--require mod` / `-r` | preload a module before the entry |
| `--input-type=module` | treat `-e`/stdin code as ESM |
| `--v8-options` | list every V8 flag (`--trace-opt`, `--print-bytecode`, `--allow-natives-syntax` live there) |

`NODE_OPTIONS="--stack-trace-limit=5"` applies flags to every Node process started in that environment, including ones launched by tools (`index.js` reads back `Error.stackTraceLimit` as `5`). Only a safe subset of flags is allowed there.

### 13.3 Exit codes

The exit code is how a process reports success to its parent: shells (`$?`), CI systems, `npm run`, Docker health checks all read it. Zero means success.

| Code | Meaning (verified where marked) |
|------|---------|
| 0 | success |
| 1 | uncaught exception or unhandled rejection (✔), or `--check` found a syntax error (✔) |
| any you choose | `process.exitCode = 3` then let the process end (✔ exits 3) |
| 5 | fatal V8 error, typically "JavaScript heap out of memory" |
| 9 | invalid command-line argument |
| 13 | **unsettled top-level `await`**: the module awaited a promise that never settled and nothing else kept the process alive (✔, with a warning) |
| 128 + signal | killed by a signal: Ctrl+C sends SIGINT (2), so the exit is **130** (✔); SIGTERM gives 143; SIGKILL (`kill -9`, OOM killer) gives 137 |

**Prefer `process.exitCode = n` over `process.exit(n)`.** `exit()` stops the process immediately, skipping pending timers, open requests and possibly output still being written to a pipe; `exitCode` lets the event loop drain naturally.

### 13.4 Uncaught errors and unhandled rejections

- An exception nobody catches prints the stack and exits with code 1 (✔ `deep/throws.js`).
- A promise rejection nobody handles does the same by default since Node 15 (✔ exit 1, `Error: nobody caught me`). `--unhandled-rejections=warn` restores the old behaviour: a warning, and the process keeps running (✔ `still running`).
- `process.on("uncaughtException", handler)` intercepts the crash (✔ the handler saw `boom`, set `exitCode = 7`, exit 7). The documented rule: after an uncaught exception the program is in an **unknown state**, so log, flush, and exit. Never "carry on".
- `process.on("unhandledRejection", (reason, promise) => ...)` is the promise equivalent. Both belong in a process's top-level setup next to graceful shutdown (topic 26).

---

## 14. The REPL in depth

Driven through a pipe, `node -i` printed `> undefined > 42 > 43` for the input `const n = 6 * 7`, `n`, `_ + 1`:

- A declaration's value is `undefined`; an expression's value is printed with `util.inspect` (§17).
- `_` holds the last result; `_error` holds the last thrown error (`_error.constructor.name` printed `'TypeError'` after `null.x`).
- **Top-level `await`** works (`await Promise.resolve(5)` → `5`).
- Input that starts with `{` is tried as an **expression** first: `{a:1}` prints `{ a: 1 }`, whereas in a file `{a:1}` is a block containing the label `a`.
- Re-declaring `let q` throws `Identifier 'q' has already been declared` (each line is part of one script scope). Browser DevTools consoles allow re-declaration; Node's REPL does not.
- Commands: `.help`, `.editor` (multi-line mode, Ctrl+D to run), `.break`/`.clear` (abandon a multi-line input), `.load file.js`, `.save file.js`, `.exit`. Tab completes names and properties; Up/Down and Ctrl+R search history (stored in `~/.node_repl_history`, disabled with `NODE_REPL_HISTORY=""`).
- `require("node:repl").start({ prompt: "app> " })` embeds a REPL in your own program with your objects in its context, a classic tool for inspecting a running server.

---

## 15. Lexical grammar: tokens, line terminators, identifiers, semicolons

### 15.1 Source text and whitespace

Source is a sequence of Unicode code points. Whitespace includes space, tab, vertical tab, form feed, **no-break space (U+00A0)**, the byte-order mark U+FEFF, and every Unicode "space separator". A no-break space pasted from a web page is invisible in your editor but valid whitespace to the engine; one pasted *inside an identifier* produces a baffling `SyntaxError: Invalid or unexpected token`.

**Line terminators** are LF, CR, and two characters most people have never heard of: **LINE SEPARATOR (U+2028)** and **PARAGRAPH SEPARATOR (U+2029)**. They count as newlines for semicolon insertion and comments (`index.js`: `eval("1" + U+2028 + "2")` evaluates to `2`, two statements). Before ES2019 they were *forbidden* inside string literals even though JSON allowed them, so `eval`-ing JSON could throw; ES2019 made JSON a strict subset of JavaScript (✔ a string literal containing U+2028 has 3 characters). They are still why server-rendered JSON inside `<script>` must escape them (topic 26).

### 15.2 Comments

`//` to end of line, `/* ... */` (do not nest: the first `*/` ends it), and the **hashbang** `#!` on the very first line only. Annex B adds **HTML-like comments** in classic scripts: `<!--` starts a single-line comment (✔ `<!-- this is a comment` was ignored and the function returned `'Annex B'`), and `-->` at the start of a line does too. They exist so that 1990s pages could hide scripts from browsers that did not understand `<script>`. They are syntax errors in modules.

### 15.3 Identifiers and reserved words

Identifiers may use any Unicode letter (✔ `café`, `ℌ`), `$`, `_`, digits after the first character, and **Unicode escapes**: a backslash-`u` escape spelling `a` followed by `bc` *is* the identifier `abc` (✔). Identifiers are compared by code points, so two visually identical names typed with different Unicode compositions are different variables.

| Category | Words | Notes |
|----------|-------|-------|
| Always reserved | `break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with` | `enum` is reserved but unused |
| Reserved in strict mode | `implements interface let package private protected public static yield` | ✔ `var let = 1` works in sloppy mode, `SyntaxError: Unexpected strict mode reserved word` in strict |
| Reserved in modules / async functions | `await` | ✔ `var await = 5` is legal in a classic script |
| Contextual (keywords only in some positions) | `async`, `of`, `get`, `set`, `static`, `from`, `as`, `target` (in `new.target`), `meta` (in `import.meta`), `using` | `let of = 1` is legal; `for (const x of of)` parses |
| Not keywords but special | `undefined`, `NaN`, `Infinity`, `arguments`, `eval` | `undefined`, `NaN`, `Infinity` are read-only global properties; local variables can shadow them (never do it) |

Property names may be any word: `obj.class`, `obj.if`, `{ new: 1 }` are fine.

### 15.4 Numeric and other literals

`255`, `2.5e3`, `.5`, `0xFF`, `0o377`, `0b1111_1111` (numeric separators `_` anywhere between digits since ES2021), `255n` (BigInt). Legacy octal `010` is `8` in sloppy mode and a `SyntaxError` in strict mode (✔); always write `0o10`. A number literal followed directly by `.` is ambiguous: `1.toString()` is a syntax error (the dot is read as a decimal point); `1..toString()`, `1 .toString()` and `(1).toString()` work.

The `/` character is either division or the start of a regular-expression literal, and the scanner can only tell from the preceding token; this is why the grammar is not "context-free" at the token level and why a line starting with `/` is an ASI hazard (§15.5).

### 15.5 Automatic semicolon insertion, the actual rules

ASI is not "the engine guesses". The spec defines exactly three rules:

1. **Offending token**: when the parser meets a token that cannot continue the current statement, it inserts a semicolon before it **if** that token is separated from the previous one by at least one line terminator, or the token is `}`.
2. **End of input**: if the input ends and the program is incomplete only for lack of a final semicolon, one is inserted.
3. **Restricted productions**: in these places a line terminator is not allowed, so a newline **forces** a semicolon:
   - after `return`, `throw`, `break`, `continue`, `yield` (with a value)
   - before postfix `++` / `--`
   - between `async` and `function`/the arrow parameters, and between the arrow parameters and `=>`

And two exceptions: a semicolon is **never** inserted inside the header of a `for` loop, and never if the result would be an empty statement.

What these rules produce (all from `index.js`):

```js
function restricted() {
  return            // rule 3: semicolon inserted here
    42;             // unreachable
}
restricted();       // undefined

let i = 1, j = 2;
i
++j                 // rule 3 forbids postfix ++ after a newline, so this is `i; ++j;`
                    // i stays 1, j becomes 3

const result = tag
("text")            // NO semicolon: `(` can continue the expression, so this is tag("text")
```

The second lesson is the important one: **a newline does not end a statement if the next line can continue it.** Lines beginning with `(`, `[`, `` ` ``, `+`, `-`, `/` (regex), or `.` continue the previous line. Teams that write without semicolons (StandardJS) put a defensive `;` at the start of such lines; teams that write with semicolons (this course, Prettier's default) never think about it. Either way the formatter is the safety net. `throw` with its value on the next line is a `SyntaxError` (rule 3 makes it `throw;`), which is a gift: it fails loudly. `return` does not; it silently returns `undefined`.

---

## 16. Strict mode, the complete picture

### 16.1 The catalogue

Each row of this table is a function body run twice by `index.js`, once sloppy and once with `"use strict"`:

| Behaviour | Sloppy | Strict |
|-----------|--------|--------|
| assign to an undeclared name | creates a global (`'number'`) | `ReferenceError: leakedName is not defined` |
| `this` in a plain function call | the global object | `undefined` |
| `this` when calling with a primitive (`.call(5)`) | boxed to an object (`'object'`) | the primitive itself (`'number'`) |
| legacy octal literal `010` | `8` | `SyntaxError` |
| `with` statement | works | `SyntaxError` |
| duplicate parameter names `f(a, a)` | last one wins (`2`) | `SyntaxError` |
| write to a frozen / read-only property | silently ignored (`1`) | `TypeError: Cannot assign to read only property` |
| `delete` a non-configurable property | returns `false` | `TypeError: Cannot delete property` |
| `arguments[0] = 9` | also changes the parameter (`9`) | `arguments` is a detached copy (`1`) |
| `var eval = 1` / assigning `arguments` | allowed | `SyntaxError` |
| `arguments.callee` | the function | `TypeError` |
| `eval("var x = 1")` | declares `x` in the calling scope | `x` stays inside the eval (`'undefined'`) |
| reserved words `let`, `static`, `implements`… as names | allowed | `SyntaxError` |

The theme: sloppy mode **fails silently** and leaks; strict mode **fails loudly**. Every one of those sloppy behaviours has caused production bugs.

### 16.2 Where strict mode applies

- A **directive prologue** is the sequence of string-literal statements at the very start of a script or function body. `"use strict"` only works there: after any other statement it is an ordinary, useless string expression (✔ `'no error'`).
- It applies to the whole script or function, including nested functions. It cannot be turned off inside.
- **Automatically strict**: ES modules, `class` bodies (✔ `this` was `undefined` inside a class method's inner function), and code passed to direct `eval` from strict code.
- A function with **non-simple parameters** (defaults, destructuring, rest) may not contain `"use strict"`: ✔ `SyntaxError: Illegal 'use strict' directive in function with non-simple parameter list`. Put the directive at file level instead.
- `new Function(...)` bodies and **indirect eval** `(0, eval)(code)` run in the *global* scope and do **not** inherit strictness: from strict code, indirect eval still created a global `var` (✔ `'number'`).
- Concatenating files is dangerous: one file's leading `"use strict"` would make every following file strict. Bundlers wrap each module in a function to prevent this.

### 16.3 Practical guidance

Use ES modules (always strict) or put `"use strict";` at the top of every CommonJS file. TypeScript emits it automatically (`alwaysStrict`). Lint for `no-implicit-globals`. Never write code that depends on sloppy-mode behaviour.

---

## 17. Console and `util.inspect` internals

### 17.1 How a value becomes text

`console.log(a, b)` calls `util.format(a, b)`, which formats strings as-is and everything else with **`util.inspect`**. Its defaults are why output looks the way it does:

- **`depth: 2`**: nesting beyond two levels prints `[Object]` (✔ `{ a: { b: { c: [Object] } } }`). `util.inspect(obj, { depth: null })` or `console.dir(obj, { depth: null })` expands everything.
- **`maxArrayLength: 100`**: a 150-element array ends with `... 50 more items` (✔). `maxStringLength` truncates long strings similarly.
- `breakLength: 80` and `compact: 3` decide when output wraps; `compact: false` puts every property on its own line; `sorted: true` sorts keys; `colors`, `showHidden`, `getters` do what they say.
- An object can control its own representation with **`[util.inspect.custom]`** (✔ `Money<5 USD>`, also inside arrays). Libraries use this for `Buffer`, `URL`, `Map`, and class instances; it is how you make your own types readable in logs.

### 17.2 Format specifiers, precisely

| Specifier | Conversion | Observed |
|-----------|-----------|----------|
| `%s` | `String()`, except BigInt adds `n` and objects are inspected shallowly | |
| `%d` | `Number()`; **not** an integer conversion in Node | `"42.5px"` → `NaN`, `3.9` → `3.9`, `7n` → `7n` |
| `%i` | `parseInt()` | `"42.5px"` → `42`, `3.99` → `3` |
| `%f` | `parseFloat()` | |
| `%j` | `JSON.stringify` (Node only) | `{"j":1}` |
| `%o` | inspect with `showHidden` and depth 4 | `{ k: [ 1, [length]: 1 ] }` |
| `%O` | plain inspect | `{ k: [ 1 ] }` |
| `%c` | CSS styling in **browsers**; consumed and ignored in Node | |
| `%%` | a literal percent sign | |

### 17.3 Streams, colour, and timing of evaluation

- `console.log`/`info`/`debug` write to **stdout**; `error`/`warn`/`trace` write to **stderr** (✔ separate streams). Redirect independently: `node app.js > out.log 2> err.log`, or merge with `2>&1`. Production logs belong on stdout as JSON lines (a logger such as `pino`), with levels; `console.log` in a hot loop is slow because formatting and writing are synchronous work.
- Colour: `util.styleText("green", "ok")` (topic 14) and the inspector emit ANSI codes only when the stream is a terminal; `NO_COLOR=1` disables and `FORCE_COLOR=1` forces colour.
- **Node formats at call time** (✔ `{ n: 1 }` was printed even though the object changed right after). **Browser consoles keep a live reference** and render the object when you expand it, so an object logged before a mutation can show the *mutated* values. When debugging in a browser, log `structuredClone(obj)` or `JSON.stringify(obj)`.
- `process.exit()` right after a large amount of output can cut the output off, depending on the operating system and whether stdout is a terminal, file or pipe. `process.exitCode` avoids the problem (✔ all 5,000 lines arrived this time; do not rely on it).
- `new Console({ stdout, stderr })` from `node:console` creates a console that writes anywhere (✔ captured into a buffer: useful in tests).
- `util.debuglog("myapp")` returns a logger that prints only when `NODE_DEBUG=myapp` is set (✔ `MYAPP 18504: visible only...`); Node's own internals use the same switch (`NODE_DEBUG=http,net`). The popular `debug` package does the same with `DEBUG=myapp:*`.
- The rest of the API, all run in `index.js`: `console.table(rows, ["name", "score"])` limits columns; `console.timeLog(label, ...)` prints an intermediate time; `console.countReset(label)`; `console.assert(cond, ...data)` prints `Assertion failed:` only when false and never throws in Node.

---

## 18. Errors, stack traces, debugging and profiling

### 18.1 The `Error` object

- Built-in constructors: `Error`, `TypeError`, `ReferenceError`, `SyntaxError`, `RangeError`, `URIError` (`decodeURIComponent("%")`), `EvalError` (unused today), `AggregateError` (several errors at once: `Promise.any`), and `SuppressedError` (an error thrown while disposing a resource, from explicit resource management).
- `new Error(message, { cause })` (ES2022) chains a lower-level error under a higher-level one (✔ `save.cause === disk`). Logging libraries and Node's inspector print the chain. Wrap errors at layer boundaries instead of losing the original.
- In V8 `stack`, `message` and `cause` are **own** properties of the instance (✔ `[ 'stack', 'message', 'cause' ]`); `name` comes from the prototype. `stack` is not in the standard yet but every engine has it.
- **The stack is captured when the error is constructed, not when it is thrown** (✔ an error created in `make()` and thrown elsewhere shows `at make` on top). Create errors where the problem is detected.
- **Throw only `Error` objects.** `throw "a string"` works, but the caught value has no stack (✔ `has stack: false`) and code that does `err.message` gets `undefined`.
- `Error.isError(value)` (available in Node 24) is a reliable brand check: true for real errors, including ones from other realms (iframes, `vm` contexts) where `instanceof Error` fails, and false for objects that merely inherit from `Error.prototype` (✔ `instanceof` said true for such a fake, `Error.isError` said false).
- Node adds properties to its own errors: `code` (stable, machine-readable: `ENOENT`, `ERR_MODULE_NOT_FOUND`), and for system errors `errno`, `syscall`, `path` (✔ `ENOENT -2 open /definitely/missing.txt`). Branch on `err.code`, never on message text.

### 18.2 Reading V8 stack traces

```
Error: thrown in third
    at third (/path/deep/throws.js:3:9)
    at second (/path/deep/throws.js:6:3)
    at first (/path/deep/throws.js:9:3)
    at Object.<anonymous> (/path/deep/throws.js:11:1)    ← top-level code of a CommonJS module
    at Module._compile (node:internal/modules/cjs/loader...)   ← Node internals: skip
```

Frame forms you will meet: `at fn (file:line:col)`, `at file:line:col` (anonymous), `at new ClassName`, `at Obj.method [as alias]` (called under another name), `at async fn` (an awaiting caller), `at Array.map (<anonymous>)` (a built-in), `at eval (eval at ...)`. Firefox and Safari use `fn@file:line:col`. Tools such as Sentry normalise all of them.

### 18.3 Controlling traces

- `Error.stackTraceLimit` (default 10) sets the number of frames (✔ 3 frames after setting it to 3). Raise it while debugging deep recursion; the CLI equivalent is `--stack-trace-limit`.
- `Error.captureStackTrace(err, fn)` (V8) fills `err.stack` and **omits `fn` and everything above it**, so a helper that creates errors does not appear in them (✔ `helper` hidden). Libraries use it to point traces at the caller.
- `Error.prepareStackTrace = (err, callSites) => ...` replaces the formatter and receives structured **CallSite** objects (`getFunctionName()`, `getFileName()`, `getLineNumber()`, `getColumnNumber()`, `isAsync()`…) (✔ `[ 'whereAmI@index.js:…', … ]`). Source-map support and error-reporting SDKs hook in here. Restore the previous value afterwards.

### 18.4 Async stack traces

V8 reconstructs **await chains** at no runtime cost: an error thrown in `level2` after an `await` shows `at level2` *and* `at async level1` (✔). It cannot do this for callbacks: inside a `setTimeout` callback the stack starts fresh at the timer (✔ `at Timeout.timerCallback [as _onTimeout]`, 3 frames, no caller). This is one concrete reason to prefer `async`/`await` over callback chains: your errors say where they came from. `.then()` chains get partial async frames; event emitter listeners get none.

### 18.5 Debuggers

- `node --inspect app.js` opens a debugging port; open `chrome://inspect` in Chrome (or attach VS Code) and you get breakpoints, step in/over/out, watch expressions, the call stack, scope inspection, and the console in the paused context. `--inspect-brk` pauses before the first line, for short scripts.
- VS Code's **JavaScript Debug Terminal** attaches automatically to any `node` you start in it, including through `npm run` and test runners.
- Breakpoints can be **conditional** (`i === 999`) or **logpoints** (print without pausing and without editing code). "Pause on exceptions" stops at the throw site.
- A `debugger;` statement is a breakpoint written in code: it pauses when a debugger is attached and is a no-op otherwise (✔). Lint rules forbid committing it.
- `node inspect app.js` is a terminal debugger (`cont`, `next`, `step`, `out`, `repl`, `watch('x')`) for servers without a GUI.

### 18.6 Measuring and profiling

- `node --cpu-prof app.js` writes a `.cpuprofile` file (✔ `CPU.….cpuprofile`); load it in Chrome DevTools' Performance panel to see where time goes. `--heap-prof` does the same for allocations; DevTools **heap snapshots** (Memory panel) find leaks by comparing two snapshots.
- `node --prof` + `node --prof-process` produce a text summary from V8's sampling profiler.
- For micro-measurements use `performance.now()` (milliseconds as a float, monotonic) or `process.hrtime.bigint()` (nanoseconds as a `BigInt`) (✔ both); `Date.now()` is wall-clock time, which can jump when the system clock is adjusted. Run a benchmark many times, warm it up first (JIT tiers, §11.2), and beware of dead-code elimination removing the work you meant to time.

---

## 19. Globals and the global object

- `globalThis` (ES2020) is the global object in every environment: `window`/`self` in browsers, `global` in Node (✔ `globalThis === global`), `self` in workers. In Node it has 135 own properties here, including `process`, `Buffer`, `URL`, `setTimeout`, `queueMicrotask`, `structuredClone`, `fetch`, `crypto`.
- Top-level `var` and function declarations in a **classic browser script** become properties of `window`; top-level `let`/`const`/`class` do not (they live in a shared "script scope"). In CommonJS and ES modules nothing is global by accident; `this` at the top of a CommonJS file is `module.exports` (✔), at the top of an ES module it is `undefined`.
- Global variables should be treated as read-only. Overwriting built-ins (`Array.prototype.myHelper = ...`) is "monkey-patching"; it breaks other code and future language features (it is why the standard method is called `flat`, not `flatten`: a popular library had already defined `flatten`).
- Browser timers are deliberately **coarsened** (to roughly 100 µs, or 5 µs on cross-origin-isolated pages) to blunt timing attacks such as Spectre. Do not expect nanosecond precision in the browser.

---

## 20. Expert cheat sheet

```
Engine     source → tokens → AST (lazy) → Ignition bytecode → Sparkplug → Maglev → TurboFan; guards fail → deoptimise
           node --print-bytecode --print-bytecode-filter=fn   --trace-opt --trace-deopt   --allow-natives-syntax (experiments only)
           hidden classes: same constructor + same order = same shape; never delete in hot paths; monomorphic > polymorphic > megamorphic
           Smi in Node: -2**31 … 2**31-1 (Chrome: 31-bit); -0 and fractions are heap numbers
           GC: young (Scavenger) + old (mark-sweep-compact); leak = still reachable; --max-old-space-size, --heap-prof
Spec       ECMA-262 language · ECMA-402 Intl · stages 0 1 2 2.7 3 4 · test262 · hosts provide console/timers/fetch/DOM · Annex B legacy
           notation: ToPrimitive(x), [[Prototype]], ? = propagate throw, ! = cannot throw · feature-detect, never version-sniff
CLI        node -e · -p · -c/--check · -i · - (stdin) · --watch · --env-file · --inspect[-brk] · --enable-source-maps · --stack-trace-limit
           --unhandled-rejections=warn|strict · --cpu-prof · --heap-prof · --import · --input-type=module · NODE_OPTIONS
Exit       0 ok · 1 uncaught/unhandled · 5 fatal V8 (OOM) · 9 bad arg · 13 unsettled TLA · 128+sig (130 Ctrl+C, 137 kill -9, 143 SIGTERM)
           process.exitCode = n (drains) over process.exit(n) (cuts off) · uncaughtException: log, flush, exit
REPL       _ last value · _error last error · .editor .load .save .break · top-level await · {…} parsed as expression
ASI        3 rules: offending token after newline or before } · end of input · restricted: return/throw/break/continue/yield, postfix ++/--, =>
           never in for(;;) headers · lines starting ( [ ` + - / . continue the previous line · return⏎value returns undefined
Lexical    line terminators: LF CR U+2028 U+2029 · whitespace includes U+00A0 and U+FEFF · <!-- comments (scripts only)
           let/static/yield reserved in strict · await reserved in modules · 0o10 not 010 · 1..toString()
Strict     modules + classes automatic · directive only at the very start · illegal with default/rest/destructured params
           silent failures → TypeError · this unboxed and undefined · arguments detached · eval has its own scope · indirect eval is global sloppy
Console    util.inspect: depth 2, maxArrayLength 100, [util.inspect.custom] · %d = Number, %i = parseInt, %o hidden, %c browser only
           stdout vs stderr · Node formats now, browsers render later · util.debuglog + NODE_DEBUG · new Console({ stdout })
Errors     new Error(msg, { cause }) · stack captured at construction · throw Errors, not strings · Error.isError · err.code over message
           Error.stackTraceLimit · captureStackTrace(err, fn) · prepareStackTrace(err, callSites) · async frames only through await
Measure    performance.now() · process.hrtime.bigint() · --cpu-prof → DevTools · warm up, repeat, beware dead-code elimination
```

---

## 21. Expert exercises

13. **Read bytecode.** Write three versions of a function that sums an array: a `for` loop, `for...of`, and `reduce`. Print each one's bytecode with `--print-bytecode --print-bytecode-filter=<name>` and explain, instruction by instruction, what the `for` loop's bytecode does. Count the bytecodes per iteration of each version.
14. **Provoke deoptimisation.** Starting from `deep/optimize.js`, produce three *different* deopt reasons (hint: pass an object with a different shape to a function that reads `o.x`; pass a number larger than the Smi range; make an array holey). Record each `reason:` from `--trace-deopt` and explain it in a comment.
15. **Shapes.** Using `--allow-natives-syntax` and `%HaveSameMap`, show that (a) two object literals with the same keys in the same order share a hidden class, (b) adding a property after creation changes it, (c) class instances with field declarations share one regardless of constructor logic. Then write the same "make many points" loop with consistent and inconsistent shapes and time both with `performance.now()`, warming up first.
16. **ASI audit.** Write ten snippets without semicolons, each starting a line with one of `(`, `[`, `` ` ``, `+`, `-`, `/`, `.`, plus `return`, `throw` and postfix `++` cases. Predict how each parses, then verify with `node --check` and by running. Which ones are syntax errors, and which silently change meaning?
17. **Exit codes.** Write a script `exitcodes.js` that, depending on its first argument, exits via: normal completion, `process.exitCode = 4`, `process.exit(5)` after scheduling a timer that would print, an uncaught throw, an unhandled rejection, an unhandled rejection under `--unhandled-rejections=warn`, and an unsettled top-level await (ESM). Drive it from a shell loop that prints `$?` for each and explain every result.
18. **Strict-mode migration.** Take a sloppy-mode file you write with five hidden bugs that only sloppy mode tolerates (an implicit global from a typo, a write to a frozen object, `this` in a callback, duplicate parameters, `arguments` aliasing). Add `"use strict"`, run it, and fix each error it reveals. Explain why each was a real bug.
19. **Custom inspection.** Write a `Temperature` class whose instances print as `21.5 °C` in `console.log`, show their internal fields under `util.inspect(t, { showHidden: true })`, and print correctly nested inside arrays and maps. Then make `%o` and `%O` show different things for it.
20. **Error chains.** Build a three-layer program (`readConfig` → `loadUser` → `handleRequest`) where each layer wraps the error from below with `{ cause }`. Write `formatErrorChain(err)` that prints every level's message and the deepest stack, and use `Error.captureStackTrace` so that a `fail()` helper never appears in the traces.
21. **Async traces.** Write the same failing operation three ways: nested callbacks with `setTimeout`, a `.then()` chain, and `async`/`await`. Print the stack trace from each and compare how much of the call path survives. Then run with `--stack-trace-limit=50` and see what changes.
22. **Profile.** Write a deliberately slow script (a naive recursive Fibonacci plus a string-concatenation loop). Run it with `--cpu-prof`, load the profile in Chrome DevTools, identify the hottest function, fix it, and re-profile. Record before/after times measured with `process.hrtime.bigint()`.
23. **Spec reading.** Find the section for the `typeof` operator in ECMA-262 and the table that defines its results. Explain, citing the spec steps, why `typeof null` is `"object"` and why `typeof document.all` is `"undefined"` in browsers (Annex B's `[[IsHTMLDDA]]`).

---

## Further reading

- V8 blog (Ignition, Sparkplug, Maglev, TurboFan, hidden classes, Orinoco): https://v8.dev/blog
- ECMAScript specification: https://tc39.es/ecma262/ · proposals and stages: https://github.com/tc39/proposals · process document: https://tc39.es/process-document/
- Node CLI options: https://nodejs.org/api/cli.html · process exit codes: https://nodejs.org/api/process.html#exit-codes · debugging guide: https://nodejs.org/en/learn/getting-started/debugging
- `util.inspect` and format specifiers: https://nodejs.org/api/util.html#utilinspectobject-options
- V8 stack trace API: https://v8.dev/docs/stack-trace-api
- node.green (Node feature support): https://node.green · MDN compatibility data: https://github.com/mdn/browser-compat-data
- MDN JavaScript Guide: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Introduction
- MDN `console`: https://developer.mozilla.org/en-US/docs/Web/API/console
- MDN Strict mode: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Strict_mode
- Node.js docs: https://nodejs.org/docs/latest/api/
