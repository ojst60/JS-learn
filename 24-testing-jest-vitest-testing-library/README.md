# 24. Unit and Component Testing: Jest, Vitest, Testing Library

**What you will learn:** the most widely used test runner (Jest), its newer twin (Vitest), the `expect` matcher style, mock functions, module mocks, spies, fake timers, snapshots, configuration (jsdom, Babel transform, module mappers, coverage thresholds), and Testing Library's way of testing React components the way a user experiences them: queries by role and label, `userEvent`, async `findBy`/`waitFor`, `renderHook`, and render helpers for providers. Topic 19 taught testing with `node:test`; this topic maps every concept onto the tools professional teams actually use.

**Prerequisites:** topics 01–23.

**Files:**

| Path | Purpose |
|------|---------|
| `src/` | code under test: pure logic (`cart.js`, `format.js`, `debounce.js`), I/O (`api.js`, `logger.js`), React (`components/`, `hooks/`) |
| `jest/*.test.{js,jsx}` | 9 Jest suites, one concept each |
| `vitest/*.test.{js,jsx}` | the same ideas in Vitest |
| `jest.config.cjs`, `babel.config.cjs`, `jest/setup.js` | Jest configuration mirroring a real project |
| `vitest.config.mjs`, `vitest/setup.js` | Vitest configuration |
| `jest/exercises.test.js`, `vitest/exercises.test.js` | your exercise checklist as `test.todo` entries |
| `index.js` | runs both runners, with and without coverage, then the expert labs and the benchmark |
| `deep/run-labs.mjs` | expert lab driver: runs `deep/jest/` and `deep/vitest/` (labs that assert the behaviour they document), the broken-on-purpose `deep/fixtures/`, and a coverage-provider comparison, then prints what they observed |
| `deep/jest/`, `deep/vitest/`, `deep/jest.config.cjs`, `deep/vitest.config.mjs` | the labs: environment globals and realms, mocks, fake timers, Testing Library and jsdom, msw, custom matchers |
| `deep/fixtures/` | tests broken on purpose (un-awaited assertions, hoisting traps, open handles, order dependence, msw under Jest), each run in its own process |
| `deep/coverage/` | one branch-heavy file measured by Istanbul, Jest's V8 provider and Vitest's V8 provider |
| `deep/bench.mjs` | where test time goes: transform cache, workers, environments, pools, coverage |

**Setup, once:**

```
cd 24-testing-jest-vitest-testing-library
npm install
node index.js            # ~60 tests across both runners + coverage, then the expert labs and benchmark
SKIP_BENCH=1 node index.js   # the same without the one-minute benchmark
npx jest --watch         # the daily driver: re-runs tests related to changed files
npx vitest               # same, Vitest
```

**How this topic is organised:** §1–§14 are the foundations, with their own cheat sheet and exercises. §15–§25 are the expert layer: what a test process really contains, Testing Library and jsdom internals, mocking mechanics, time and async correctness, performance, coverage internals, flakiness, patterns at scale, and choosing and migrating runners. Versions measured: Jest 29.7, Vitest 4.1 (on Vite 8), Testing Library React 16.3, user-event 14.6, jsdom 26, msw 3.0 and 2.15, Node 24.

---

## 1. What changes from `node:test`

Nothing conceptual. Arrange/Act/Assert, one behaviour per test, deterministic, fast, test the interface: all of topic 19 applies. What changes:

| | `node:test` | Jest | Vitest |
|---|---|---|---|
| Assertions | `assert.equal(a, b)` | `expect(a).toBe(b)` | same as Jest |
| Globals | import `test` | `describe/it/expect/jest` are globals | import from `vitest` (or `globals: true`) |
| Mock functions | `mock.fn()` | `jest.fn()` | `vi.fn()` |
| Module mocks | `t.mock.module` (experimental) | `jest.mock(path)` | `vi.mock(path)` |
| Fake timers | `t.mock.timers` | `jest.useFakeTimers()` | `vi.useFakeTimers()` |
| DOM | none | `testEnvironment: "jsdom"` | `environment: "jsdom"` |
| JSX / TS | none | Babel or ts-jest/SWC transform | esbuild, built in |
| Module system | native | CommonJS via Babel (ESM experimental) | native ESM |
| Speed | fast | slower startup (transform + CJS) | fast |
| Watch mode | `--watch` | `--watch` (git-aware) | default command |
| Snapshots | `t.assert.snapshot` (new) | built in | built in |
| Coverage | `--experimental-test-coverage` | built in (Istanbul) | `@vitest/coverage-v8` |

Jest is the incumbent (2016, from Facebook). Vitest (2021) reuses Vite's transform pipeline, speaks ESM natively, and copies Jest's API deliberately so migration is mostly search-and-replace. New projects often pick Vitest; large existing apps run Jest. Learn Jest's API; Vitest's is the same with `vi` instead of `jest`.

---

## 2. Structure and matchers

```js
describe("cart", () => {                    // group
  beforeEach(() => { cart = createCart(); }); // fresh state per test; also beforeAll/afterEach/afterAll
  it("adds items", () => { … });            // `it` and `test` are the same
  it.each([[0, 70], [10, 63]])("%i%% → %d", (pct, total) => { … });   // table-driven
  it.skip("later", …); it.only("focus", …); it.todo("reminder");
});
```

### `expect` matchers you'll use daily

| Matcher | Checks |
|---------|--------|
| `toBe(x)` | `Object.is` equality: primitives, same reference |
| `toEqual(x)` | deep structural equality (ignores `undefined` props) |
| `toStrictEqual(x)` | deep equality including `undefined` props and class types |
| `toBeTruthy/Falsy`, `toBeNull`, `toBeUndefined`, `toBeDefined` | |
| `toHaveLength(n)`, `toContain(item)`, `toContainEqual(obj)` | arrays/strings |
| `toMatch(/re/ or "substring")` | strings |
| `toMatchObject({...})` | subset of properties, recursively |
| `toHaveProperty("a.b", value?)` | |
| `toBeGreaterThan`, `toBeCloseTo(n, digits)` | numbers (floating point!) |
| `toThrow(Error \| "msg" \| /re/)` | call a wrapper: `expect(() => fn()).toThrow()` |
| `resolves` / `rejects` | `await expect(promise).resolves.toBe(x)`, `.rejects.toThrow("msg")` |
| `toHaveBeenCalled()`, `toHaveBeenCalledTimes(n)`, `toHaveBeenCalledWith(...args)`, `toHaveBeenLastCalledWith`, `toHaveBeenNthCalledWith(n, …)`, `toHaveReturnedWith` | mock functions |
| `.not.` | negate anything |

**Asymmetric matchers** stand in for parts of a value: `expect.any(Number)`, `expect.anything()`, `expect.objectContaining({ id: 1 })`, `expect.arrayContaining([1])`, `expect.stringContaining("x")`, `expect.stringMatching(/re/)`, `expect.closeTo(1.5, 1)`. Use them inside `toEqual`/`toHaveBeenCalledWith` to ignore noise like timestamps and ids.

`toBe` vs `toEqual` is the classic confusion: two different objects with the same contents are `toEqual` but not `toBe`. For floating point, `toBeCloseTo`.

---

## 3. Async tests

