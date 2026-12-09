# 12. Error Handling

**What you will learn:** what errors are and how they propagate, the `Error` object and its built-in subtypes, `throw`, `try`/`catch`/`finally` in full detail, custom error classes, how to decide where to catch and what to do when you do, defensive programming and assertions, result objects as an alternative to exceptions, and Node's process-level error hooks.

**Prerequisites:** topics 01–11.

**How this topic is organised:** §1–§16 are the foundations, with their own cheat sheet and exercises. §17–§26 are the expert layer: `using`, `await using` and `DisposableStack`, cancellation errors (and an `AbortSignal.timeout` gotcha), what errors lose when crossing JSON, `structuredClone` and HTTP, classifying operational versus programmer errors, retries with jitter and circuit breakers, the measured cost of creating and throwing errors, assertions, and process-level hooks.

---

## 1. What an error is

Things go wrong: a file doesn't exist, a network call fails, a user types letters where a number was expected, a function receives `undefined`. An **error** (or **exception**) is JavaScript's mechanism for signalling "this operation cannot continue."

When an error is **thrown**, normal execution stops immediately. The engine **unwinds the call stack**, exiting function after function, looking for a `try` block with a `catch`. If it finds one, execution resumes in the `catch`. If it reaches the top without finding one, the program crashes (Node prints the error and exits with code 1; browsers log it to the console).

Two mindsets, both correct in their place:

- **Fail fast.** Throw as soon as something is wrong. A crash with a clear message at the point of failure is far better than a silent wrong result discovered three hours later.
- **Recover gracefully.** At boundaries (user input, network, file system), catch errors and respond sensibly: retry, use a default, show a message.

The skill is knowing which applies where. Inside your own logic: fail fast. At the edges: recover.

---

## 2. The `Error` object

```js
const err = new Error("Something went wrong");
err.message;    // "Something went wrong"
err.name;       // "Error"
err.stack;      // "Error: Something went wrong\n    at <file>:<line>:<col>\n    at ..."
```

| Property | Meaning |
|----------|---------|
| `message` | human-readable description you passed in |
| `name` | the error type; `"Error"`, `"TypeError"`, or your custom name |
| `stack` | string with the name, message, and the call stack at creation time (non-standard but universal) |
| `cause` | optional: the underlying error that led to this one (ES2022) |

`new` is optional: `Error("x")` and `new Error("x")` are identical. Use `new` for consistency.

The stack is captured **when the Error is created**, not when it's thrown. Usually the same line, but if you create an error and throw it later, the stack points to creation.

### `cause`

Wrap a low-level error in a higher-level one without losing the original:

```js
try {
  JSON.parse(text);
} catch (err) {
  throw new Error("Config file is invalid", { cause: err });
}
// later: caught.cause.message → the SyntaxError's message
```

Node prints the cause chain when an error with a cause reaches the top level.

---

## 3. Built-in error types

All inherit from `Error`.

| Type | Thrown when | Example |
|------|-------------|---------|
| `Error` | generic; what you throw yourself | `throw new Error("x")` |
| `SyntaxError` | code can't be parsed; also `JSON.parse` on bad input | `JSON.parse("{")` |
| `ReferenceError` | an undeclared identifier is read | `console.log(nope)` |
| `TypeError` | a value is the wrong type for the operation | `null.x`, `(5)()`, assigning to a const |
| `RangeError` | a number is outside the valid range | `new Array(-1)`, `(1).toFixed(200)`, stack overflow |
| `URIError` | malformed URI functions | `decodeURIComponent("%")` |
| `EvalError` | legacy, never thrown by modern engines | |
| `AggregateError` | several errors wrapped in one; from `Promise.any` | `new AggregateError([e1, e2], "all failed")` |

When you throw your own errors, pick the most specific built-in that fits, or make a custom one (§7). A `TypeError` for "wrong argument type" and a `RangeError` for "value out of bounds" communicate more than a plain `Error`.

```js
function setAge(age) {
  if (typeof age !== "number") throw new TypeError(`age must be a number, got ${typeof age}`);
  if (age < 0 || age > 150) throw new RangeError(`age out of range: ${age}`);
}
```

---

## 4. `throw`

```js
throw expression;
```

You can throw **any** value: a string, a number, an object. **Don't.** Always throw an `Error` (or subclass):

- Only Errors capture a stack trace.
- `instanceof` checks work.
- Tools, loggers, and other people's `catch` blocks expect `.message` and `.name`.

```js
throw "oops";                       // bad: no stack, no name, catch gets a bare string
throw { code: 42 };                 // bad
throw new Error("oops");            // good
throw new RangeError("too big");    // better: specific type
```

`throw` is a statement, not an expression. You can't write `x ?? throw new Error()` (there's a proposal, not yet standard). Use an if or a helper function.

Execution after `throw` never happens. Code below it in the same block is unreachable.

---

## 5. `try` / `catch` / `finally`

```js
try {
  // code that might throw
} catch (err) {
  // runs ONLY if something in try threw; err is the thrown value
} finally {
  // runs ALWAYS: after try completes, after catch completes, even if either returns or throws
}
```

