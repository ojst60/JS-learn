// README §20: react-redux 8.1.3 + React 18.3.1 in depth, in jsdom: selector runs vs renders per dispatch,
// zombie children (hooks vs connect), batching, and what connect's top-down subscriptions buy.
// Run: node deep/react-redux.mjs   (from 23-redux)
import { JSDOM } from "jsdom";
import { createRequire } from "node:module";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const require = createRequire(import.meta.url);            // react, react-dom and react-redux 8 are CommonJS
const React = require("react");
const { createRoot } = require("react-dom/client");
const { Provider, useSelector, useDispatch, connect } = require("react-redux");
const { configureStore, createSlice } = require("@reduxjs/toolkit");
const h = React.createElement;
const act = React.act;
const out = (...a) => console.log(...a);

async function mount(store, element) {
  const el = document.createElement("div");
  document.body.append(el);
  const root = createRoot(el);
  await act(async () => root.render(h(Provider, { store }, element)));
  return { el, root };
}

const rowsSlice = createSlice({
  name: "rows",
  initialState: { byId: {}, ids: [], unrelated: 0 },
  reducers: {
    seeded(state, action) { for (let i = 0; i < action.payload; i++) { state.byId[i] = { id: i, text: `row ${i}`, qty: 1 }; state.ids.push(i); } },
    qtyBumped(state, action) { state.byId[action.payload].qty++; },
    removed(state, action) { delete state.byId[action.payload]; state.ids = state.ids.filter((id) => id !== action.payload); },
    unrelatedChanged(state) { state.unrelated++; },
  },
});
const A = rowsSlice.actions;
const makeStore = (n) => {
  const store = configureStore({ reducer: rowsSlice.reducer, middleware: (gdm) => gdm({ immutableCheck: false, serializableCheck: false }) });
  store.dispatch(A.seeded(n));
  return store;
};

out("--- §20.1 every dispatch runs every mounted selector; only changed results re-render ---");
{
  const N = 1000;
  const store = makeStore(N);
  let selectorRuns = 0, renders = 0;
  function Row({ id }) {
    const row = useSelector((s) => { selectorRuns++; return s.byId[id]; });
    renders++;
    return h("li", null, `${row.text} × ${row.qty}`);
  }
  function List() { const ids = useSelector((s) => s.ids); return h("ul", null, ids.map((id) => h(Row, { key: id, id }))); }
  await mount(store, h(List));
  const measure = async (label, action) => {
    selectorRuns = 0; renders = 0;
    const t0 = performance.now();
    await act(async () => store.dispatch(action));
    out(`  ${label.padEnd(36)} selector runs ${String(selectorRuns).padStart(5)}, row renders ${String(renders).padStart(4)}, ${(performance.now() - t0).toFixed(1)} ms`);
  };
  out(`${N} mounted rows, each with useSelector(s => s.byId[id]):`);
  await measure("unrelated field changed", A.unrelatedChanged());
  await measure("one row's qty changed", A.qtyBumped(5));

  let expensiveRuns = 0;
  function Badge() { const n = useSelector((s) => { expensiveRuns++; return Object.values(s.byId).filter((r) => r.qty > 1).length; }); return h("b", null, n); }
  const many = Array.from({ length: 200 }, (_, i) => h(Badge, { key: i }));
  const store2 = makeStore(N);
  await mount(store2, h("div", null, many));
  expensiveRuns = 0;
  const t0 = performance.now();
  await act(async () => store2.dispatch(A.unrelatedChanged()));
  out(`  200 badges, each with an unmemoized O(n) selector over ${N} rows: ${expensiveRuns} selector runs, ${(performance.now() - t0).toFixed(1)} ms for one unrelated dispatch`);
}

out("\n--- §20.2 zombie children: a child's selector runs with state where its item no longer exists ---");
{
  const store = makeStore(3);
  let throwsInSelector = 0, childRenders = 0;
  const consoleErrors = [];
  const origError = console.error;
  console.error = (...args) => consoleErrors.push(String(args[0]).split("\n")[0]);
  function Child({ id }) {
    const text = useSelector((s) => { try { return s.byId[id].text; } catch (e) { throwsInSelector++; throw e; } });
    childRenders++;
    return h("li", null, text);
  }
  function Parent() { const ids = useSelector((s) => s.ids); return h("ul", null, ids.map((id) => h(Child, { key: id, id }))); }
  const { el } = await mount(store, h(Parent));
  let surfaced = null;
  try { await act(async () => store.dispatch(A.removed(1))); } catch (e) { surfaced = e; }
  console.error = origError;
  out(`hooks: Child(1)'s selector threw ${throwsInSelector}× (TypeError reading .text of undefined) during the store-change check`);
  out(`hooks: error surfaced to the app: ${surfaced ? surfaced.message : "none"}, console.error calls: ${consoleErrors.length}, DOM now: ${el.textContent}`);
  out("→ react-redux 8 (useSyncExternalStore) treats a throwing selector as 'changed' and re-renders; the parent's render unmounts the child first, so the error is swallowed — but your selector still ran on stale props");

  const store2 = makeStore(3);
  let mapStateRuns = 0, mapStateThrows = 0;
  const ConnectedChild = connect((s, own) => { mapStateRuns++; try { return { text: s.byId[own.id].text }; } catch (e) { mapStateThrows++; throw e; } })(({ text }) => h("li", null, text));
  const ConnectedParent = connect((s) => ({ ids: s.ids }))(({ ids }) => h("ul", null, ids.map((id) => h(ConnectedChild, { key: id, id }))));
  const { el: el2 } = await mount(store2, h(ConnectedParent));
  mapStateRuns = 0;
  await act(async () => store2.dispatch(A.removed(1)));
  out(`connect: child mapState threw ${mapStateThrows}×, ran ${mapStateRuns}× after the removal; DOM now: ${el2.textContent}`);
  out("→ connect nests subscriptions so parents are notified before children: removed children are unmounted before their mapState can run");
}

out("\n--- §20.3 batching ---");
{
  const store = makeStore(1);
  let renders = 0, notifications = 0;
  store.subscribe(() => notifications++);
  function View() { const qty = useSelector((s) => s.byId[0].qty); renders++; return h("span", null, qty); }
  const { el } = await mount(store, h(View));
  renders = 0;
  await act(async () => { store.dispatch(A.qtyBumped(0)); store.dispatch(A.qtyBumped(0)); store.dispatch(A.qtyBumped(0)); });
  out(`3 dispatches in one synchronous block: store listeners notified ${notifications}×, component rendered ${renders}×, shows ${el.textContent}`);
  out("→ React 18 batches the three updates into one render; react-redux's batch() is unnecessary with React 18 (it is still exported for React 17)");
}
