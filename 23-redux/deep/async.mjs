// README §21: async Redux with RTK 1.9.7 in depth — createAsyncThunk's exact actions, condition, abort,
// out-of-order responses and two fixes, listener middleware workflows, and autoBatchEnhancer.
// Run: node deep/async.mjs   (from 23-redux)
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { configureStore, createSlice, createAsyncThunk, createListenerMiddleware, isAnyOf, autoBatchEnhancer, prepareAutoBatched } = require("@reduxjs/toolkit");

const out = (...a) => console.log(...a);
const sleep = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms);
  signal?.addEventListener("abort", () => { clearTimeout(t); reject(new DOMException("aborted", "AbortError")); }, { once: true });
});
const recorder = () => { const log = []; return { log, middleware: () => (next) => (action) => { if (typeof action === "object") log.push(action); return next(action); } }; };
const short = (a) => JSON.stringify(a, (k, v) => (k === "requestId" ? "<id>" : k === "stack" ? "<stack>" : v));

out("--- §21.1 the three actions, exactly ---");
{
  const fetchUser = createAsyncThunk("users/fetch", async (id, { rejectWithValue }) => {
    if (id === 0) throw new TypeError("id must be positive");
    if (id === 404) return rejectWithValue({ status: 404 });
    return { id, name: "Ana" };
  });
  const rec = recorder();
  const store = configureStore({ reducer: (s = {}) => s, middleware: (gdm) => gdm().concat(rec.middleware) });
  const ok = await store.dispatch(fetchUser(7));
  const thrown = await store.dispatch(fetchUser(0));
  const rejected = await store.dispatch(fetchUser(404));
  rec.log.forEach((a) => out(`  ${short(a)}`));
  out(`dispatch(...) resolves to the final action: ok.type=${ok.type}, thrown.error.name=${thrown.error.name}, rejected.payload.status=${rejected.payload.status}`);
  try { await store.dispatch(fetchUser(404)).unwrap(); } catch (e) { out(`.unwrap() throws the rejectWithValue payload: ${JSON.stringify(e)}`); }
  try { await store.dispatch(fetchUser(0)).unwrap(); } catch (e) { out(`.unwrap() throws the SERIALIZED error (a plain object, not the TypeError): instanceof Error ${e instanceof Error}, keys ${Object.keys(e).join(",")}`); }
}

out("\n--- §21.2 condition and abort ---");
{
  let apiCalls = 0;
  const loadProducts = createAsyncThunk("products/load", async (_arg, { signal }) => {
    apiCalls++;
    await sleep(50, signal);                                  // a real api would pass signal to fetch()
    return ["book", "atlas"];
  }, { condition: (_arg, { getState }) => getState().products.status !== "loading" });
  const slice = createSlice({ name: "products", initialState: { status: "idle", items: [] }, reducers: {}, extraReducers: (b) => b
    .addCase(loadProducts.pending, (s) => { s.status = "loading"; })
    .addCase(loadProducts.fulfilled, (s, a) => { s.status = "idle"; s.items = a.payload; })
    .addCase(loadProducts.rejected, (s, a) => { s.status = a.meta.aborted ? "idle" : "error"; }) });
  const rec = recorder();
  const store = configureStore({ reducer: { products: slice.reducer }, middleware: (gdm) => gdm().concat(rec.middleware) });
  const first = store.dispatch(loadProducts());
  const second = store.dispatch(loadProducts());              // condition says no: nothing is dispatched
  const secondResult = await second;
  out(`second dispatch while loading: actions dispatched for it ${rec.log.length - 1}, api calls ${apiCalls}, result: ${short({ type: secondResult.type, meta: { condition: secondResult.meta.condition, aborted: secondResult.meta.aborted }, error: secondResult.error })}`);
  first.abort("user left the page");
  const firstResult = await first;
  out(`after first.abort(...): ${short({ type: firstResult.type, error: firstResult.error, meta: { aborted: firstResult.meta.aborted, condition: firstResult.meta.condition } })}`);
  out(`status after abort: ${store.getState().products.status}`);
}

