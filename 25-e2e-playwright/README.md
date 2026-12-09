# 25. End-to-End Testing with Playwright

**What you will learn:** what end-to-end tests are for and where they sit relative to the tests from topics 19 and 24, how Playwright drives real browsers, its configuration (projects, `webServer`, retries, traces), locators and auto-waiting, web-first assertions, the page object model and custom fixtures, authentication strategies, network mocking, API testing, accessibility scans with axe, visual snapshots, mobile emulation, debugging with the trace viewer and UI mode, parallelism and CI, and how Cypress compares.

**Prerequisites:** topics 01–24.

**Files:**

| Path | Purpose |
|------|---------|
| `app/` | the application under test: static pages + a JSON API with a cookie session (`node app/server.js`) |
| `playwright.config.js` | configuration, modelled on a real production config |
| `tests/fixtures.js` | custom fixtures: auto API reset, a page object, a logged-in page |
| `tests/models/TodoPage.js` | a page object |
| `tests/*.spec.js` | smoke, todos (CRUD), login, network, api, a11y, visual |
| `tests/exercises.spec.js` | exercises as `test.fixme` entries |
| `index.js` | installs Chromium if needed, runs the suite (twice on first run to create visual baselines), then the expert labs and the benchmark |
| `deep/playwright.config.js`, `deep/tests/` | expert labs (§20–§27): tests that assert the behaviour they document; projects `setup` → `authenticated`, and `labs` |
| `deep/fixtures/` | specs broken on purpose (soft assertions, visual diff, console guard, flaky, repeat-each, worker replacement, serial mode), run one at a time with the JSON reporter |
| `deep/run-labs.mjs` | runs both and prints what they observed |
| `deep/bench.mjs` | where E2E time goes: browser launch, context, page, workers |

**Setup, once:**

```
cd 25-e2e-playwright
npm install
npm run install:browsers      # downloads Chromium (~150 MB)
node index.js                 # 31 tests + 22 fixme placeholders, then the expert labs and benchmark
SKIP_BENCH=1 node index.js    # without the 30-second benchmark
npm run report                # HTML report with screenshots and traces of failures
npm run test:ui               # interactive mode: pick tests, watch, time-travel
```

**How this topic is organised:** §1–§19 are the foundations, with their own cheat sheet and exercises. §20–§31 are the expert layer: how Playwright works and what it waits for, network control in depth, fixtures, parallelism and retries, authentication at scale, traces, visual and accessibility testing in depth, performance, and the architecture of a large suite. Measured with Playwright 1.65 and Chromium 158 (headless shell) on Node 24.

---

## 1. Where end-to-end tests fit

Unit tests (topic 19) check functions. Component tests (topic 24) check React components in a simulated DOM. **End-to-end (E2E) tests** start the real application, open a real browser, and act like a user: navigate, click, type, read the screen. They catch what the other layers can't: broken builds, routing, real network calls, cookies, CSS that hides a button, third-party scripts, server rendering.

They are also the slowest (seconds each), the most expensive to maintain, and the flakiest if written badly. So the pyramid: many unit tests, a solid layer of component tests, a **small number of E2E tests covering the critical journeys** (sign in, search, add to cart, place order). Teams run them per PR against deployed test environments and tag a subset `@smoke` for quick confidence.

**Playwright** (Microsoft, 2020) drives Chromium, Firefox, and WebKit through their automation protocols, runs tests in parallel across isolated browser contexts, auto-waits for elements to be ready, and ships a runner, assertions, tracing, and a report. It replaced Cypress in your newer repos (924 vs 71 files).

---

## 2. Installation and anatomy

`npm i -D @playwright/test` installs the runner and library; `npx playwright install chromium` (or no argument for all three engines) downloads browser builds into a cache outside the project. In CI, the `mcr.microsoft.com/playwright` Docker image has them pre-installed.

```js
import { test, expect } from "@playwright/test";

test("adds a todo", async ({ page }) => {          // `page` is a fixture: a fresh tab in a fresh browser context
  await page.goto("/todos.html");                   // relative to baseURL from the config
  await page.getByLabel("New todo").fill("Buy milk");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(3);
});
```

Every test gets its own **browser context** (cookies, storage, cache) so tests are isolated and can run in parallel. The browser itself is shared per worker.

---

## 3. Configuration

`playwright.config.js` fields you'll set (see the file; it mirrors a real production config):

| Field | Purpose |
|-------|---------|
| `testDir`, `testMatch` | where specs live |
| `fullyParallel` | run tests within a file in parallel too |
| `workers` | parallel browser processes (default: half the cores; CI often 1–2 or sharded) |
| `retries` | re-run failures (CI: 1–2; local: 0, so you see flakiness) |
| `forbidOnly` | fail CI if `test.only` was committed |
| `timeout`, `expect.timeout` | per test / per retrying assertion |
| `reporter` | `list`, `html`, `junit`, `github`, several at once |
| `use` | defaults for all tests: `baseURL`, `trace`, `screenshot`, `video`, `locale`, `timezoneId`, `viewport`, `storageState`, `extraHTTPHeaders` |
| `webServer` | start your app (`command`, `url` to poll, `reuseExistingServer`) before tests |
| `projects` | run the same tests under different settings: browsers, devices, tags, auth states |
| `globalSetup` / `globalTeardown` | one-time work: log in and save `storageState`, seed a database |
| `outputDir` | traces, screenshots, videos |

Environment-specific values (URLs per environment, credentials) come from env vars, loaded with `dotenv` in the config. Never commit credentials; `.env` is gitignored.

---

## 4. Locators

A **locator** describes how to find an element; it's resolved lazily, every time you act or assert, which is what makes auto-waiting possible. Prefer **user-facing** attributes, in this order (the same priority as Testing Library):

