// =====================================================================
// React + Redux behaviour checks in jsdom. Run: node behaviour-check.js (after node build.js)
// =====================================================================
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "http://localhost/", pretendToBeVisual: true });
const { window } = dom;
globalThis.window = window;
globalThis.document = window.document;
for (const key of ["HTMLElement", "HTMLInputElement", "Event", "MouseEvent", "Node", "getComputedStyle"]) globalThis[key] = window[key];
Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { Provider } = await import("react-redux");
const act = React.act ?? (await import("react-dom/test-utils")).act;
const mod = await import("./dist/store.cjs");
const R = mod.default ?? mod;
const h = React.createElement;

const container = document.getElementById("root");
let root;
async function render(element) {
  if (root) await act(() => root.unmount());
  root = createRoot(container);
  await act(() => root.render(element));
}
const $ = s => container.querySelector(s);
const $$ = s => [...container.querySelectorAll(s)];
const byText = (text, sel = "button") => $$(sel).find(el => el.textContent.trim().startsWith(text));
const click = el => act(() => el.click());
function type(input, value) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  return act(() => { setter.call(input, value); input.dispatchEvent(new window.Event("input", { bubbles: true })); });
}
let passed = 0;
const ok = label => { passed++; console.log(`✔ ${label}`); };

// A deferred api so async timing is under our control
function deferred() { let resolve, reject; const promise = new Promise((res, rej) => { resolve = res; reject = rej; }); return { promise, resolve, reject }; }

// §7 Hooks: the component and the store agree
R.resetTodoIds();
let store = R.makeStore({});
await render(h(Provider, { store }, h(R.TodoApp)));
await type($("input[aria-label='New todo']"), "Learn Redux");
await click(byText("Add"));
assert.equal(store.getState().todos.items.length, 1, "dispatch reached the store");
assert.ok($("li").textContent.includes("Learn Redux"), "component re-rendered from the store");
await click($("input[type=checkbox]"));
assert.equal(store.getState().todos.items[0].done, true);
assert.equal($(".stats").textContent, "0 left / 1 total");
await click(byText("active"));
assert.equal($$("li").length, 0);
ok("TodoApp: useDispatch updates the store, useSelector re-renders the view");

// §7 connect(): mapStateToProps + object mapDispatchToProps + ownProps
await render(h(Provider, { store }, h(R.LegacyStatsBar, { label: "Open" })));
assert.ok($(".legacy span").textContent.startsWith("Open: 0 of 1 open"));
await click(byText("add via connect"));
assert.equal(store.getState().todos.items.length, 2);
assert.ok($(".legacy span").textContent.includes("1 of 2 open"));
ok("connect(): state → props, action creators bound to dispatch, ownProps");

// §7 useSelector equality: which subscribers re-render on an UNRELATED store change
R.renderCounts.naive = R.renderCounts.shallow = R.renderCounts.primitive = 0;
// react-redux 8.1+ warns in development when a selector returns a new reference for the same state.
// Capture it: the warning IS the lesson.
const warnings = [];
const originalWarn = console.warn;
console.warn = (...a) => warnings.push(String(a[0]));
await render(h(Provider, { store }, h("div", null, h(R.NaiveSubscriber), h(R.ShallowSubscriber), h(R.PrimitiveSubscriber))));
console.warn = originalWarn;
assert.ok(warnings.some(w => w.includes("returned a different result")), "react-redux flagged the unstable selector");
const base = { ...R.renderCounts };
await act(() => { store.dispatch(R.itemAdded({ sku: "A", name: "Novel", price: 20 })); });   // cart change, todos untouched
assert.equal(R.renderCounts.naive - base.naive, 1, "naive selector (new object) re-rendered");
assert.equal(R.renderCounts.shallow - base.shallow, 0, "shallowEqual prevented the re-render");
assert.equal(R.renderCounts.primitive - base.primitive, 0, "primitive selector prevented the re-render");
ok("useSelector: object-returning selector re-renders on every change; shallowEqual/primitive don't");

// §8 Slice + memoized selectors through the UI
await render(h(Provider, { store }, h(R.CartPanel)));
await click(byText("Add Novel"));
await click(byText("Add Atlas"));
await click(byText("10% off"));
assert.equal($("[data-testid=total]").textContent, "3 items, total $81.00");   // 2 novels already in store from above + atlas = (40+50)*0.9
await click($("button[aria-label='remove Atlas']"));
assert.equal($("[data-testid=total]").textContent, "2 items, total $36.00");
ok("CartPanel: createSlice actions and createSelector totals");

// §8 Async thunk from a component with a deferred fake api
const d = deferred();
store = R.makeStore({ api: { getUsers: () => d.promise } });
await render(h(Provider, { store }, h(R.UsersPanel)));
assert.equal($("[role=status]").textContent, "Loading…", "effect dispatched fetchUsers on mount");
await act(async () => { d.resolve([{ id: 1, name: "Ada", role: "admin" }]); });
assert.ok($("li").textContent.includes("Ada"));
assert.equal(store.getState().users.status, "success");
ok("UsersPanel: createAsyncThunk pending → fulfilled rendered via useSelector");

// §11 Typed hooks + slice from TypeScript
await render(h(Provider, { store }, h(R.PrefsPanel)));
await click(byText("toggle theme"));
await click(byText("bigger"));
assert.ok($(".prefs").classList.contains("dark"));
assert.equal(store.getState().prefs.fontSize, 16);
ok("PrefsPanel: useAppSelector/useAppDispatch with a typed slice");

await act(() => root.unmount());
console.log(`\nBehaviour checks passed: ${passed}`);
