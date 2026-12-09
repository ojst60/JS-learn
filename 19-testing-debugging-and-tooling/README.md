# 19. Testing, Debugging, and Tooling

**What you will learn:** why and how to write automated tests with Node's built-in test runner and assertions, mocks and fake timers, test-driven development, how to debug with the console, the `debugger` statement, and the Chrome/VS Code debuggers, how to lint and format code, what TypeScript adds, how to measure performance, and how to configure a project with environment variables and command-line arguments.

**Prerequisites:** topics 01–18.

**Files:** `index.js` (demos), `calculator.js` (code under test), `calculator.test.js` (a real test file; run with `node --test "19-testing-debugging-and-tooling/*.test.js"`), `exercises.js`. The expert layer adds `deep/`: a small library with a deliberate bug, test files (some **fail on purpose**: `boundaries.test.mjs` exposes the bug and `order.test.mjs` is deliberately flaky), and the mutation tester, property tester and benchmark harness. A bare `node --test` inside this folder discovers those files too; always pass the glob above.

**How this topic is organised:** §1–§16 are the foundations, with their own cheat sheet and exercises. §17–§25 are the expert layer: everything `node:test` can do in Node 24, why 100% coverage can ship a bug, mutation testing, property-based testing (and why generators must be biased toward edges), flaky tests reproduced and diagnosed, `AsyncLocalStorage` and diagnostic reports, and honest benchmarking.

---

## 1. Why test

A **test** is code that runs your code and checks the result. Benefits:

- **Catch regressions.** Change something, run the tests, know in seconds whether you broke anything.
- **Document behaviour.** A test named `"returns 0 for an empty cart"` tells the reader exactly what the function promises.
- **Design pressure.** Code that's hard to test is usually badly structured (too many dependencies, side effects, giant functions). Testing pushes you toward small, pure functions.
- **Confidence to refactor.** With tests, you can improve code fearlessly.

Kinds of tests:

| Kind | Tests | Speed | Count |
|------|-------|-------|-------|
| **Unit** | one function/class in isolation | ms | many |
| **Integration** | several units together (module + file system, API + database) | 100s of ms | some |
| **End-to-end (E2E)** | the whole app from the outside (browser clicks, HTTP calls) | seconds | few |

The "test pyramid": lots of unit tests, fewer integration, fewest E2E. Start with unit tests for your pure logic.

---

## 2. The Node test runner

Node has a built-in runner (`node:test`) and assertion library (`node:assert`). No installation needed.

### 2.1 A first test

```js
// calculator.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { add } = require("./calculator.js");

test("add sums two numbers", () => {
  assert.equal(add(2, 3), 5);
});
```

Run:

```
node --test                                              # from a project root: finds **/*.test.js, *.spec.js, test/** recursively
node --test "19-testing-debugging-and-tooling/*.test.js" # a glob (quote it so the shell doesn't expand it)
node --test path/to/file.test.js                         # one file
node --test --watch "path/*.test.js"                     # rerun on change
node --test --test-name-pattern="sums" "path/*.test.js"  # filter by test name
node --test --experimental-test-coverage                 # coverage report
```

**Gotcha:** `node --test some-folder/` does **not** scan the folder. The argument is resolved like `require("./some-folder")`, so it runs `some-folder/index.js` as a single test file (which "passes" because it contains no failing assertions). Always pass a glob or a file, or run `node --test` with no arguments from the folder that contains your tests.

Output shows each test with ✔/✖, timings, and a summary. Exit code is non-zero if anything failed, so CI can use it.

### 2.2 Structure: `describe`, `it`, hooks

```js
const { describe, it, before, after, beforeEach, afterEach } = require("node:test");

describe("Cart", () => {
  let cart;

  before(() => { /* once before all tests in this block */ });
  beforeEach(() => { cart = new Cart(); });   // fresh state for every test
  afterEach(() => { /* cleanup */ });
  after(() => { /* once after all */ });

  it("starts empty", () => {
    assert.equal(cart.total(), 0);
  });

  it("adds items", () => {
    cart.add({ price: 10, qty: 2 });
    assert.equal(cart.total(), 20);
  });

  describe("discounts", () => {   // nest for grouping
    it("applies a percentage", () => { ... });
  });
});
```

`test` and `it` are the same function; `describe` groups. Use whichever reads better.

### 2.3 Modifiers

```js
test.skip("not ready", () => {});               // skipped, shown in output
test.todo("implement later");                   // placeholder
test.only("focus on this", () => {});           // with --test-only, run only these
test("slow", { timeout: 5000 }, async () => {}); // per-test timeout in ms (there is no default; set one for async tests)
```

### 2.4 Async tests

Return a promise or use `async`. The runner waits.

```js
test("fetches user", async () => {
  const user = await getUser(1);
  assert.equal(user.name, "Ada");
});

test("rejects on 404", async () => {
  await assert.rejects(getUser(999), { message: /404/ });
});
```

### 2.5 Subtests

```js
test("parsing", async (t) => {
  await t.test("integers", () => { assert.equal(parse("42"), 42); });
  await t.test("decimals", () => { assert.equal(parse("4.2"), 4.2); });
});
```

---

## 3. Assertions (`node:assert/strict`)

Always import the **strict** flavour. The legacy one uses `==`.