```js
page.getByRole("button", { name: "Add" })           // ARIA role + accessible name: the default choice
page.getByRole("heading", { level: 1 })
page.getByLabel("New todo")                          // form fields by label
page.getByPlaceholder("Search")
page.getByText("Welcome, Ada")                       // visible text (substring by default; { exact: true } for exact)
page.getByAltText("Logo")
page.getByTitle("Close")
page.getByTestId("viewport")                         // data-testid: last resort, invisible to users
page.locator("css=.card >> text=Buy")                // raw CSS/XPath: brittle, avoid
```

Refine and chain:

```js
page.getByRole("listitem").filter({ hasText: "Buy milk" })               // narrow by content
page.getByRole("listitem").filter({ has: page.getByRole("checkbox", { checked: true }) })
page.getByRole("navigation", { name: "Main" }).getByRole("link")          // scope within a parent
page.getByRole("listitem").first() / .last() / .nth(2)                    // positional (prefer filter)
page.getByRole("button", { name: /^add/i })                              // regex names
```

**Strictness:** an action on a locator that matches several elements throws. That's a feature: it catches ambiguous selectors. Use `filter`/`nth` deliberately.

Role-based locators double as an accessibility check: if you can't find a button by role and name, a screen-reader user can't either.

---

## 5. Actions, auto-waiting, and assertions

### Actions

`click`, `dblclick`, `fill` (clears then types), `type`/`pressSequentially` (key by key), `press("Enter")`, `check`/`uncheck`, `selectOption`, `hover`, `focus`, `dragTo`, `setInputFiles`, `scrollIntoViewIfNeeded`. `page.keyboard.*` and `page.mouse.*` for raw input.

Before acting, Playwright **auto-waits** for the element to be attached, visible, stable (not animating), enabled, and receiving events (not covered by another element). You almost never write explicit waits. If an action times out, the error says which condition failed.

### Web-first assertions

`expect(locator).toX()` **retries** until the condition holds or `expect.timeout` passes:

```js
await expect(locator).toBeVisible();  .toBeHidden();  .toBeEnabled();  .toBeDisabled();  .toBeChecked();  .toBeFocused();  .toBeEmpty()
await expect(locator).toHaveText("exact or /regex/");  .toContainText("sub");  .toHaveText(["a", "b"])   // array = each item, in order
await expect(locator).toHaveValue("x");  .toHaveAttribute("aria-pressed", "true");  .toHaveClass(/done/);  .toHaveCount(3);  .toHaveCSS("color", "rgb(…)")
await expect(page).toHaveURL(/account/);  .toHaveTitle(/Todos/)
await expect(page).toHaveScreenshot();  await expect(locator).toHaveScreenshot()
await expect(response).toBeOK()
```

`expect(value).toBe(...)` on plain values (status codes, arrays from `allTextContents()`) does **not** retry. The rule: assert on **locators** whenever the UI is involved, so timing takes care of itself.

**Never `page.waitForTimeout(ms)`.** It's the number one cause of slow, flaky suites. Wait for a condition (`expect(locator)`, `waitForURL`, `waitForResponse`) instead; `smoke.spec.js` waits 1.5 s for slow content with zero sleeps.

---

## 6. Test structure

```js
test.describe("todos", () => {
  test.beforeEach(async ({ page }) => { await page.goto("/todos.html"); });
  test("…", async ({ page }) => { … });
  test.skip(({ browserName }) => browserName === "webkit", "not supported");
  test.fixme("broken, fix later");
  test.only("focus locally");                 // forbidOnly fails CI if committed
});
test.describe.configure({ mode: "serial" });   // tests in this file depend on each other / shared state
test.describe.configure({ retries: 2 });
test.slow();                                   // triples the timeout for one test
test.info().annotations.push({ type: "issue", description: "JIRA-123" });
test.info().attach("name", { body, contentType });   // appears in the HTML report
```

Tags: put `@smoke` in a title and run `--grep @smoke`; exclude with `--grep-invert`.

Each test must be **independent**: it creates what it needs (via API or fixtures) and doesn't rely on earlier tests. `fullyParallel` makes order unpredictable. When the server is shared, **namespace the data per test** rather than resetting global state: `fixtures.js` sends an `X-Namespace` header on every request and the app keeps a store per namespace. The first version of this suite reset one shared store before each test; with five workers, one test's reset deleted another's data mid-run and two tests failed randomly. `test.describe.configure({ mode: "serial" })` is the fallback when isolation is impossible, at the cost of parallelism.

---

## 7. Page Object Model

A class per page or widget that owns the locators and the user-level actions. Tests express intent; selectors change in one place. Your Playwright folders have `models/` directories with exactly this (`SearchPage`, etc.).

```js
export class TodoPage {
  constructor(page) {
    this.page = page;
    this.input = page.getByLabel("New todo");
    this.items = page.getByRole("listitem");
  }
  async goto() { await this.page.goto("/todos.html"); }
  async add(text) { await this.input.fill(text); await this.page.getByRole("button", { name: "Add" }).click(); }
  item(text) { return this.items.filter({ hasText: text }); }
}
```

Guidelines: locators as properties, actions as methods, **assertions mostly in tests** (a method may wait for its own effect, like `add` does, to make callers deterministic), no test logic in the model, compose small objects (a `NavBar` used by every page) rather than one god-object.

---

## 8. Fixtures

Fixtures are how Playwright provides `page`, `context`, `browser`, `request`, `browserName`, `isMobile`. You extend them:

```js
export const test = base.extend({
  todoPage: async ({ page }, use) => { const p = new TodoPage(page); await p.goto(); await use(p); },     // setup → use → teardown
  extraHTTPHeaders: async ({}, use, testInfo) => { await use({ "X-Namespace": testInfo.testId }); },     // override a built-in option per test
  loggedInPage: async ({ page, request }, use) => { /* log in via API, add cookies */ await use(page); },
  cleanup: [async ({}, use) => { await use(); /* teardown */ }, { auto: true }],                          // auto: runs for every test
});
```