out("\n--- §21.3 out-of-order responses (typeahead) ---");
{
  const latency = { s: 60, sh: 40, sho: 25, book: 10 };    // earlier, shorter queries are slower to answer
  const makeSearch = () => createAsyncThunk("search/run", async (q, { signal }) => { await sleep(latency[q], signal); return `results for "${q}"`; });
  async function type(variant) {
    const search = makeSearch();
    const slice = createSlice({ name: "search", initialState: { results: "", latestRequestId: null }, reducers: {}, extraReducers: (b) => b
      .addCase(search.pending, (s, a) => { s.latestRequestId = a.meta.requestId; })
      .addCase(search.fulfilled, (s, a) => {
        if (variant === "requestId" && a.meta.requestId !== s.latestRequestId) return;   // ignore stale responses
        s.results = a.payload;
      }) });
    const store = configureStore({ reducer: { search: slice.reducer } });
    let previous;
    const pending = [];
    for (const q of ["s", "sh", "sho", "book"]) {
      if (variant === "abort") previous?.abort();
      previous = store.dispatch(search(q));
      pending.push(previous);
      await sleep(5);                                          // keystrokes 5 ms apart
    }
    await Promise.allSettled(pending);
    return store.getState().search.results;
  }
  out(`naive reducer:          final results = ${await type("naive")}`);
  out(`ignore stale requestId: final results = ${await type("requestId")}`);
  out(`abort the previous one: final results = ${await type("abort")}`);
}

out("\n--- §21.4 listener middleware: debounce, workflows, errors ---");
{
  const searchSlice = createSlice({ name: "q", initialState: { text: "", searchedFor: [] }, reducers: {
    typed(s, a) { s.text = a.payload; },
    searched(s, a) { s.searchedFor.push(a.payload); },
    loggedIn() {}, cartLoaded() {}, boom() {},
  } });
  const { typed, searched, loggedIn, cartLoaded, boom } = searchSlice.actions;
  const errors = [];
  const listener = createListenerMiddleware({ onError: (e, info) => errors.push(`${e.message} (raisedBy ${info.raisedBy})`) });
  const workflow = [];
  listener.startListening({
    actionCreator: typed,
    effect: async (action, api) => {
      const before = api.getOriginalState().q.text;          // state BEFORE this action; only allowed synchronously
      api.cancelActiveListeners();                            // a newer keystroke cancels the previous run
      await api.delay(30);                                    // throws TaskAbortError if cancelled meanwhile
      api.dispatch(searched(api.getState().q.text));
      workflow.push(`debounced effect ran once: text before the last keystroke "${before}", searched for "${action.payload}"`);
    },
  });
  listener.startListening({
    actionCreator: searched,
    effect: async (_a, api) => { await api.delay(1); api.getOriginalState(); },   // too late: throws
  });
  listener.startListening({
    actionCreator: loggedIn,
    effect: async (_a, api) => {
      api.unsubscribe();                                      // run this workflow once
      const [cart] = await api.take(cartLoaded.match, 1000);  // wait for the next cartLoaded (or time out)
      workflow.push(`after login, waited for ${cart ? cart.type : "timeout"}`);
    },
  });
  listener.startListening({ actionCreator: boom, effect: () => { throw new Error("effect failed"); } });
  const store = configureStore({ reducer: { q: searchSlice.reducer }, middleware: (gdm) => gdm().prepend(listener.middleware) });
  for (const t of ["r", "re", "red", "redu", "redux"]) { store.dispatch(typed(t)); await sleep(10); }
  await sleep(60);
  out(`5 keystrokes 10 ms apart, 30 ms debounce: searches dispatched = ${JSON.stringify(store.getState().q.searchedFor)}`);
  store.dispatch(loggedIn());
  store.dispatch(loggedIn());                                 // ignored: the listener unsubscribed itself
  await sleep(5);
  store.dispatch(cartLoaded());
  await sleep(5);
  const result = store.dispatch(boom());
  await sleep(5);
  workflow.forEach((w) => out(`  ${w}`));
  out(`a throwing effect does not break dispatch (returned ${result.type}); onError got: ${errors.join("; ")}`);
}

out("\n--- §21.5 autoBatchEnhancer: fewer subscriber notifications for high-frequency actions ---");
{
  const ticks = createSlice({ name: "ticks", initialState: { n: 0 }, reducers: {
    tick: { reducer(s) { s.n++; }, prepare: prepareAutoBatched() },        // marks the action as low-priority
    important(s) { s.n += 100; },
  } });
  const run = async (enhanced) => {
    const store = configureStore({ reducer: ticks.reducer, enhancers: (existing) => (enhanced ? existing.concat(autoBatchEnhancer({ type: "tick" })) : existing) });
    let notifications = 0;
    store.subscribe(() => notifications++);
    for (let i = 0; i < 100; i++) store.dispatch(ticks.actions.tick());
    const sync = notifications;
    await sleep(5);
    store.dispatch(ticks.actions.important());
    return `${sync} notifications synchronously, ${notifications} after the next tick and one normal action (state n=${store.getState().n})`;
  };
  out(`100 ticks without the enhancer: ${await run(false)}`);
  out(`100 ticks with autoBatchEnhancer({ type: "tick" }): ${await run(true)}`);
}
