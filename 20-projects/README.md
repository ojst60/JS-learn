# 20. Projects

**What this is:** complete programs to build on your own, combining everything from topics 01–19. Each project has a goal, requirements in three tiers (**must**, **should**, **could**), the concepts it exercises, a suggested structure, and how to test it. Build them in order of difficulty, or pick what interests you.

**How to use this folder:**

- `node 20-projects/index.js` lists the projects and shows which ones you've started.
- `node 20-projects/exercises.js <slug>` scaffolds a project folder under `20-projects/<slug>/` with a `README.md` checklist, an `index.js`, and a test file.
- Build inside that folder. Ask Claude to review when a tier is done.
- Projects 1–14 are the foundations track. Projects 15–20 are the **expert track**: each has an exact contract and an acceptance test suite (`node --test "20-projects/acceptance/*.test.mjs"`), followed by a section on working at an expert level.

---

## How to approach any project

1. **Read the whole spec**, then restate it in your own words. What are the inputs, outputs, and states?
2. **Design the data first.** What objects/arrays/Maps hold the state? Write them as comments or JSON before any logic.
3. **List the functions** you'll need, each with a one-line description. Pure functions for logic, a thin layer for I/O.
4. **Build the "must" tier end to end** before polishing anything. A working ugly version beats a beautiful half.
5. **Write tests** for the pure functions as you go (topic 19). At least one test per requirement.
6. **Then "should", then "could".** Refactor between tiers.
7. **Commit** after each working step if you're using git.
8. Stuck for more than 20 minutes? Write down exactly what you expected, what happened, and what you tried. Then ask.

Every project below can be done in plain Node with no npm packages unless stated.

---

## Project 1: Number Guessing Game (beginner)

**Goal:** a CLI game where the computer picks a number 1–100 and the player guesses, with feedback.

**Must**
- Random target 1–100.
- Read guesses from stdin with `node:readline` (or `readline/promises`).
- Print "higher", "lower", or "correct" after each guess; count attempts.
- Reject non-numeric or out-of-range input without crashing.

**Should**
- Difficulty levels (range 1–10 / 1–100 / 1–1000) chosen at start.
- Limit attempts by difficulty; lose message when exhausted.
- "Play again?" loop.

**Could**
- Track a high score (fewest attempts) in a JSON file.
- Reverse mode: the player picks, the computer guesses with binary search.

**Concepts:** control flow, functions, readline, Math.random, validation, JSON file I/O.
**Tests:** the feedback function (`compare(guess, target)`), the input validator, the binary-search guesser.

---

## Project 2: Unit Converter CLI (beginner)

**Goal:** `node convert.js 10 km mi` → `6.21 mi`.

**Must**
- Support length (m, km, mi, ft), mass (g, kg, lb, oz), temperature (C, F, K).
- Parse arguments with `node:util` `parseArgs` or `process.argv`.
- Clear error for unknown units or mismatched categories (`km` to `kg`).
- Round to a sensible number of decimals; `--precision N` flag.

**Should**
- `--list` prints all units by category.
- Accept `10km` (no space) and case-insensitive units.
- Conversion table stored as data (a base unit per category + factors), not a pile of `if`s.

**Could**
- Interactive mode when run with no args.
- Currency via a fetched rates JSON (project 8 territory).

**Concepts:** numbers, objects as lookup tables, parseArgs, error handling, Intl.NumberFormat.
**Tests:** every conversion both directions, temperature edge cases, error cases.

---

## Project 3: Todo List CLI with persistence (beginner → intermediate)

**Goal:** `todo add "Buy milk"`, `todo list`, `todo done 3`, `todo remove 3`, saved to a JSON file.

**Must**
- Commands: `add <text>`, `list`, `done <id>`, `undone <id>`, `remove <id>`, `clear`.
- Each todo: `{ id, text, done, createdAt }`. IDs increment and never reuse.
- Persist to `todos.json` next to the script (create if missing; handle corrupt file gracefully).
- `list` shows `[x]`/`[ ]`, id, text; done items dimmed or separated.

**Should**
- `list --pending` / `--done`; `--sort created|text`.
- `edit <id> <text>`, `priority <id> high|low`, `due <id> YYYY-MM-DD` with overdue highlighting.
- Search: `find <term>` (case-insensitive).