Fixtures are lazy (only created if a test asks for them), composable (one fixture can depend on another), scoped (`{ scope: "worker" }` for expensive one-per-worker setup like a database connection), and auto-cleaned (code after `use()` runs at teardown). Built-in options (`baseURL`, `extraHTTPHeaders`, `storageState`, `viewport`) can be overridden the same way, and the third parameter gives you `testInfo` (title, id, project, retry count, attachments). They replace most `beforeEach` boilerplate and make tests declare their needs in the signature.

---

## 9. Authentication

Logging in through the UI in every test is slow and brittle. The standard strategies:

1. **Log in via the API** and set cookies (the `loggedInPage` fixture): fast, no UI dependency.
2. **`storageState`**: log in once (in `globalSetup` or a setup project), save cookies + localStorage to a JSON file, and give every test a context pre-loaded with it: `use: { storageState: "playwright/.auth/user.json" }`. Multiple roles → multiple files and projects.
3. Keep **one** UI login test to prove the login page itself works.

`HttpOnly` cookies are invisible to page scripts but fully visible to `context.cookies()`, as `login.spec.js` asserts.

---

## 10. Network: `page.route`

Intercept requests the page makes, before they leave the browser:

```js
await page.route("**/api/todos", route => route.fulfill({ json: [...] }));               // mock
await page.route("**/api/todos", route => route.fulfill({ status: 500, json: {...} }));   // simulate server error
await page.route("**/api/todos", route => route.abort("connectionrefused"));             // simulate network failure
await page.route("**/api/*", async route => { const res = await route.fetch(); const body = await res.json(); await route.fulfill({ response: res, json: transform(body) }); });   // modify
await page.route("**/*.{png,jpg}", route => route.abort());                               // speed up: block images
await page.route("**/analytics/**", route => route.fulfill({ status: 204 }));             // silence third parties
```

`route.continue()` lets a request through (optionally modified). Patterns are globs or regexes. `page.waitForRequest`/`waitForResponse` observe without intercepting; `page.on("request"|"response"|"console"|"pageerror")` log them. `page.routeFromHAR` replays a recorded session.

When to mock in E2E: third-party and flaky dependencies, error paths you can't trigger for real, and speed. When not to: the main happy path, whose whole point is to hit the real stack.

---

## 11. API testing

The `request` fixture is an HTTP client with cookie persistence, `baseURL`, and the same `expect`. Use it to **arrange** state (seed data, log in), to **assert** side effects (the todo really was created), and to test APIs directly without a browser (`api.spec.js`). `request.storageState()` extracts its cookies for reuse in browser contexts.

---

## 12. Accessibility

`@axe-core/playwright` runs axe's rule engine on the live page:

```js
const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).exclude(".third-party").analyze();
expect(results.violations).toEqual([]);
```

It catches missing labels, bad contrast, missing landmarks, duplicate ids, invalid ARIA: the mechanical half of accessibility. The other half (keyboard flows, focus order, meaningful announcements) you test by driving the keyboard (`page.keyboard.press("Tab")`, `toBeFocused()`), as `todos.spec.js` does. Keeping violations at zero per page is the norm.

---

## 13. Visual comparison

`expect(page).toHaveScreenshot("name.png")` captures and compares pixels against a baseline stored next to the spec (`*-snapshots/`). Missing baseline → the test fails and writes it (`--update-snapshots` to regenerate after an intentional change). Options: `mask` dynamic regions, `maxDiffPixels`/`maxDiffPixelRatio` tolerance, `fullPage`, `animations: "disabled"`, element-level snapshots.

Baselines are **platform-specific** (fonts, antialiasing differ between macOS, Linux, Windows), so teams generate and compare them in one environment: a Docker image in CI (for example a dedicated visual-snapshots pipeline). Use visual tests sparingly, for layout-critical components; behaviour tests are more robust.

---

## 14. Debugging and tooling

- **Trace viewer**: `trace: "on-first-retry"` (or `"retain-on-failure"`) records every action, DOM snapshot, network call, and console message. `npx playwright show-trace test-results/…/trace.zip`, or open the HTML report and click the trace. This is the single best debugging tool in the ecosystem.
- **UI mode**: `npx playwright test --ui`: pick tests, watch mode, time-travel through actions with locator highlighting.
- **Headed / debug**: `--headed` to watch; `--debug` opens the Inspector to step through; `await page.pause()` in a test does the same.
- **Codegen**: `npx playwright codegen URL` records clicks into a test. Good for learning locator suggestions; always refactor the output into page objects.
- **Locator picker** in UI mode / Inspector suggests the best locator for an element.
- `PWDEBUG=console` adds `playwright.$`/`playwright.inspect` helpers in the browser console.
- Test artifacts: `screenshot: "only-on-failure"`, `video: "retain-on-failure"`.

---

## 15. Parallelism, flakiness, CI

- Tests run in **workers** (processes); each worker has one browser; each test a fresh context. `--workers=1` to debug ordering problems.
- **Sharding** splits a suite across CI machines: `--shard=1/4 … 4/4`, then `merge-reports` for one HTML report.
- **Retries** mask flakiness; the HTML report marks tests "flaky" when they passed on retry, so you can hunt them. A flaky test is a bug (in the test or the app): find it with the trace.
- Causes of flakiness: `waitForTimeout`, asserting on non-retrying values, shared mutable state across parallel tests, animations (disable them), real third-party services (mock them), tests depending on order, time zones and locales (fix them in `use`), tiny viewports hiding elements.
- **CI**: install deps, `npx playwright install --with-deps chromium` (or use the Playwright Docker image), run with `CI=true` (enables retries/forbidOnly in the config), upload `playwright-report/` and `test-results/` as artifacts. The GitHub starter is `npx playwright init`'s generated workflow.
- **Environments**: point `baseURL` at a deployed test environment via env vars; keep the suite environment-agnostic.