Return the promise or use `async`/`await`; Jest waits. `await expect(p).resolves.toBe(x)`; `await expect(p).rejects.toThrow("msg")`. Forgetting the `await` on `expect(...).rejects` makes the test pass vacuously (it finishes before the assertion). The old `done` callback style exists in legacy code; don't write new tests with it.

---

## 4. Mocks: functions, modules, spies

### `jest.fn()`: a recording function

```js
const fn = jest.fn();                                // returns undefined
const fn2 = jest.fn(x => x * 2);                      // with an implementation
fn.mockReturnValue(1); fn.mockReturnValueOnce(2);     // queue of results
fn.mockResolvedValue(data); fn.mockRejectedValue(err);// for async
fn.mockImplementation((a) => …);
fn.mock.calls;        // [[args of call 1], [args of call 2]]
fn.mock.results;      // [{ type: "return", value }]
fn.mockClear();       // forget calls; mockReset() also removes implementations; mockRestore() for spies
```

Use mocks for **collaborators** you inject (callbacks, fetch, clocks, loggers), then assert how they were called. `clearMocks: true` in the config resets call records between tests so they don't leak.

### `jest.spyOn(object, "method")`

Wraps an existing method so you can observe or replace it, and `mockRestore()` puts it back. `restoreMocks: true` does that automatically after each test. Typical: `jest.spyOn(console, "error").mockImplementation(() => {})` to assert and silence, `jest.spyOn(Date, "now").mockReturnValue(0)`, `jest.spyOn(api, "getUsers")` to observe a real module's method without replacing the whole module.

### `jest.mock(path)`: replace a module

```js
jest.mock("../src/api.js");                        // automock: every export becomes jest.fn()
import { getUsers } from "../src/api.js";          // this IS the mock (jest.mock is hoisted above imports)
getUsers.mockResolvedValue([...]);

jest.mock("../src/api.js", () => ({                // factory: you define the module
  ...jest.requireActual("../src/api.js"),          // keep the real exports…
  getUsers: jest.fn(),                             // …and replace one
}));

jest.mock("node-fetch");                           // third-party modules too
```

Rules: `jest.mock` calls are **hoisted** to the top of the file by babel-jest, so they apply to imports; a factory can't reference out-of-scope variables unless their names start with `mock` (or they are `const`s with a pure initializer such as a literal, which babel-jest hoists along with the mock; §17.3 shows all four cases, including the "Cannot access 'mockX' before initialization" trap); `__mocks__/module.js` next to a module (or next to `node_modules` for packages) provides a manual mock used automatically or via `jest.mock("module")`. `jest.doMock`/`jest.isolateModules` for per-test module state; `jest.resetModules()` to clear the module registry.

Real suites use `jest.mock` heavily, often mocking `express`, request libraries, and internal modules, with `Symbol("test-x")` sentinels (topic 15 §1.6) to prove pass-through.

### Prefer injection, mock the edges

Module mocking is powerful and brittle: it couples tests to file paths and import shapes. When you control the code, inject dependencies (topic 19 §5.1) and the test needs no `jest.mock` at all (`api.test.js` shows both styles). Mock the **edges** of your system (network, time, randomness, storage), not your own functions.

### Network

`globalThis.fetch` is undefined in Jest's jsdom environment (Vitest's jsdom environment keeps Node's `fetch`; §15.2 has the full table), so define it per test (`api.test.js`), or mock the module that wraps it (`UserList.test.jsx`), or use **msw** (Mock Service Worker): intercepts real requests at the network layer with declarative handlers, works in Node and browsers, and keeps your components calling the real `fetch`. It's the recommended approach for anything beyond trivial; exercise 16.

---

## 5. Timers and dates

```js
beforeEach(() => jest.useFakeTimers());           // replaces setTimeout, setInterval, Date, performance.now…
afterEach(() => jest.useRealTimers());            // ALWAYS restore

jest.advanceTimersByTime(100);                     // fire timers due within 100ms
jest.runAllTimers(); jest.runOnlyPendingTimers();  // drain
jest.setSystemTime(new Date(2024, 10, 12, 9));     // Date.now() / new Date() return this
```

Fake timers make time-based code (debounce, polling, retries with backoff, "good morning") deterministic and instant (`debounce.test.js`, `format.test.js`). Two cautions: promise-based delays need `await` in between (`jest.advanceTimersByTimeAsync` in Jest 29.5+), and Testing Library's `userEvent` must be told about fake timers: `userEvent.setup({ advanceTimers: jest.advanceTimersByTime })`.

Injecting `now` as a parameter (`relativeDay(date, now)`) is simpler still and needs no faking.

---

## 6. Snapshots

`expect(value).toMatchSnapshot()` serializes the value; the first run saves it to `__snapshots__/<file>.snap`, later runs compare and fail on any difference. `toMatchInlineSnapshot()` stores it in the test file. Update with `jest -u` **after reading the diff**.

Good for: stable serializable output you'd otherwise assert line by line (a rendered summary string, a generated config, a serialized error). Bad for: large component trees (everyone presses `-u` without reading, and the test proves nothing), anything with dates/ids (use property matchers: `toMatchSnapshot({ createdAt: expect.any(String) })`). Large codebases accumulate many snapshot files; many are the brittle kind. Prefer explicit assertions on behaviour; use snapshots for text and data formats.

In `--ci` mode (what CI should run), missing snapshots fail instead of being written.

---

## 7. Testing Library

### The guiding principle

> The more your tests resemble the way your software is used, the more confidence they can give you.

So: render the component, find things the way a user or screen reader would (by role, label, text), interact the way a user would (click, type), and assert on what the user sees. Don't reach into component state, instance methods, or CSS classes. This makes tests survive refactors and double as accessibility checks.

### `render` and `screen`

```jsx
import { render, screen } from "@testing-library/react";
render(<Counter initial={3} />);                 // mounts into a container attached to document.body (auto-cleaned up)
screen.getByText("Count: 3");                    // `screen` queries the whole document
const { container, rerender, unmount } = render(<X />);   // rarely needed
```

### Queries: by priority

| Query | Finds | Use when |
|-------|-------|----------|
| `getByRole("button", { name: /save/i })` | by ARIA role and accessible name | **always first**; works for buttons, links, headings, textboxes, checkboxes, lists… |
| `getByLabelText(/email/i)` | form fields by their label | inputs |
| `getByPlaceholderText` | | when there's no label (there should be) |
| `getByText(/welcome/i)` | visible text | non-interactive content |
| `getByDisplayValue` | current input value | |
| `getByAltText`, `getByTitle` | images, titles | |
| `getByTestId("x")` | `data-testid` | last resort; invisible to users |

Three variants of each:

- `getBy*`: returns the element or **throws** (with a helpful DOM dump). One match only; `getAllBy*` for several.
- `queryBy*`: returns `null` if missing. Use **only** to assert absence: `expect(queryByRole("alert")).not.toBeInTheDocument()`.
- `findBy*`: returns a **promise** that retries until found (default 1 s). For anything that appears after async work.

`within(element).getByRole(...)` scopes a query. `screen.debug()` prints the current DOM; `screen.logTestingPlaygroundURL()` suggests queries.

### Interaction: `userEvent`

