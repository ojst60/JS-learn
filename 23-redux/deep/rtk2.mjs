// README §25: what changes when you move from RTK 1.9 / Redux 4 / reselect 4 / Immer 9 (still common in existing apps)
// to RTK 2 / Redux 5 / reselect 5 / Immer 11. RTK 2.15 is installed under the npm alias "rtk2"
// (package.json: "rtk2": "npm:@reduxjs/toolkit@^2.15.0") so both generations run side by side.
// Run: node deep/rtk2.mjs   (from 23-redux)
import {
  configureStore, createSlice, createReducer, createAction, combineSlices, buildCreateSlice, asyncThunkCreator,
  createSelector, lruMemoize, weakMapMemoize, legacy_createStore, prepareAutoBatched, createNextState,
} from "rtk2";                                   // named ESM imports work: RTK 2 ships real ESM (1.9 needed a default import)
import { createRequire } from "node:module";

const out = (...a) => console.log(...a);
const tryIt = (label, fn) => { try { const r = fn(); out(`${label}: no error${r === undefined ? "" : ` → ${r}`}`); } catch (e) { out(`${label}: ${e.constructor.name}: ${e.message.split("\n")[0]}`); } };
const captureWarnings = (fn) => { const seen = []; const orig = console.warn; console.warn = (m) => seen.push(String(m).split("\n")[0]); try { fn(); } finally { console.warn = orig; } return seen; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const counter = (state = 0, action) => (action.type === "inc" ? state + 1 : state);

out("--- §25.1 Redux 5: stricter actions ---");
{
  const store = legacy_createStore(counter);
  tryIt("dispatch({ type: 42 })", () => store.dispatch({ type: 42 }));
  tryIt("dispatch(class instance)", () => store.dispatch(new (class Inc { constructor() { this.type = "inc"; } })()));
}

out("\n--- §25.2 RTK 2: removed APIs fail loudly ---");
{
  const reset = createAction("reset");
  tryIt("createSlice extraReducers object syntax", () => createSlice({ name: "x", initialState: 0, reducers: {}, extraReducers: { [reset.type]: () => 0 } }).reducer(undefined, { type: "init" }));
  tryIt("createReducer object syntax", () => createReducer(0, { [reset.type]: () => 0 }));
  tryIt("configureStore middleware as an array", () => configureStore({ reducer: counter, middleware: [] }));
  tryIt("configureStore enhancers as an array", () => configureStore({ reducer: counter, enhancers: [] }));
}

out("\n--- §25.3 RTK 2 includes autoBatchEnhancer by default ---");
{
  const ticks = createSlice({ name: "ticks", initialState: 0, reducers: { tick: { reducer: (s) => s + 1, prepare: prepareAutoBatched() } } });
  const store = configureStore({ reducer: ticks.reducer });
  let notifications = 0;
  store.subscribe(() => notifications++);
  for (let i = 0; i < 100; i++) store.dispatch(ticks.actions.tick());
  const sync = notifications;
  await sleep(20);
  out(`100 auto-batched actions with no enhancer configured: ${sync} notifications synchronously, ${notifications} after a tick`);
}

out("\n--- §25.4 slice selectors, combineSlices + inject (code splitting), create.asyncThunk ---");
{
  const cart = createSlice({
    name: "cart",
    initialState: { items: [] },
    reducers: (create) => ({ added: create.reducer((s, a) => { s.items.push(a.payload); }) }),
    selectors: { selectCount: (s) => s.items.length },                   // receive the SLICE state
  });
  const rootReducer = combineSlices(cart);
  const store = configureStore({ reducer: rootReducer });
  store.dispatch(cart.actions.added("book"));
  out(`cart.selectors.selectCount(rootState) = ${cart.selectors.selectCount(store.getState())}  (the slice knows where it lives: reducerPath "${cart.reducerPath}")`);

  const createAppSlice = buildCreateSlice({ creators: { asyncThunk: asyncThunkCreator } });
  const reviews = createAppSlice({
    name: "reviews",
    initialState: { list: [], status: "idle" },
    reducers: (create) => ({
      load: create.asyncThunk(async (sku) => [`${sku}: great`, `${sku}: fits well`], {
        pending: (s) => { s.status = "loading"; },
        fulfilled: (s, a) => { s.status = "idle"; s.list = a.payload; },
      }),
    }),
  });
  out(`before inject, state keys: ${Object.keys(store.getState()).join(", ")}`);
  rootReducer.inject(reviews);                                            // lazy-loaded feature
  store.dispatch({ type: "any" });
  await store.dispatch(reviews.actions.load("book"));
  out(`after inject + create.asyncThunk: ${JSON.stringify(store.getState().reviews)}`);
}

out("\n--- §25.5 reselect 5: weakMapMemoize default and development checks ---");
{
  const items = Array.from({ length: 300 }, (_, i) => ({ id: i, category: ["fiction", "history"][i % 2] }));
  const state = { items };
  const byCategory = createSelector([(s) => s.items, (_s, c) => c], (list, c) => list.filter((p) => p.category === c));
  for (let i = 0; i < 3; i++) { byCategory(state, "fiction"); byCategory(state, "history"); }
  out(`shared selector, 6 calls alternating two arguments: recomputations = ${byCategory.recomputations()} (reselect 4 gave 6)`);
  const lru = createSelector([(s) => s.items, (_s, c) => c], (list, c) => list.filter((p) => p.category === c), { memoize: lruMemoize, argsMemoize: lruMemoize });
  for (let i = 0; i < 3; i++) { lru(state, "fiction"); lru(state, "history"); }
  out(`same with memoize: lruMemoize (the old defaultMemoize, size 1): recomputations = ${lru.recomputations()}`);

  const unstable = createSelector([(s) => s.items.filter((p) => p.id < 10)], (list) => list.length);
  out(`input selector returning a new array → console.warn: ${captureWarnings(() => unstable(state))[0]}`);
  const identity = createSelector([(s) => s.items], (list) => list);
  out(`combiner returning its input → console.warn: ${captureWarnings(() => identity(state))[0]}`);
  out(`checks run once per selector by default: second call warnings = ${captureWarnings(() => unstable({ items: items.slice() })).length}`);
}

out("\n--- §25.6 Immer 11 (inside RTK 2) vs Immer 9 (inside RTK 1.9): same workloads as §18.7 ---");
{
  const require = createRequire(import.meta.url);
  const immer9 = require("immer").produce;                                // CJS build, as RTK 1.9 loads it
  const immer11 = createNextState;                                       // Immer 11 via RTK 2's ESM build
  const sink = [];
  const bench = (fn, reps) => { for (let i = 0; i < 10; i++) sink.push(fn(i)); sink.length = 0; const t0 = performance.now(); for (let i = 0; i < reps; i++) sink.push(fn(i)); const ms = (performance.now() - t0) / reps; sink.length = 0; return ms.toFixed(3); };
  const arr = { items: Array.from({ length: 10_000 }, (_, i) => ({ id: i, qty: 1 })) };
  const obj = { entities: Object.fromEntries(Array.from({ length: 10_000 }, (_, i) => [i, { id: i, qty: 1 }])) };
  const rows = [
    ["array of 10,000, one update", (P) => (k) => P(arr, (d) => { d.items[k].qty = 2; }), 200],
    ["object of 10,000 entities, one update", (P) => (k) => P(obj, (d) => { d.entities[k].qty = 2; }), 100],
    ["array of 10,000, 1,000 updates in one produce", (P) => () => P(arr, (d) => { for (let k = 0; k < 1000; k++) d.items[k].qty = 2; }), 50],
  ];
  out(`  ${"workload".padEnd(46)} ${"Immer 9".padStart(10)} ${"Immer 11".padStart(10)}  (ms per produce)`);
  for (const [label, make, reps] of rows) out(`  ${label.padEnd(46)} ${bench(make(immer9), reps).padStart(10)} ${bench(make(immer11), reps).padStart(10)}`);
}