---

## 16. Cypress, briefly

Cypress runs tests **inside** the browser with a chainable, implicitly-retrying command API:

```js
cy.visit("/todos.html");
cy.findByLabelText("New todo").type("Buy milk");
cy.findByRole("button", { name: "Add" }).click();
cy.get("li").should("have.length", 3);
cy.intercept("GET", "/api/todos", { fixture: "todos.json" });
```

Differences that matter when you read the 71 Cypress files: commands are queued and retried (no `await`); one browser tab per test, no multi-tab or multi-origin without plugins; `cy.intercept` instead of `page.route`; `should("…")` chained assertions; slower parallelism (paid Dashboard for sharding); Chromium/Firefox/WebKit-experimental. Both tools share the philosophy of user-facing selectors and auto-waiting; Playwright is faster, more isolated, and multi-browser out of the box, which is why the newer repos moved.

---

## 17. Common mistakes

- `page.waitForTimeout()` instead of waiting for a condition.
- Asserting with non-retrying `expect(await locator.textContent())` where `expect(locator).toHaveText()` would wait.
- CSS/XPath selectors tied to layout (`div > div:nth-child(3) > span`).
- Ambiguous locators that work by luck until a second match appears.
- Tests that depend on each other or on leftover data.
- Logging in through the UI in every test.
- Mocking the whole backend (then it's not E2E) or mocking nothing (then third parties make it flaky).
- Huge full-page visual snapshots that fail on every font update.
- Committing `test.only`.
- Ignoring "flaky" in the report.
- Running everything on every PR when a tagged smoke subset plus a nightly full run would do.
- Hard-coded environment URLs and credentials.
- Not reading the trace: it already shows you why it failed.

---

## 18. Cheat sheet

```
Run:       npx playwright test [file] [--grep @tag] [--headed] [--debug] [--ui] [--project=chromium] [--update-snapshots] [--trace on] [--workers 1]
           npx playwright show-report · show-trace file.zip · codegen URL · install chromium
Config:    testDir fullyParallel retries forbidOnly workers timeout expect.timeout reporter outputDir
           use: { baseURL, trace, screenshot, video, locale, timezoneId, storageState }   webServer   projects (devices)
Test:      test(name, async ({ page, request, context, browser, isMobile }) => {})   describe · beforeEach · skip · fixme · only · slow
           test.describe.configure({ mode: "serial" })   test.info().attach/annotations   tags via @name + --grep
Locators:  getByRole(role, { name }) getByLabel getByPlaceholder getByText getByAltText getByTitle getByTestId
           .filter({ hasText | has }) .first() .nth(i) .locator() chaining   strict by default
Actions:   goto fill click dblclick check selectOption press hover focus dragTo setInputFiles   page.keyboard.press
Assert:    expect(locator).toBeVisible toHaveText toContainText toHaveValue toHaveCount toHaveAttribute toHaveClass toBeChecked toBeFocused
           expect(page).toHaveURL toHaveTitle toHaveScreenshot   expect(response).toBeOK   (retrying) vs expect(value).toBe (not)
Network:   page.route(glob, route => route.fulfill({ json | status | body }) | route.abort() | route.continue() | route.fetch())
           page.waitForResponse(pred) · page.on("request"|"console"|"pageerror")
Auth:      API login + context.addCookies · request.storageState() → new context { storageState } · globalSetup file
Fixtures:  base.extend({ name: async ({ page }, use) => { setup; await use(value); teardown } , auto: [fn, { auto: true }] })
POM:       class XPage { constructor(page) { this.y = page.getByRole(...) } async action() {} }
API:       request.get/post/patch/delete(url, { data })  res.status() res.ok() res.json()
A11y:      new AxeBuilder({ page }).withTags([...]).analyze() → expect(results.violations).toEqual([])
Visual:    expect(page|locator).toHaveScreenshot(name, { mask, maxDiffPixelRatio })   baselines per platform
Never:     waitForTimeout · test.only in CI · order-dependent tests · UI login everywhere
```

---

## 19. Exercises

Replace the `test.fixme` placeholders in `tests/exercises.spec.js` with real tests. The report lists them until you do.

### Beginner

1. **About page.** The slow-endpoint link has the right `href`; the heading is level 1.
2. **Counting.** Adding three items updates the status text, including singular vs plural.
3. **Filters.** Done shows only checked items; All restores them.
4. **Login errors.** Empty fields produce the server's error (the form is `novalidate`).
5. **All links return 200.** Loop over the main navigation.
6. **Keyboard-only login.** Tab, type, Enter.

### Intermediate

7. **Page object growth.** `toggleAll()` on `TodoPage`, with a test.
8. **Seeding fixture.** `seededTodos` POSTs five items before the test; use it twice.
9. **Loading state.** Delay the API with a route handler; assert the UI while loading.
10. **Request body.** Assert the POST payload when adding a todo.
11. **API edge cases.** 404 on delete of a missing id; a type bug in PATCH you document with a test.
12. **Visual diff.** Snapshot the list after adding; change the CSS; read the diff image.
13. **Deliberate a11y violation.** Remove a label; assert axe names the rule and node.
14. **Mobile.** Tag a todos test `@mobile` and make it pass on the Pixel 7 project.

### Advanced

15. **globalSetup + storageState** with a dedicated authenticated project.
16. **Trace viewer tour.** Force a failure, record a trace, document what each panel shows.
17. **Parallel safety.** Delete the `extraHTTPHeaders` fixture, run three times, record which tests flake, restore it, explain.
18. **Retries.** A test that fails only on the first attempt (`testInfo.retry`); prove `retries: 1` passes it and the report marks it flaky.
19. **Custom matcher.** `expect.extend({ toHaveTodoCount })`.
20. **CI pipeline.** YAML with browser install, two shards, merged HTML report artifact.
21. **Codegen then refactor** into the page object style.
22. **Cypress comparison.** Rewrite `todos.spec.js` in Cypress syntax in a comment; list five differences.

---

# Expert layer

Every output below is printed by `node deep/run-labs.mjs` or `node deep/bench.mjs` (runner steps after the main suite).

## 20. How Playwright works, and what it waits for

### 20.1 The moving parts

`npx playwright test` is a Node process that loads the config, collects tests, and starts **worker processes**. Each worker runs the Playwright library, which launches a browser and talks to it over a pipe: the Chrome DevTools Protocol for Chromium, and Playwright's own protocols for its patched Firefox and WebKit builds. Inside one browser, each test gets a **browser context** (an isolated profile: cookies, storage, cache, permissions) and pages inside it. Your test code never touches the DOM directly: every `locator.click()` is a message to the browser side, where Playwright's injected script finds the element, checks it, and acts.

That design explains the costs measured in §28 (contexts are almost free, browsers are not) and why locators are lazy descriptions, re-resolved on every action and assertion.

### 20.2 Actionability, with the call log

Before a click, Playwright waits until the element is **attached, visible, stable** (not moving between two animation frames), **enabled**, and **receives events** (no other element on top at the click point). The labs make each check fail:

```
covered for ever, click({ timeout: 1000 }):
    locator.click: Timeout 1000ms exceeded.
    Call log:
      - waiting for getByRole('button', { name: 'Buy' })
        - locator resolved to <button>Buy</button>
      - attempting click action
        2 × waiting for element to be visible, enabled and stable
          - element is visible, enabled and stable
          - scrolling into view if needed
          - done scrolling
          - <div class="overlay"></div> intercepts pointer events
        - retrying click action
        - waiting 20ms
disabled button:   - element is not enabled  | - retrying click action
animated button:   - element is not stable   | - retrying click action
```

**Read the call log first** when an action times out: it names the failing check and the element in the way. Between attempts Playwright backs off: the lab's 4-second call log shows waits of `20, 100, 500` ms (repeated identical lines are collapsed into "N ×"). One consequence: an overlay that disappeared after 400 ms still made the click take **899 ms**, because the next attempt came at the end of a back-off wait. Lots of brief overlays (toasts, cookie banners, spinners) add up across a suite.

### 20.3 Escape hatches, and why they're dangerous

```
click({ force: true }) on a covered button: skips the checks, then clicks the POINT: button handler 0, overlay handler 1
click({ trial: true }) runs the checks without clicking: throws (locator.click: Timeout 600ms exceeded.)
dispatchEvent("click") fires the DOM event directly: button handler 1
```

`force: true` does **not** click the element: it skips the checks and clicks the screen coordinates, where the overlay received the click. `dispatchEvent` fires a synthetic event on the element, which "works" for a button no user could press, so a test can pass while the real bug ships. `trial: true` is the useful one: it runs the checks only, to assert "this would be clickable" without side effects.

### 20.4 Strictness

```
locator.click: Error: strict mode violation: getByRole('listitem') resolved to 3 elements:
    1) <li>Book</li> aka getByText('Book')
    2) <li>Cart</li> aka getByText('Cart')
    3) <li>Map</li> aka getByText('Map')
count() and all() are not strict: count = 3, texts = ["Book","Cart","Map"]
```

Actions and single-element assertions refuse ambiguous locators and suggest disambiguated ones (`aka getByText('Book')`). Methods that are about many elements (`count`, `all`, `allTextContents`, `toHaveCount`, `toHaveText([...])`) are not strict.

### 20.5 Retrying versus non-retrying assertions

```
expect(await locator.textContent()).toBe("ready"): failed at once: Expected: "ready" Received: "loading"
await expect(locator).toHaveText("ready"): passed after retrying for 287 ms
expect.poll(() => page.evaluate(...)).toBeGreaterThan(5): passed
expect(async () => { …several assertions… }).toPass(): passed on attempt 3
```

`await locator.textContent()` takes a snapshot, then `toBe` compares it once. Web-first assertions re-query until they pass or time out. For values that are not locators, `expect.poll(fn)` retries one function and one matcher, and `expect(async () => { … }).toPass()` retries a whole block of assertions (an eventually-consistent API, a file being written, an email arriving).

---

## 21. Network control in depth

### 21.1 Route precedence, `fallback` and `continue`

```
two handlers on one URL, B calls route.fallback(): B (registered second) → A (registered first)
same, but B calls route.continue(): B → the request went to the real server (A never ran)
```

Handlers run **last registered first**. `route.fallback()` hands the request to the next matching handler (so a general mock in a fixture and a specific override in a test compose); `route.continue()` sends it to the network and skips all remaining handlers; `fulfill` and `abort` end it. `context.route` applies to every page in the context (including pop-ups); `page.route` to one page. Requests handled by a **service worker** don't reach `page.route` at all: set `serviceWorkers: "block"` in `use` when the app registers one.

### 21.2 The `waitForResponse` race

```
listening after the click: missed: page.waitForResponse: Timeout 1000ms exceeded while waiting for event "response"
listening before the click: POST 201 {"id":4,"text":"early listener","done":false}
```

Events that already happened are not replayed. Create the promise **before** the action, then await it after: `const p = page.waitForResponse(pred); await button.click(); const res = await p;`. The same applies to `waitForRequest`, `waitForEvent("download" | "popup" | "filechooser")`.

### 21.3 HAR record and replay

```
recorded deep/.out/todos.har: GET /api/todos → 200 (the POST sent with recordPage.request is not in it: HARs record the PAGE's traffic)
replayed in a fresh namespace (server has 2 todos): page shows 3, including "only in the recording"
```

`page.routeFromHAR(file, { url: "**/api/**", update: true })` records real responses while the test runs; without `update` it replays them, and `notFound: "abort"` fails anything not in the file. The replayed page showed the recorded third todo although the server had only two. Uses: freeze a flaky third-party API, test against production-shaped data locally, reproduce a customer's session from a HAR exported in DevTools. Re-record deliberately (a script, not every test run), and review HARs for personal data and tokens before committing them.

### 21.4 WebSockets

```
page.routeWebSocket: the page sent "sku-123" and received {"echo":"sku-123","inStock":3}
```

`page.routeWebSocket(url, ws => …)` intercepts WebSocket connections. Without `ws.connectToServer()` the server is fully mocked (no network at all); with it, you can observe or rewrite messages in both directions. Live stock, chat, and price-update features become testable.

### 21.5 The browser clock

```
page.clock.install at 09:00: "Session expires in 15m 0s" → fastForward("05:00"): "Session expires in 10m 0s" → runFor(10 min): "Session expired"
setFixedTime: Date.now() in the page = 2030-06-01T12:00:00.000Z
```

`page.clock` fakes `Date`, timers and `requestAnimationFrame` inside the page. `install({ time })` then `fastForward` (jump, firing due timers once) or `runFor` (advance and fire every timer in between), `pauseAt` and `resume` for frame-by-frame control, `setFixedTime` when only `Date` matters. Session timeouts, countdowns, "sale ends in", inactivity logout and polling become instant and deterministic. Install the clock before the page loads (the lab installs it before `setContent`).

---

## 22. Fixtures in depth

The lab's fixtures log their own lifecycle over two tests in one worker:

```
setup    consoleGuard (auto)
setup    workerDb (scope: worker, workerIndex 4)
setup    user (depends on workerDb)
setup    cart (depends on user)
body     test 1 (cart = [])
teardown cart
teardown user
teardown consoleGuard (auto)
setup    consoleGuard (auto)
setup    user (depends on workerDb)
body     test 2 (user = Ada, greeting = "hi from the project config")
teardown user
teardown consoleGuard (auto)
afterAll hook
teardown workerDb (after the last test of this worker)
```

- Fixtures are set up **on demand** in dependency order and torn down in **reverse** order; `unused` was never requested and never ran.
- **Auto** fixtures run for every test, first.
- **Worker-scoped** fixtures are created once per worker, when the first test needs them, and torn down after the worker's last test, even after `afterAll`. Use them for expensive shared resources (a database connection, a seeded tenant); never put per-test state in them.
- **Option** fixtures (`greeting: ["default", { option: true }]`) can be set per project in the config, which is how one suite runs per shop, locale or user role: the project set `"hi from the project config"`.
- Teardown code after `await use()` runs even when the test fails, so cleanup lives with setup.

---

## 23. Parallelism, retries and sharding

```
a failing test replaces the worker (workers: 1):
    "one": passed, workerIndex 0, beforeAll had run 1× in this worker
    "two fails": failed, workerIndex 0
    "three": passed, workerIndex 1, beforeAll had run 1× in this worker
describe.configure({ mode: "serial" }):
    "step 1: create the order": expected
    "step 2: pay (fails)": unexpected
    "step 3: confirmation email": skipped
retries=1, fails on attempt 0 only: exit 0, test status "flaky", stats {"expected":0,"skipped":0,"unexpected":0,"flaky":1}
--repeat-each=3: exit 1, 3 runs: expected, unexpected, expected
--shard: 1/2 gets 6 tests, 2/2 gets 5   (whole files per shard without fullyParallel)
```

- **After any failure, the worker is thrown away** and a new one (new `workerIndex`, new browser, `beforeAll` and worker fixtures run again) continues. A test can therefore never inherit a broken browser from a failed one, and module-level state in a spec file resets after failures, which is why module-level state is a bug source.
- **Serial mode** skips the rest of the group after a failure: the confirmation-email test never ran. Use it only for genuinely sequential journeys; prefer independent tests with data created per test.
- **Retries turn failures into "flaky"** and exit 0. Treat "flaky" as a failure that hasn't been fixed yet: `--fail-on-flaky-tests` makes CI fail on it, and the HTML report lists flaky tests separately.
- `--repeat-each=N` runs every test N times in one go: the quickest way to measure a flake rate before and after a fix. `--last-failed` re-runs only the previous failures; `--only-changed` runs tests in files changed since a git ref.
- **Sharding** splits by file unless `fullyParallel` is on (then by test). Sharded CI jobs write `blob` reports and `npx playwright merge-reports` combines them into one HTML report.

---

## 24. Authentication at scale

```
account page: "Welcome, Ada" with no login step
storageState file: cookies [session httpOnly=true sameSite=Lax], origins [http://localhost:4174: localStorage recentlyViewed]
localStorage restored too: ["sku-1","sku-2"]
```

The lab config has a `setup` project (`auth.setup.js` logs in through the real UI once and saves `storageState`) and an `authenticated` project with `dependencies: ["setup"]` and `use: { storageState: "deep/.auth/user.json" }`. Every context in that project starts with the saved cookies (including `HttpOnly` ones) and localStorage. IndexedDB is not saved by default; Playwright can include it with `storageState({ indexedDB: true })` for apps that keep auth tokens there.

At scale: one setup project per role (customer, staff, guest with a cart), files under a gitignored folder (they contain live session tokens), a test that the session is still valid before the suite runs, and a separate small spec that exercises the real login UI. For tests that change account state (address book, password), create a fresh user per worker through an API (a worker-scoped fixture) instead of sharing one account across parallel tests.

---

## 25. Debugging and traces

```
--trace=on: 10 KB trace.zip with 10 files
    *.trace (actions, DOM snapshots): 3 · *.network: 2 · *.stacks: 2 · screencast/ frames: 1 · src/ (test source): 1 · resources/: 0 · attachments/: 1
```

A trace is a zip of event logs: every action with before/after DOM snapshots (`*.trace`), network traffic (`*.network`), source locations (`*.stacks`), screencast frames, the test source, and resources (images, CSS, response bodies) needed to render the snapshots. `npx playwright show-trace trace.zip` (or trace.playwright.dev, which runs locally in your browser) replays it with time-travel. Practical settings: `trace: "on-first-retry"` in CI (a failure, then a traced retry), `retain-on-failure` when retries are off, and `--trace=on` locally while investigating.

Other tools worth knowing: `DEBUG=pw:api` prints every API call with its call log to stderr; `test.step("place order", async () => {…})` groups actions in reports and traces (and `{ box: true }` points errors at the step call); `page.on("console")` and `page.on("pageerror")` turned into an auto fixture catch broken scripts the UI hides:

```
console guard fixture: exit 1, although the visible UI assertion passed
    Error: the page reported errors
    +   "console.error: payment widget failed to load",
    +   "uncaught: undefinedFunction is not defined",
```

`expect.soft` keeps a test running after a failed assertion and reports all of them at the end (`2 errors reported in ONE run`): use it for checklists of independent facts on one page, not for steps that depend on each other.

---

## 26. Visual testing in depth

```
visual: baseline run exit 0; after a 2px padding change exit 1
    Expected an image 236px by 54px, received 240px by 58px. 1628 pixels (ratio 0.12 of all image pixels) are different.
    attachments: card-expected.png, card-actual.png, card-diff.png, error-context
```

`toHaveScreenshot` takes screenshots until two consecutive ones are identical (so in-flight rendering settles), then compares with the baseline using a per-pixel colour threshold (`threshold`, default 0.2) and a budget of differing pixels (`maxDiffPixels` / `maxDiffPixelRatio`). By default it disables CSS animations and hides the text caret. On failure it attaches expected, actual and diff images, which the HTML report shows side by side. A 2-pixel padding change failed the comparison outright because the element's size changed.

Rules that keep visual tests trustworthy: snapshot components or regions, not whole pages; mask or stub dynamic content (`mask: [locator]`, a fixed clock, mocked data); generate and compare baselines in one environment (the Playwright Docker image in CI), since names carry the platform (`card-chromium-darwin.png` in the main suite) and font rendering differs; review diffs in the report before running `--update-snapshots`.

---

## 27. Accessibility in depth

### 27.1 ARIA snapshots

```
- navigation "Main":
  - link "Home":
    - /url: /
  - link "Todos":
    - /url: /todos.html
  …
toMatchAriaSnapshot with the expected tree: passed (structure and names, not pixels or CSS)
```

`locator.ariaSnapshot()` returns the accessibility tree as YAML (roles, names, states, link URLs), and `toMatchAriaSnapshot` compares a subtree against an expected template, where omitted details (like `/url`) are ignored and regexes are allowed. It is a structural snapshot that survives restyling but catches a renamed button, a lost heading level, or a link that stopped being a link: a strong complement to role-based locators.

### 27.2 axe, read carefully

```
violations (3):
    color-contrast   impact serious   nodes 1  Elements must meet minimum color contrast ratio thresholds
    image-alt        impact critical  nodes 1  Images must have alternative text
    link-name        impact serious   nodes 1  Links must have discernible text
incomplete ("needs review", not failures): none; passes: 10 rules
include("h1") only: 0 violations
disableRules(["color-contrast"]): image-alt, link-name
the placeholder-only input PASSED the label rule: true
duplicate ids were not reported: axe 4.14 tags duplicate-id as deprecated and wcag2a-obsolete (WCAG 2.2 removed success criterion 4.1.1 Parsing)
```

The page had five problems; axe reported three. A placeholder counts as an accessible name for axe's `label` rule (but it disappears as the user types, so it is still a poor label), and duplicate ids are no longer checked since WCAG 2.2 made that criterion obsolete (duplicate ids still break `aria-labelledby` and `<label for>`, and `duplicate-id-aria` still catches those). Automated rules find roughly the mechanical issues; keyboard journeys (§12) and screen-reader review find the rest. Treat `incomplete` results as items to check by hand, scope scans with `include`/`exclude` for third-party widgets you don't own, and record any `disableRules` with a ticket.

---

## 28. Where E2E time goes

`deep/bench.mjs`:

| Operation | Time |
|-----------|------|
| `chromium.launch()` (headless shell, the default) | 94 ms |
| `chromium.launch({ channel: "chromium" })` (full browser in new headless mode) | 294 ms |
| `browser.newContext()` (per test) | 1.3 ms |
| `context.newPage()` | 35.0 ms |
| `page.setContent(small HTML)` | 6.4 ms |
| main suite, default workers | 4.2 s |
| main suite, `--workers=1` | 13.9 s |

- **Contexts are nearly free**, so per-test isolation costs nothing; browsers are relaunched only per worker (and after failures, §23).
- The default headless browser is Chromium's lighter **headless shell**; `channel: "chromium"` runs the full browser in new headless mode, three times slower to launch but closer to what users run (some rendering and media features differ). Choose deliberately for visual tests.
- Most real time is **the application**: navigation, API calls, rendering. Seed data through APIs instead of UI steps, log in once (§24), block irrelevant third-party requests, and keep the E2E layer to the critical journeys.
- Workers scale until the app server or the machine saturates: the suite took 3.3× longer on one worker.

---

## 29. Architecture of a large E2E suite

- **Layers**: specs describe journeys; page objects or components (§7) own locators; fixtures (§22) own setup, data and auth; API clients create and clean data; nothing in specs knows a selector or a URL path.
- **Test data**: create what each test needs through APIs with unique names (namespacing, as this suite's `X-Namespace` header does), clean up in fixture teardown, never depend on data another test created.
- **Environments**: one config, many projects (shop, locale, device, role) via option fixtures and env vars; `baseURL` per environment; a smoke tag for deploy gates and the full run nightly.
- **Flake policy**: retries on in CI but `--fail-on-flaky-tests` (or a dashboard of flaky tests) so flakiness is visible; a quarantine tag with an owner and a ticket; `--repeat-each` before un-quarantining.
- **Observability**: traces on retry, console and page-error guards, HAR or network logs on failure, junit and HTML reporters, report artifacts kept per build.
- **Ownership**: E2E tests that only QA can fix rot. Teams own the journeys of the features they ship, and the suite runs in their PR pipelines (topic 29).

---

## 30. Expert cheat sheet

```
model       runner → workers → browser (CDP / patched protocols) → context per test → pages · locators re-resolve every time
actionable  attached · visible · stable · enabled · receives events · back-off 20/100/500 ms · READ THE CALL LOG
escape      force: clicks the point (covered element still gets nothing) · dispatchEvent bypasses users · trial = checks only
strict      one element for actions · count/all/allTextContents not strict · error suggests disambiguated locators
assert      expect(locator) retries · expect(value) doesn't · expect.poll(fn) · expect(async () => {…}).toPass() · expect.soft
routes      last registered runs first · fallback → next handler · continue → network · context.route · serviceWorkers: "block"
events      create waitForResponse/Request/Event promise BEFORE the action
HAR         routeFromHAR(file, { update: true }) records page traffic · replay with notFound: "abort" · scrub secrets
ws/clock    page.routeWebSocket (mock or proxy) · page.clock.install/fastForward/runFor/setFixedTime before load
fixtures    lazy · dependency order · reverse teardown · auto first · worker scope once per worker · option fixtures per project
workers     failure → new worker, beforeAll again · serial skips the rest · retries → "flaky" (exit 0) · --fail-on-flaky-tests
run         --repeat-each N · --last-failed · --only-changed · --shard i/n + merge-reports · --max-failures
auth        setup project + dependencies + storageState (cookies incl. HttpOnly + localStorage; indexedDB opt-in) · user per worker
debug       trace on-first-retry · show-trace · DEBUG=pw:api · test.step · console/pageerror guard fixture
visual      stable double screenshot · threshold 0.2 + maxDiffPixels · animations off, caret hidden · expected/actual/diff
a11y        ariaSnapshot / toMatchAriaSnapshot · axe: placeholder passes label, duplicate-id obsolete · incomplete = review
speed       context ~1 ms, page ~35 ms, launch ~100 ms (shell) / ~300 ms (full) · workers 3.3× · seed via API, log in once
```

---

## 31. Expert exercises

23. **Actionability catalogue.** Build a page with one element per failure mode (detached, hidden, zero-size, covered, animating, disabled, `inert`, outside the viewport in a scroll container) and record the call log line Playwright prints for each.
24. **Route composition.** Write a fixture that mocks all third-party domains (`**/analytics/**`, fonts, tag manager) with `fallback()`, so individual tests can override one endpoint on top; prove the order with a log.
25. **Race audit.** Find every `waitForResponse`/`waitForEvent` in `tests/` and make each start before its action; add a lint rule or helper (`await Promise.all([...])` or a `clickAndWaitFor` page-object method).
26. **HAR workflow.** Script `npm run record:har` that refreshes HARs for the todos API, scrubs cookies and tokens, and a test project that runs entirely from HARs with `notFound: "abort"`.
27. **Session expiry.** Using `page.clock`, test that the account page warns two minutes before a 15-minute session expires and logs out at expiry (add both features to the app).
28. **Roles.** Add an `admin` user and a staff-only page; create `setup-customer` and `setup-admin` projects and run the same spec under both with different expectations via an option fixture.
29. **Flake budget.** Make a deliberately racy test, measure its failure rate with `--repeat-each=50`, fix it, re-measure, and add `--fail-on-flaky-tests` to the CI script.
30. **Shard and merge.** Run the main suite as three shards with the blob reporter into separate folders, then `merge-reports` into one HTML report; compare total wall time with one machine.
31. **Accessibility gate.** Add `toMatchAriaSnapshot` for the header and the todo list, and an axe scan per page in an auto fixture that fails on `serious` or `critical` violations only.
32. **Headless shell versus full Chromium.** Run the visual tests under both (`channel: "chromium"` in a project) and document every difference in rendering and timing.

---

## Further reading

- Actionability checks: https://playwright.dev/docs/actionability
- Network: routing, HAR, WebSockets: https://playwright.dev/docs/network and https://playwright.dev/docs/mock
- Clock: https://playwright.dev/docs/clock
- Fixtures (scopes, auto, options, box): https://playwright.dev/docs/test-fixtures
- Parallelism, retries, sharding: https://playwright.dev/docs/test-parallel , https://playwright.dev/docs/test-retries , https://playwright.dev/docs/test-sharding
- Authentication with setup projects: https://playwright.dev/docs/auth
- Trace viewer: https://playwright.dev/docs/trace-viewer
- Visual comparisons: https://playwright.dev/docs/test-snapshots
- ARIA snapshots: https://playwright.dev/docs/aria-snapshots

## Further reading (foundations)

- Playwright docs, start here: https://playwright.dev/docs/intro
- Locators: https://playwright.dev/docs/locators
- Assertions: https://playwright.dev/docs/test-assertions
- Fixtures: https://playwright.dev/docs/test-fixtures
- Page objects: https://playwright.dev/docs/pom
- Authentication: https://playwright.dev/docs/auth
- Network: https://playwright.dev/docs/network
- Trace viewer: https://playwright.dev/docs/trace-viewer
- Best practices: https://playwright.dev/docs/best-practices
- axe-core/playwright: https://playwright.dev/docs/accessibility-testing