You need `try` plus at least one of `catch` or `finally`. All three is fine.

### 5.1 What happens, step by step

1. Statements in `try` run in order.
2. If one throws, the rest of `try` is skipped and `catch` runs with the thrown value.
3. If none throws, `catch` is skipped.
4. `finally` runs regardless.
5. If `catch` itself throws, that new error propagates outward (after `finally` runs).

```js
try {
  console.log("1");
  throw new Error("boom");
  console.log("never");
} catch (err) {
  console.log("2", err.message);
} finally {
  console.log("3");
}
console.log("4");
// 1, 2 boom, 3, 4
```

### 5.2 Optional catch binding (ES2019)

If you don't need the error object:

```js
try {
  riskyThing();
} catch {
  useFallback();
}
```

### 5.3 `finally` and `return`

`finally` runs even if `try` or `catch` executes `return`, `break`, or `continue`. The return value is remembered, `finally` runs, then the function returns.

```js
function f() {
  try {
    return "from try";
  } finally {
    console.log("finally runs before the return completes");
  }
}
f();   // logs, then returns "from try"
```

**Gotcha:** a `return` inside `finally` **overrides** the try/catch's return or thrown error. This silently swallows errors. Never return from `finally`.

```js
function g() {
  try {
    throw new Error("lost!");
  } finally {
    return "finally wins";   // the error is discarded
  }
}
g();   // "finally wins", no error
```

### 5.4 Uses of `finally`

Cleanup that must happen no matter what: closing files, releasing locks, stopping timers, hiding a loading spinner, restoring state.

```js
let timer = setInterval(tick, 100);
try {
  await doWork();
} finally {
  clearInterval(timer);
}
```

### 5.5 Scope

The `catch (err)` parameter is scoped to the catch block. `try` and `catch` blocks are normal blocks: `let`/`const` inside them aren't visible outside.

```js
try {
  const result = compute();
} catch (err) { }
console.log(result);   // ReferenceError: result is block-scoped to try
```

Declare before the `try` if you need the value after:

```js
let result;
try {
  result = compute();
} catch (err) {
  result = fallback;
}
```

### 5.6 Nesting

`try` blocks nest. An error propagates to the nearest enclosing `catch`, which may rethrow to the next.

---

## 6. What `try`/`catch` cannot catch

### Syntax errors at parse time

```js
try {
  const x = ;     // SyntaxError when the FILE is parsed, before any try runs
} catch (e) { }
```

The whole file fails to load. `try` can't help. (It *does* catch `SyntaxError` thrown at runtime by `JSON.parse` or `new Function`.)

### Errors in asynchronous callbacks

```js
try {
  setTimeout(() => {
    throw new Error("async boom");    // thrown LATER, from the event loop, not from inside this try
  }, 0);
} catch (err) {
  console.log("never runs");
}
```

By the time the callback runs, the `try` block finished long ago. The error is uncaught and crashes the process. Each asynchronous callback needs its own `try`/`catch` inside it, or you use promises/async-await where `try` works again (topic 13).

### Errors in promises without `.catch`

```js
Promise.reject(new Error("x"));   // unhandled rejection; try/catch around this line does nothing
```

Topic 13 covers promise error handling fully. The rule: **`try`/`catch` only catches errors thrown synchronously inside the `try` block (including inside `await`ed promises).**

---

## 7. Custom error classes

Extend `Error` to create errors specific to your domain. Benefits: `instanceof` lets `catch` blocks distinguish error kinds, you can attach extra data, and the `name` shows up in logs.

```js
class AppError extends Error {
  constructor(message, options) {
    super(message, options);        // passes message and { cause }
    this.name = this.constructor.name;   // "AppError", or the subclass's name
  }
}

class ValidationError extends AppError {
  constructor(message, field) {
    super(message);
    this.field = field;
  }
}

class NotFoundError extends AppError {
  constructor(resource, id) {
    super(`${resource} ${id} not found`);
    this.resource = resource;
    this.id = id;
    this.statusCode = 404;
  }
}

throw new ValidationError("Email is invalid", "email");
```

Catching selectively:

```js
try {
  saveUser(input);
} catch (err) {
  if (err instanceof ValidationError) {
    showFieldError(err.field, err.message);
  } else if (err instanceof NotFoundError) {
    redirectTo404();
  } else {
    throw err;        // not ours: rethrow
  }
}
```

Rules for custom errors:

- Always call `super(message)`.
- Set `this.name` (otherwise it stays `"Error"` in stack traces).
- Add fields for machine-readable context (`field`, `statusCode`, `code`), not just text.
- Don't make too many. A handful of categories (`ValidationError`, `NotFoundError`, `AuthError`, `NetworkError`) usually covers an app.

### Serializing errors

`JSON.stringify(new Error("x"))` gives `"{}"` because `message` and `stack` are non-enumerable. To log or send an error:

```js
function serializeError(err) {
  return { name: err.name, message: err.message, stack: err.stack, ...err };
}
```

---

## 8. Rethrowing and wrapping

**Rethrow** when you catch something you can't handle:

```js
catch (err) {
  cleanup();
  throw err;      // same error object, original stack preserved
}
```

