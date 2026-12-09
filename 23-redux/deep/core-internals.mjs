// README §16–§17: the real Redux 4.2 store contract, listener semantics, nested dispatch,
// middleware re-entry, enhancers, replaceReducer (code splitting) and the SSR singleton leak.
// Run: node deep/core-internals.mjs   (from 23-redux)
import { legacy_createStore as createStore, combineReducers, applyMiddleware, compose } from "redux";
import vm from "node:vm";

const out = (...a) => console.log(...a);
const tryIt = (label, fn) => { try { fn(); out(`${label}: no error`); } catch (e) { out(`${label}: ${e.constructor.name}: ${e.message.split("\n")[0]}`); } };
const counter = (state = 0, action) => (action.type === "inc" ? state + 1 : state);

out("--- §16.1 what the store refuses ---");
{
  const store = createStore(counter);
  tryIt("dispatch(function)", () => store.dispatch(() => {}));
  tryIt("dispatch(class instance)", () => store.dispatch(new (class Inc { constructor() { this.type = "inc"; } })()));
  tryIt("dispatch({ type: undefined })", () => store.dispatch({ type: undefined }));
  tryIt("dispatch({ type: 42 }) in Redux 4", () => store.dispatch({ type: 42 }));
  tryIt("dispatch(an object created in another realm, e.g. an iframe)", () => store.dispatch(vm.runInNewContext('({ type: "inc" })')));
  tryIt("dispatch(Object.create(null) with a type)", () => store.dispatch(Object.assign(Object.create(null), { type: "inc" })));
  let inner;
  const evil = (state = 0, action) => {
    if (action.type === "dispatch-inside") inner.dispatch({ type: "inc" });
    if (action.type === "getState-inside") inner.getState();
    if (action.type === "subscribe-inside") inner.subscribe(() => {});
    return state;
  };
  inner = createStore(evil);
  tryIt("reducer calls dispatch", () => inner.dispatch({ type: "dispatch-inside" }));
  tryIt("reducer calls getState", () => inner.dispatch({ type: "getState-inside" }));
  tryIt("reducer calls subscribe", () => inner.dispatch({ type: "subscribe-inside" }));
}

out("\n--- §16.2 initialisation actions and combineReducers sanity checks ---");
{
  const seen = [];
  const spy = (state = "init", action) => { seen.push(action.type); return state; };
  createStore(combineReducers({ spy }));
  out("action types the reducer saw while the store was created:");
  seen.forEach((t) => out(`  ${t}`));
  tryIt("slice reducer returning undefined on init", () => createStore(combineReducers({ bad: (state, action) => state })));
  const errors = [];
  const origError = console.error;
  console.error = (m) => errors.push(String(m).split("\n")[0]);
  createStore(combineReducers({ count: counter }), { count: 5, leftover: true });
  console.error = origError;
  out(`unexpected key in preloadedState → console.error: ${errors[0]}`);
}

out("\n--- §16.3 listeners: snapshot per dispatch, nested dispatch order ---");
{
  const store = createStore(counter);
  const log = [];
  let unsubscribeC;
  const B = () => log.push(`B sees ${store.getState()}`);
  store.subscribe(() => {
    log.push(`A sees ${store.getState()}`);
    if (store.getState() === 1) { store.subscribe(B); unsubscribeC(); }
  });
  unsubscribeC = store.subscribe(() => log.push(`C sees ${store.getState()}`));
  store.dispatch({ type: "inc" });
  log.push("--- second dispatch");
  store.dispatch({ type: "inc" });
  log.forEach((l) => out(`  ${l}`));
  out("  → B, subscribed during dispatch 1, is first called on dispatch 2; C, unsubscribed during dispatch 1, still ran for dispatch 1");

  const nested = createStore(counter);
  const order = [];
  nested.subscribe(() => { order.push(`L1(${nested.getState()})`); if (nested.getState() === 1) nested.dispatch({ type: "inc" }); });
  nested.subscribe(() => order.push(`L2(${nested.getState()})`));
  nested.dispatch({ type: "inc" });
  out(`  nested dispatch from a listener: ${order.join(" → ")}`);
  out("  → L2 never observed state 1: the inner dispatch notified everyone before the outer loop reached L2");
}

