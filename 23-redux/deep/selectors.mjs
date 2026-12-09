// README §19: reselect 4.1.8 in depth — cache size 1 and argument thrash, per-instance factories,
// maxSize, unstable input selectors, resultEqualityCheck, and the cost model of selectors on every dispatch.
// Run: node deep/selectors.mjs   (from 23-redux)
import { createSelector, defaultMemoize, createSelectorCreator } from "reselect";

const out = (...a) => console.log(...a);
const products = Array.from({ length: 2000 }, (_, i) => ({ id: i, category: ["fiction", "history", "poetry"][i % 3], price: 10 + (i % 50), inStock: i % 7 !== 0 }));
const state = { products: { items: products }, ui: { theme: "dark" } };
const selectItems = (s) => s.products.items;
const selectCategoryArg = (_s, category) => category;

out("--- §19.1 cache size 1: two callers with different arguments thrash ---");
{
  const byCategory = createSelector([selectItems, selectCategoryArg], (items, cat) => items.filter((p) => p.category === cat));
  for (let i = 0; i < 3; i++) { byCategory(state, "fiction"); byCategory(state, "history"); }   // two components, one shared selector
  out(`shared selector, 6 calls alternating "fiction"/"history": recomputations = ${byCategory.recomputations()}`);

  const makeByCategory = () => createSelector([selectItems, selectCategoryArg], (items, cat) => items.filter((p) => p.category === cat));
  const forFiction = makeByCategory();
  const forHistory = makeByCategory();
  for (let i = 0; i < 3; i++) { forFiction(state, "fiction"); forHistory(state, "history"); }
  out(`one selector instance per component (factory + useMemo): recomputations = ${forFiction.recomputations() + forHistory.recomputations()}`);

  const sized = createSelector([selectItems, selectCategoryArg], (items, cat) => items.filter((p) => p.category === cat), { memoizeOptions: { maxSize: 10 } });
  for (let i = 0; i < 3; i++) { sized(state, "fiction"); sized(state, "history"); sized(state, "poetry"); }
  out(`shared selector with memoizeOptions.maxSize = 10, 9 calls over 3 arguments: recomputations = ${sized.recomputations()}`);
}

out("\n--- §19.2 an input selector that builds a new value defeats memoization ---");
{
  const bad = createSelector([(s) => s.products.items.filter((p) => p.inStock)], (inStock) => inStock.map((p) => p.id));
  const good = createSelector([selectItems], (items) => items.filter((p) => p.inStock).map((p) => p.id));
  for (let i = 0; i < 5; i++) { bad(state); good(state); }
  out(`5 calls with the SAME state object: recomputations bad ${bad.recomputations()}, good ${good.recomputations()}  (reselect 4 also memoizes on the arguments themselves, so nothing reruns)`);
  let s = state;
  const badResults = new Set(), goodResults = new Set();
  for (let i = 0; i < 5; i++) {
    s = { ...s, ui: { theme: i % 2 ? "dark" : "light" } };            // 5 unrelated updates: products.items is untouched
    badResults.add(bad(s)); goodResults.add(good(s));
  }
  out(`5 unrelated updates (ui.theme): filter in the INPUT selector → recomputations ${bad.recomputations()}, ${badResults.size} distinct results; filter in the COMBINER → ${good.recomputations()}, ${goodResults.size} distinct result`);
}

out("\n--- §19.3 unrelated updates and resultEqualityCheck ---");
{
  const shallowArrayEqual = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const ids = createSelector([selectItems], (items) => items.filter((p) => p.inStock).map((p) => p.id));
  const idsStable = createSelector([selectItems], (items) => items.filter((p) => p.inStock).map((p) => p.id), { memoizeOptions: { resultEqualityCheck: shallowArrayEqual } });
  const before = ids(state), beforeStable = idsStable(state);
  const items2 = products.slice(); items2[1] = { ...items2[1], price: 99 };          // a price change: ids are unaffected
  const state2 = { ...state, products: { items: items2 } };
  out(`after a price change, default memo returns a new ids array: ${ids(state2) !== before}  (useSelector would re-render)`);
  out(`with resultEqualityCheck (shallow): same reference as before: ${idsStable(state2) === beforeStable}  (no re-render)`);
  const r2 = ids(state2);
  const runsBefore = ids.recomputations();
  const r3 = ids({ ...state2, ui: { theme: "light" } });
  out(`a change elsewhere (ui.theme): combiner ran ${ids.recomputations() - runsBefore} times, same reference returned: ${r3 === r2}`);
}

out("\n--- §19.4 custom memoizers via createSelectorCreator ---");
{
  const deepEqualJSON = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
  const createDeepSelector = createSelectorCreator(defaultMemoize, deepEqualJSON);
  const selectFilters = (s) => s.filters;
  const plain = createSelector([selectFilters], (f) => ({ ...f, active: true }));
  const deep = createDeepSelector([selectFilters], (f) => ({ ...f, active: true }));
  const s1 = { filters: { size: "M" } }, s2 = { filters: { size: "M" } };      // equal content, new object (e.g. after JSON hydration)
  plain(s1); plain(s2); deep(s1); deep(s2);
  out(`filters object recreated with the same content: default recomputations ${plain.recomputations()}, deep-equal input check ${deep.recomputations()}`);
  out("(deep equality on inputs costs on EVERY call; prefer keeping references stable in the reducers)");
}

out("\n--- §19.5 what a selector costs per dispatch ---");
{
  const subscribers = 500;                                  // e.g. 500 mounted rows, each with useSelector
  const unmemoized = (s) => s.products.items.filter((p) => p.category === "fiction" && p.inStock).length;
  const memoized = createSelector([selectItems], (items) => items.filter((p) => p.category === "fiction" && p.inStock).length);
  const byId = (s, id) => s.products.items[id];
  const time = (label, fn) => {
    const t0 = performance.now();
    for (let d = 0; d < 20; d++) for (let i = 0; i < subscribers; i++) fn(i);
    out(`  ${label.padEnd(54)} ${((performance.now() - t0) / 20).toFixed(3)} ms per dispatch`);
  };
  out(`${subscribers} subscribers, every dispatch runs every subscriber's selector (react-redux does this to decide who re-renders):`);
  time("unmemoized filter over 2,000 items", () => unmemoized(state));
  time("memoized (same state → cached)", () => memoized(state));
  time("O(1) lookup by id", (i) => byId(state, i));
}