```jsx
const user = userEvent.setup();                   // once per test, before render
await user.click(button);
await user.type(input, "hello");                  // fires keydown/keypress/input/keyup per character, like a person
await user.clear(input);
await user.selectOptions(select, "b");
await user.keyboard("{Enter}");
await user.tab(); await user.hover(el);
```

Every `user.*` call is async; always `await`. `fireEvent.click(el)` (from `@testing-library/react`) dispatches a single raw event; use it only when `userEvent` can't express something. Older suites lean on `fireEvent`; prefer `userEvent` in new tests.

### Async: `findBy`, `waitFor`, `waitForElementToBeRemoved`

```jsx
expect(await screen.findByRole("list")).toBeInTheDocument();                 // appears later
await waitFor(() => expect(mockFn).toHaveBeenCalledTimes(1));               // retry an assertion
await waitForElementToBeRemoved(() => screen.queryByRole("status"));        // loading spinner gone
```

If you see **"not wrapped in act(...)"** warnings, a state update happened after your test stopped waiting: await the thing that caused it (`findBy`, `waitFor`), or the test ended before an effect settled.

### jest-dom matchers

`toBeInTheDocument`, `toBeVisible`, `toBeDisabled/Enabled`, `toHaveTextContent`, `toHaveValue`, `toBeChecked`, `toHaveAttribute`, `toHaveClass`, `toHaveFocus`, `toHaveAccessibleName`, `toBeRequired`, `toBeInvalid`. Registered in `jest/setup.js` (and `@testing-library/jest-dom/vitest` for Vitest).

### Hooks: `renderHook`

```jsx
const { result, rerender } = renderHook(({ step }) => useCounter(0, step), { initialProps: { step: 1 } });
act(() => result.current.increment());
expect(result.current.count).toBe(1);
rerender({ step: 5 });
```

Wrap state updates in `act`. Test hooks through components when possible; `renderHook` is for reusable hooks with real logic.

### What to test in a component

