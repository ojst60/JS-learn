// =====================================================================
// Store checks: Redux with no React. Reducers, middleware, thunks, selectors,
// redux-actions, Redux Toolkit. Run: node store-check.js (after node build.js)
// =====================================================================
import assert from "node:assert/strict";
import { format } from "node:util";

const mod = await import("./dist/store.cjs");
const R = mod.default ?? mod;
const { legacy_createStore: createStore, applyMiddleware } = await import("redux");
// CJS/ESM interop (topic 14 §4): redux-thunk 2.x is CommonJS with `exports.default = thunk`, so from ESM
// the namespace's `default` is the whole module.exports object { default: fn, __esModule: true }, not the function.
const thunkPkg = await import("redux-thunk");
const thunk = typeof thunkPkg.default === "function" ? thunkPkg.default : (thunkPkg.default?.default ?? thunkPkg.thunk);
let passed = 0;
const ok = label => { passed++; console.log(`✔ ${label}`); };


// §3 The mini store behaves like the real one
{
  const counter = (state = 0, action) => (action.type === "inc" ? state + 1 : state);
  const store = R.createMiniStore(counter);
  const seen = [];
  const unsubscribe = store.subscribe(() => seen.push(store.getState()));
  store.dispatch({ type: "inc" });
  store.dispatch({ type: "inc" });
  unsubscribe();
  store.dispatch({ type: "inc" });
  assert.equal(store.getState(), 3);
  assert.deepEqual(seen, [1, 2]);
  assert.throws(() => store.dispatch(() => {}), /plain objects/);
  ok("mini createStore: dispatch → reducer → subscribers; unsubscribe works; rejects non-objects");
}

// §4 Middleware order and thunk with an extra argument (hand-rolled versions)
{
  const order = [];
  const tag = name => () => next => action => { order.push(`${name}:in`); const r = next(action); order.push(`${name}:out`); return r; };
  const counter = (state = 0, action) => (action.type === "inc" ? state + 1 : state);
  const extra = { api: { double: n => n * 2 } };
  const store = R.createMiniStore(counter, undefined, R.applyMiniMiddleware(tag("A"), tag("B"), R.createThunkMiddleware(extra)));
  store.dispatch({ type: "inc" });
  assert.deepEqual(order, ["A:in", "B:in", "B:out", "A:out"]);      // onion: first middleware is outermost
  const result = store.dispatch((dispatch, getState, { api }) => { dispatch({ type: "inc" }); return api.double(getState()); });
  assert.equal(result, 4);                                            // thunks can return values (often promises)
  ok("middleware onion order; thunk receives (dispatch, getState, extraArgument)");
}

// §2 Hand-written reducers are pure and keep references when unchanged
{
  R.resetTodoIds();
  const s0 = R.todosReducer(undefined, { type: "@@INIT" });
  const s1 = R.todosReducer(s0, R.addTodo("a"));
  const s2 = R.todosReducer(s1, R.toggleTodo(1));
  const s3 = R.todosReducer(s2, { type: "unrelated" });
  assert.notEqual(s1, s0); assert.notEqual(s2, s1);
  assert.equal(s3, s2, "unknown action returns the SAME state reference");
  assert.equal(s0.items.length, 0); assert.equal(s1.items[0].done, false); assert.equal(s2.items[0].done, true);
  assert.equal(s2.filter, s1.filter, "untouched slice keeps its reference (combineReducers)");
  ok("todos reducer: immutable updates, reference stability, combineReducers");
}

// §6 reselect memoization: recomputes only when inputs change
{
  R.resetTodoIds();
  const store = createStore(R.todosReducer, applyMiddleware(thunk));
  const wrap = state => ({ todos: state });        // selectors expect the root shape
  R.selectVisibleTodos.resetRecomputations();
  store.dispatch(R.addTodo("a")); store.dispatch(R.addTodo("b")); store.dispatch(R.toggleTodo(1));
  const v1 = R.selectVisibleTodos(wrap(store.getState()));
  const v2 = R.selectVisibleTodos(wrap(store.getState()));
  assert.equal(v1, v2, "same inputs → same cached array");
  assert.equal(R.selectVisibleTodos.recomputations(), 1);
  store.dispatch(R.setFilter("done"));
  assert.deepEqual(R.selectVisibleTodos(wrap(store.getState())).map(t => t.text), ["a"]);
  assert.equal(R.selectVisibleTodos.recomputations(), 2);
  assert.deepEqual(R.selectTodoStats(wrap(store.getState())), { total: 2, done: 1, left: 1 });
  ok("reselect: cached result for identical inputs, recomputed when filter changes");
}