**Wrap** to add context while keeping the cause:

```js
catch (err) {
  throw new AppError(`Failed to load user ${id}`, { cause: err });
}
```

**Never swallow silently:**

```js
catch (err) { }                   // the worst line in JavaScript
catch (err) { console.log(err); } // barely better: logs and continues as if nothing happened
```

If you intentionally ignore an error, say why in a comment and make sure continuing is actually safe.

---

## 9. Where to catch

Not every function needs a `try`. Most code should let errors propagate. Catch at **boundaries** where you can do something meaningful:

| Boundary | What to do in catch |
|----------|---------------------|
| User input (form, CLI args) | validate early; show a message; ask again |
| Network / file / database call | retry, fall back, or report "service unavailable" |
| Top of a request handler (server) | log with context, respond with an error status |
| Top of an event handler (browser) | log, show a notification, keep the app alive |
| Top-level of a script / `main()` | log and exit with a non-zero code |
| Third-party library calls | convert their errors to yours |

Inside pure business logic: **don't catch**. Throw with a clear message and let the boundary handle it.

### Reporting errors in production

At the top-level boundary, logging to the console is not enough: nobody is watching the console of a user's browser or a server in a cluster. Production code sends errors to an **error-tracking / observability service** (New Relic, Application Insights, Sentry, Datadog) which groups them, records the stack, the release version, the user agent, and the request, and alerts on spikes. The pattern is always the same: one `reportError(err, context)` function called from every boundary, never scattered SDK calls. Two details to get right:

- `JSON.stringify(err)` gives `{}` (message and stack are non-enumerable). Use a serializer: the `serialize-error` package, or your own that copies `name`, `message`, `stack`, `cause`, and own enumerable fields (§7).
- Include **context** (what operation, which id, which user segment), never **secrets** (tokens, passwords, full card numbers). Scrub before sending.

Browsers also expose `window.onerror` / `window.addEventListener("error")` and `"unhandledrejection"` events, which these SDKs hook to catch anything that escaped. Node has `process.on("uncaughtException")` / `"unhandledRejection"` (§12).

### The error-handling checklist for a catch block

1. Can I actually recover here? If not, rethrow or wrap.
2. Did I log enough context (what operation, with what inputs)?
3. Is the user/caller told something useful?
4. Is cleanup done (`finally`)?
5. Am I sure it's safe to continue?

---

## 10. Defensive programming

### Validate inputs at the boundary

```js
function createUser({ name, email, age }) {
  if (typeof name !== "string" || name.trim() === "") throw new ValidationError("name required", "name");
  if (!/^[^@]+@[^@]+$/.test(email)) throw new ValidationError("invalid email", "email");
  if (!Number.isInteger(age) || age < 0) throw new ValidationError("age must be a non-negative integer", "age");
  // now the rest of the function can trust its inputs
}
```

Validate once, at the edge. Internal functions can assume valid data.

### Assertions

An **assertion** states something that must be true. If it isn't, the program has a bug (not a user error), so crash loudly.

```js
import assert from "node:assert/strict";     // or const assert = require("node:assert/strict")

assert(items.length > 0, "items must not be empty");
assert.equal(total, 100);
assert.deepEqual(result, { a: 1 });
assert.throws(() => parse(""), SyntaxError);
```

`console.assert(cond, msg)` only logs; it doesn't throw. Use `node:assert` for real checks.

### Guard clauses

Check preconditions at the top and bail out (topic 06). Clear errors near the cause.

### Invariants

A condition that must hold at certain points (e.g. "after sorting, each element ≤ the next"). Asserting invariants during development catches logic bugs early.

---

## 11. Alternatives to throwing

Exceptions are for **exceptional** situations. For expected outcomes, other designs can be clearer.

### Return `null` / `undefined`

For "not found" in lookups:

```js
const user = users.find(u => u.id === id);   // undefined if missing
if (!user) { ... }
```

Fine when "missing" is normal and the caller always checks.

### Result objects

Return `{ ok: true, value }` or `{ ok: false, error }`. Forces the caller to handle both cases; no hidden control flow.

```js
function parseNumber(s) {
  const n = Number(s);
  return Number.isNaN(n) ? { ok: false, error: `"${s}" is not a number` } : { ok: true, value: n };
}
const r = parseNumber(input);
if (r.ok) use(r.value); else show(r.error);
```

Good for validation, parsing, and anything where failure is a common path. Libraries like `neverthrow` formalize this.

### Sentinel values

`indexOf` returns `-1`; `parseInt` returns `NaN`. Works but easy to forget to check. Prefer the above.

### When to throw vs return

- **Throw** when the caller can't reasonably continue: bugs, invalid state, broken invariants, infrastructure failures.
- **Return** a result/null when failure is a normal, expected outcome the caller will handle right there.

---

## 12. Node.js specifics

### Exit codes

A script that throws an uncaught error exits with code 1. Set your own:

```js
process.exitCode = 2;      // preferred: exits with 2 after the event loop drains
process.exit(2);           // immediate: skips pending async work, can lose logs
```

### Global handlers (last resort)

