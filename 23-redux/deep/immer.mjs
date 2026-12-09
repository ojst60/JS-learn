// README §18: Immer (9.0.21, the version inside RTK 1.9.7) in depth: structural sharing, freezing,
// revoked drafts, the mistakes createSlice turns into errors, non-draftable values, patches, cost.
// Run: node deep/immer.mjs   (from 23-redux)
import { produce, produceWithPatches, enablePatches, applyPatches, current, original, isDraft, nothing, setAutoFreeze } from "immer";
import RTK from "@reduxjs/toolkit";   // RTK 1.9 is CommonJS: Node ESM cannot see its named exports (§25)
import { inspect } from "node:util";
import { createRequire } from "node:module";
const { createSlice, configureStore } = RTK;
const immerCjs = createRequire(import.meta.url)("immer");   // the CommonJS build: what RTK 1.9 itself loads in Node

const out = (...a) => console.log(...a);
const tryIt = (label, fn) => { try { const r = fn(); out(`${label}: no error${r === undefined ? "" : ` → ${r}`}`); } catch (e) { out(`${label}: ${e.constructor.name}: ${e.message.split("\n")[0]}`); } };

out("--- §18.1 structural sharing and no-op updates ---");
{
  const base = { user: { name: "Ana", prefs: { theme: "dark" } }, cart: { items: [{ sku: "a", qty: 1 }, { sku: "b", qty: 1 }] }, ui: { open: false } };
  const next = produce(base, (d) => { d.cart.items[1].qty = 2; });
  out(`changed path: root ${next !== base}, cart ${next.cart !== base.cart}, items ${next.cart.items !== base.cart.items}, items[1] ${next.cart.items[1] !== base.cart.items[1]}`);
  out(`shared (same reference): user ${next.user === base.user}, ui ${next.ui === base.ui}, items[0] ${next.cart.items[0] === base.cart.items[0]}`);
  out(`assigning the same value (d.ui.open = false) returns the base itself: ${produce(base, (d) => { d.ui.open = false; }) === base}`);
  out(`replace then restore (d.ui = { open: false }) still counts as a change: ${produce(base, (d) => { d.ui = { open: false }; }) !== base}`);
}

out("\n--- §18.2 auto-freeze ---");
{
  "use strict";
  const base = { list: [{ id: 1 }], meta: { n: 0 } };
  const next = produce(base, (d) => { d.list.push({ id: 2 }); });
  out(`result frozen: root ${Object.isFrozen(next)}, list ${Object.isFrozen(next.list)}, new item ${Object.isFrozen(next.list[1])}, untouched old item ${Object.isFrozen(next.list[0])}, untouched meta ${Object.isFrozen(next.meta)}`);
  out(`the base object was frozen too (shared subtrees are frozen in place): base.meta frozen ${Object.isFrozen(base.meta)}`);
  tryIt("mutating the result later (ESM is strict mode)", () => { next.list[1].id = 99; });
}

out("\n--- §18.3 drafts are revoked when the producer returns ---");
{
  let leaked;
  produce({ items: [1, 2] }, (d) => { leaked = d.items; });
  tryIt("reading a draft kept after produce (e.g. captured by setTimeout or a promise)", () => leaked.length);
  produce({ items: [1, 2] }, (d) => {
    d.items.push(3);
    out(`inside the producer: isDraft ${isDraft(d)}; console.log(draft) prints Immer's bookkeeping, not your data: ${inspect(d.items, { depth: 1 }).replace(/\s+/g, " ").slice(0, 50)}…`);
    out(`current(draft.items) = ${JSON.stringify(current(d.items))}, original(draft.items) = ${JSON.stringify(original(d.items))}`);
  });
}

out("\n--- §18.4 the reducer mistakes Immer turns into errors ---");
{
  const make = (reducers, initialState = { items: [1], n: 0 }) => {
    const slice = createSlice({ name: "s", initialState, reducers });
    return (name, payload) => slice.reducer(slice.getInitialState(), slice.actions[name](payload));
  };
  const run = make({
    mutateAndReturn: (state) => { state.n = 1; return { ...state }; },
    arrowAssignment: (state) => (state.items = []),                // returns [] AND mutates
    arrowAssignmentFixed: (state) => { state.items = []; },
    returnNewValue: () => ({ items: [], n: 42 }),
    returnUndefinedOnPurpose: () => nothing,
  });
  tryIt("mutate the draft and return a new object", () => run("mutateAndReturn"));
  tryIt("arrow function with an assignment body: s => (s.items = [])", () => run("arrowAssignment"));
  tryIt("same with braces: s => { s.items = []; }", () => JSON.stringify(run("arrowAssignmentFixed")));
  tryIt("return a brand-new value without touching the draft", () => JSON.stringify(run("returnNewValue")));
  tryIt("return `nothing` to make the state undefined", () => String(run("returnUndefinedOnPurpose")));

  const primitive = make({ forgotReturn: (state) => { state + 1; }, correct: (state) => state + 1 }, 0);
  tryIt("primitive state, case reducer forgot to return", () => primitive("forgotReturn"));
  tryIt("primitive state, returns state + 1", () => primitive("correct"));
}

out("\n--- §18.5 non-draftable values are NOT protected ---");
{
  const base = { when: new Date("2024-01-01T00:00:00Z"), tags: new Set(["a"]), cls: new (class Point { constructor() { this.x = 1; } })() };
  tryIt("produce touching a Set without enableMapSet()", () => produce(base, (d) => { d.tags.add("b"); }));
  const before = base.when.toISOString();
  const next = produce(base, (d) => { d.when.setUTCFullYear(2000); d.cls.x = 2; });
  out(`Date mutated through the 'draft': result === base ${next === base}, base.when was ${before}, is now ${base.when.toISOString()}`);
  out(`class instance mutated in place: base.cls.x = ${base.cls.x} (Immer drafts only plain objects, arrays, Map/Set with the plugin, and classes marked [immerable])`);
}

