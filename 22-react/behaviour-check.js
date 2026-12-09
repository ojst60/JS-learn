// =====================================================================
// Behaviour checks in Node with jsdom: a real DOM, real React root, real
// events. This is what Testing Library (topic 24) wraps in a friendlier API;
// seeing it raw shows what `render`, `fireEvent`, and `act` actually do.
// Run: node behaviour-check.js   (after node build.js)
// =====================================================================
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

// 1. Build a document BEFORE importing react-dom (it checks for `window` when it loads)
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div><div id="modal-root"></div></body></html>', {
  url: "http://localhost/",
  pretendToBeVisual: true,
});
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
for (const key of ["HTMLElement", "HTMLInputElement", "HTMLFormElement", "Event", "MouseEvent", "KeyboardEvent", "Node", "getComputedStyle"]) {
  globalThis[key] = window[key];
}
Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;   // tells React we will wrap updates in act()

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { MemoryRouter } = await import("react-router-dom");
const act = React.act ?? (await import("react-dom/test-utils")).act;
const mod = await import("./dist/components.cjs");
const C = mod.default ?? mod;
const h = React.createElement;

// Helpers (Testing Library gives you nicer versions of all of these)
const container = document.getElementById("root");
let root;
async function render(element) {
  if (root) await act(() => root.unmount());
  root = createRoot(container);
  await act(() => root.render(element));
}
const $ = sel => container.querySelector(sel);
const $$ = sel => [...container.querySelectorAll(sel)];
const byText = (text, sel = "button") => $$(sel).find(el => el.textContent.trim().startsWith(text));
const click = el => act(() => el.click());
function type(input, value) {                  // React tracks the native setter; bypass it so the input event registers
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  return act(() => { setter.call(input, value); input.dispatchEvent(new window.Event("input", { bubbles: true })); });
}
const flush = () => act(async () => { await new Promise(r => setTimeout(r, 20)); });
let passed = 0;
const ok = label => { passed++; console.log(`✔ ${label}`); };

// §5 Counter: clicks, functional vs stale updates
await render(h(C.Counter, { initial: 0, step: 2 }));
await click(byText("+2"));
assert.equal($("output").textContent, "2");
await click(byText("+4 (functional)"));
assert.equal($("output").textContent, "6");
await click(byText("+4? (stale)"));
assert.equal($("output").textContent, "8", "stale closure applies only one +2");
assert.equal($(".hint").textContent.trim(), "even");
ok("Counter: functional updates batch, stale updates don't");

// §5 TodoList: type, submit, toggle, remove, filter
await render(h(C.TodoList, { initialTodos: [{ id: 1, text: "Read", done: false }] }));
await type($("input[aria-label='New todo']"), "Write tests");
await click(byText("Add"));
assert.deepEqual($$("li").map(li => li.textContent.replace("✕", "").trim()), ["Read", "Write tests"]);
assert.equal($("input[aria-label='New todo']").value, "", "input cleared after submit");
await click($$("input[type=checkbox]")[0]);
assert.equal($$("li.done").length, 1);
assert.equal($(".summary").textContent, "1 left");
await click(byText("done"));
assert.deepEqual($$("li").map(li => li.textContent.includes("Read")), [true]);
await click(byText("all"));
await click($("button[aria-label='remove Read']"));
assert.equal($$("li").length, 1);
ok("TodoList: controlled input, submit, toggle, filter, remove");

// §6 Effects: cleanup runs on unmount
C.effectLog.mounted = 0; C.effectLog.cleaned = 0;
await render(h(C.Clock, { tickMs: 5 }));
assert.equal(C.effectLog.mounted, 1);
await render(h("p", null, "something else"));   // unmounts the Clock
assert.equal(C.effectLog.cleaned, 1);
ok("Clock: effect ran once and cleanup ran on unmount");