out("\n--- §17.1 middleware: dispatch re-enters the chain, next continues it ---");
{
  const trail = [];
  const tag = (name) => () => (next) => (action) => { trail.push(`${name}<${action.type}>`); return next(action); };
  const translator = ({ dispatch }) => (next) => (action) => {
    if (action.type === "legacy/ping") return dispatch({ type: "pong" });     // from the top of the chain
    return next(action);
  };
  const reducer = (state = [], action) => (action.type.startsWith("@@") ? state : [...state, action.type]);
  const store = createStore(reducer, applyMiddleware(tag("first"), translator, tag("last")));
  store.dispatch({ type: "legacy/ping" });
  out(`  trail: ${trail.join(" ")}`);
  out(`  reducer received: ${JSON.stringify(store.getState())}`);
  tryIt("  dispatch while constructing middleware", () => createStore(counter, applyMiddleware(({ dispatch }) => { dispatch({ type: "inc" }); return (next) => next; })));
}

out("\n--- §17.2 a store enhancer: wraps createStore itself ---");
{
  const monitor = (createStoreNext) => (reducer, preloaded, enh) => {
    const timed = (state, action) => {
      const t0 = performance.now();
      const next = reducer(state, action);
      monitor.samples.push({ type: action.type, ms: performance.now() - t0 });
      return next;
    };
    const store = createStoreNext(timed, preloaded, enh);
    let dispatches = 0;
    return { ...store, dispatch: (a) => { dispatches++; return store.dispatch(a); }, dispatchCount: () => dispatches };
  };
  monitor.samples = [];
  const slow = (state = 0, action) => { if (action.type === "heavy") { let x = 0; for (let i = 0; i < 2e6; i++) x += i; return state + (x > 0 ? 1 : 0); } return state; };
  const miniThunk = ({ dispatch, getState }) => (next) => (action) => (typeof action === "function" ? action(dispatch, getState) : next(action));
  const inner = createStore(slow, compose(applyMiddleware(miniThunk), monitor));       // monitor is INSIDE applyMiddleware
  inner.dispatch({ type: "heavy" });
  inner.dispatch({ type: "light" });
  inner.dispatch(() => "a thunk that dispatches nothing");
  out(`  reducer timings seen by the enhancer: ${monitor.samples.filter((s) => !s.type.startsWith("@@")).map((s) => `${s.type}=${s.ms.toFixed(2)}ms`).join(", ")}`);
  out(`  compose(applyMiddleware(thunk), monitor): 3 dispatches made, monitor's dispatch saw ${inner.dispatchCount()} (the thunk never reached it)`);
  const outer = createStore(slow, compose(monitor, applyMiddleware(miniThunk)));       // monitor is OUTSIDE
  outer.dispatch({ type: "light" });
  outer.dispatch(() => "a thunk");
  out(`  compose(monitor, applyMiddleware(thunk)): 2 dispatches made, monitor's dispatch saw ${outer.dispatchCount()}`);
}

out("\n--- §17.3 replaceReducer: injecting a slice later (code splitting) ---");
{
  const staticReducers = { cart: (state = { items: 0 }, action) => (action.type === "cart/add" ? { items: state.items + 1 } : state) };
  const store = createStore(combineReducers(staticReducers));
  store.dispatch({ type: "cart/add" });
  const seen = [];
  const reviews = (state = { list: [] }, action) => { seen.push(action.type); return action.type === "reviews/add" ? { list: [...state.list, action.payload] } : state; };
  let notified = 0;
  store.subscribe(() => notified++);
  store.replaceReducer(combineReducers({ ...staticReducers, reviews }));
  out(`  after injecting reviews: ${JSON.stringify(store.getState())}, listeners notified ${notified}×`);
  out(`  first action the injected reducer saw: ${seen.find((t) => t.startsWith("@@redux/REPLACE"))?.replace(/\..*$/, ".<random>")}`);
  store.dispatch({ type: "reviews/add", payload: "great" });
  out(`  then: ${JSON.stringify(store.getState())}`);
}

out("\n--- §23.1 SSR: a module-level store leaks between concurrent requests ---");
{
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const user = (state = null, action) => (action.type === "user/loaded" ? action.payload : state);
  const singleton = createStore(user);
  async function renderWithSingleton(name, delay) {
    singleton.dispatch({ type: "user/loaded", payload: name });
    await sleep(delay);                                   // awaiting data, other requests run meanwhile
    return `<p>Hello ${singleton.getState()}</p>`;
  }
  async function renderWithFactory(name, delay) {
    const store = createStore(user);
    store.dispatch({ type: "user/loaded", payload: name });
    await sleep(delay);
    return `<p>Hello ${store.getState()}</p>`;
  }
  const leaked = await Promise.all([renderWithSingleton("alice", 20), renderWithSingleton("bob", 5)]);
  const isolated = await Promise.all([renderWithFactory("alice", 20), renderWithFactory("bob", 5)]);
  out(`  singleton store: alice's page = ${leaked[0]}, bob's page = ${leaked[1]}`);
  out(`  store per request: alice's page = ${isolated[0]}, bob's page = ${isolated[1]}`);
}