```js
process.on("uncaughtException", (err) => {
  console.error("Uncaught:", err);
  process.exit(1);      // the process is in an unknown state; restart it
});

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled rejection:", reason);
  process.exit(1);
});
```

These are for logging before dying, not for recovering. After an uncaught exception, memory and state may be corrupted. Let a supervisor (pm2, systemd, Kubernetes) restart the process.

### Error-first callbacks (legacy Node style)

```js
fs.readFile("x.txt", (err, data) => {
  if (err) { handle(err); return; }
  use(data);
});
```

Always check `err` first. Modern code uses promises (`fs/promises`) instead. Topic 13.

### `Error.captureStackTrace` and stack limits

```js
Error.stackTraceLimit = 50;                 // default 10 frames
Error.captureStackTrace(obj, fnToHide);     // V8: add .stack to any object, hiding frames above fnToHide
```

Rarely needed; useful when building error utilities.

---

## 13. Reading stack traces (again)

```
ValidationError: Email is invalid
    at validateEmail (/app/src/validate.js:12:11)
    at createUser (/app/src/users.js:30:5)
    at handleRequest (/app/src/server.js:88:17)
    at Layer.handle (/app/node_modules/express/lib/router/layer.js:95:5)
```

- Line 1: `name: message`.
- Each `at` line: function name, file, line, column. The **top** is where the error was created.
- Frames in `node_modules` or `node:internal` are usually not your bug; look for the first frame in your own code.
- With `cause`, Node prints `[cause]: ...` with the inner error's stack below.

---

## 14. Common mistakes

- Throwing strings or plain objects.
- Empty `catch` blocks.
- Catching too broadly, too early, inside business logic.
- `return` inside `finally`.
- Expecting `try`/`catch` to catch errors in `setTimeout` or un-awaited promises.
- Forgetting `this.name` in custom errors.
- Forgetting `super(message)` in custom errors.
- Logging an error and continuing when continuing is unsafe.
- Losing the original error when wrapping (use `cause`).
- Using exceptions for normal control flow (e.g. "throw to exit a loop").
- Not validating external input and letting garbage propagate deep into the program.
- `process.exit()` in the middle of async work.
- `JSON.stringify(err)` producing `{}` in logs.

---

## 15. Cheat sheet

```
new Error(msg, { cause })     .message .name .stack .cause
Types: Error SyntaxError ReferenceError TypeError RangeError URIError AggregateError

throw new TypeError("...")    always throw Error objects

try { ... } catch (err) { ... } finally { ... }
try { ... } catch { ... }                 optional binding
finally always runs; never `return` inside it

class MyError extends Error {
  constructor(msg, extra) { super(msg); this.name = "MyError"; this.extra = extra; }
}
catch (err) { if (err instanceof MyError) ... else throw err; }

Rethrow: throw err;     Wrap: throw new X("context", { cause: err });
try/catch does NOT catch: parse-time SyntaxError, errors in setTimeout callbacks, un-awaited promise rejections

Validate at boundaries. assert (node:assert/strict) for invariants.
Result objects: { ok: true, value } | { ok: false, error }
Node: process.exitCode = 1;  process.on("uncaughtException" | "unhandledRejection", ...)
```

---

## 16. Exercises

### Beginner

1. **Anatomy.** Create an `Error`, print its `name`, `message`, and the first two lines of its `stack`. Then do the same with a `TypeError` and a `RangeError`.
2. **Trigger each type.** Write code that triggers a `TypeError`, a `RangeError`, a `ReferenceError`, and a runtime `SyntaxError` (via `JSON.parse`), each inside its own `try`/`catch`, printing `err.name`.
3. **Order of execution.** Write a `try`/`catch`/`finally` with `console.log` in each and before/after; predict the output when the try throws and when it doesn't. Verify.
4. **Safe divide.** `divide(a, b)` throws a `RangeError` if `b` is 0 and a `TypeError` if either argument isn't a number. Call it with good and bad inputs inside `try`/`catch`.
5. **Safe parse.** `safeJsonParse(text, fallback)` returns parsed JSON or `fallback` on any error. Test with valid, invalid, and empty input.
6. **finally cleanup.** Simulate opening a resource (set a flag `open = true`), doing work that may throw, and closing it in `finally`. Show `open` is `false` afterwards in both the throwing and non-throwing case.

### Intermediate