| Assertion | Checks |
|-----------|--------|
| `assert(value, msg)` / `assert.ok(value)` | truthy |
| `assert.equal(a, b)` | `a === b` (strict mode: `Object.is` semantics) |
| `assert.notEqual(a, b)` | |
| `assert.deepEqual(a, b)` | recursive structural equality (objects, arrays, Maps, Sets, Dates…) |
| `assert.notDeepEqual(a, b)` | |
| `assert.throws(fn, expected?)` | `fn()` throws; `expected` can be a class, regex, object of props, or validator function |
| `assert.doesNotThrow(fn)` | |
| `await assert.rejects(promiseOrFn, expected?)` | async version of throws |
| `await assert.doesNotReject(...)` | |
| `assert.match(string, regex)` | |
| `assert.doesNotMatch(string, regex)` | |
| `assert.fail(msg)` | unconditional failure |
| `assert.partialDeepStrictEqual(a, b)` | (Node 22.13+) `a` contains at least `b`'s properties |

```js
assert.throws(() => divide(1, 0), RangeError);
assert.throws(() => divide(1, 0), /zero/);
assert.throws(() => divide(1, 0), { name: "RangeError", message: "Cannot divide by zero" });
assert.deepEqual(parseQuery("a=1&b=2"), { a: "1", b: "2" });
```

A failed assertion throws an `AssertionError` with a readable diff. The third argument is a custom message.