// §16 Data fetching with an injected fake fetch (no network). The fake returns a promise WE
// resolve, so the loading state can be asserted before the response arrives, and the
// response is resolved inside act() so React applies the resulting state update there.
function deferredFetch() {
  let resolve;
  const impl = () => new Promise(r => { resolve = r; });
  return { impl, respond: value => act(async () => { resolve(value); }) };
}
{
  const fetchA = deferredFetch();
  await render(h(C.UserLoader, { url: "/users", fetchImpl: fetchA.impl }));
  assert.equal($("[role=status]").textContent, "Loading…");
  await fetchA.respond({ ok: true, json: async () => [{ id: 1, name: "Ada", role: "admin" }] });
  assert.ok($("li").textContent.includes("Ada"));

  const fetchB = deferredFetch();
  await render(h(C.UserLoader, { url: "/users", fetchImpl: fetchB.impl }));
  await fetchB.respond({ ok: false, status: 500 });
  assert.equal($("[role=alert]").textContent, "Failed: HTTP 500");
  ok("UserLoader: loading → success / error states");
}

// §8 Context toggles through the tree
await render(h(C.ThemeProvider, null, h(C.ThemedBox)));
assert.equal($(".box").dataset.theme, "light");
await click(byText("toggle theme"));
assert.equal($(".box").dataset.theme, "dark");
ok("Context: toggle updates consumers");

// §9 useReducer through the UI
await render(h(C.Cart));
await click(byText("Add Novel"));
await click(byText("Add Novel"));
await click(byText("Add Atlas"));
await click(byText("10% off"));
assert.equal($("[data-testid=total]").textContent.trim(), "Total: $81.00");   // (40 + 50) * 0.9
await click($("button[aria-label='remove Atlas']"));
assert.equal($("[data-testid=total]").textContent.trim(), "Total: $36.00");
ok("Cart: dispatches update the reducer state");

// §11 memo + useCallback: typing in the filter re-renders rows only when the list changes
await render(h(C.ExpensiveList));
const after30 = C.renderCounts.Row;
assert.equal(after30, 30);
await type($("input[aria-label='filter']"), "Item 1");
const filteredRows = $$("li").length;                 // Item 1, 10–19 → 11
assert.equal(filteredRows, 11);
await click($("li button"));                          // select one: parent state changes, props to rows don't
assert.equal(C.renderCounts.Row - after30, 0, "memo(Row) skipped re-render on unrelated parent state");
ok("ExpensiveList: memo rows did not re-render on select");

// §12 Error boundary catches and resets (React logs caught errors; silence console.error for this block)
{
  const original = console.error;
  console.error = () => {};
  await render(h(C.BombDemo));
  assert.ok($("p").textContent.includes("safe"));
  await click(byText("explode"));
  assert.ok($("[role=alert]").textContent.includes("Caught: 💥 boom"));
  await click(byText("reset"));
  assert.ok($("p").textContent.includes("safe"));
  console.error = original;
  ok("ErrorBoundary: fallback rendered, reset restored the child");
}

// §13 Portal renders outside the root
await render(h(C.ModalDemo));
assert.equal(document.querySelector("#modal-root [role=dialog]"), null);
await click(byText("open modal"));
assert.ok(document.querySelector("#modal-root [role=dialog]").textContent.includes("Portal content"));
await act(() => { document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
assert.equal(document.querySelector("#modal-root [role=dialog]"), null);
ok("Modal: portal content appears in #modal-root and Escape closes it");

// §11 lazy + Suspense
await render(h(C.LazyDemo));
await click(byText("load chart"));
await flush();
assert.equal($$(".bar").length, 5);
ok("LazyDemo: lazy chunk loaded and rendered after Suspense fallback");

// §15 Router: navigation and params
const future = { v7_startTransition: true, v7_relativeSplatPath: true };   // opt in to v7 behaviour, silences the upgrade warnings
await render(h(MemoryRouter, { initialEntries: ["/"], future }, h(C.AppRoutes)));
assert.ok($("h4").textContent.includes("Home"));
await click(byText("go to user 42"));
assert.equal($("h4").textContent, "User 42");
await click($$("a").find(a => a.textContent === "Users"));
assert.equal($("h4").textContent, "Users");
await type($("input[aria-label='search users']"), "2");
assert.deepEqual($$("li a").map(a => a.textContent), ["User 2"]);
ok("Router: navigate(), NavLink click, params, search params");

await act(() => root.unmount());
console.log(`\nBehaviour checks passed: ${passed}`);