Behaviour visible to the user: given props/state, the right things render; interactions cause the right changes and callbacks; loading/error/empty states; accessibility (names, roles, disabled). Not: internal state values, that `useEffect` was called, CSS, child component props (that's testing React, not your code).

---

## 8. Providers and render helpers

Components that need context (router, Redux store, theme, i18n) get a custom render:

```jsx
// jest/test-utils.jsx
export function renderWithProviders(ui, { route = "/", store = makeStore(), ...options } = {}) {
  const Wrapper = ({ children }) => (
    <Provider store={store}><MemoryRouter initialEntries={[route]}>{children}</MemoryRouter></Provider>
  );
  return { store, ...render(ui, { wrapper: Wrapper, ...options }) };
}
```

Use a **real** store with injected fakes (topic 23 §10), a `MemoryRouter` with `initialEntries` (`Nav.test.jsx`), real providers with test values. Don't mock `useSelector`/`useNavigate`: you'd be testing your mocks.

---

## 9. Vitest specifics

```js
import { describe, it, expect, vi, beforeEach } from "vitest";   // or `globals: true` in config
vi.fn(); vi.spyOn(); vi.mock("./x.js", () => ({ … })); vi.useFakeTimers(); vi.setSystemTime(); vi.advanceTimersByTime();
expect(fn).toHaveBeenCalledOnce();      // small extras
```

- Config in `vitest.config.*` (or `vite.config.*`), `test.environment: "jsdom" | "happy-dom" | "node"`, `setupFiles`, `include`, `coverage.provider: "v8"`.
- `vi.mock` factories are hoisted like Jest's; variables used inside must be created with `vi.hoisted(() => …)`.
- Native ESM: `import.meta`, top-level await, no Babel. JSX is compiled by Vite's transformer: in Vitest 4 (Vite 8) that is oxc, configured with `oxc: { jsx: { runtime: "automatic" } }`; the older `esbuild: { jsx: "automatic" }` option is ignored there with a warning ("Both esbuild and oxc options were set").
- **Testing Library cleanup needs a global `afterEach`.** RTL unmounts after each test only if `afterEach` is a global when it is imported. With `globals: false` add `afterEach(cleanup)` to the setup file (`vitest/setup.js` does), or every render stays in the document and later queries find duplicates (§16.5).
- **In-source testing**: `if (import.meta.vitest) { const { it, expect } = import.meta.vitest; … }` inside a source file.
- Workspaces/projects for monorepos (a shared `@repo/vitest-config` package is exactly that).
- Migration from Jest: replace `jest.` with `vi.`, add imports (or `globals: true`), move config, swap `jest-environment-jsdom` for `environment: "jsdom"`, `@testing-library/jest-dom/vitest`.

---

## 10. Configuration and coverage

`jest.config.cjs` here mirrors a real app's config:

| Field | Purpose |
|-------|---------|
| `testEnvironment` | `jsdom` for components, `node` for servers (set per file with a `@jest-environment` docblock) |
| `transform` (default `babel-jest`) | how files are compiled; `babel.config.cjs` supplies presets; alternatives `ts-jest`, `@swc/jest` |
| `moduleNameMapper` | regex → path: CSS modules to a proxy, SVGs to a stub, `@alias/*` paths |
| `setupFilesAfterEnv` | per-file setup: jest-dom, globals, polyfills, custom matchers |
| `testMatch` / `roots` / `testPathIgnorePatterns` | what counts as a test |
| `collectCoverageFrom` + `coverageThreshold` | coverage scope and the bar; CI fails below it |
| `clearMocks` / `restoreMocks` | hygiene between tests |
| `globals` | injected globals (for example `APP: { myAccount: {} }`) |
| `projects` | several configs in one run (client jsdom + server node) |

Coverage: `jest --coverage` instruments the code and reports statements/branches/functions/lines per file. Some teams enforce **100%** globally. Coverage proves code was *executed*, not that it was *asserted*; a high bar forces you to think about every branch, but 100% with weak assertions is theatre. Read the uncovered lines (`coverage/lcov-report/index.html`) and ask what behaviour is untested, then write that test.

Useful flags: `--watch` (changed files), `-t "name pattern"`, `jest path/to/file`, `--findRelatedTests src/x.js`, `--ci`, `--silent`, `--detectOpenHandles` (why won't Jest exit), `--runInBand` (serial, for debugging), `--updateSnapshot`.

---

## 11. Flaky tests and discipline

A test that sometimes fails is worse than no test: people stop trusting the suite. Causes and cures: real timers (fake them), real network (mock at the edge), shared mutable state between tests (`beforeEach` fresh objects, `clearMocks`), order dependence (`--randomize` in Jest 29.7+ to expose it), unawaited async (`await` every `findBy`/`user.*`/`waitFor`), time zones and locales (set `TZ=UTC` in `package.json` scripts), leftover fake timers (`afterEach(useRealTimers)`).

Keep tests **fast**: a component test should take milliseconds; thousands should run in a minute. Slow suites get skipped.

---

## 12. Common mistakes

- `toBe` on objects (use `toEqual`); `toEqual` with floats (use `toBeCloseTo`).
- Missing `await` on `user.click`, `findBy*`, `waitFor`, `expect(...).rejects`.
- `getBy*` to assert absence (it throws); use `queryBy*`.
- Querying by test id or CSS class when a role or label exists.
- `fireEvent.change` to simulate typing (use `user.type`).
- Testing implementation details: state values, method calls, child props.
- `jest.mock` with a factory referencing a non-`mock`-prefixed outer variable (ReferenceError from hoisting).
- Forgetting `jest.useRealTimers()`; `userEvent` with fake timers without `advanceTimers`.
- Giant snapshots updated blindly.
- Sharing one `render` across tests or mutating fixtures.
- Not asserting on the error path.
- Mocking `useSelector`/`useRouter`/`fetch` wrappers instead of providing real providers and fake edges.
- Reading "100% coverage" as "fully tested".
- Expecting a plain space in `Intl` output: `Intl.NumberFormat` separates the number and the currency sign with a non-breaking space (U+00A0), so `"1.234,56 €"` fails against a visually identical string. Assert `" "` or normalize.
- Testing your own form validation while the form still has native constraints (`type="email"`, `required`): the browser, and jsdom, block the `submit` event before your handler runs. Add `noValidate` when JavaScript owns validation, or test the native validity state instead.

---

## 13. Cheat sheet

```
Structure:  describe · it/test · it.each([...])("%s", fn) · beforeEach/afterEach · .skip .only .todo
Matchers:   toBe toEqual toStrictEqual toBeCloseTo toHaveLength toContain toMatch toMatchObject toThrow
            resolves/rejects · toHaveBeenCalled(Times/With/LastCalledWith) · .not · expect.any/objectContaining/anything
Mocks:      jest.fn(impl) .mockReturnValue(Once) .mockResolvedValue .mockRejectedValue .mockImplementation .mock.calls
            jest.spyOn(obj, "m").mockImplementation(() => {}) · jest.mock("path") | ("path", factory) · jest.requireActual
Timers:     jest.useFakeTimers() .setSystemTime(d) jest.advanceTimersByTime(ms) runAllTimers() · afterEach useRealTimers
Snapshots:  toMatchSnapshot() toMatchInlineSnapshot() · jest -u after reading the diff · --ci fails on missing
RTL:        render(<C/>) · screen.getBy/queryBy/findBy · Role > LabelText > Text > TestId · within(el) · screen.debug()
            const user = userEvent.setup(); await user.click/type/clear/keyboard/tab
            await findBy* · await waitFor(() => expect(...)) · waitForElementToBeRemoved
            jest-dom: toBeInTheDocument toBeDisabled toHaveTextContent toHaveValue toBeChecked toHaveFocus
            renderHook(() => useX(), { initialProps }) · act(() => ...) · rerender(props)
Providers:  custom render with wrapper: MemoryRouter initialEntries, real store, real contexts
Vitest:     import { vi, describe, it, expect } from "vitest" · vi.* ≡ jest.* · vitest.config.mjs · environment jsdom
Config:     testEnvironment jsdom · babel-jest + presets · moduleNameMapper · setupFilesAfterEnv · coverageThreshold
Run:        jest --watch · jest -t "name" · jest file · jest --coverage · jest --ci · vitest · vitest run --coverage
```

---

## 14. Exercises

They're listed as `test.todo` entries in `jest/exercises.test.js` and `vitest/exercises.test.js`; replace each with real tests and keep `node index.js` green (coverage thresholds included).

### Beginner

1. **slugify.** Six cases including accents, punctuation, repeated spaces. One of them exposes a bug in the regex (only one of leading/trailing dashes is stripped). Fix it.
2. **truncate.** Boundaries: exact length, `max` 0, empty string, an emoji split.
3. **cart.total table.** Five carts via `it.each`.
4. **relativeDay.** Cross-month and cross-year dates with an injected `now`.
5. **Leading-edge debounce.** Write it in `src/debounce.js`, test with fake timers.
6. **logger fallback.** Unknown levels go to `console.log`; spy, assert, prove restoration.

### Intermediate

7. **getUser paths.** 200 with injected fetch, 500 throws, URL assertion.
8. **Counter step input.** Rejects 0 and negatives.
9. **Abort on unmount.** Spy on `AbortController.prototype.abort`, unmount `UserList`, assert.
10. **SignupForm recovery.** The alert disappears after a valid submit following an invalid one.
11. **useCounter reset.** Uses the current `initial` after `rerender`.
12. **Nav params.** Any id renders `Product <id>`.
13. **Snapshot workflow.** Add a 3-item summary snapshot, change a price, read the failure diff, then update deliberately.

### Advanced

14. **SearchBox.** Debounced input calling `onSearch`; test with `userEvent.setup({ advanceTimers: jest.advanceTimersByTime })`.
15. **Custom render.** `renderWithProviders(ui, { route })` with MemoryRouter and a context provider; migrate `Nav.test.jsx`.
16. **msw.** Write handlers for `/api/users` and rewrite `UserList.test.jsx` without `jest.mock`; cover 200, 500, and network error. msw 3 and the alias `msw2` (msw 2.15) are already installed: in Vitest use msw 3 (`deep/vitest/msw.test.js` is the pattern); in Jest 29 read §17.6 first, because neither version works under the default jsdom environment.
17. **Partial module mock.** Factory with `jest.requireActual` mocking only `getUsers`.
18. **Coverage to 100.** Find an uncovered branch, cover it, raise that file's threshold.
19. **Flaky hunt.** Write a test that passes 9 of 10 runs, prove it with a loop, fix it.
20. **Port to Vitest.** `cart.test.js`; list every change; compare run times.
21. **In-source test** in `slugify.js` with `import.meta.vitest`.
22. **Compare coverage** reports from both runners for the same source.

---

# Expert layer

Everything quoted below is printed by `node deep/run-labs.mjs` (runner step 5) or `node deep/bench.mjs` (step 6). The labs are tests that **assert** the behaviour they describe, so if a future version changes it, the lab fails instead of the README silently going stale.

## 15. What a test process really is

### 15.1 Jest's machinery

A Jest run builds a map of the project's files (`jest-haste-map`), decides which test files to run, and hands them to **worker processes** (or runs them in-band). Each test file gets:

- its own **environment** (`jest-environment-jsdom` or `-node`), a fresh global object in a Node `vm` context;
- its own **module registry**: every `require`/`import` inside the file is resolved and evaluated by Jest's runtime, not by Node's, so module state never leaks between files, and `jest.mock` can swap any module;
- **transformed source**: babel-jest compiles each file (ESM to CommonJS, JSX, TypeScript) and caches the result on disk keyed by file content and config.

Vitest does the same jobs differently: Vite's module runner transforms files on demand with its Rust transformer (oxc in Vitest 4), test files run in a pool of child processes (`forks`, the default) or worker threads, and each file gets a fresh module graph (`isolate: true`). Both runners therefore share one rule: **anything module-level is per file, not per test** (§17.1).

### 15.2 Which globals a test sees, and the realm problem

The same probe run in four environments:

| | Jest jsdom | Jest node | Vitest jsdom | Vitest node |
|---|---|---|---|---|
| `fetch`, `Request`, `Response` | **-** | yes | yes | yes |
| `TextEncoder`, `TextDecoder` | **-** | yes | yes | yes |
| `structuredClone`, `ReadableStream`, `BroadcastChannel`, `MessageChannel` | **-** | yes | yes | yes |
| `setImmediate`, `crypto.randomUUID`, `AbortSignal.timeout` | **-** | yes | yes | yes |
| `Headers`, `FormData`, `AbortController`, `Blob`, `crypto`, `Buffer` | yes | yes | yes | yes |
| `IntersectionObserver`, `ResizeObserver`, `matchMedia` | - | - | - | - |
| `Buffer.from("x") instanceof Uint8Array` | **false** | true | **false** | true |
| an `fs` error `instanceof Error` | **false** | **false** | true | true |
| `Object.prototype.toString.call(fsError) === "[object Error]"` | true | true | true | true |

Two things explain the table:

- **Jest's jsdom environment exposes jsdom's window as the global and adds only a few Node globals**, so modern web APIs that Node has and jsdom lacks are missing. Libraries that expect them (msw, undici-based clients, anything using `TextEncoder`) fail there (§17.6). Vitest's jsdom environment copies jsdom's window properties onto Node's own global, so Node's APIs stay.
- **Realms.** Jest evaluates tests in a separate `vm` context with its own `Error`, `Array`, `Uint8Array`. Objects created by Node core outside that context (an `fs` error, a `Buffer`) have the *outer* realm's prototypes, so `instanceof` against the test's globals is false, and `expect(err).toBeInstanceOf(Error)` **fails** for an `ENOENT` error while `toMatchObject({ code: "ENOENT" })` passes. Brand checks (`Object.prototype.toString`, `util.types.isDate`) work across realms. Vitest's jsdom environment has one realm surprise of its own: a Node `Buffer` fails `instanceof Uint8Array` there too.

### 15.3 One module registry per file

```
isolateModules: registry A counted 3, registry B 2, the file's own registry 2
```

`jest.isolateModules(fn)` (Vitest: `vi.resetModules()` plus dynamic `import()`) gives code inside `fn` a fresh registry, so a module with internal state (a cache, a singleton client, a feature-flag snapshot) is evaluated again. That is how you test module initialisation logic, and also why two tests in one file that both import a stateful module share its state.

---

## 16. Testing Library in depth

### 16.1 What a "click" is

```
fireEvent.click: click
user.click:      pointerover pointerenter mouseover mouseenter pointermove mousemove pointerdown mousedown focus focusin pointerup mouseup click
focus moved to the button: fireEvent no, user.click yes
user.type(input, "ab") after focusing it: pointerdown mousedown pointerup mouseup click keydown keypress beforeinput input keyup keydown keypress beforeinput input keyup
fireEvent.change(input, { target: { value } }): change, value abc
```

`fireEvent` dispatches exactly one event. `userEvent` reproduces the whole sequence a browser produces, including focus changes, so handlers on `pointerdown`, `focus` or `keydown` (menus, comboboxes, keyboard shortcuts, analytics on focus) only run with `userEvent`. Note that `user.type` **clicks the element first** (pass `{ skipClick: true }` to avoid it), and `fireEvent.change` produces no keyboard events at all: a component that formats on `keydown` or validates on `input` is untested by it.

### 16.2 What a user could not do

```
user.click on a disabled button: handler calls 0
user.click on pointer-events: none → Unable to perform pointer interaction as the element has `pointer-events: none`:
fireEvent.click on the same element: handler calls 1 (fireEvent checks nothing)
```

`userEvent` refuses interactions a person could not perform, which catches real bugs such as an overlay covering a button, or a button disabled when it shouldn't be. `fireEvent` happily clicks anything, so a test can pass while users are stuck.

### 16.3 Query cost

One query against a 300-row table (each row has a button):

| Query | ms per query |
|-------|-------------|
| `getByText("item 150")` | 5.9 |
| `document.querySelector(...)` | 1.3 |
| `getByRole("button", { name: "Edit item 150" })` | **150.8** |
| same with `hidden: true` | 139.7 |

`getByRole` computes the ARIA role and the accessible name of every candidate element, following the accessible-name algorithm (labels, `aria-labelledby`, text content) and checking visibility through `getComputedStyle`. It is still the right default because it tests what assistive technology sees. On large DOMs, scope it: find the row by text, then `within(row).getByRole("button", { name: /edit/i })`. A suite of thousands of component tests that each query a big list by role is often the slowest part of a Jest run.

### 16.4 Waiting, and the act() warning

```
findByText with timeout 50 ms, element appears at 150 ms → Unable to find an element with the text: ready. This could be because the text is broken up by multiple elements…
findByText with the default 1000 ms timeout: found
state update outside act → console.error: Warning: An update to %s inside a test was not wrapped in act(...).
IS_REACT_ACT_ENVIRONMENT set by RTL: true
same update awaited inside act/findBy → console.error calls: 0
```

`findBy*` and `waitFor` poll (every 50 ms by default, and on DOM mutations) until the timeout (1000 ms). Testing Library sets `IS_REACT_ACT_ENVIRONMENT` and wraps `render`, `fireEvent`, `userEvent` and its waits in `act()`, so React flushes updates and effects before your assertions. The warning appears when a state update happens while nothing is waiting in `act`, here a promise resolving during a plain `setTimeout` wait. The fix is to wait for the visible result (`findBy`, `waitFor`), not to wrap random code in `act`. "The test passes but logs act warnings" means some assertion ran before the UI settled.

### 16.5 Cleanup depends on a global `afterEach`

The fixture renders `<h1>Cart</h1>` in two tests of one Vitest file with `globals: false` and no setup file:

```
× second test renders the same component
TestingLibraryElementError: Found multiple elements with the role "heading"
```

Testing Library registers its automatic `cleanup` only if `afterEach` is a global when it is imported. With Jest (globals) or Vitest `globals: true` it is; with `globals: false` it isn't, every render stays in `document.body`, and tests become order-dependent. This topic's own `vitest/setup.js` had exactly this bug until the expert pass; it now calls `afterEach(cleanup)`.

### 16.6 What jsdom does not do

```
innerText = undefined · getBoundingClientRect().width = 0 · offsetWidth = 0 · scrollIntoView = undefined
window.matchMedia = undefined · IntersectionObserver = undefined · canvas.getContext('2d') = null
stylesheet display:none → toBeVisible = not visible (jsdom applies <style> rules)
canvas getContext printed: Not implemented: HTMLCanvasElement.prototype.getContext (without installing the canvas npm package)
```

jsdom implements the DOM and enough CSS to compute `display` and `visibility` from style sheets, but **no layout**: every size and position is 0, `innerText` doesn't exist (use `textContent`), and observer and media-query APIs are absent. Components that measure, virtualise lists, lazy-load on intersection or read `matchMedia` need test doubles (a `matchMedia` stub in the setup file, a fake `IntersectionObserver` you can trigger) or a real browser (topic 25's Playwright, or Vitest's browser mode).

---

## 17. Mocking mechanics

### 17.1 `clearMocks` and `restoreMocks` do not clear queued once-values

```
Jest:   clearMocks + restoreMocks: test 2 got "B" from a mockReturnValueOnce queued in test 1; mock.calls.length now 1
Vitest: clearMocks + restoreMocks: test 2 got "B" from a mockReturnValueOnce queued in test 1
```

A module-level `jest.fn()` that test 1 primed with two `mockReturnValueOnce` values and consumed once still returned the second value in test 2, in both runners, even with this topic's `clearMocks: true` and `restoreMocks: true`. `mockClear` forgets **calls**; `mockReset` also removes implementations and once-queues; `mockRestore` additionally puts a spied original back (and `restoreMocks` concerns spies). Fixes: create mocks inside `beforeEach` or the test, call `mockReset()` in `beforeEach`, or enable `resetMocks: true` (Jest) / `mockReset: true` (Vitest).

### 17.2 Spies and partial mocks don't reach calls inside a module

```
spyOn(pricing, "basePrice") → pricing.basePrice("book") = 100, pricing.priceWithTax("book") = 12 (still uses the real basePrice)
partial mock with requireActual: basePrice("book") = 100, priceWithTax("book") = 12
vi.spyOn(namespace, "basePrice") → allowed: basePrice("book") = 100, priceWithTax("book") = 12
```

`priceWithTax` calls `basePrice` through its **local binding**, not through the module's export object, so replacing the export changes what *importers* see and nothing inside the module. This holds for `jest.spyOn`, for `jest.mock` with `requireActual`, and for Vitest (which, through its module runner, allows `vi.spyOn` on an ES module namespace). If a test needs to replace an internal collaborator, that is a design signal: inject it as a parameter, or move it to its own module.

### 17.3 Hoisting rules, precisely

| Factory references | Result |
|--------------------|--------|
| `const fakePrice = makePrice()` (a `const`, impure initializer) | transform error: `The module factory of jest.mock() is not allowed to reference any out-of-scope variables. Invalid variable access: fakePrice` |
| `const fakePrice = 100` (pure initializer) | **allowed**: babel-plugin-jest-hoist hoists the declaration together with `jest.mock` |
| `const mockBase = jest.fn()`, used directly in the factory | `ReferenceError: Cannot access 'mockBase' before initialization`: the name is allowed, but the factory runs when the (hoisted) import is required, before the `const` line |
| same, read lazily: `basePrice: (...a) => mockBase(...a)` | works: `mockBase` is read at call time |

The `mock` prefix only silences the check; it does not hoist the variable. Vitest has the same temporal dead zone problem and solves it with `const mockBase = vi.hoisted(() => vi.fn())`.

### 17.4 Assertions across realms

`expect(fsError).toBeInstanceOf(Error)` fails in Jest (§15.2). Assert on the data instead (`toMatchObject({ code: "ENOENT" })`, `expect(fn).toThrow(/ENOENT/)`), which is also a better test: callers depend on the code and message, not on the prototype chain.

### 17.5 What modern fake timers replace

| | Jest 29 `useFakeTimers()` | Vitest 4 `vi.useFakeTimers()` |
|---|---|---|
| `setTimeout`, `setInterval`, `setImmediate`, `Date`, `performance.now` | faked | faked |
| `process.nextTick`, `queueMicrotask` | **faked**: after a real event-loop turn only `promise.then` had run; `jest.runAllTicks()` ran them | **real**: both ran after a real turn |
| promises | never faked | never faked |

So the same test can behave differently in the two runners when code uses `nextTick` (streams, some event emitters, older libraries). `jest.useFakeTimers({ doNotFake: ["nextTick", "queueMicrotask"] })` makes Jest behave like Vitest's default.

### 17.6 msw: what works where

In Vitest (msw 3), `deep/vitest/msw.test.js` passes with the code under test calling the real `fetch`:

```
200: [{"id":1,"name":"Ana"}]; the handler saw: GET /api/users accept=*/*
server.use(500) for one test: fetchUsers rejected with HTTP 500
after resetHandlers: [{"id":1,"name":"Ana"}]
HttpResponse.error(): TypeError: fetch failed
msw printed: [MSW] Warning: intercepted a request without a matching request handler:
onUnhandledRequest: "error" → fetch rejected: TypeError: fetch failed (cause: closed)
```

The structure to copy: one `setupServer` with the happy-path handlers, `listen({ onUnhandledRequest: "error" })` in `beforeAll` so an unmocked request fails loudly, `server.use(...)` for per-test overrides, `resetHandlers()` in `afterEach`, `close()` in `afterAll`.

Under **Jest 29**, the fixtures show five outcomes (`msw2` is an npm alias for msw 2.15):

| Setup | Result | Why |
|-------|--------|-----|
| msw 2, `jest-environment-jsdom` | `Cannot find module 'msw2/node'` | jsdom resolves packages with the `browser` export condition, and msw maps `./node` to `null` for browsers |
| msw 2, `jest-fixed-jsdom` | `SyntaxError: Cannot use import statement outside a module` in `rettime/build/index.mjs` | `jest-fixed-jsdom` restores Node resolution and globals, but msw 2.14+ depends on ESM-only packages and Jest's module loader cannot `require` ESM |
| msw 2, `jest-fixed-jsdom`, transform `rettime`, `until-async`, `@open-draft/deferred-promise` | **passes** | needs `transform: { "\\.[mc]?[jt]sx?$": "babel-jest" }` (the default pattern skips `.mjs`) and `transformIgnorePatterns: ["/node_modules/(?!(rettime\|until-async\|@open-draft/deferred-promise)/)"]` |
| msw 3, `jest-fixed-jsdom`, ESM packages transformed | `SyntaxError: Cannot use 'import.meta' outside a module` in `@mswjs/interceptors` | msw 3 is ESM-only and its interceptors use `import.meta`, which a CommonJS transform cannot express |
| msw 3, Jest native ESM mode (`node --experimental-vm-modules`, `transform: {}`, `.mjs` test, globals from `@jest/globals`) | **passes** | no CommonJS anywhere; note that in this mode a `.js` file in a package without `"type": "module"` is loaded as CommonJS |

The list of packages to transform was found by running the test repeatedly and adding each failing package, not guessed: re-check it whenever msw updates. For their Jest 29 repos the pragmatic choices are msw 2 with `jest-fixed-jsdom` and that transform list, or moving the suite to Vitest.

---

## 18. Time and async correctness

### 18.1 Fake timers and promises

```
retry with backoff: attempts after advanceTimersByTime(10s) = 1; after advanceTimersByTimeAsync(10s) = 3, result ok
jest.getTimerCount() before cleanup = 2; jest.runAllTimers() with an interval → Aborting after running 100000 timers, assuming an infinite loop!
```

`advanceTimersByTime` runs due timers **synchronously**. Code that awaits between timers (retry with backoff, polling, a debounced async search) has scheduled only its first step when you advance, so time passes and nothing happens. `advanceTimersByTimeAsync` (Jest 29.5+, Vitest) yields to the microtask queue between timers. `runAllTimers` with a live `setInterval` never finishes; use `runOnlyPendingTimers` or advance by a duration. Assert `getTimerCount()` is 0 at the end of tests for code that must clean up.

### 18.2 `waitFor` with Vitest's fake timers

```
jest global defined: false; waitFor(loaded) → still pending after 1500 ms of real time
shouldAdvanceTime: waitFor(loaded) → resolved
advanceTimersByTimeAsync(500) then getByText: loaded
```

Testing Library advances fake timers inside `waitFor` only when it detects **Jest's** fake timers (it checks for a global `jest`). With `vi.useFakeTimers()` its polling interval and timeout are themselves fake, so `waitFor` never resolves and the test hangs until Vitest's own timeout. Use `vi.useFakeTimers({ shouldAdvanceTime: true })` (fake clock that also follows real time) or advance explicitly with `vi.advanceTimersByTimeAsync`, then assert synchronously.

### 18.3 Un-awaited assertions blame the wrong test

| Fixture | Outcome |
|---------|---------|
| Jest, `expect(slowPromise).resolves.toBe(...)` without `await` | `✓ forgot to await an async assertion` and then `✕ the next, innocent test` with the first test's `Received: "wrong"` |
| Jest, same with `expect.assertions(1)` | `✕ … Expected one assertion to be called but received zero assertion calls.`: the guard catches it in the right test |
| Jest, awaited | fails in the right test |
| Vitest 4, without `await` | prints `Promise returned by expect(actual).resolves.toBe(expected) was not awaited. Vitest currently auto-awaits hanging assertions at the end of the test, but this will cause the test to fail in the next Vitest major.` and fails the right test |

In Jest the failure lands on whichever test is running when the promise settles, so a red test may be innocent. Lint for it (`@typescript-eslint/no-floating-promises`, `jest/valid-expect` with `alwaysAwait`) rather than relying on `expect.assertions` everywhere.

### 18.4 Open handles

```
forgotten setInterval, no flags: Jest did not exit one second after the test run has completed.
  This usually means that there are asynchronous operations that weren't stopped in your tests. Consider running Jest with `--detectOpenHandles` to troubleshoot this issue.
--detectOpenHandles: Jest has detected the following 1 open handle potentially keeping Jest from exiting:
  ●  Timeout   > 2 |   setInterval(() => {}, 1000);
```

Both runs hung until the lab killed them after 5 s. `--detectOpenHandles` points at the line; fix the code (stop pollers, close servers, `unref()` timers that must not hold the process) instead of reaching for `--forceExit`, which hides leaks that also exist in production.

---

## 19. Where test time goes

`deep/bench.mjs`, wall time of whole processes:

| Run | Seconds |
|-----|---------|
| Jest, 9 suites, cold transform cache | 6.46 |
| Jest, same, warm cache | 3.13 |
| Jest, warm, `--runInBand` | 3.93 |
| Jest, `cart.test.js` in jsdom | 1.62 |
| Jest, `cart.test.js` with `--env=node` | 1.30 |
| Vitest, 4 files, default pool (forks) | 1.34 |
| Vitest, `--pool=threads` | 1.36 |
| Vitest, `--no-isolate` | 1.30 |
| Vitest, with V8 coverage | 1.57 |

- **The transform cache halves Jest's time.** CI jobs that start with an empty cache pay Babel for every file on every run: persist Jest's `cacheDirectory` between CI runs (topic 29), keyed on the lockfile and Babel config.
- **Environments cost.** A pure-logic file paid about 0.3 s just for jsdom. Put `/** @jest-environment node */` on server and logic tests, or split `projects` into a node project and a jsdom project.
- **Workers help even at nine files** here; `--runInBand` is for debugging and very small machines.
- The two runners ran different numbers of files, so compare each runner with itself, not with each other. Vitest's pools and isolation settings barely matter at this size; `--no-isolate` saves time on big suites but lets module state leak between files, so only use it for suites proven independent.

---

## 20. Coverage internals

The same three assertions over one branch-heavy file (default parameters, `??`, `&&`, nested ternaries, `try`/`catch`):

| Provider | Statements | Branches | Functions | Lines |
|----------|-----------|----------|-----------|-------|
| Jest, babel (Istanbul instrumentation) | 7/8 | **9/15 (60%)** | 2/2 | 6/7 |
| Jest, v8 | 13/15 | **4/10 (40%)** | 2/2 | 13/15 |
| Vitest 4, v8 | 7/8 | **10/15 (66.66%)** | 2/2 | 6/7 |

- **Istanbul** (Jest's default) rewrites your code through Babel, inserting counters for every statement, function and branch arm, including implicit ones (a default parameter, the missing `else`).
- **V8 coverage** asks the engine which byte ranges ran, with no instrumentation, so it is faster and sees the code that really executed. The ranges must then be mapped back to statements and branches: Jest 29 uses `v8-to-istanbul`, which works line by line (hence different denominators, and a blank-line-ish `13/15` statements); Vitest 4's provider uses `ast-v8-to-istanbul`, which maps ranges onto the syntax tree and lands close to Istanbul's counting.
- **Numbers are only comparable within one provider.** Switching provider (or runner) can move a file across a 100% threshold without any code change. Most 100% thresholds in the wild are Istanbul thresholds.
- Coverage says what **ran**, not what was **checked**. Topic 19 §19 showed a mutation tester finding unchecked code in a 100%-covered file; Stryker does the same for Jest and Vitest suites.

---

## 21. Flakiness engineering

```
order-dependent tests: written order pass; --randomize --seed=N → 1:pass 2:pass 3:FAIL 4:pass 5:FAIL 6:FAIL 7:pass 8:pass
```

Three tests share one module-level array. In the written order everything passes; shuffled, three of eight seeds fail. `jest --randomize` (and Vitest's `sequence.shuffle`) turns hidden order dependence into reproducible failures, and the printed seed reproduces the order. A practical routine:

1. Run the suite with random order in a nightly CI job and record seeds of failures.
2. Re-run a suspected test many times in isolation (a shell loop, or Vitest's per-test `repeats` option) and with `--runInBand` versus workers.
3. Classify by cause, each of which this topic reproduced: shared module state (§15.3, §21), leaked mocks (§17.1), leftover DOM (§16.5), real time (§18), un-awaited assertions (§18.3), environment differences (§15.2).
4. Treat retries (`jest.retryTimes`, Vitest `retry`) as a temporary quarantine with a ticket, never as the fix: a retried test hides the race in the product too.

---

## 22. Patterns at scale

### 22.1 Test data builders

Build domain objects with defaults and named overrides (`aUser({ country: "FR" })`, `aCart().withItem(aProduct({ price: 0 }))`), so a test shows only what matters to it and a schema change is fixed in one place. Keep builders deterministic (no `Math.random()` or `Date.now()` unless seeded or injected).

### 22.2 Custom matchers

```
expect(received).toBeMoney(currency)

Expected money in "USD" with integer minor units
Received: {"currency": "USD", "minor": 19.99}
```

`expect.extend` gives domain assertions a readable failure message (`this.utils.matcherHint`, `printExpected`, `printReceived`), supports `.not` via `this.isNot`, and also works as an **asymmetric** matcher inside other assertions: `toEqual({ total: expect.toBeMoney("EUR"), id: expect.any(Number) })`. In TypeScript, declare the matcher on the runner's `Matchers` interface.

### 22.3 One render helper, one network layer

A project-wide `renderWithProviders(ui, { route, preloadedState })` returns `{ user, store, ...renderResult }` with `userEvent.setup()` already called, a real store (topic 23 §10), a `MemoryRouter`, and the app's real context providers. Pair it with a shared module of msw handlers that the tests, Storybook and the local dev server all use, so "the fake API" is one maintained thing. Generate handler types from the API's OpenAPI schema when one exists, so a contract change breaks the build.

### 22.4 Snapshots that stay useful

Inline snapshots for small outputs (`toMatchInlineSnapshot()` keeps the expectation in the test), property matchers for volatile fields, never snapshot whole component trees, and `--ci` in CI so a missing snapshot fails (`New snapshot was not written. The update flag must be explicitly passed to write a new snapshot.`) instead of being silently created.

---

## 23. Choosing a runner, and migrating

| Concern | Jest 29 | Vitest 4 |
|---------|---------|----------|
| Existing suites in the wild | far more | fewer, growing |
| ESM-only dependencies (msw 3, rettime, many new packages) | transforms or experimental ESM mode (§17.6) | native |
| jsdom environment globals (`fetch`, `TextEncoder`…) | missing (§15.2) | present |
| Realm surprises (`instanceof` on Node errors) | yes | jsdom only for `Uint8Array` |
| Fake timers fake `nextTick`/`queueMicrotask` | yes | no |
| Testing Library cleanup | automatic | automatic only with `globals: true` or an explicit `afterEach(cleanup)` |
| Un-awaited async assertions | blamed on the next test | warned, auto-awaited, right test fails |
| V8 coverage close to Istanbul's numbers | no | yes |

A migration that keeps the suite green: switch config (environment, setup files, `moduleNameMapper` to `resolve.alias`), replace `jest.` with `vi.` (`vi.hoisted` for variables used in mock factories), register Testing Library cleanup and jest-dom for Vitest, re-check every fake-timer test for `nextTick` differences, re-baseline coverage thresholds for the new provider, and run both runners side by side in CI until the numbers agree.

---

## 24. Expert cheat sheet

```
process     per file: fresh environment + module registry + transformed source (cached) · module state is per file
globals     Jest jsdom lacks fetch/Request/Response/TextEncoder/structuredClone/streams/setImmediate · Vitest jsdom keeps them
realms      Jest: Node errors and Buffers fail instanceof → assert code/message, brand checks (toString, util.types)
RTL         userEvent = full event sequence + focus + refuses impossible interactions · type() clicks first · fireEvent = 1 event
            getByRole is slow on big DOMs (150 ms vs 6 ms on 300 rows) → scope with within() · findBy polls 50 ms up to 1000 ms
            act warning = an update nobody awaited → wait for the result · cleanup needs global afterEach (Vitest globals:false!)
jsdom       no layout (sizes 0), no innerText, no matchMedia/IntersectionObserver/ResizeObserver, canvas null · <style> display works
mocks       clear = calls · reset = + implementations and once-queues · restore = + original (spies) · resetMocks/mockReset option
            spies/partial mocks don't affect internal calls · hoisting: mock* names allowed, pure consts hoisted, TDZ on eager reads
            Vitest: vi.hoisted for factory variables · vi.spyOn allowed on ESM namespaces
timers      Jest fakes nextTick/queueMicrotask, Vitest doesn't · advanceTimersByTimeAsync across awaits · runAllTimers + interval = abort
            waitFor + vi.useFakeTimers hangs → shouldAdvanceTime or advance explicitly
async       un-awaited expect: Jest blames the next test · expect.assertions(n) guards · Vitest warns · lint no-floating-promises
handles     "did not exit one second after" → --detectOpenHandles shows the line · fix, don't --forceExit
msw         Vitest: msw 3 directly · Jest 29: msw 2 + jest-fixed-jsdom + transform .mjs + rettime/until-async/@open-draft/deferred-promise
            msw 3 in Jest: only native ESM mode · listen({ onUnhandledRequest: "error" }) · server.use per test · resetHandlers
speed       persist Jest's transform cache in CI (6.5 s → 3.1 s) · node env for pure tests · workers > runInBand
coverage    Istanbul ≠ V8 numbers (branches 60% / 40% / 67% for the same tests) · thresholds are provider-specific · mutation testing
flaky       --randomize --seed · shared state, leaked mocks, leftover DOM, real time, floating promises · retries = quarantine only
```

---

## 25. Expert exercises

23. **Environment audit.** Run `deep/lib/globals.cjs`'s probe in `jest-fixed-jsdom` and `happy-dom` (install it), add both columns to the §15.2 table, and decide which environment this topic's suites should use.
24. **Realm-proof assertions.** Find every `toBeInstanceOf` and `instanceof` in `jest/`; rewrite the ones that could receive cross-realm values and prove each with a failing-then-passing test.
25. **Mock hygiene.** Turn on `resetMocks: true` in `jest.config.cjs`, fix whatever breaks, and explain each fix in terms of §17.1. Then add an ESLint rule or custom check that forbids module-level `mockReturnValueOnce`.
26. **Fast role queries.** Build a 1,000-row table component test, measure `getByRole` unscoped, scoped with `within(row)`, and with `hidden: true` (or `configure({ defaultHidden: true })`); write up the fastest query strategy that still queries by role.
27. **Timer parity.** Write one test of a stream-based or `nextTick`-based module that passes in Vitest and fails in Jest with default fake timers; fix it in Jest with `doNotFake` and explain why.
28. **msw in Jest for real.** Add msw 2 to the main Jest config using §17.6's recipe, rewrite `UserList.test.jsx` with it, and add a CI check that fails if an unmocked request is made.
29. **CI speed.** Write a GitHub Actions (or Azure Pipelines) job that caches Jest's `cacheDirectory` and shards the suite (`--shard=1/3`); measure cold versus cached runs.
30. **Provider-proof thresholds.** Make `deep/coverage/tricky.js` reach 100% branches under all three providers with the fewest tests, and list which tests each provider demanded.
31. **Flake farm.** Write five tests, each flaky for a different cause from §21, make them fail reproducibly (seed, repeat, timing), then fix each at the root.
32. **Migrate one suite.** Port `jest/SignupForm.test.jsx` and `jest/debounce.test.js` to Vitest, list every difference you hit (globals, cleanup, timers, coverage numbers), and compare run times with `deep/bench.mjs`'s method.

---

## Further reading

- Testing Library, "Which query should I use?" and `within`: https://testing-library.com/docs/queries/about
- user-event, options (`skipClick`, `pointerEventsCheck`, `advanceTimers`): https://testing-library.com/docs/user-event/options
- Jest, ECMAScript modules (native ESM mode): https://jestjs.io/docs/ecmascript-modules
- Jest, timer mocks: https://jestjs.io/docs/timer-mocks
- Vitest, mocking and `vi.hoisted`: https://vitest.dev/guide/mocking
- Vitest, coverage providers: https://vitest.dev/guide/coverage
- msw, Node.js integration and Jest notes: https://mswjs.io/docs/integrations/node
- jest-fixed-jsdom: https://github.com/mswjs/jest-fixed-jsdom

## Further reading (foundations)

- Jest docs: https://jestjs.io/docs/getting-started
- Jest `expect` API: https://jestjs.io/docs/expect
- Jest mock functions and module mocks: https://jestjs.io/docs/mock-functions
- Testing Library: https://testing-library.com/docs/
- Queries priority: https://testing-library.com/docs/queries/about#priority
- Common mistakes with React Testing Library (Kent C. Dodds): https://kentcdodds.com/blog/common-mistakes-with-react-testing-library
- user-event: https://testing-library.com/docs/user-event/intro
- Vitest: https://vitest.dev/guide/
- msw: https://mswjs.io/