Other assertion libraries (Chai, Jest's `expect`) offer a fluent style (`expect(x).toBe(5)`); the concepts are identical.

---

## 4. Writing good tests

### Arrange, Act, Assert

```js
it("applies a 10% discount over $100", () => {
  // Arrange
  const cart = new Cart();
  cart.add({ price: 150, qty: 1 });
  // Act
  const total = cart.total({ discountOver: 100, percent: 10 });
  // Assert
  assert.equal(total, 135);
});
```

### Principles

- **One behaviour per test.** If it fails, the name tells you what's wrong.
- **Name by behaviour, not method**: `"returns null when the user is missing"` beats `"test getUser"`.
- **Independent**: no test depends on another's side effects. Use `beforeEach` for fresh state.
- **Deterministic**: no real time, randomness, or network. Inject them (§5).
- **Fast**: unit tests in milliseconds, or people stop running them.
- **Test the interface, not the implementation.** Don't assert on private fields or call order unless that *is* the contract.
- **Cover the edges**: empty input, zero, negative, huge, `null`/`undefined`, unicode, boundaries (`n`, `n-1`, `n+1`), errors.
- **Test the failure path**: that invalid input throws the *right* error.
- **Don't test the framework or the language.** Test your logic.
- When you find a bug, **write a failing test first**, then fix it. The test stays forever.

### What to test first

Pure functions (topic 07) are the easiest and most valuable: input → output, no setup. Then classes with state. Then anything with I/O, using mocks or integration tests.

---

## 5. Mocks, stubs, spies, fake timers

Code that depends on time, randomness, the network, or the file system is hard to test. Two strategies:

### 5.1 Dependency injection (preferred)

Pass the dependency in, so the test can pass a fake.

```js
// Hard to test:
function greet() { return Date.now() < NOON ? "Good morning" : "Good afternoon"; }

// Testable:
function greet(now = Date.now) { return now() < NOON ? "Good morning" : "Good afternoon"; }
greet(() => 0);   // in tests
```

Same for `fetch`, `random`, loggers, databases. Your production code calls with defaults; tests inject fakes.

### 5.2 `mock.fn` and `mock.method`

`node:test` ships a mocking API.

```js
const { test, mock } = require("node:test");

test("calls the callback once per item", () => {
  const cb = mock.fn();                         // a spy: records calls
  forEachItem([1, 2, 3], cb);
  assert.equal(cb.mock.callCount(), 3);
  assert.deepEqual(cb.mock.calls[0].arguments, [1, 0]);
});

test("stubs a method", (t) => {
  const logger = { log: () => {} };
  const spy = t.mock.method(logger, "log");     // t.mock auto-restores after the test
  doWork(logger);
  assert.equal(spy.mock.callCount(), 1);
});

test("fake implementation", () => {
  const fetchJson = mock.fn(async () => ({ ok: true }));
  const result = await loadWith(fetchJson);
  assert.deepEqual(fetchJson.mock.calls[0].arguments, ["/api/data"]);
});
```

`mock.fn(impl)` creates a function with an optional implementation. `.mock.calls`, `.mock.callCount()`, `.mock.restore()`, `.mock.mockImplementation(fn)`, `.mock.mockImplementationOnce(fn)`.

### 5.3 Fake timers

```js
test("debounce waits", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const fn = mock.fn();
  const debounced = debounce(fn, 100);
  debounced(); debounced();
  t.mock.timers.tick(99);
  assert.equal(fn.mock.callCount(), 0);
  t.mock.timers.tick(1);
  assert.equal(fn.mock.callCount(), 1);
});
```

No real waiting. `tick(ms)` advances fake time; `runAll()` drains.

### 5.4 Module mocking

`t.mock.module("./path", { namedExports: {...} })` (Node 22+, experimental) replaces a module for the test. Prefer dependency injection; reach for module mocks only for third-party code you can't inject.

---

## 6. Test-driven development (TDD)

1. **Red**: write a small failing test for the next bit of behaviour.
2. **Green**: write the *minimum* code to pass it.
3. **Refactor**: clean up, tests still green.
4. Repeat.

Not mandatory, but powerful for well-defined logic (parsers, calculators, validators). Try it on the exercises.

---

## 7. Other test tools

| Tool | Notes |
|------|-------|
| **Jest** | very popular, batteries included (mocks, snapshots, coverage); slower startup |
| **Vitest** | fast, Jest-compatible API, great with Vite/ESM/TypeScript |
| **Mocha + Chai** | classic, minimal |
| **Playwright** / **Cypress** | drive a real browser for E2E tests |
| **Testing Library** | DOM testing helpers focused on user behaviour |
| **Supertest** | HTTP assertions for Node servers |

`node:test` is enough for everything in this course and much real work. In production React codebases the overwhelming choice is **Jest** (older projects) or **Vitest** (newer), both with the `expect(x).toBe(y)` style, plus **Testing Library** for components and **Playwright** for end-to-end. The concepts here transfer one-to-one; the APIs are covered in topics 24 and 25.

---

## 8. Debugging

### 8.1 Console techniques (topic 01 recap, plus)

```js
console.log({ user, order });        // wrap in braces to see NAMES and values
console.table(rows);
console.dir(obj, { depth: null });
console.trace("how did we get here");
console.group("request"); ... console.groupEnd();
console.time("db"); ... console.timeEnd("db");
console.count("render");
console.assert(x > 0, "x should be positive", { x });
```

Remove or demote logs before committing. For long-lived logging use a library (pino, winston) with levels.

### 8.2 The `debugger` statement and the inspector

Put `debugger;` anywhere. When a debugger is attached, execution pauses there.

```
node inspect file.js          # built-in CLI debugger (c = continue, n = next, s = step in, repl)
node --inspect file.js        # open chrome://inspect in Chrome, click "inspect"
node --inspect-brk file.js    # same, but pause on the first line
```

In Chrome DevTools (or VS Code) you get: **breakpoints** (click a line number), **conditional breakpoints** (right-click: break only if `i > 100`), **logpoints** (log without editing code), **step over / into / out**, the **call stack**, **scope** panel (local/closure/global variables), **watch** expressions, and "pause on exceptions".

### 8.3 VS Code

Press F5 with a `.js` file open, or create `.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    { "type": "node", "request": "launch", "name": "Run current file", "program": "${file}", "skipFiles": ["<node_internals>/**"] },
    { "type": "node", "request": "launch", "name": "Run tests", "program": "${workspaceFolder}/node_modules/.bin/node", "runtimeArgs": ["--test"], "args": ["${file}"] }
  ]
}
```

Or use the "JavaScript Debug Terminal": any `node` command run in it attaches automatically.

### 8.4 A debugging method

1. **Reproduce** reliably. If you can't make it happen on demand, you can't know when it's fixed.
2. **Read the error** (topic 01, 12). The stack trace usually points at or near the cause.
3. **Isolate**: shrink the input/code until the bug still occurs in the smallest possible case. Binary search: comment out half.
4. **Form a hypothesis**, then check it with a log or breakpoint. Don't change code randomly.
5. **Fix**, then **write a test** that would have caught it.
6. **Explain it to someone** (or a rubber duck). Saying it out loud often reveals the flaw.

Common causes to check first: typos, `undefined` from a missing `return` or wrong property name, async code that didn't `await`, off-by-one, mutation of shared state, stale cache, wrong file/environment.

---

## 9. Linting and formatting

### ESLint

A **linter** finds likely bugs and style problems statically. ESLint is the standard.

```
npm install -D eslint @eslint/js
```

`eslint.config.js` (flat config, ESLint 9+):

```js
import js from "@eslint/js";
import globals from "globals";

export default [
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: { ...globals.node, ...globals.browser } },
    rules: {
      "no-unused-vars": "warn",
      "eqeqeq": "error",
      "no-var": "error",
      "prefer-const": "error",
      "no-console": "off",
    },
  },
];
```

Run `npx eslint .` or add `"lint": "eslint ."` to scripts. The VS Code ESLint extension shows problems inline. `--fix` auto-fixes what it can.

Valuable rules: `no-undef`, `no-unused-vars`, `eqeqeq`, `no-var`, `prefer-const`, `no-unreachable`, `no-dupe-keys`, `no-shadow`, `consistent-return`, `require-await`, `no-floating-promises` (via typescript-eslint).

### Prettier

A **formatter** rewrites code to a consistent style so nobody argues about spaces. Prettier is the standard.

```
npm install -D prettier
npx prettier --write .
```

`.prettierrc`: `{ "semi": true, "singleQuote": false, "printWidth": 100 }`. Enable "format on save" in your editor. Let ESLint handle *logic*, Prettier handle *layout*; use `eslint-config-prettier` to turn off ESLint's conflicting style rules.

### EditorConfig

`.editorconfig` sets indentation, line endings, and trailing whitespace rules across editors.

### Pre-commit hooks

`husky` + `lint-staged` run lint/format/tests on staged files before each commit so bad code never lands.

---

## 10. TypeScript (brief)

TypeScript adds **static types** to JavaScript: the compiler checks that you call functions with the right arguments, that properties exist, that `null` is handled. It catches a huge class of bugs before running, and powers editor autocomplete.

```ts
function add(a: number, b: number): number { return a + b; }
add("1", 2);   // compile error
```

You can get most of the benefit in plain `.js` files with **JSDoc + `// @ts-check`**:

```js
// @ts-check
/**
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
function add(a, b) { return a + b; }
add("1", 2);   // VS Code underlines this
```

Node 22.6+/23+/24 can run `.ts` files directly (type stripping; types are erased, not checked). Checking still needs `tsc --noEmit`. When you're comfortable with everything in this course, learning TypeScript is the natural next step.

---

## 11. Measuring performance

```js
console.time("label"); ...; console.timeEnd("label");
const t = performance.now(); ...; performance.now() - t;     // high-resolution ms

const { performance, PerformanceObserver } = require("node:perf_hooks");
performance.mark("start"); ...; performance.mark("end");
performance.measure("work", "start", "end");
```

Benchmarking pitfalls:

- **Warm up.** The JIT optimizes hot code; the first run is slow. Run many iterations and ignore the first.
- **Don't let the engine optimize the work away.** Use the result (accumulate into a variable you print).
- **Measure what matters.** Micro-benchmarks rarely reflect app performance. Profile real workloads.
- **Big-O first.** An O(n²) loop over 100k items won't be saved by micro-optimizations. Fix the algorithm (`Set` instead of `includes`, `Map` instead of `find` in a loop).
- Profilers: `node --cpu-prof file.js` (open the `.cpuprofile` in Chrome DevTools), Chrome Performance tab for browsers.

---

## 12. Configuration and CLI arguments

### Environment variables

```js
const port = Number(process.env.PORT ?? 3000);
const debug = process.env.DEBUG === "true";
```

Set them: `PORT=4000 node app.js`, or in a `.env` file loaded with `node --env-file=.env app.js` (Node 20.6+). Never commit `.env`; commit `.env.example` with placeholder values.

### Command-line arguments

```js
const { parseArgs } = require("node:util");
const { values, positionals } = parseArgs({
  options: {
    verbose: { type: "boolean", short: "v", default: false },
    out: { type: "string", short: "o" },
  },
  allowPositionals: true,
});
// node tool.js -v --out result.txt input.txt
// values = { verbose: true, out: "result.txt" }, positionals = ["input.txt"]
```

`process.argv` is the raw array (`[nodePath, scriptPath, ...args]`).

### Exit codes and signals

`process.exitCode = 1` on failure. Handle `SIGINT` (Ctrl+C) for cleanup: `process.on("SIGINT", () => { cleanup(); process.exit(0); })`.

---

## 13. Project hygiene checklist

- `package.json` with `scripts`: `start`, `dev`, `test`, `lint`, `format`.
- `.gitignore`: `node_modules`, `.env`, `coverage`, `dist`, `*.log`.
- `README.md`: what it is, how to run, how to test.
- Tests next to code (`x.test.js`) or in `test/`.
- Lint and format on save; run tests before committing.
- Small commits with clear messages.
- Pin Node version (`engines` field, `.nvmrc`).

---

## 14. Common mistakes

- Testing only the happy path.
- Tests that depend on each other or on order.
- Real time/network/randomness in unit tests (flaky tests).
- Asserting with `deepEqual` on things that should be `equal` (or vice versa); using the non-strict assert.
- Forgetting `await` on `assert.rejects` (the test passes before the check runs).
- Mocking so much that the test proves nothing.
- Leaving `test.only` in and silently skipping the suite.
- `console.log` debugging left in production code.
- Changing code without a hypothesis.
- Measuring performance once, cold, with the result unused.
- Running `eslint --fix` without reading the changes.
- Committing `.env`.

---

## 15. Cheat sheet

```
Run:     node --test [path]  --watch  --test-name-pattern=re  --experimental-test-coverage
Write:   const { test, describe, it, before, after, beforeEach, afterEach, mock } = require("node:test");
         const assert = require("node:assert/strict");
         test("name", async (t) => { ...; await t.test("sub", () => {}); });
         test.skip  test.todo  test.only (--test-only)  { timeout }
Assert:  assert(ok)  equal  notEqual  deepEqual  notDeepEqual  throws(fn, ClassOrRegexOrProps)
         await rejects(p, …)  match(str, re)  fail(msg)
Mock:    mock.fn(impl)  .mock.calls[i].arguments  .mock.callCount()  t.mock.method(obj, "m")  t.mock.timers.enable()  .tick(ms)
Good:    AAA; one behaviour; independent; deterministic; edges; failure paths; inject dependencies
TDD:     red → green → refactor
Debug:   console.log({a, b})  console.table  console.trace  debugger;  node --inspect-brk  VS Code F5
         reproduce → read error → isolate → hypothesis → fix → test
Lint:    eslint.config.js + @eslint/js recommended;  npx eslint . --fix
Format:  prettier --write .;  format on save;  eslint-config-prettier
Types:   // @ts-check + JSDoc;  TypeScript later
Perf:    performance.now()  warm up  use results  fix Big-O first  node --cpu-prof
Config:  process.env.X  node --env-file=.env  util.parseArgs  process.exitCode
```

---

## 16. Exercises

Write tests in new `*.test.js` files in this folder and run them with `node --test "19-testing-debugging-and-tooling/*.test.js"`. Non-test exercises go in `exercises.js`.

### Beginner

1. **First tests.** `calculator.js` exports `add`, `subtract`, `multiply`, `divide`. `calculator.test.js` tests `add`. Add tests for the other three, including `divide` by zero throwing a `RangeError` with a message matching `/zero/`. Run and watch them pass.
2. **Break it.** Change `add` to return `a - b`, run the tests, read the failure output carefully, then fix it.
3. **describe and hooks.** Write `stack.js` with a `Stack` class (`push`, `pop`, `peek`, `size`, `isEmpty`). Test it with `describe`, `beforeEach` creating a fresh stack, and at least 6 `it` blocks including popping an empty stack (decide: return `undefined` or throw? test whichever you chose).
4. **Edge cases.** Write `slugify.js` (from topic 04) and tests for: normal input, leading/trailing spaces, multiple spaces, punctuation, accents, empty string, already-a-slug, all-punctuation input.
5. **Async.** Write `delayedDouble(n, ms)` returning a promise, and `fetchOrThrow(ok)` that resolves or rejects. Test with `async` tests, `assert.rejects`, and make sure a missing `await` is caught (deliberately remove one and see the test pass wrongly, then restore).
6. **Console debugging.** In `exercises.js`, a provided function has a bug (wrong total). Find it using only `console.log({ … })` and `console.table`, fix it, and leave a comment explaining the bug.

### Intermediate

7. **Spies.** Write `notifyAll(users, send)` that calls `send(user.email, message)` for active users only. Test with `mock.fn()`: call count, arguments of each call, and that inactive users are skipped.
8. **Dependency injection.** Write `greeting(name, { now = () => new Date() } = {})` returning "Good morning/afternoon/evening, name". Test all three periods by injecting `now`. Then write `generateId({ random = Math.random } = {})` and test it deterministically.
9. **Fake timers.** Implement `debounce` and `throttle` (topic 08) and test them with `t.mock.timers`: number of calls after specific ticks, arguments of the last call, and that `throttle` fires immediately on the first call.
10. **Stub a method.** Write a `Cache` class with `get(key, loader)` that calls `loader` only on a miss, and test with `t.mock.method` that `loader` runs once for two `get`s of the same key.
11. **TDD a parser.** Using red-green-refactor, build `parseDuration("1h 30m 15s")` → seconds. Write each test first: `"15s"`, `"2m"`, `"1h"`, combinations, whitespace variations, invalid input throws, empty string throws. Commit (mentally or in git) after each green.
12. **Debugger session.** Put a `debugger;` inside a loop in `exercises.js`, run `node inspect`, step a few iterations with `n`, print a variable in the `repl`, continue with `c`. Then do the same with `node --inspect-brk` and Chrome. Write down the three most useful things you saw.
13. **Lint it.** In a scratch folder: `npm init -y`, install `eslint` and `@eslint/js`, create `eslint.config.js`, copy any exercise file in, run `npx eslint`, fix what it finds. Add `prettier`, run `--write`, diff the result.
14. **parseArgs CLI.** Write `wc.js` that counts lines/words/chars of files passed as positionals, with `-l`, `-w`, `-c` flags to select counts and `--json` for JSON output. Test the counting functions (not the CLI) with `node:test`.

### Advanced

15. **Test an HTTP server.** Write a small `node:http` server module exporting `createServer()` with routes `GET /health` → `{ ok: true }` and `POST /echo` → the JSON body. In tests, start it on port 0, use `fetch` against `server.address().port`, assert status codes and bodies, and close it in `after`.
16. **Snapshot-style tests.** Write `assertMatchesSnapshot(t, value)` that stores `JSON.stringify(value, null, 2)` in `__snapshots__/<testname>.json` on first run and compares on later runs, with an `UPDATE_SNAPSHOTS=1` env var to overwrite. Use it to test a function that renders a report string.
17. **Property-based testing (hand-rolled).** For `sort(arr)` (your own implementation), write a test that generates 200 random arrays and checks properties: output length equals input, output is non-decreasing, output is a permutation of input (compare sorted copies). Print the failing input if any property fails.
18. **Coverage.** Run `node --test --experimental-test-coverage` on this folder. Find an uncovered branch in `calculator.js` or your own module, write the test that covers it, and confirm the percentage rises.
19. **Benchmark harness.** Write `bench(name, fn, { iterations = 1e5, warmup = 1e3 })` that warms up, runs, and reports min/median/mean in ms using `performance.now()`, making sure the result of `fn` is used. Compare `Array.includes` vs `Set.has` and `for` vs `forEach` vs `reduce` for summing.
20. **Type-check with JSDoc.** Add `// @ts-check` and JSDoc types to `calculator.js` and one of your modules. Introduce a deliberate type error (`add("1", 2)`) in a scratch file and confirm VS Code (or `npx tsc --noEmit --allowJs --checkJs file.js`) flags it.
21. **Flaky test hunt.** Write a test that passes only sometimes (depends on `Math.random` or real `setTimeout` races). Run it 20 times in a loop with `for i in $(seq 20); do node --test flaky.test.js || echo FAIL; done` and observe. Then fix it with injection/fake timers and prove it's stable.
22. **Mutation testing (manual).** Take your `parseDuration` tests. Make five small changes to the implementation (flip a `<` to `<=`, change a multiplier, remove a `trim`, …) one at a time, and check that at least one test fails each time. If a mutation survives, add the test that kills it.

---

# Expert layer

Every output below comes from the "DEEP DIVE" block at the end of `index.js` (Node 24.21), which runs each experiment from `deep/` in a child process. Topics 24 (Jest, Vitest, Testing Library), 25 (Playwright) and 29 (ESLint, hooks, CI) cover the tools most professional teams use; this layer covers the runner built into Node and the testing ideas that apply to every tool.

## 17. `node:test` in Node 24, fully

### 17.1 Features in one file

`deep/tests/features.test.mjs` exercises the runner's newer features:

```
✔ t.plan fails if the expected number of assertions does not run
✔ snapshot of a rendered receipt
✔ mock.timers controls setTimeout AND Date
✔ mock.method records calls and restores itself
⚠ a todo test runs but does not fail the suite # write after the API exists
✔ per-test timeout
﹣ skipped tests are reported # SKIP
tests 7, pass 5, fail 0, skipped 1, todo 1 | exit 0
```

- **`t.plan(n)`** fails a test unless exactly `n` assertions (via `t.assert`) ran: the guard against callbacks or loops that silently never execute.
- **Snapshots**: `t.assert.snapshot(value)` compares against a `.snapshot` file next to the test; `node --test --test-update-snapshots` writes or refreshes it (the first run created `features.test.mjs.snapshot`). Commit snapshot files and review their diffs like code.
- **Mock timers including `Date`**: `t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: new Date("2026-01-01T00:00:00Z") })` then `t.mock.timers.tick(60_000)` fired a 60-second timer instantly, and `new Date()` inside it read `2026-01-01T00:01:00.000Z`. Mocks created through `t.mock` are restored automatically when the test ends.
- **`t.mock.method(obj, name, impl)`** replaces a method and records `mock.calls` with arguments and results.
- **`todo`** tests run and are reported but never fail the suite; `skip` tests are reported and not run; `only` (with `--test-only`) focuses.
- **Per-test `timeout`**, `t.signal` (aborted when the test times out or is cancelled: pass it to `fetch` and timers so a timed-out test stops its work), `before`/`after`/`beforeEach`/`afterEach` hooks, nested `describe`/`it` or `test` with subtests.
- **Module mocks**: `mock.module("node:os", { namedExports: { hostname: () => "mocked-host" } })` replaces a module for later imports; in Node 24 it requires `--experimental-test-module-mocks` (✔ passed with the flag).

### 17.2 Running at scale

| Flag | Effect (verified where shown) |
|------|-------------------------------|
| `--test "src/**/*.test.js"` | find test files by glob (always quote it; topic 19 foundations) |
| `--test-reporter=dot \| tap \| spec \| junit \| lcov` | output formats: `.......` / `TAP version 13 …` / `<testsuites>` XML for CI dashboards; repeatable with `--test-reporter-destination` |
| `--test-shard=1/2`, `2/2` | split **files** across CI machines (shard 1 ran the features file, shard 2 the pricing file) |
| `--test-concurrency=N` | files in parallel processes (default: CPUs − 1) |
| `--test-isolation=none` | run all files in one process (faster, but files share global state) |
| `--test-name-pattern`, `--test-skip-pattern` | select tests by name (regex) |
| `--test-randomize`, `--test-random-seed=N` | shuffle test order to expose hidden dependencies, reproducibly (§21) |
| `--test-rerun-failures` | rerun only previously failed tests |
| `--test-timeout=ms`, `--test-force-exit` | global timeout; exit even if handles remain open |
| `--watch` | rerun affected tests on save |
| `--experimental-test-coverage` + `--test-coverage-lines/branches/functions=N`, `--test-coverage-include/exclude` | coverage report and **thresholds** that fail the run |
| `--test-global-setup=file` | setup/teardown once for the whole run (start a database, a server) |

---

## 18. Coverage is not correctness

`deep/lib/pricing.mjs` contains a realistic bug: free shipping should start **at** $50.00 (`>= 5000`), but the code says `> 5000`. Its example tests:

```
pricing.mjs | line % 100.00 | branch % 100.00 | funcs % 100.00
with --test-coverage-lines=100 --test-coverage-branches=100: exit 0
```

**100% line, branch and function coverage, thresholds passing, bug shipped.** Coverage measures what the tests *executed*, not what they *checked*: the `shippingFee` branch ran with 1000 and 8000, never with the boundary 5000. Adding four boundary tests (`exactly $50.00`, `one cent under`, `exactly $100.00`, `one cent over`) immediately failed `✖ exactly $50.00 gets free shipping`.

Use coverage to find **untested code** (a 40% file is a real signal), never as proof that tested code is correct. High thresholds invite tests that execute code without asserting anything.

---

## 19. Mutation testing

A **mutation tester** measures what coverage cannot: whether the tests would notice if the code were wrong. It makes one small change at a time (a **mutant**: `>` to `>=`, `*` to `/`, `Math.round` to `Math.floor`), runs the suite, and counts mutants **killed** (some test failed) versus **survived**. `deep/mutate.mjs` is a 50-line version (production tools: **Stryker** for JavaScript):

| Suite and code | Mutants | Killed | Score | Survivors |
|----------------|---------|--------|-------|-----------|
| example tests, original code (100% coverage) | 9 | 5 | **56%** | `line 12: > → >=`, `line 17: > → >=`, `line 17: Math.round → Math.floor`, `line 23: + → -` |
| + boundary tests, original code | — | — | — | **baseline RED**: the new tests fail on the unmutated code, so the bug must be fixed first |
| + boundary tests, **fixed** code | 9 | 7 | **78%** | `line 17: Math.round → Math.floor`, `line 23: + → -` |

How to read survivors, each one a missing test:

- `line 12: > → >=` surviving on the original code means **no test distinguishes those two operators**, so no test exercises the boundary. Investigating it reveals the real bug.
- `line 17: > → >=` (the discount threshold) was killed once boundary tests existed.
- `Math.round → Math.floor` survives because no test uses a subtotal whose 10% has a fractional part ≥ 0.5 (for example `discount(10005)` should be `1001`, not `1000`).
- `line 23: + → -` (adding versus subtracting the shipping fee) survives because the only `orderTotal` test has free shipping, where `+ 0` and `- 0` are equal. A test with paid shipping kills it.

Mutation testing is slow (one suite run per mutant), so run it on critical modules (pricing, permissions, parsing) or in nightly CI, and treat the survivor list as a to-do list for tests.

---

## 20. Property-based testing

Example tests check chosen inputs; **properties** state what must hold for **all** inputs and let a generator search for a counterexample, then **shrink** it to the smallest failing case. `deep/property.mjs` is a 40-line tester (production: **fast-check**):

```
passed 1000 runs  paying more never increases shipping (shippingFee is non-increasing)
passed 1000 runs  free shipping from exactly $50.00 — UNIFORM generator
FAILED            free shipping from exactly $50.00 — BIASED generator → counterexample 5000 after 16 runs
passed 1000 runs  a discount never exceeds 10% of the subtotal
passed 1000 runs  adding an item never lowers the total by more than the discount jump
```

The instructive line is the second: a property that states the rule exactly still **passed 1,000 runs** with uniformly random integers from 0 to 20,000, because the bug lives at a single value and a uniform generator hits it about 5% of the time per 1,000 runs. Biasing a quarter of the generated values toward bounds and the **1-2-5 series of round numbers ± 1** (where business thresholds usually sit) found `5000` after 16 runs. Real libraries bias generators toward edge cases for exactly this reason. Also note the first property: monotonicity alone cannot catch an off-by-one in *where* the step happens.

Good properties: **round trips** (`parse(format(x)) === x`), **invariants** (totals never negative, sorted output is a permutation of the input), **oracles** (compare a fast implementation against a slow obvious one), and **metamorphic relations** (adding an item never decreases the subtotal). Pair properties with explicit boundary examples; neither replaces the other.

---

## 21. Flaky tests

A flaky test passes and fails without code changes. The usual causes, and the cure for each:

| Cause | Cure |
|-------|------|
| **Shared state / order dependence** | each test sets up its own data; no module-level mutable state; random order in CI |
| **Time** (`Date.now`, timers, time zones) | inject the clock or mock timers and `Date` (§17.1); `TZ=UTC` in CI |
| **Randomness** | seeded generators; log the seed on failure |
| **Concurrency and async races** | await everything; no arbitrary `sleep`; wait for conditions, not durations |
| **Network and external services** | fakes or recorded responses; contract tests separately |
| **Resource leaks between tests** (open servers, timers) | `after`/`afterEach` cleanup; `--test-force-exit` only as a last resort |

`deep/tests/order.test.mjs` has two tests that share a module-level `cart` array. In file order both pass; with `--test-randomize`, seed `1` and seed `42` put B first and it failed; seed `7` happened to keep the original order and passed; running B alone (`--test-name-pattern=^B`) failed. **Randomise order in CI and print the seed**, so a failure can be reproduced with `--test-random-seed=N`. Quarantine (skip with a tracking ticket) flaky tests rather than retrying them silently: automatic retries hide real race conditions.

---

## 22. Debugging production problems

### 22.1 `AsyncLocalStorage`: context that follows async work

Two concurrent "requests" each run inside `requestContext.run({ requestId }, …)`. Every log line, including ones written after `await`, inside `Promise.all`, and in a `setTimeout` callback, carries the right id even though the two requests interleave:

```
[req-A] start
[req-B] start
[req-A] loaded user
[req-A] timer callback still knows its request
…
[req-B] done
[no-request] outside any request
```

This is how loggers attach request ids and how tracing libraries (OpenTelemetry) attach spans without passing a context parameter through every function. Topic 26's Express server would use it for its request-id middleware.

### 22.2 Diagnostic reports

`process.report.getReport()` (or `node --report-on-fatalerror`, `--report-uncaught-exception`, `--report-on-signal`) produces a JSON report with sections `header, javascriptStack, javascriptHeap, nativeStack, resourceUsage, uvthreadResourceUsage, libuv, workers, environmentVariables, userLimits, sharedObjects`: the Node version, the JavaScript and native stacks, heap statistics, every open libuv handle (sockets, timers, files) and resource limits. It is the first thing to collect from a process that crashed, hangs, or leaks handles in production. Combine with `--heapsnapshot-near-heap-limit=2` (write heap snapshots automatically before an out-of-memory crash) and `--cpu-prof` (topic 01 §18.6).

### 22.3 Systematic debugging

- **Reproduce first**, ideally as a failing test, then fix, then keep the test.
- **Bisect**: `git bisect run node --test …` finds the commit that broke a test (topic 29 §1.4); for data, bisect the input (halve a failing 10 MB file until the smallest failing piece remains: a manual shrink).
- **Change one thing at a time** and write down each hypothesis and its result.
- **Read the error and the whole stack trace**, including `cause` chains (topic 12 §19).
- **Explain the code line by line** to someone (or a rubber duck): the act of explaining exposes the wrong assumption.

---

## 23. Benchmarking honestly

`deep/bench.mjs` warms up, takes 200 samples of 200 calls each, and reports per-call statistics, writing results into a "sink" so the work cannot be optimised away:

| Operation | Median ns | p95 ns | Min ns | Coefficient of variation |
|-----------|-----------|--------|--------|--------------------------|
| `array.includes` (last of 1,000) | 2350.6 | 2660.2 | 2317.5 | 5.1% |
| `set.has` | 13.8 | 36.3 | 9 | 70.3% |
| template literal | 17.3 | 57.7 | 7.7 | 361.6% |
| string concat | 14.4 | 44.6 | 5 | 264.5% |

- **Naive one-shot timing** of the same `includes` call gave `5125, 2833, 2708, 2667, 3125` ns: the first run was nearly twice as slow (cold code), and single measurements wander.
- **High coefficients of variation** for nanosecond-scale operations (70–360%) mean the measurement is dominated by noise (timer resolution, GC, CPU frequency). Conclusions such as "template literals are slower than concatenation" from this table are **not** justified: the medians differ by 3 ns with a noise level of hundreds of percent.
- What is justified: `Set.has` is about **170× faster** than scanning a 1,000-element array, with a low-noise `includes` measurement.

Rules: benchmark realistic inputs, warm up, take many samples, report median and p95 (not mean), report variance, compare against a baseline in the same run, and prefer measuring the real operation in the real application (`performance.mark`/`measure`, production metrics) over micro-benchmarks. Use **mitata** or **tinybench** rather than writing your own harness for serious work.

---

## 24. Expert cheat sheet

```
node:test    t.plan(n) · t.assert.snapshot + --test-update-snapshots · t.mock.timers.enable({ apis: ["setTimeout","Date"], now })
             t.mock.method · mock.module (--experimental-test-module-mocks) · todo/skip/only · per-test timeout · t.signal
run          --test "glob" · --test-reporter=dot|tap|junit|lcov · --test-shard=i/n · --test-concurrency · --test-isolation=none
             --test-randomize --test-random-seed=N · --test-rerun-failures · --test-global-setup · --watch
coverage     --experimental-test-coverage + --test-coverage-lines/branches/functions thresholds
             100% coverage ≠ correct: executed is not checked (bug survived at 100/100/100)
mutation     mutants killed / total = score · needs a GREEN baseline · each survivor names a missing test (56% → 78%)
properties   for-all statements + generators + shrinking (fast-check) · bias generators to edges (uniform missed 5000)
             round trips · invariants · oracles · metamorphic relations · keep explicit boundary examples too
flaky        shared state, time, randomness, races, network, leaks · randomise order + print the seed · quarantine, don't auto-retry
debug        AsyncLocalStorage for request context · process.report / --report-on-fatalerror · --heapsnapshot-near-heap-limit
             reproduce as a test · bisect commits and inputs · one change at a time
bench        warm up · many samples · median + p95 + CV · sink results · differences inside the noise mean nothing · mitata/tinybench
```

---

## 25. Expert exercises

17. **Coverage versus mutation.** Write a `validatePassword(pw)` function with five rules, tests that reach 100% coverage, then run `deep/mutate.mjs` adapted to your module. Add tests until the mutation score is at least 90%, and record which survivors were equivalent mutants (changes that cannot alter behaviour).
18. **Property suite.** Write properties for topic 09's `chunk`, topic 04's `slugify` (idempotent: `slugify(slugify(s)) === slugify(s)`), and a `parseDuration("1h30m") ↔ formatDuration(5400)` round trip. Use fast-check, find at least one real bug, and keep its shrunk counterexample as an example test.
19. **Snapshot discipline.** Snapshot-test a function that renders an invoice as text. Then change its output format slightly and practise reviewing the snapshot diff; write down when a snapshot test is the right tool and when an explicit assertion is better.
20. **Flake hunt.** Write a test file with five subtly flaky tests (time zone, `Date.now`, `Math.random`, shared array, a `setTimeout` race). Detect each with `--test-randomize`, repeated runs and `TZ=Pacific/Auckland`, then fix each by injection or mocking.
21. **Custom reporter.** Write a `node:test` reporter (an async generator over test events) that prints only failures with their file and line, plus a summary line, and use it with `--test-reporter=./my-reporter.mjs`.
22. **Request tracing.** Add `AsyncLocalStorage`-based request ids to topic 26's Express app: every log line during a request includes the id, including logs from async helpers and timers. Write a test that fires concurrent requests and checks no id is mixed up.
23. **Crash forensics.** Write a script that leaks sockets and then crashes; run it with `--report-on-fatalerror --report-uncaught-exception --report-directory=./reports`, open the report, and identify the leaked handles from the `libuv` section.
24. **Benchmark review.** Take three "X is faster than Y" claims from blog posts about JavaScript, benchmark each with mitata on Node 24 with realistic data, and write a one-paragraph verdict per claim that reports the variance.

---

## Further reading

- Node.js test runner: https://nodejs.org/api/test.html · coverage, snapshots, mocking sections
- Stryker Mutator (mutation testing for JavaScript): https://stryker-mutator.io/
- fast-check (property-based testing): https://fast-check.dev/
- Martin Fowler, "Eradicating Non-Determinism in Tests": https://martinfowler.com/articles/nonDeterminism.html
- Node.js diagnostic reports: https://nodejs.org/api/report.html · `AsyncLocalStorage`: https://nodejs.org/api/async_context.html
- mitata (benchmarking): https://github.com/evanwashere/mitata

## Further reading (foundations)

- Node.js test runner: https://nodejs.org/api/test.html
- Node.js assert: https://nodejs.org/api/assert.html
- Node.js debugging guide: https://nodejs.org/en/learn/getting-started/debugging
- Chrome DevTools, debug JavaScript: https://developer.chrome.com/docs/devtools/javascript
- ESLint getting started: https://eslint.org/docs/latest/use/getting-started
- Prettier: https://prettier.io/docs/en/
- TypeScript handbook: https://www.typescriptlang.org/docs/handbook/intro.html
- Kent C. Dodds, "Write tests. Not too many. Mostly integration.": https://kentcdodds.com/blog/write-tests