out("\n--- §18.6 patches: undo/redo and syncing ---");
{
  enablePatches();
  const base = { todos: [{ id: 1, done: false }] };
  const [next, patches, inverse] = produceWithPatches(base, (d) => { d.todos[0].done = true; d.todos.push({ id: 2, done: false }); });
  out(`patches:  ${JSON.stringify(patches)}`);
  out(`inverse:  ${JSON.stringify(inverse)}`);
  out(`applyPatches(next, inverse) deep-equals base: ${JSON.stringify(applyPatches(next, inverse)) === JSON.stringify(base)}`);
}

out("\n--- §18.7 cost: Immer vs a hand-written immutable update ---");
{
  const N = 10_000;
  const state = { items: Array.from({ length: N }, (_, i) => ({ id: i, qty: 1, name: `item ${i}` })) };
  const sink = [];                                             // keep every result so the optimizer cannot drop the work
  const bench = (label, fn, reps = 200) => {
    for (let i = 0; i < 20; i++) sink.push(fn(i));
    sink.length = 0;
    const t0 = performance.now();
    for (let i = 0; i < reps; i++) sink.push(fn(i));
    const ms = (performance.now() - t0) / reps;
    if (sink.length !== reps || sink.some((r) => r == null)) throw new Error("benchmark lost results");
    sink.length = 0;
    out(`  ${label.padEnd(58)} ${ms.toFixed(3)} ms/update`);
  };
  const P = immerCjs.produce;
  out(`  array of ${N.toLocaleString("en")} items, update one item's qty:`);
  bench("hand-written: items.map(i => i.id === k ? {...i, qty} : i)", (k) => ({ ...state, items: state.items.map((it) => (it.id === k ? { ...it, qty: 2 } : it)) }));
  bench("hand-written: copy array, replace one index", (k) => { const items = state.items.slice(); items[k] = { ...items[k], qty: 2 }; return { ...state, items }; });
  bench("Immer CJS build (RTK in Node): d.items[k].qty = 2", (k) => P(state, (d) => { d.items[k].qty = 2; }));
  bench("Immer CJS build: d.items.find(i => i.id === k).qty = 2", (k) => P(state, (d) => { d.items.find((i) => i.id === k).qty = 2; }), 50);
  immerCjs.setAutoFreeze(false);
  bench("Immer CJS build, auto-freeze off", (k) => P(state, (d) => { d.items[k].qty = 2; }));
  immerCjs.setAutoFreeze(true);
  bench("Immer ESM build, unbundled Node (reads process.env)", (k) => produce(state, (d) => { d.items[k].qty = 2; }));
  const realEnv = process.env;
  process.env = { ...realEnv };                                // a plain object: what a bundler's `define` effectively gives
  bench("Immer ESM build, process.env made a plain object", (k) => produce(state, (d) => { d.items[k].qty = 2; }));
  process.env = realEnv;
  const reads = (env) => { let n = 0; const t0 = performance.now(); for (let i = 0; i < 1e6; i++) if (env.NODE_ENV !== "production") n++; return (performance.now() - t0).toFixed(0); };
  out(`  why: 1,000,000 reads of process.env.NODE_ENV take ${reads(process.env)} ms (native getter) vs ${reads({ ...process.env })} ms on a plain object`);
  out("  batching:");
  bench("Immer CJS: 1,000 updates inside ONE produce", () => P(state, (d) => { for (let k = 0; k < 1000; k++) d.items[k].qty = 2; }), 50);
  bench("Immer CJS: 1,000 separate produce calls", () => { let s = state; for (let k = 0; k < 1000; k++) s = P(s, (d) => { d.items[k].qty = 2; }); return s; }, 5);
  out("  scaling (Immer CJS, one update):");
  for (const n of [1_000, 10_000, 100_000]) {
    const s = { items: Array.from({ length: n }, (_, i) => ({ id: i, qty: 1 })) };
    bench(`  array of ${n.toLocaleString("en")}`, (k) => P(s, (d) => { d.items[k].qty = 2; }), n >= 100_000 ? 20 : 200);
  }
  const byId = { entities: Object.fromEntries(Array.from({ length: 10_000 }, (_, i) => [i, { id: i, qty: 1 }])) };
  bench("  normalized object of 10,000 (entities[k].qty = 2)", (k) => P(byId, (d) => { d.entities[k].qty = 2; }));
  bench("  same, hand-written { ...entities, [k]: { ...e, qty } }", (k) => ({ entities: { ...byId.entities, [k]: { ...byId.entities[k], qty: 2 } } }));
  bench("  same, Map of 10,000 copied with new Map(m).set(k, …)", (() => { const m = new Map(Object.entries(byId.entities)); return (k) => new Map(m).set(String(k), { id: k, qty: 2 }); })());
}

out("\n--- §18.8 RTK's dev checks catch mutations Immer cannot see ---");
{
  const handWritten = (state = { items: [] }, action) => {
    if (action.type === "add") { state.items.push(action.payload); return state; }   // mutation in a non-Immer reducer
    return state;
  };
  const store = configureStore({ reducer: { list: handWritten } });
  tryIt("hand-written reducer mutates state", () => store.dispatch({ type: "add", payload: 1 }));
  const store2 = configureStore({ reducer: { list: (state = { items: [] }) => state } });
  const leakedRef = store2.getState().list;
  leakedRef.items.push("changed by a component");                       // mutation between dispatches
  tryIt("a component mutated state between dispatches", () => store2.dispatch({ type: "anything" }));
}