**Could**
- Tags (`#work`) parsed from text and filterable.
- Undo last command (keep a history stack in the file).
- Export to Markdown checklist.

**Concepts:** arrays and objects, modules (split into `store.js`, `commands.js`, `cli.js`), fs/promises, JSON, dates, error handling, parseArgs.
**Tests:** the store (add/done/remove/filter) with an in-memory or temp file; ID generation; date parsing.

---

## Project 4: Text Analyzer (intermediate)

**Goal:** read a text file and report statistics.

**Must**
- Counts: characters (with and without spaces), words, sentences, paragraphs, lines.
- Top 10 most frequent words (case-insensitive, punctuation stripped), with counts.
- Average word length, average sentence length, estimated reading time (200 wpm).
- Works on any file path given as an argument; clear error if missing.

**Should**
- `--stopwords` to ignore common words (the, a, and…) from a built-in list.
- Longest word(s), longest sentence.
- Letter frequency histogram printed as a bar chart with `repeat`.
- Unicode-safe counting (emoji, accents) using `Intl.Segmenter` or `[...str]`.

**Could**
- `--json` output; `--compare file2.txt` to diff two documents' stats.
- Simple readability score (Flesch-Kincaid: needs syllable estimation via regex).
- Stream very large files line by line with `readline` instead of reading all at once.

**Concepts:** strings, regex, Map for counting, sorting, fs, streams, Intl.
**Tests:** tokenizer on tricky input (contractions, hyphens, quotes, numbers), sentence splitting, top-N with ties.

---

## Project 5: Bank Account Simulator (intermediate)

**Goal:** a class-based model of accounts with transactions and rules, driven by a script or small CLI.

**Must**
- `Account` class with `#balance`, `deposit`, `withdraw`, `getBalance`, `history` (array of `{ type, amount, date, balanceAfter }`).
- `withdraw` throws `InsufficientFundsError` (custom, with `shortfall` field).
- `Bank` class managing accounts by id: `open`, `close`, `transfer(from, to, amount)` (atomic: both succeed or neither).
- Amounts stored as integer cents; formatted for display with `Intl.NumberFormat`.

**Should**
- `SavingsAccount extends Account` with interest rate and `applyInterest()`; `CheckingAccount` with overdraft limit.
- Statement generation for a date range, sorted, with running balance.
- Daily withdrawal limit tracked per account.

**Could**
- Scheduled/recurring transfers processed by a `tick(date)` method.
- Persist bank state to JSON and reload with correct class instances (reviver).
- Event emitter: `bank.on("transaction", …)` for logging/alerts.

**Concepts:** classes, private fields, inheritance, custom errors, Map, dates, JSON with reviver, events.
**Tests:** every rule (overdraft, limits, atomic transfer rollback), interest math, statement filtering.

---

## Project 6: Quiz App (intermediate)

**Goal:** a CLI quiz that loads questions from JSON, asks them, scores, and reports.

**Must**
- `questions.json`: array of `{ id, question, choices: [...], answer: index, category, difficulty }`.
- Ask each question, accept `a/b/c/d` or `1–4`, validate input.
- Score, percentage, and per-category breakdown at the end.
- Shuffle question order (Fisher–Yates) and choice order (remember the correct one!).

**Should**
- `--category`, `--difficulty`, `--count N` filters.
- Per-question timer (e.g. 15s) using a promise race with readline; timeout counts as wrong.
- Save results with timestamp to `results.json`; `--history` shows past attempts.

**Could**
- Adaptive difficulty: harder questions after correct answers.
- Import questions from a CSV (write the parser).
- Review mode showing wrong answers with explanations.

**Concepts:** async/await with readline, timers, Promise.race, arrays (shuffle, filter, groupBy), JSON, dates.
**Tests:** shuffle preserves correct answer, scoring, filters, timer logic with fake timers.

---

## Project 7: Expense Tracker with Reports (intermediate)

**Goal:** record expenses and produce monthly/category reports.

**Must**
- Add expense: amount (cents), category, date (default today), note. Persist to JSON.
- `report --month 2024-11`: total, by category (sorted desc), top 5 expenses, daily average.
- `list` with filters: `--category`, `--from`, `--to`, `--min`, `--max`.
- Currency formatting via `Intl.NumberFormat`; dates via `Intl.DateTimeFormat`.