// §5 redux-actions: FSA, error flag, meta, { next, throw } handlers, and the real-world thunk
{
  const okAction = R.receiveAdTags({ email: "h1" }, 42);
  assert.deepEqual(okAction, { type: R.RECEIVE_AD_TAGS, payload: { email: "h1" }, meta: { customerId: 42 } });
  const errAction = R.receiveAdTags(new Error("Missing customerId"), undefined);
  assert.equal(errAction.error, true, "an Error payload sets error: true automatically");
  const s1 = R.adTagsReducer(undefined, okAction);
  assert.equal(s1.email, "h1"); assert.equal(s1.loaded, true); assert.equal(s1.error, false);
  const s2 = R.adTagsReducer(undefined, errAction);
  assert.equal(s2.error, true); assert.equal(s2.firstName, null, "the bug: data fields become null markers");
  assert.equal(s2.errorMessage, "Missing customerId");
  const b = R.betterReducer(undefined, errAction);
  assert.deepEqual(b, { status: "error", data: undefined, error: "Missing customerId", customerId: undefined });
  ok("redux-actions: createAction payload/meta, error: true, handleActions next/throw; better model");

  // The thunk: cache check, silent failure path, api path; with injected dependencies
  const calls = [];
  const api = { getAdTags: async id => { calls.push(id); return { email: `hashed-${id}` }; } };
  const mk = identity => createStore(R.adTagsReducer, applyMiddleware(thunk.withExtraArgument({ identity, api })));
  const rootify = store => ({ getState: () => ({ adTags: store.getState() }), dispatch: store.dispatch });

  const noId = mk({ customer: { customerId: undefined } });
  await R.getAdTags()(noId.dispatch, () => ({ adTags: noId.getState() }), { identity: { customer: { customerId: undefined } }, api });
  assert.equal(noId.getState().error, true); assert.equal(calls.length, 0, "no network call without a customerId");

  const withId = mk({ customer: { customerId: 7 } });
  const ctx = { identity: { customer: { customerId: 7 } }, api };
  await R.getAdTags()(withId.dispatch, rootify(withId).getState, ctx);
  await R.getAdTags()(withId.dispatch, rootify(withId).getState, ctx);   // second call is a cache hit
  assert.deepEqual(calls, [7]);
  assert.equal(withId.getState().email, "hashed-7");
  ok("legacy thunk: silent failure path, api call, cached for the same customer");
}

// §8 createSlice: Immer makes "mutations" immutable; generated action creators and types
{
  const s0 = R.cartReducer(undefined, { type: "@@INIT" });
  const add = R.itemAdded({ sku: "A", name: "Novel", price: 20 });
  assert.equal(add.type, "cart/itemAdded");
  const s1 = R.cartReducer(s0, add);
  const s2 = R.cartReducer(s1, add);
  assert.notEqual(s1, s0); assert.notEqual(s2.items, s1.items);
  assert.equal(s1.items[0].qty, 1, "earlier state object was NOT mutated by the later 'existing.qty += 1'");
  assert.equal(s2.items[0].qty, 2);
  assert.ok(Object.isFrozen(s1), "Immer freezes produced state in development");
  const note = R.noteAdded("hello");
  assert.equal(typeof note.payload.id, "string", "prepare() generated an id");
  const s3 = R.cartReducer(R.cartReducer(s2, R.discountApplied(10)), { type: "noop" });
  assert.equal(R.selectCartTotal({ cart: s3 }), 36);
  assert.equal(R.selectCartCount({ cart: s3 }), 2);
  assert.equal(R.cartReducer(s3, R.cartCleared()).items.length, 0);
  ok("createSlice: action types/creators, Immer immutability, prepare, selectors");
}

// §8 createAsyncThunk lifecycle + entity adapter, with a fake api injected via extraArgument
{
  const users = [{ id: 2, name: "Linus", role: "user" }, { id: 1, name: "Ada", role: "admin" }];
  const okStore = R.makeStore({ api: { getUsers: async () => users } });
  const types = [];
  const unsub = okStore.subscribe(() => types.push(okStore.getState().users.status));
  const result = await okStore.dispatch(R.fetchUsers());
  unsub();
  assert.equal(result.type, "users/fetchAll/fulfilled");
  assert.deepEqual(types, ["loading", "success"]);
  assert.deepEqual(R.usersSelectors.selectIds(okStore.getState()), [1, 2], "sorted by name via sortComparer");
  assert.equal(R.usersSelectors.selectById(okStore.getState(), 2).name, "Linus");
  okStore.dispatch(R.userUpdated({ id: 2, changes: { role: "admin" } }));
  assert.equal(R.usersSelectors.selectById(okStore.getState(), 2).role, "admin");
  okStore.dispatch(R.userRemoved(1));
  assert.equal(R.usersSelectors.selectTotal(okStore.getState()), 1);

  const badStore = R.makeStore({ api: { getUsers: async () => { throw new Error("HTTP 500"); } } });
  const rejected = await badStore.dispatch(R.fetchUsers());
  assert.equal(rejected.type, "users/fetchAll/rejected");
  assert.equal(badStore.getState().users.status, "error");
  assert.equal(badStore.getState().users.error, "HTTP 500", "rejectWithValue payload");
  ok("createAsyncThunk: pending → fulfilled/rejected; entity adapter CRUD + selectors");
}

// §8 configureStore development checks: non-serializable values are reported
{
  const store = R.makeStore({});
  const logs = [];
  const original = console.error;
  console.error = (...a) => logs.push(format(...a));
  store.dispatch({ type: "test/badPayload", payload: new Date() });
  console.error = original;
  assert.ok(logs.some(l => l.includes("non-serializable value")), "serializableCheck middleware warned");
  ok("configureStore: serializability check flags a Date in an action");
}

// §11 Typed slice compiled from typed.ts (types erased by esbuild; shape is what matters here)
{
  const s = R.prefsReducer(undefined, R.themeSet("dark"));
  assert.equal(s.theme, "dark");
  assert.equal(R.prefsReducer(s, R.fontSizeBumped()).fontSize, 15);
  const store = R.makeStore({});
  assert.deepEqual(Object.keys(store.getState()).sort(), ["adTags", "cart", "prefs", "todos", "users"]);
  ok("typed slice works at runtime; root state has all five slices");
}

console.log(`\nStore checks passed: ${passed}`);