7. **Custom hierarchy.** Create `AppError`, `ValidationError(field)`, `NotFoundError(resource, id)`, and `PermissionError(action)`. Each sets `name` correctly and carries its fields. Throw each and verify `instanceof` for both the specific class and `AppError`.
8. **Selective catch.** Write `handle(fn)` that calls `fn` and: on `ValidationError` returns `{ status: 400, field }`, on `NotFoundError` returns `{ status: 404 }`, on `PermissionError` returns `{ status: 403 }`, and rethrows anything else. Test all four paths.
9. **Wrap with cause.** Write `loadConfig(text)` that calls `JSON.parse` and, on failure, throws `new AppError("Invalid config", { cause: err })`. Catch it and print both the outer message and `err.cause.message`.
10. **The finally-return trap.** Write a function whose `finally` returns a value and show that an error thrown in `try` is silently lost. Then fix it.
11. **Async escape.** Show that an error thrown inside `setTimeout` is not caught by an outer `try`/`catch`. (Register a `process.on("uncaughtException")` handler first so the script doesn't die, and print a message from it.)
12. **Validation at the boundary.** Write `createOrder({ customerId, items, coupon })` that validates every field with specific `ValidationError`s (customerId positive integer; items non-empty array of `{ sku: string, qty: positive integer }`; coupon optional string matching `/^[A-Z0-9]{4,8}$/`). Then write a loop that feeds it 6 inputs and prints the field name for each failure.
13. **Result objects.** Reimplement exercise 12 so that it returns `{ ok, value }` or `{ ok, errors: [{ field, message }] }` collecting **all** errors rather than throwing on the first. Compare the two designs in a comment.
14. **Retry.** Write `retry(fn, attempts)` that calls `fn`, and on error retries up to `attempts` times, finally throwing an `AggregateError` with all the collected errors. Test with a function that fails twice then succeeds, and one that always fails.

### Advanced

15. **Assertions.** Using `node:assert/strict`, write tests for your `divide`, `safeJsonParse`, and `handle` functions, including `assert.throws` with error type and message matching (`{ name: "RangeError", message: /zero/ }`).
16. **Error serialization.** Write `serializeError(err)` that produces a plain object with `name`, `message`, `stack`, any own enumerable fields, and a recursively serialized `cause`. Then `deserializeError(obj)` that rebuilds an `Error` (with correct `name`) from it. Round-trip a `ValidationError` with a cause.
17. **Error boundary.** Write `withErrorBoundary(fn, { onError, fallback })` that returns a wrapped function: if `fn` throws, `onError(err, args)` is called and `fallback` is returned. The wrapper must preserve `fn.length` and `fn.name` (use `Object.defineProperty`).
18. **Stack trace analysis.** Write `parseStack(err)` that turns `err.stack` into an array of `{ fn, file, line, col }` objects using a regex, skipping `node:internal` frames. Test on a real error thrown three functions deep.
19. **Exhaustive switch.** Implement `assertNever(value)` that throws with a message including the value, and use it in the `default` of a `switch` over a status string to catch unhandled cases. Explain in a comment how this pattern catches bugs when new cases are added.
20. **Circuit breaker.** Implement `circuitBreaker(fn, { failureThreshold, resetMs })`: after `failureThreshold` consecutive failures, calls throw a `CircuitOpenError` immediately without calling `fn` until `resetMs` has passed; then one trial call is allowed ("half-open"); success closes the circuit, failure reopens it. Test with a flaky function and fake time via a `now()` parameter.
21. **Process-level handling.** Write a script with a `main()` function that may throw, wired up so that: errors set `process.exitCode = 1` and are logged with the cause chain; `unhandledRejection` is also logged; `finally` prints "shutting down" in all cases. Run it with and without a deliberate error and check `echo $?` after each.

---

# Expert layer

Every output below comes from the "DEEP DIVE" block in `index.js` (Node 24.21). Asynchronous demonstrations run in child processes (`deep/resources.mjs`, `deep/process-hooks.js`) so they cannot interfere with the foundation examples' uncaught-exception handler. Stack-trace mechanics (`Error.captureStackTrace`, `prepareStackTrace`, async stack traces, `cause`, `Error.isError`) are covered in topic 01 §18 and not repeated here.

## 17. Explicit resource management: `using` and `DisposableStack`

Cleanup is where error handling most often goes wrong: a file left open when parsing throws, a lock never released, a temporary directory never deleted. **Explicit resource management**, a TC39 proposal that V8 has shipped and Node 24 supports, makes cleanup structural. Check your target browsers before using it in front-end code.

### 17.1 `using`

```js
{
  using a = openA();      // a[Symbol.dispose]() runs when the block exits
  using b = openB();
  throw new Error("body failed");
}
// order observed: body runs → dispose B → dispose A → caught: body failed
```

- Disposal happens on **every** exit from the block (normal end, `return`, `break`, `throw`), in **reverse order of declaration**, like nested `try/finally` blocks without the nesting.
- **Errors during disposal are not lost.** If the body throws and both disposers also throw, the result is a chain of **`SuppressedError`**s: each has `.error` (the new error) and `.suppressed` (the earlier one). Observed: `SuppressedError(error: failed to dispose A)` → `SuppressedError(error: failed to dispose B)` → `innermost: body failed`. Compare `try/finally`, where an error thrown in `finally` silently replaces the original (topic 06 §13.2).
- **`await using`** awaits `[Symbol.asyncDispose]()`: a database connection closed asynchronously at block exit (`query ran → connection closed (async)`).

### 17.2 `DisposableStack`

For resources acquired dynamically (a loop, a conditional), a `DisposableStack` collects disposers:

```js
function openAll(names) {
  using stack = new DisposableStack();
  const handles = names.map((n) => stack.use(open(n)));   // register each as it is opened
  if (somethingWentWrong) throw new Error("open failed midway");   // everything opened so far is disposed
  const owned = stack.move();                              // success: transfer ownership out of this scope
  return { handles, [Symbol.dispose]: () => owned.dispose() };
}
```

Observed: a failure after opening `x`, `y`, `bad` disposed `bad, y, x` before the error reached the caller; a success returned an object whose disposal later closed `q, p`. `stack.defer(fn)` registers arbitrary cleanup callbacks, and `stack.adopt(value, disposeFn)` wraps values that do not implement `Symbol.dispose`. `AsyncDisposableStack` is the async twin. Libraries are adding `Symbol.dispose` to file handles, locks, subscriptions and test fixtures; where they have not, `stack.adopt` bridges the gap.

---

## 18. Cancellation errors

Cancellation is a normal outcome, not a failure, and the platform signals it with recognisable errors:

| Situation | Error |
|-----------|-------|
| `fetch(url, { signal })` with an aborted signal | `AbortError`, a `DOMException` |
| `AbortSignal.timeout(ms)` fires | reason is `TimeoutError`, a `DOMException` |
| `controller.abort(reason)` with your own reason | that reason, rethrown by `signal.throwIfAborted()` (`user navigated away`) |
| `AbortSignal.any([a, b])` | aborts with the first reason (`TimeoutError` here) |

Handle them by **name**, not class: `if (err.name === "AbortError") return;`. Log cancellations at a low level (users navigate away constantly) and never report them as failures. Always pass a signal through every layer that does I/O, so one abort cancels the whole operation (topic 13).

**A Node gotcha found while writing this section:** `AbortSignal.timeout()` uses an **unreferenced** timer, so it does not keep the process alive by itself. A script whose only pending work was awaiting such a signal ended with **exit code 13** ("unsettled top-level await") and printed nothing. In servers something else always keeps the process alive; in scripts and tests, hold a referenced timer or await the actual operation.

---

## 19. Errors crossing boundaries

Errors must be logged, sent to other threads, returned over HTTP. Each boundary loses something:

- **`JSON.stringify(error)`** gives `{"name":"PaymentDeclinedError","code":"CARD_DECLINED","retryable":false}`: only **own enumerable** properties. `message` and `stack` are own but non-enumerable, so they vanish, and so does `cause`.
- **`structuredClone(error)`** (also used by `postMessage`, workers, `MessageChannel`): keeps `message`, `stack` and `cause`, but a **custom subclass comes back as a plain `Error`**: class `Error`, **`name` reset to `"Error"`**, custom fields such as `code` **dropped**. Built-in types (`TypeError` etc.) survive. Send errors between threads as serialised data and rebuild them on the other side.
- **`util.inspect`** (what `console.log` uses) prints the stack, custom fields and the `[cause]` chain, collapsing repeated frames (`... 5 lines matching cause stack trace ...`).
- **For logs**, write a `serializeError` that walks `cause` and `AggregateError.errors` recursively with a depth limit, keeping `name`, `message`, `code`, `stack` and your structured fields. Structured loggers (pino) do this with "serializers".
- **For HTTP clients**, use **RFC 9457 "Problem Details"** (`application/problem+json`): `type`, `title`, `status`, `detail`, `instance`, plus your own fields. Map **known** errors to specific problems (`402 Payment declined, code CARD_DECLINED`) and **unknown** errors to a generic 500 with no message or stack (the unknown error's message here contained a SQL fragment). Log the full error server-side with a request id and return the id to the client.

---

## 20. Classifying errors

A useful split, from Joyent's classic guide to Node error handling:

- **Programmer errors** are bugs: `TypeError` from reading a property of `undefined`, wrong arguments, broken invariants. Retrying cannot help. Crash (or fail the request) loudly, fix the code.
- **Operational errors** are expected runtime conditions in correct programs: network failures, timeouts, full disks, invalid user input, declined payments. Handle them: retry, degrade, or report to the user.

Within operational errors, the question that drives behaviour is **transient or permanent**:

| Error | Classification (from `classify()` in `index.js`) |
|-------|-------------------------------------------------|
| `TypeError` | programmer error: fix the code, do not retry |
| `ECONNRESET`, `ETIMEDOUT`, `EAI_AGAIN`… | transient: retry with backoff |
| HTTP 503, 502, 500 | transient: retry with backoff |
| HTTP 429 | transient: retry after the `Retry-After` delay |
| HTTP 400, 404, 409, 422 | permanent: report, do not retry |
| `TimeoutError`, `AbortError` | cancelled: retry only if the operation is idempotent |
| a domain error such as `PaymentDeclinedError` | the error itself should say: give domain errors an explicit `retryable` flag and a stable `code` |

Classify at the boundary where errors enter your code (the HTTP client, the database driver), attach `code` and `retryable`, and let the rest of the system make decisions from those fields rather than from message text or class identity (classes break across realms and duplicate package copies, topic 02 §11.2).

---

## 21. Retrying well

### 21.1 Exponential backoff with jitter

Retrying immediately turns a struggling service into a dead one. Wait longer after each failure, up to a cap:

| Attempt | 0 | 1 | 2 | 3 | 4 | 5 | 6 |
|---------|---|---|---|---|---|---|---|
| no jitter (`100 · 2ⁿ`, cap 5000) | 100 | 200 | 400 | 800 | 1600 | 3200 | 5000 |
| full jitter (`random · 100 · 2ⁿ`) | 63 | 1 | 211 | 785 | 1549 | 900 | 3064 |
| equal jitter (`half + random · half`) | 86 | 143 | 399 | 582 | 1191 | 1822 | 3509 |

**Jitter** matters as much as backoff. When a dependency fails, all its clients fail at the same moment and, without jitter, retry at the same moments too: in the simulation, 1,000 clients on their fourth attempt produced a burst of **1,000** requests in one 100 ms window with no jitter, and at most **136** with full jitter. AWS's analysis recommends full jitter as the default.

Rules: retry only transient errors (§20), only idempotent operations or with idempotency keys (topic 07 §21), with a maximum attempt count and a total time budget, honour `Retry-After`, and inject the clock and random source so it is testable (both are injected in `index.js`).

### 21.2 Circuit breakers

When a dependency is down, even well-spaced retries waste time and resources. A **circuit breaker** wraps calls and tracks failures:

- **Closed**: calls go through; consecutive failures are counted.
- **Open** (after `failureThreshold` failures): calls **fail fast** without touching the dependency.
- **Half-open** (after `resetAfterMs`): one trial call is allowed; success closes the circuit, failure opens it again.

The simulated timeline (threshold 3, reset 1000 ms):

```
0ms    closed→closed  error
10ms   closed→closed  error
20ms   closed→open    error       (third failure opens the circuit)
30ms   open→open      fast-fail
40ms   open→open      fast-fail
1100ms open→open      error       (half-open trial failed: open again)
1200ms open→open      fast-fail
2300ms open→closed    ok          (half-open trial succeeded)
2400ms closed→closed  ok
```

The upstream was called 6 times out of 9: the breaker shielded it while it was down and probed it occasionally. Production libraries (opossum for Node) add rolling windows, timeouts, fallbacks and metrics.

---

## 22. What errors cost

100,000 iterations, each at a call depth of 20:

| Operation | Time |
|-----------|------|
| create plain objects | 0.3 ms |
| create `Error`s (stack captured, 10 frames) | **429.8 ms** |
| create `Error`s with `Error.stackTraceLimit = 0` | 34.7 ms |
| `throw` + `catch` an `Error` | **509.0 ms** |
| return a result object `{ ok: false, error }` | 7.0 ms |
| `try/catch` around code that never throws | 6.6 ms |

Conclusions:

- **The expensive part of an error is capturing its stack**, not the `throw`: creation alone was ~1,400× a plain object; a zero stack limit made it ~12× cheaper.
- **`try/catch` itself is free** when nothing is thrown (6.6 ms vs 7.0 ms for the equivalent code). The old advice to avoid `try` in hot functions dates from engines that could not optimise it.
- **Do not use exceptions for expected, frequent outcomes** in hot paths (parsing millions of records where many are invalid, validation of every keystroke): return result objects there (§11). Exceptions are for exceptional conditions, where 5 µs does not matter.

---

## 23. Assertions in production code

- `node:assert/strict` throws an **`AssertionError`** with `code: 'ERR_ASSERTION'`, `operator` (`deepStrictEqual`), `actual`, `expected`, and `generatedMessage`. Its generated message is a diff (`+ actual - expected`), which is why test runners use it.
- `assert.ok(cond, "invariant: cart total must be non-negative")` turns invariants into executable documentation. Keep the message specific: it is what you will read in a crash report.
- `assert.throws(fn, { name, code })` and `assert.rejects(promise, …)` check that the *right* error was thrown, by properties.
- `console.assert(cond, ...)` only **prints** "Assertion failed: …" and carries on. Never use it for invariants you depend on.
- Do not strip assertions in production builds unless you have measured them; a crashed process with a precise message beats corrupted data.

---

## 24. Process-level hooks and the `'error'` event

`deep/process-hooks.js` registers every hook and triggers each kind of failure. Observed order:

1. `emitter.emit("error", err)` with **no `'error'` listener throws** `err` synchronously at the `emit` call (`emit('error') without a listener THROWS`). Every `EventEmitter` (streams, sockets, servers, child processes) follows this rule, so an unhandled stream error crashes the process. Always attach `'error'` listeners, or use `stream.pipeline` / `events.once`, which forward errors to a callback or promise.
2. With a listener, `'error'` is an ordinary event.
3. `process.emitWarning(...)` reaches `process.on("warning")` (and prints to stderr unless `--no-warnings`).
4. An uncaught exception first reaches **`uncaughtExceptionMonitor`** (observe only: logging, metrics; it cannot prevent the crash)...
5. ...then **`uncaughtException`** with `origin` `"uncaughtException"`.
6. An unhandled rejection, when no `unhandledRejection` handler exists, is promoted to the same pair of hooks with `origin` `"unhandledRejection"` (Node's default `throw` mode, topic 01 §13.4).

The production pattern: use `uncaughtExceptionMonitor` or `uncaughtException` to **log, flush telemetry, and exit** (with a non-zero code), letting the process manager (Kubernetes, systemd, PM2) restart a clean process. Combine with graceful shutdown on `SIGTERM` (topic 26). The `domain` module, which tried to recover from uncaught errors, is deprecated for good reason.

---

## 25. Expert cheat sheet

```
using        using x = res → x[Symbol.dispose]() at block exit, reverse order, on every exit path
             disposal errors chain as SuppressedError { error, suppressed } (nothing lost, unlike finally)
             await using → Symbol.asyncDispose · DisposableStack: use, defer, adopt, move (transfer ownership)
cancel       AbortError / TimeoutError are DOMExceptions → check err.name · throwIfAborted() · AbortSignal.any/timeout
             AbortSignal.timeout timers are unref'd: awaiting only that → exit 13 in a script
boundaries   JSON drops message/stack/cause · structuredClone keeps message/stack/cause, turns subclasses into plain Error
             (name reset, custom fields dropped) · serializeError for logs · RFC 9457 problem+json for clients, no stacks
classify     programmer (fix) vs operational (handle) · transient (retry) vs permanent (report) · code + retryable on domain errors
retry        exponential backoff + full jitter (burst 1000 → 136) · cap attempts and total time · idempotent only · Retry-After
breaker      closed → open after N failures → half-open after timeout → closed on success / open on failure
cost         stack capture dominates (Error ≈ 1,400× a plain object) · try/catch free when not throwing · result objects in hot paths
assert       node:assert/strict: AssertionError, ERR_ASSERTION, diff message · assert.throws(fn, { name, code }) · console.assert never throws
process      emit('error') without listener throws · uncaughtExceptionMonitor → uncaughtException (origin) · log, flush, exit
```

---

## 26. Expert exercises

17. **Resource-safe file processing.** Write `processFiles(paths)` that opens every file with `fs.openSync`, wraps each handle in an object with `Symbol.dispose`, registers them in a `DisposableStack`, processes them, and guarantees every handle is closed whether processing succeeds, throws midway, or a close itself fails. Prove it by counting open handles (`process.getActiveResourcesInfo()` or a mock).
18. **SuppressedError reporter.** Extend `serializeError` to flatten `SuppressedError` chains and `AggregateError.errors` into a readable report with indentation, and test it with a three-level nesting of both.
19. **Cancellation plumbing.** Write `searchProducts(query, { signal })` that calls two fake async services, passes the signal to both, aborts both when either fails, and distinguishes user cancellation (silent), timeout (retryable) and failure (reported) in its return value. Test with fake timers.
20. **Error transport.** Write `toWire(err)` / `fromWire(data)` that round-trip your custom error classes (preserving class, `name`, `code`, custom fields, `cause` chains and stack) through `structuredClone` and through JSON, using a registry of known classes. Show what happens with an unknown class.
21. **Problem details middleware.** For topic 26's Express app, write an error-handling middleware that maps a set of domain errors to RFC 9457 responses, adds a request id, logs the full error once with `serializeError`, and never leaks internal messages. Write supertest-style tests for known, unknown and validation errors.
22. **Retry policy.** Implement `retry(fn, { retries, baseMs, capMs, jitter, isRetryable, clock, random, onRetry })` honouring `Retry-After` headers on errors that carry them, with a total time budget. Test with a fake clock that the delays match the policy, that permanent errors are not retried, and that 1,000 simulated clients spread out.
23. **Circuit breaker with a rolling window.** Replace the consecutive-failure counter with "open when more than 50% of the last 20 calls failed, minimum 10 calls", add a call timeout, and expose metrics (`state`, `failureRate`, `lastFailure`). Simulate a dependency that fails 70% of the time for 30 seconds and then recovers.
24. **Cost of exceptions in a parser.** Write a CSV-line validator two ways (throwing on invalid lines, returning `{ ok, value, error }`), run both over a million lines with 30% invalid, and compare time and allocations. Then set `Error.stackTraceLimit = 0` for the throwing version and measure again.
25. **Crash discipline.** Write a small HTTP server that, on an uncaught exception, stops accepting connections, finishes in-flight requests (with a timeout), flushes logs, and exits with code 1; verify with a test that triggers the crash and checks that an in-flight request still completed.

---

## Further reading

- TC39 explicit resource management: https://github.com/tc39/proposal-explicit-resource-management
- "Error Handling in Node.js" (Joyent, operational vs programmer errors), originally at https://www.joyent.com/node-js/production/design/errors (now reachable through the Internet Archive)
- RFC 9457 Problem Details for HTTP APIs: https://www.rfc-editor.org/rfc/rfc9457
- AWS Architecture Blog, "Exponential Backoff And Jitter": https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/
- Martin Fowler, "CircuitBreaker": https://martinfowler.com/bliki/CircuitBreaker.html
- Node.js `process` events and `AbortSignal`: https://nodejs.org/api/process.html#process-events · https://nodejs.org/api/globals.html#class-abortsignal

## Further reading (foundations)

- MDN Error: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error
- MDN try...catch: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/try...catch
- MDN Error cause: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause
- Node.js Errors: https://nodejs.org/api/errors.html
- Node.js assert: https://nodejs.org/api/assert.html