**Should**
- Budgets per category with over-budget warnings in the report.
- Month-over-month comparison with percentage change.
- Text bar chart of spending by category.
- CSV import/export.

**Could**
- Recurring expenses (monthly rent) generated automatically.
- Multi-currency with a rates file.
- `--chart` producing an SVG file (string building) you can open in a browser.

**Concepts:** dates (ranges, months), Map/groupBy, reduce, sorting, Intl, JSON, modules, validation.
**Tests:** date range filtering (inclusive bounds, month edges), aggregation math, budget comparisons.

---

## Project 8: Weather CLI (intermediate → advanced)

**Goal:** `node weather.js London` prints current conditions and a 3-day forecast, using a free API.

**Must**
- Geocode the city name with Open-Meteo's geocoding API (no key needed): `https://geocoding-api.open-meteo.com/v1/search?name=London`.
- Fetch forecast: `https://api.open-meteo.com/v1/forecast?latitude=..&longitude=..&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto`.
- Handle: city not found, network error, HTTP error, timeout (AbortSignal.timeout).
- Map weather codes to text/emoji.

**Should**
- Cache responses in a JSON file for 10 minutes (keyed by city), with `--no-cache`.
- Retry with backoff on network errors (topic 13 pattern).
- `--units f` for Fahrenheit; `--days N`.
- Multiple cities in one call, fetched in parallel with `Promise.allSettled`, each reported or errored independently.

**Could**
- A concurrency limit when many cities are given.
- Offline mode showing the last cached result with its age.
- Hourly chart as text sparkline (`▁▂▃▄▅▆▇█`).

**Concepts:** fetch, async/await, error handling, AbortController, caching, Promise combinators, parseArgs, dates/timezones.
**Tests:** inject `fetch` (mock.fn) to test parsing, caching, retry, and error paths without the network.

---

## Project 9: Markdown-to-HTML Converter (advanced)

**Goal:** `node md.js input.md > output.html`.

**Must**
- Headings (`#`–`######`), paragraphs, `**bold**`, `*italic*`, `` `code` ``, links `[t](u)`, images `![a](u)`.
- Unordered and ordered lists (single level).
- Fenced code blocks (```) rendered as `<pre><code>` with HTML escaped.
- Blank-line paragraph separation; escape `& < >` in text.

**Should**
- Nested lists (indentation), blockquotes (`>`), horizontal rules, tables (pipe syntax).
- A two-stage design: block parser (lines → block tree) then inline parser (text → inline nodes) then renderer. Generators for the line stream.
- Front matter (`---` YAML-ish key: value) extracted to a metadata object.

**Could**
- Syntax highlighting for a couple of languages via regex token classes.
- Table of contents generation from headings with slug anchors.
- A watch mode that re-renders on change (`fs.watch`).

**Concepts:** regex (heavily), strings, generators, recursion (nested lists), modules, HTML escaping/security, fs.
**Tests:** one test per syntax element with exact HTML output; escaping; nesting; malformed input doesn't throw.

---

## Project 10: Browser Todo App (intermediate, browser)

**Goal:** a single-page todo app with no framework, persisted in `localStorage`.

**Must**
- Add (Enter or button), toggle done, delete, edit (double-click), filter all/active/completed, "clear completed", items-left counter.
- State in a single array; a `render(state)` function rebuilds the list (use `textContent`, never `innerHTML` with user text).
- Persist on every change; load on start; handle missing/corrupt storage.
- Event delegation on the list.

**Should**
- Keyboard: Escape cancels edit, Enter confirms; focus management.
- Drag-and-drop reordering (HTML5 drag events).
- URL hash routing for filters (`#/active`) with `hashchange`.
- Accessible markup (labels, `aria-*`, focus styles).

**Could**
- Undo/redo stack.
- Sync across tabs via the `storage` event.
- Service worker for offline use (new territory; research it).

**Concepts:** DOM, events, delegation, localStorage, state/render pattern, forms, keyboard handling, a11y.
**Tests:** pure state functions (`addTodo(state, text)`, `toggle(state, id)`, filters) with `node:test`, separate from the DOM layer.

---

## Project 11: Pomodoro Timer (intermediate, browser)

**Goal:** 25/5 work/break timer in the browser.

**Must**
- Start/pause/reset; countdown display `MM:SS`; switches between work and break automatically; session counter.
- Accurate timing using timestamps (`Date.now()`/`performance.now()`), not counting `setInterval` ticks.
- Title bar shows remaining time; sound or visual flash at the end (Web Audio beep or CSS animation).

**Should**
- Settings form (durations, long break every 4 sessions) persisted in localStorage.
- Circular progress ring (SVG `stroke-dashoffset`) updated with `requestAnimationFrame`.
- Keyboard shortcuts; `visibilitychange` handling so time stays correct in background tabs.

**Could**
- Daily stats chart; Notification API when the tab isn't focused.
- Export sessions as CSV.

**Concepts:** timers, rAF, dates, DOM, forms, localStorage, state machine (idle → running → paused → …).
**Tests:** the state machine and remaining-time calculation with injected `now()`.

---

## Project 12: JSON API Server with Tests (advanced)

**Goal:** a REST API for the todo data using only `node:http`, with a full test suite.

**Must**
- Routes: `GET /todos`, `GET /todos/:id`, `POST /todos`, `PATCH /todos/:id`, `DELETE /todos/:id`.
- JSON request/response; correct status codes (200, 201, 204, 400, 404, 405, 500); `Content-Type` headers.
- Input validation with clear error bodies `{ error, field }`.
- In-memory store behind an interface (`store.list()`, `store.get(id)`…), swappable for a JSON-file store.
- Graceful shutdown on SIGINT.

**Should**
- A tiny router: pattern matching for `:id`, method dispatch, 404/405 handling, async handlers with error boundary.
- Middleware chain: logging, JSON body parsing with size limit, CORS headers.
- Query params: `?done=true&limit=10&offset=20`.
- Tests with `node:test` starting the server on port 0 and using `fetch`.

**Could**
- ETag / `If-None-Match` caching; rate limiting per IP (Map + timestamps).
- Serve the browser todo app (project 10) as static files and point it at this API.
- Streaming NDJSON export endpoint.

**Concepts:** http, async, streams (request body), URL, modules, error handling, testing, closures (middleware), Map.
**Tests:** every route, validation errors, 404s, concurrent requests, body-size limit.

---

## Project 13: Static Site Generator (advanced)

**Goal:** turn a folder of Markdown files into an HTML site.

**Must**
- Read `content/**/*.md` recursively; convert with your project-9 converter (or a minimal one); wrap in a layout template; write to `dist/` mirroring the structure.
- Front matter for `title`, `date`, `tags`.
- An index page listing posts by date; tag pages.
- Copy static assets (`static/` → `dist/`).

**Should**
- Template engine with `{{ var }}`, `{{#each}}`, `{{#if}}` (regex + recursion).
- Incremental builds: skip files whose mtime is older than the output.
- `--serve` with a static server (topic 18's `index.js`) and `--watch` rebuilding on change.

**Could**
- RSS feed; sitemap; minification of HTML; syntax-highlighted code.
- Plugins loaded dynamically from `plugins/*.mjs` (topic 14 ex. 18).

**Concepts:** fs/promises (recursive), path, modules (ESM), generators, regex, templates, async concurrency (mapLimit), http.
**Tests:** template engine, front-matter parser, path mapping (`content/a/b.md` → `dist/a/b.html`), incremental logic with fake mtimes.

---

## Project 14: Capstone — Kanban Board (advanced, browser + API)

**Goal:** a Trello-like board: columns, cards, drag-and-drop, persisted via your project-12 API (or localStorage first).

**Must**
- Columns (add/rename/delete/reorder), cards (add/edit/delete/move between columns), drag-and-drop with HTML5 drag events or pointer events.
- Single source of truth state object; `render` diffing by `data-id` so typing in one card doesn't rebuild the board.
- Persistence layer abstracted (`storage.save(state)`, `storage.load()`), with a localStorage implementation and an API implementation.
- Keyboard accessibility for moving cards (select, arrow keys).

**Should**
- Optimistic updates with rollback on API failure; offline queue.
- Card details modal (focus trap, Escape) with description, due date, labels.
- Search/filter; undo.

**Could**
- Multi-board with URL routing (`history.pushState`).
- Real-time sync between tabs (`storage` event / `BroadcastChannel`).
- Export/import JSON.

**Concepts:** everything. This is the one to show people.

---

# Expert track (projects 15–20)

The projects above practise using the language. These six practise **building the tools the language ecosystem is made of**: a test runner, a reactive state library, a parser, a bundler, a storage engine, and a UI renderer. Each has an exact **contract** (exported names and behaviour) and an **acceptance test suite** in `20-projects/acceptance/<slug>.test.mjs`:

```
node 20-projects/exercises.js signals                      # creates 20-projects/signals/index.mjs with stubs that throw
node --test "20-projects/acceptance/signals.test.mjs"      # red until the contract is met
node --test "20-projects/acceptance/*.test.mjs"            # all expert projects; unstarted ones are skipped
```

The acceptance tests were checked by the course author against reference solutions kept **outside** this repository (all 37 tests pass against them), and against the scaffolded stubs (every test fails), so a green run means your implementation meets the contract. No answer keys ship with the course. Passing the acceptance tests is the **must** tier; the should/could tiers are yours to test.

---

## Project 15: Test runner (expert)

**Goal:** a miniature Mocha/`node:test`: register tests in suites, run them with hooks and timeouts, report results.

**Contract** (`20-projects/test-runner/index.mjs`):

```js
export function createRunner({ timeoutMs = 2000 } = {}) → {
  describe(name, fn),                // fn runs immediately to register nested tests and hooks
  it(name, fn, { skip } = {}),       // fn may be sync or return a promise
  beforeEach(fn), afterEach(fn),     // scoped to the enclosing describe (or the root)
  run() → Promise<{ passed, failed, skipped, results: [{ name: "suite > test", status: "passed"|"failed"|"skipped", error?, durationMs }] }>
}
```

**Must**
- Results in definition order across nested suites; names joined with `" > "`.
- Async tests awaited; a rejection or throw is a failure with the error kept; a failure never stops later tests.
- Per-test timeout fails the test with an error whose message contains "timeout", and the run continues.
- `beforeEach` hooks run outermost first; `afterEach` innermost first, and they run even when the test fails.
- `{ skip: true }` reports `skipped` without running the test.

**Should**
- `it.only` / `describe.only` focusing; `before`/`after` (once per suite) hooks.
- A spec-style console reporter and a TAP reporter built on the results.
- An `expect(value)` assertion library with `toBe`, `toEqual` (deep), `toThrow`, `resolves`/`rejects`.

**Could**
- Run test files in worker threads in parallel and merge results; `--watch`.
- Snapshot assertions stored next to test files.

**Concepts:** closures (registration), recursion over a tree, promises and `Promise.race` with cleanup (topic 13 §20.4), error handling, timing.

---

## Project 16: Reactive signals (expert)

**Goal:** the core of Solid/Preact Signals/Vue's reactivity: values that know who depends on them.

**Contract** (`20-projects/signals/index.mjs`):

```js
export function signal(initial) → { get value(), set value(v), peek() }   // peek reads without tracking
export function computed(fn)    → { get value() }                         // lazy, cached, recomputed only when a dependency changed
export function effect(fn)      → dispose()                               // runs now, re-runs after any dependency changes
export function batch(fn)       → fn's return value                       // effects run once, after fn
```

**Must**
- Writing the same value (by `Object.is`) notifies nobody.
- Dependencies are **dynamic**: only signals read during the latest run are tracked (branches matter).
- **Glitch-free diamonds**: for `a → b, c → d → effect`, each change to `a` recomputes `d` once and the effect never observes a mix of old and new values.
- `computed` is not evaluated until read and caches between reads.

**Should**
- Detect cycles (a computed that reads itself) with a clear error.
- `untracked(fn)`; effect cleanup functions (`effect(() => { …; return () => cleanup })`).
- Signals of objects/arrays with a `Proxy`-based deep `store()` (topic 15 §12).

**Could**
- Bind to the DOM: a `text(node, () => …)` helper that updates a text node through an effect; build a counter app with no framework.
- Benchmark against `@preact/signals-core` on a 1,000-node dependency graph.

**Concepts:** closures, `Set`s and graphs, tracking via a module-level "current observer", microtask-free synchronous scheduling, `Object.is`.

---

## Project 17: JSON parser and serializer (expert)

**Goal:** implement `JSON.parse` and `JSON.stringify` yourself, with precise error positions.

**Contract** (`20-projects/json-parser/index.mjs`):

```js
export function parse(text)              // same result as JSON.parse for valid input; SyntaxError mentioning "line L column C" otherwise
export function stringify(value, indent) // same output as JSON.stringify(value, null, indent) for JSON-compatible values
```

**Must**
- All JSON grammar: objects, arrays, strings with every escape (including surrogate pairs via two escapes), numbers with sign/fraction/exponent, `true`/`false`/`null`, whitespace anywhere between tokens, duplicate keys (last wins).
- Errors are `SyntaxError`s whose message contains `line L column C` (1-based) of the **offending character**: `{"a":1,}` → line 1 column 8; an unterminated `"abc` → line 1 column 5 (just past the end); leading zeros (`01`) → column 2; raw control characters inside strings are rejected.
- `stringify` escapes `"`, `\`, and control characters exactly like the built-in, omits `undefined`/functions in objects, writes `null` for them in arrays and for non-finite numbers, and indents like the built-in (empty containers stay `[]`/`{}`).

**Should**
- `parse(text, reviver)` and `stringify(value, replacer, indent)` with the full built-in semantics (topic 10 §26).
- A streaming parser that emits events (`startObject`, `key`, `value`, …) for documents larger than memory.

**Could**
- A JSON5 or JSONC (comments, trailing commas) mode; a pretty-printer that preserves comments.
- Benchmark against `JSON.parse` and explain the gap.

**Concepts:** recursive descent, sticky-regex tokens (topic 17 §21), string escapes and Unicode (topic 04 §18), error reporting with positions.

---

## Project 18: ES-module bundler (expert)

**Goal:** the core of Rollup/webpack: follow `import`s from an entry file and produce one runnable script.

**Contract** (`20-projects/bundler/index.mjs`):

```js
export async function bundle(entryPath) → Promise<string>   // a plain script (no import/export statements) that runs the program
```

Supported syntax (the acceptance tests use only these): `import d from "./x.js"`, `import { a, b as c } from …`, `import * as ns from …`, `import "./x.js"`, `export default <expression>`, `export default function name() {}`, `export const|let|function|class name`, `export { a, b as c }`. Specifiers are relative paths with extensions.

**Must**
- Default, named, renamed and namespace imports resolve to the right values.
- Every module runs **once**, dependencies before dependents, in import order.
- Modules keep separate scopes (two modules may both declare `value`).
- An unresolvable import rejects with an error naming the missing file.

**Should**
- **Live bindings**: an importer sees later changes to an exported `let` (topic 14 §3.3).
- Circular imports with Node-like semantics (partially initialised modules, topic 14 §3.7).
- Source positions in error messages; a `--minify` option using a real minifier.

**Could**
- Parse with a real JavaScript parser (`acorn`) instead of regular expressions, and tree-shake unused exports (topic 27).
- Code splitting for dynamic `import()`.

**Concepts:** graph traversal and topological order, module scope via function wrappers, `fs/promises`, path resolution, regex vs parsing trade-offs.

---

## Project 19: Crash-safe key-value store (expert)

**Goal:** a tiny Bitcask-style database: an append-only log on disk with an in-memory index.

**Contract** (`20-projects/kv-store/index.mjs`):

```js
export async function open(dir) → Promise<{
  set(key, value), get(key) → value | undefined, delete(key),
  keys() → sorted array of live keys, compact(), close()
}>   // data lives in dir/data.log; values are JSON-serialisable
```

**Must**
- Every operation is appended to `dir/data.log` and survives `close()` and `open()` again.
- A **torn final record** (the process crashed in the middle of an append) is ignored on `open`, earlier data is intact, and new writes still work.
- `compact()` rewrites the log with only live data (the log shrinks by more than 10× after 200 overwrites of one key) and survives reopening.
- Values that are not JSON-serialisable (`1n`) are rejected with a `TypeError` before anything is written.

**Should**
- Checksums per record (CRC32 or SHA-256 prefix) so corruption in the *middle* of the file is detected, not just a torn tail.
- `fsync` policy option (every write vs batched) with a measured throughput comparison.
- A hint file written at compaction for fast startup.

**Could**
- TTLs and expiry; range scans with a sorted index; multiple writers with a file lock.
- A crash-test harness that kills a child process at random points during writes and verifies invariants after each restart.

**Concepts:** `fs/promises` file handles, `appendFile`, `sync`, atomic `rename`, recovery logic, invariants, binary vs text formats.

---

## Project 20: Virtual DOM with keyed diffing (expert)

**Goal:** the heart of React/Preact: describe UI as data, then update the real DOM with the minimum of changes.

**Contract** (`20-projects/virtual-dom/index.mjs`, tested in jsdom):

```js
export function h(type, props, ...children)  // vnode; children may be strings, numbers, vnodes, nested arrays; null/false dropped
export function mount(vnode, container)       // render into container (replacing its content)
export function patch(container, newVnode)    // update container's DOM to match newVnode
```

**Must**
- `h` flattens nested children arrays and drops `null`/`false`.
- Text changes update the existing element; attributes are added, changed and removed.
- Children with `props.key` are **moved, not recreated**: patching `a b c d` to `d a c e` keeps the same DOM nodes for `d`, `a`, `c` and removes `b`.
- `onClick`-style props attach listeners once and replace them on patch (no duplicates); removing the prop removes the listener.
- A different element type replaces the node.

**Should**
- Function components (`h(Counter, { start: 1 })`) and a `useState`-like hook with re-rendering.
- Batched updates scheduled with `queueMicrotask`.
- Minimal moves using the longest increasing subsequence of old positions (Vue's and Inferno's algorithm), with a test counting DOM operations.

**Could**
- Server-side `renderToString(vnode)` with correct escaping and hydration of existing markup (topic 22).
- A comparison with your project-14 Kanban board rewritten on top of it.

**Concepts:** trees and recursion, the DOM API, maps for keyed matching, attribute vs property semantics (topic 18 §22), event listeners.

---

## Working at an expert level

What distinguishes an expert's project from a working one is rarely cleverness; it is the work around the code:

1. **Write the contract first**: inputs, outputs, errors, and invariants (statements that must always hold: "the log file is always a sequence of complete records plus at most one torn tail"). The acceptance tests above are contracts made executable.
2. **Record decisions** in short **architecture decision records** (context, options considered, decision, consequences): "regex-based import parsing instead of a parser, because…". They make trade-offs reviewable and reversible.
3. **Test in layers**: unit tests for pure pieces, property tests for parsers and data structures (topic 19 §20), failure-injection tests for storage and networking (kill the process, drop the connection), and a mutation-score check on the core (topic 19 §19).
4. **Set budgets and measure**: memory per entry, operations per second, bundle size, frame time. Measure with warm-up and variance (topic 19 §23); profile before optimising (topic 01 §18.6).
5. **Threat-model anything that takes input**: what happens with a 1 GB input, a deeply nested one, a malicious one (`__proto__` keys, topic 10 §23; catastrophic regexes, topic 17 §17; HTML injection, topic 18 §21)?
6. **Make it observable**: structured logs with context (topic 19 §22), clear error messages with positions and causes, metrics where it runs as a service.
7. **Document for a stranger**: a README that gets someone from clone to running in five minutes, the contract, the limitations, and the decisions.

---

## Reviewing your own work

Before calling a tier done, check:

- [ ] Every "must" requirement has a test or a manual check you ran.
- [ ] Invalid input never crashes the program; errors are clear.
- [ ] No `var`, no `==`, no `innerHTML` with user text, no unhandled promise.
- [ ] Functions are small and named for what they do; logic is separate from I/O.
- [ ] A stranger could run it from the README alone.
- [ ] You can explain every line. If not, that line is the next thing to learn.

Then ask Claude for a review. Say which tier you completed and what you're unsure about.

---

## After this course

- **TypeScript**: add types to a finished project.
- **A framework**: React, Vue, or Svelte for the browser projects; Express, Fastify, or Hono for the API.
- **A database**: SQLite via `node:sqlite` (Node 22.5+) or `better-sqlite3`; then PostgreSQL.
- **Deployment**: put the API on a free host; put the browser app on static hosting.
- **Read other people's code**: pick a small popular npm package and read it top to bottom.
- **Keep building.** The projects above are starting points. The best project is the one you actually want to exist.
