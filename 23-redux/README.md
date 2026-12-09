# 23. State Management with Redux

**What you will learn:** why shared state is hard and what Redux does about it, the core model (store, actions, reducers, selectors) built from scratch, middleware and thunks with injected dependencies, the `redux-actions` style used in your older code, memoized selectors with reselect, connecting React with hooks and with `connect`, Redux Toolkit (`createSlice`, `createAsyncThunk`, entity adapters), designing state shape, testing every layer, and when not to use Redux at all. Real codebases often mix all of these generations.

**Prerequisites:** topics 01–22.

**Files:**

| File | Purpose |
|------|---------|
| `src/plain/createStore.js` | a 40-line working Redux core (store, middleware, combineReducers) |
| `src/plain/middleware.js` | logger, a hand-rolled thunk, crash reporter |
| `src/plain/todos.js` | hand-written actions/reducers/selectors + reselect |
| `src/legacy/adTags.js` | `redux-actions` feature mirroring your real code and its production bug |
| `src/rtk/cartSlice.js`, `usersSlice.js` | Redux Toolkit: `createSlice`, `createAsyncThunk`, `createEntityAdapter` |
| `src/rtk/typed.ts` | typed hooks and a typed slice (TypeScript) |
| `src/store/index.js` | `configureStore` factory with injected dependencies |
| `src/components/*.jsx` | hooks, `connect`, `useSelector` equality, async thunks in the UI |
| `store-check.js` | 10 scenarios with no React: reducers, middleware order, thunks, memoization, RTK |
| `behaviour-check.js` | 6 scenarios in jsdom: components and store agree |
| `exercises.js` | pure-Redux exercises you run with Node |
| `deep/core-internals.mjs` | expert lab: the real store's errors, listener semantics, nested dispatch, middleware re-entry, enhancers, `replaceReducer`, the SSR singleton leak (§16, §17, §23) |
| `deep/immer.mjs` | Immer 9 in depth: sharing, freezing, revoked drafts, reducer mistakes, non-draftables, patches, cost (§18) |
| `deep/selectors.mjs` | reselect 4 in depth: cache thrash, factories, `maxSize`, unstable inputs, `resultEqualityCheck`, cost per dispatch (§19) |
| `deep/react-redux.mjs` | react-redux 8 in jsdom: selector runs vs renders, zombie children (hooks vs `connect`), batching (§20) |
| `deep/async.mjs` | `createAsyncThunk` exact actions, `condition`, abort, out-of-order responses, listener middleware, `autoBatchEnhancer` (§21) |
| `deep/rtk-query.mjs` | RTK Query without React or a network: dedup, cache keys, tags, optimistic updates, cache lifetime (§22) |
| `deep/types.ts` | 15 compile-time type assertions and 3 expected errors, checked by `tsc -p deep` (§24) |
| `deep/rtk2.mjs` | RTK 2 / Redux 5 / reselect 5 / Immer 11 run side by side with your RTK 1.9 stack (§25) |

**Setup, once:**

```
cd 23-redux
npm install
node index.js      # build + 16 verified scenarios + tsc + 8 expert lab steps (12 steps in total)
npm run serve      # demo page; install the Redux DevTools browser extension and watch every action
```

`package.json` installs RTK 2.15 under the alias `rtk2` (`"rtk2": "npm:@reduxjs/toolkit@^2.15.0"`), so the current generation runs next to the RTK 1.9.7 / Redux 4.2 / react-redux 8.1 / reselect 4.1 / Immer 9 stack many existing apps use. npm nests RTK 2's own Redux 5, reselect 5, Immer 11 and redux-thunk 3 under `node_modules/rtk2/node_modules`, so nothing else changes.

**How this topic is organised:** §1–§15 are the foundations, with their own cheat sheet and exercises. §16–§28 are the expert layer: the store's real contract, middleware and enhancers, Immer, reselect and react-redux internals measured, async patterns and races, RTK Query, SSR and security, TypeScript, the migration to RTK 2, and architecture. Every quoted output and number comes from `node index.js` on Node 24.

---

## 1. The problem Redux solves

As an app grows, many components need the same data (the user, the cart, feature flags, server data) and many places change it. Passing props through ten levels is painful ("prop drilling"); scattering `useState` leaves the same fact stored in several places that drift apart; and when something goes wrong, nobody can say *what changed the state, when, and why*.

Redux's answer is a discipline:

1. **One store** holds the whole application state as a single object tree.
2. **State is read-only.** The only way to change it is to **dispatch an action**: a plain object describing *what happened* (`{ type: "cart/itemAdded", payload: {...} }`).
3. **Changes are made by pure functions** called **reducers**: `(state, action) => newState`. No mutation, no side effects, deterministic.

Because every change is an action through one function, you get a complete log of what happened (the DevTools show it, let you time-travel, and replay), predictable updates, and logic that is testable without a UI. The cost is boilerplate and indirection; Redux Toolkit (§8) removes most of the boilerplate.

When **not** to use it: small apps, state used by one component or one subtree (`useState`/`useReducer` + context), server cache (TanStack Query / RTK Query are better), form state (local or a form library).

---

## 2. The core model

```
               dispatch(action)
  Component ───────────────────▶ Store ──▶ reducer(state, action) ──▶ new state
      ▲                                                                  │
      └──────── useSelector / subscribe ◀── notify listeners ◀───────────┘
```

### Actions

Plain objects with a string `type`. The **Flux Standard Action** (FSA) convention your code follows: `{ type, payload?, meta?, error? }`. `payload` carries data; `meta` carries extra info that isn't the payload (ids, timestamps); `error: true` means `payload` is an Error.

```js
{ type: "todos/add", payload: { id: 1, text: "Read", done: false } }
```

Types are namespaced strings (`"feature/event"`). Name actions as **events that happened** (`itemAdded`), not commands (`setItems`); it keeps reducers in charge of *how* state changes.

### Action creators

Functions that build actions so callers don't hand-write objects: `const addTodo = text => ({ type: ADD_TODO, payload: { id: nextId++, text } })`.

### Reducers

```js
function itemsReducer(state = [], action) {         // default parameter = initial state
  switch (action.type) {
    case ADD_TODO:    return [...state, action.payload];
    case TOGGLE_TODO: return state.map(t => t.id === action.payload ? { ...t, done: !t.done } : t);
    default:          return state;                   // MUST return the same state for unknown actions
  }
}
```

Rules: pure (no API calls, no `Date.now()`, no randomness), immutable updates (topics 09–10: spread, `map`, `filter`, never `push`/assignment), return the **same reference** when nothing changed (react-redux relies on it to skip renders).

`combineReducers({ todos, cart })` builds a root reducer where each key is managed by its own reducer. Slices that didn't change keep their references.

### Store

`getState()`, `dispatch(action)`, `subscribe(listener)`. Created once per app (per request on the server, §9). In modern code you never call `createStore` directly; `configureStore` (§8) does.

### Selectors

Functions `state => value` that read from the store. Components call selectors instead of touching the shape (`state.todos.items`), so the shape can change in one place. Memoize derived data (§6).

`src/plain/createStore.js` implements all of this in 40 lines and `store-check.js` proves it behaves like the real thing. Read it; Redux stops being magic.

---

## 3. Middleware

Middleware wraps `dispatch`. Each one sees every action before the reducer and can log, modify, delay, swallow, or dispatch more actions. The signature is three nested functions:

```js
const logger = ({ getState, dispatch }) => next => action => {
  console.log("before", action.type, getState());
  const result = next(action);                 // pass to the next middleware, eventually the reducer
  console.log("after", getState());
  return result;
};
```

`applyMiddleware(a, b, c)` composes them like an onion: `a` sees the action first and the result last (`store-check.js` asserts `A:in B:in B:out A:out`). Common middleware: thunk (async), logger, crash reporting, analytics (dispatch → `dataLayer.push`), routing, persistence.

### Thunks: async logic

A reducer can't call an API. **redux-thunk** lets you dispatch a *function* instead of an object; the middleware calls it with `(dispatch, getState, extraArgument)`:

```js
export const fetchUser = id => async (dispatch, getState, { api }) => {
  if (getState().users.byId[id]) return;                           // read state to decide
  dispatch({ type: "users/request", payload: id });
  try {
    const user = await api.getUser(id);                            // the injected dependency
    dispatch({ type: "users/success", payload: user });
  } catch (err) {
    dispatch({ type: "users/failure", payload: { message: err.message }, error: true });
  }
};
dispatch(fetchUser(42));
```

The **extra argument** (`thunk.withExtraArgument({ api, identity })`, or RTK's `thunk: { extraArgument }`) is dependency injection: production passes real clients, tests pass fakes. A real account app injects `{ identity }` this way; `src/legacy/adTags.js` reproduces the pattern and `store-check.js` tests it with a counting fake api. This is why thunks are testable without mocking modules.

The whole thunk middleware is five lines (`src/plain/middleware.js`): if the action is a function, call it; otherwise pass it on.

---

## 4. The `redux-actions` style (legacy, 55 files)

Before RTK, `redux-actions` reduced boilerplate:

```js
export const receiveAdTags = createAction(
  RECEIVE_AD_TAGS,
  payload => payload,                                  // payloadCreator
  (payload, customerId) => ({ customerId })            // metaCreator → action.meta
);
receiveAdTags(data, 42);              // { type, payload: data, meta: { customerId: 42 } }
receiveAdTags(new Error("x"), 42);    // { type, payload: Error, error: true, meta }   ← automatic

export const reducer = handleActions({
  [REQUEST]: (state, { payload }) => ({ ...state, loading: true }),
  [RECEIVE]: {
    next: (state, { payload, meta }) => ({ ...state, ...payload, loaded: true, error: false }),
    throw: (state, { payload, meta }) => ({ ...state, loaded: true, error: true, errorMessage: payload.message }),
  },
}, initialState);
```

`handleActions` maps types to handlers; the `{ next, throw }` form splits normal and `error: true` actions. `combineActions` groups several types under one handler.

### A real bug, as a case study

A real production issue had exactly this shape: on failure, the reducer set `hashedGivenName`/`hashedFamilyName` to `null` as a marker, a hook later pushed those nulls into an analytics event whose schema required strings, and the whole event was rejected. Three lessons the better reducer in `adTags.js` applies:

1. **Keep status separate from data.** `status: "idle" | "loading" | "success" | "error"` plus `data` that only exists on success. Consumers can't accidentally read failure markers as values.
2. **Store serializable error info** (`message`, `code`), never the `Error` object (RTK's serializability check would flag it; `serialize-error` exists for when you must keep more).
3. **Consumers select by status**, not by inspecting fields: `if (status !== "success") return null`.

---

## 5. Memoized selectors with reselect

`useSelector` re-renders when its result changes by `===`. A selector that returns a **new array or object** every call (`state.items.filter(...)`) therefore re-renders on every store change and recomputes every time. `createSelector` memoizes: it re-runs the combiner only when an **input selector's result** changed (reference equality), and otherwise returns the cached value.

```js
const selectTodos = state => state.todos.items;
const selectFilter = state => state.todos.filter;
export const selectVisibleTodos = createSelector([selectTodos, selectFilter], (items, filter) =>
  items.filter(t => filter === "all" || (filter === "done") === t.done)
);
```

Rules: input selectors must be cheap and return stable references for unchanged data (they usually just pick a slice); do the work in the combiner; keep **one memo per selector instance** (a selector shared by many components with different arguments thrashes; use a factory `makeSelectById = () => createSelector(...)` with `useMemo` per component, or RTK's `createSelector` with `createSelectorCreator` for a larger cache). `selector.recomputations()` tells you if memoization is working; `store-check.js` asserts it.

Selectors also compose: build small ones and combine them. 25 of your files use `createSelector`; most derived data should.

---

## 6. React bindings: react-redux

### `Provider`

```jsx
<Provider store={store}><App /></Provider>
```

Puts the store in context. Everything below can use the hooks or `connect`.

### Hooks (modern, 281 files)

```jsx
const todos = useSelector(selectVisibleTodos);        // subscribes; re-renders when result !== previous
const count = useSelector(state => state.todos.items.length);
const view = useSelector(state => ({ a: state.a, b: state.b }), shallowEqual);   // object result: compare shallowly
const dispatch = useDispatch();
dispatch(addTodo("x"));
dispatch(fetchUsers());                                 // thunks too
```

**The equality rule is the thing to understand.** `behaviour-check.js` shows three subscribers reacting to an *unrelated* store change: the one returning a fresh object re-renders, the one with `shallowEqual` doesn't, the one selecting a primitive doesn't. Select the smallest value you need; memoize derived objects with reselect. react-redux 8.1+ detects the mistake in development and logs "Selector … returned a different result when called with the same parameters"; the check asserts that warning appears for the naive subscriber.

### `connect` (legacy, 96 files)

```jsx
const mapStateToProps = (state, ownProps) => ({ total: selectTotal(state), label: ownProps.label });
const mapDispatchToProps = { addTodo, removeTodo };    // object shorthand: each creator wrapped in dispatch
export default connect(mapStateToProps, mapDispatchToProps)(StatsBar);
```

A higher-order component: the wrapped component receives state and bound action creators as props and re-renders when `mapStateToProps` returns something shallowly different. `mapDispatchToProps` can also be a function `(dispatch, ownProps) => ({...})`. Convert to hooks when you touch these; keep `connect` for class components.

### Local vs global state

Not everything goes in the store. Input text while typing, open/closed flags for one widget, hover state: `useState`. Shared, persistent, server-derived, or cross-cutting data: the store. `TodoApp.jsx` keeps the draft text local and the list global.

---

## 7. Redux Toolkit (RTK)

The official, recommended way to write Redux. Same model, far less code, better defaults.

### `configureStore`

```js
const store = configureStore({
  reducer: { todos: todosReducer, cart: cartReducer },      // object → combineReducers for you
  middleware: gdm => gdm({ thunk: { extraArgument: { api } } }),   // thunk is included; add your own with .concat(x)
  devTools: process.env.NODE_ENV !== "production",
  preloadedState,
});
```

Development-only checks: the **immutable check** throws if a reducer mutated state, the **serializable check** warns about Dates, Errors, functions, class instances in actions or state (`store-check.js` triggers it). Both catch real bugs; configure exceptions rather than disabling them.

### `createSlice`

```js
const cartSlice = createSlice({
  name: "cart",
  initialState: { items: [] },
  reducers: {
    itemAdded(state, action) {                 // "mutating" code, made immutable by Immer
      const existing = state.items.find(i => i.sku === action.payload.sku);
      if (existing) existing.qty += 1; else state.items.push({ ...action.payload, qty: 1 });
    },
    itemRemoved(state, action) { state.items = state.items.filter(i => i.sku !== action.payload); },
    noteAdded: {                                // prepare: compute payload (ids, timestamps) outside the pure reducer
      prepare: text => ({ payload: { id: nanoid(), text } }),
      reducer(state, action) { (state.notes ??= []).push(action.payload); },
    },
    cartCleared: () => initialState,            // returning a value replaces state
  },
});
export const { itemAdded, itemRemoved } = cartSlice.actions;   // generated: itemAdded(x) → { type: "cart/itemAdded", payload: x }
export default cartSlice.reducer;
```

**Immer**: inside case reducers you write mutations against a draft; Immer produces a new frozen state and leaves the old one untouched (`store-check.js` proves the earlier state still has `qty: 1`). Either mutate the draft **or** return a new value, never both. `current(state)` logs a draft's plain value.

### `createAsyncThunk`

```js
export const fetchUsers = createAsyncThunk("users/fetchAll", async (arg, { extra, getState, rejectWithValue, signal }) => {
  try { return await extra.api.getUsers(); }
  catch (err) { return rejectWithValue(err.message); }
});
// dispatches users/fetchAll/pending → fulfilled (payload = return) | rejected (payload = rejectWithValue, error = message)
extraReducers: builder => builder
  .addCase(fetchUsers.pending,   state => { state.status = "loading"; })
  .addCase(fetchUsers.fulfilled, (state, action) => { state.status = "success"; usersAdapter.setAll(state, action.payload); })
  .addCase(fetchUsers.rejected,  (state, action) => { state.status = "error"; state.error = action.payload ?? action.error.message; });
```

`dispatch(fetchUsers())` returns a promise of the final action; `.unwrap()` turns rejection into a thrown error for `try/catch` in components. `condition` option skips dispatch (cache check); `signal` supports cancellation.

### `createEntityAdapter`

Normalized storage `{ ids: [], entities: {} }` with generated reducers (`addOne`, `setAll`, `updateOne`, `removeOne`, `upsertMany`…) and memoized selectors (`selectAll`, `selectById`, `selectIds`, `selectTotal`), optionally sorted. Use it for any collection keyed by id.

### Also in RTK

`createSelector` (reselect re-export), `nanoid`, `createListenerMiddleware` (side effects reacting to actions, replacing sagas for most cases), `createAction`, `isAnyOf`/`isFulfilled` matchers, and **RTK Query**: a data-fetching layer (`createApi` + generated hooks like `useGetUsersQuery`) with caching, deduplication, invalidation, and polling. If a new project fetches server data through Redux, RTK Query is the tool, not hand-written thunks.

---

## 8. Designing state

- **Normalize** nested server data into tables by id (`entities` + `ids`); reference by id elsewhere. Avoids duplicate copies drifting apart; makes updates O(1). The adapter does this.
- **Separate server state from client state** (`users.entities` vs `ui.selectedUserId`).
- **Status as an enum**, not booleans: `"idle" | "loading" | "success" | "error"`. Two booleans allow four states, three of which are bugs.
- **Serializable only**: strings, numbers, booleans, null, plain objects, arrays. Dates as ISO strings, errors as messages.
- **Minimal**: store facts, derive everything else with selectors. Don't store `total` next to `items`.
- **Feature folders** ("ducks"): `feature/{types,actions,reducer,selectors,api}.ts` as in many production apps, or one `featureSlice.ts` with RTK. Keep selectors next to the reducer that owns the shape.
- **Keep the store shallow**; deeply nested updates are where immutability bugs live (Immer helps).

---

## 9. Redux with SSR

A module-level store is a **singleton shared across all requests** on a Node server: user A's data leaks into user B's render. Always use a factory (`makeStore()`), create one store per request, render, serialize `store.getState()` into the HTML (escaped! see topic 22 §17), and on the client create the store with that `preloadedState`. `src/store/index.js` is a factory for this reason, and so that every test gets a fresh store.

---

## 10. Testing Redux

Each layer is testable in isolation, with Node alone (`store-check.js`):

| Layer | How |
|-------|-----|
| Reducers | call with `(state, action)`, assert the result; assert the same reference for unknown actions |
| Action creators | assert the object shape (trivial with RTK; worth it for `prepare`) |
| Selectors | call with a hand-built state; for memoized ones assert `recomputations()` |
| Thunks | call the inner function with fake `dispatch`/`getState`/`extra`, or dispatch to a real store with a fake api injected via `extraArgument`; assert dispatched actions or final state |
| Middleware | compose into a store with a recording reducer |
| Components | render with a **real store** inside `<Provider>` and interact; avoid mocking `useSelector` |

The recurring technique is **dependency injection through the extra argument**: no module mocking needed. Topic 24 moves these checks into Jest/Vitest + Testing Library.

---

## 11. Redux with TypeScript

```ts
export type RootState = ReturnType<typeof store.getState>;      // derived, never hand-written
export type AppDispatch = typeof store.dispatch;                 // knows about thunks
export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

const slice = createSlice({
  name: "prefs",
  initialState: { theme: "light" } as PrefsState,
  reducers: { themeSet(state, action: PayloadAction<"light" | "dark">) { state.theme = action.payload; } },
});
```

Hand-written reducers use a discriminated union of actions (`type TodoAction = ReturnType<typeof addTodo> | …` or explicit interfaces) and `switch` exhaustiveness (topic 21 §6). `createAsyncThunk<Returned, Arg, { extra: Extra; rejectValue: string }>` types the thunk API. `src/rtk/typed.ts` has the hooks pattern; `exercises.js` #20 ports the todos module.

---

## 12. Alternatives, briefly

- **Context + `useReducer`**: fine for small shared state; no DevTools, no middleware, every consumer re-renders on any change.
- **Zustand**: a small store with hooks and selectors, minimal boilerplate; common in new React apps.
- **Jotai / Recoil**: atom-based.
- **MobX**: observable mutable state.
- **TanStack Query / SWR / RTK Query**: for server state specifically; often remove the need for most of a Redux store.

Redux's enduring strengths: the action log and DevTools, a strict separation of events from updates, and an ecosystem your existing apps already depend on.

---

## 13. Common mistakes

- Mutating state in a hand-written reducer (`state.items.push`) or mixing mutation and return in an RTK reducer.
- Forgetting the `default: return state`.
- Putting non-serializable values (Dates, Errors, class instances, functions) in state or actions.
- Using data fields as status markers (the ad-tags bug).
- Selecting whole slices or returning new objects from `useSelector` (re-renders everywhere).
- Sharing one memoized selector across many components with different arguments.
- Side effects (API calls, `Date.now`, `Math.random`) inside reducers; they belong in thunks or `prepare`.
- A module-level store in an SSR app.
- Calling APIs directly from components instead of through thunks/RTK Query, so loading/error state is inconsistent.
- Storing everything in Redux, including transient UI state.
- Deeply nested state updated by hand.
- Mocking `useSelector`/`useDispatch` in tests instead of using a real store.

---

## 14. Cheat sheet

```
Model:      store.getState()  store.dispatch({ type, payload, meta?, error? })  store.subscribe(fn)
Reducer:    (state = initial, action) => newState   pure · immutable · default: return state
Combine:    combineReducers({ a, b })  /  configureStore({ reducer: { a, b } })
Middleware: ({ getState, dispatch }) => next => action => next(action)     onion order
Thunk:      dispatch((dispatch, getState, extra) => …)   extra = injected { api, identity }
reselect:   createSelector([inA, inB], (a, b) => derived)   .recomputations()   factory per instance when parametric
redux-actions: createAction(type, payloadCreator, metaCreator)  Error payload → error: true  handleActions({ [T]: { next, throw } })
react-redux: <Provider store>  useSelector(sel, equality?)  shallowEqual  useDispatch()  connect(mapState, mapDispatch)(C)
RTK:        configureStore  createSlice({ name, initialState, reducers, extraReducers })  slice.actions  slice.reducer
            createAsyncThunk(type, async (arg, { extra, rejectWithValue }) => …)  .pending/.fulfilled/.rejected  .unwrap()
            createEntityAdapter → setAll/upsertOne/removeOne + getSelectors(selectSlice)
            nanoid  createListenerMiddleware  RTK Query (createApi)
Design:     normalize by id · status enum · serializable · minimal + selectors · factory store (SSR, tests)
TS:         RootState = ReturnType<typeof store.getState>  AppDispatch  typed hooks  PayloadAction<T>
```

---

## 15. Exercises

Pure Redux exercises live in `exercises.js` (run with Node). UI exercises: add components under `src/components/` and sections in `App.jsx`, then `node index.js` and `npm run serve`.

### Beginner

1. **Counter store.** Reducer for `inc`/`dec`/`set`/`reset`; dispatch a sequence; assert the final state and reference stability for unknown actions.
2. **Notifications.** Action constants, creators, and an immutable reducer for add/dismiss/clearAll.
3. **combineReducers.** Prove an action for one slice leaves the other slice's reference unchanged.
4. **subscribe.** Count listener calls; prove unsubscribe works.
5. **Selectors.** `selectUnreadCount`, `selectByLevel`; a render function that only uses selectors.
6. **createSlice twin.** The same notifications slice with RTK; assert deep equality with the hand-written version.

### Intermediate

7. **Middleware.** `timing` and `denyList`; show order matters.
8. **Thunk with extra argument.** `loadProfile(id)` with request/success/failure and a cache check; fake api that counts calls, and one that throws.
9. **reselect.** Prove recomputation counts; fix a per-call parametric selector with a factory.
10. **Async + entities.** `products` slice with `fetchProducts`, adapter CRUD, sorted selectors, fulfilled and rejected paths.
11. **Migrate redux-actions.** Rewrite `adTags.js` as an RTK slice with explicit `status`; same assertions pass.
12. **Serializability.** Trigger the warnings with a Date and an Error, fix them, and whitelist one action type.
13. **UI: connected search.** A component with a debounced search input (local state) dispatching a thunk that filters the users slice, with loading and empty states.
14. **UI: `connect` → hooks.** Convert `LegacyStatsBar` to hooks; keep `behaviour-check.js` green by updating its assertions.

### Advanced

15. **Mini `createSlice`.** Your own implementation with namespaced types and a copy-on-write helper instead of Immer.
16. **`undoable(reducer)`.** Past/present/future with undo/redo; wrap the todos reducer.
17. **Normalizer.** Nested orders → normalized tables + a denormalizing selector.
18. **Optimistic update.** Dispatch, call a fake api, roll back on failure to the exact prior state.
19. **Store per request.** Two stores from `makeStore`; prove isolation; explain the SSR hazard.
20. **Listener middleware.** Delayed notification after `todos/add` unless removed meanwhile.
21. **RTK Query research.** Sketch the users fetch as an `createApi` slice in comments; list the gains.
22. **TypeScript port.** `todos.ts` with a discriminated action union and typed selectors; add it to `tsconfig` and keep `check:types` green.

---

# Expert layer

Versions measured: Redux 4.2.1, RTK 1.9.7 (Immer 9.0.21, reselect 4.1.8, redux-thunk 2.4.2), react-redux 8.1.3, React 18.3.1; and for §25, RTK 2.15.0 (Redux 5.0.1, reselect 5.3.0, Immer 11.2.10, redux-thunk 3.1.0). Timings are from one run on one machine: compare them with each other, not with your production app.

## 16. Inside the store

### 16.1 What the real store refuses

`deep/core-internals.mjs` breaks each rule on purpose against Redux 4.2's `createStore`:

| You do | Redux 4.2 says |
|--------|----------------|
| `dispatch(() => {})` | `Actions must be plain objects. Instead, the actual type was: 'function'. You may need to add middleware…` |
| `dispatch(new Inc())` (a class instance) | `Actions must be plain objects. Instead, the actual type was: ''.` (the empty name is a Redux 4.2 bug: its `kindOf` helper slices the string `"object"` as if it were `"[object Object]"`; Redux 5 prints `'object'`) |
| `dispatch({ type: undefined })` | `Actions may not have an undefined "type" property. You may have misspelled an action type string constant.` |
| `dispatch({ type: 42 })` | **accepted** in Redux 4; Redux 5 throws (§25.1) |
| a reducer calls `dispatch` | `Reducers may not dispatch actions.` |
| a reducer calls `getState` | `You may not call store.getState() while the reducer is executing…` |
| a reducer calls `subscribe` | `You may not call store.subscribe() while the reducer is executing…` |
| `dispatch(vm.runInNewContext('({ type: "inc" })'))` (an object from another realm, such as an iframe) | **accepted** |
| `dispatch(Object.assign(Object.create(null), { type: "inc" }))` | rejected, with the same empty type name |

Redux's `isPlainObject` checks that the object's prototype is the **last link of its own prototype chain**. That accepts `{}` literals from any realm (each realm has its own `Object.prototype`, at the end of its own chain) and rejects class instances, `Map`s, and, surprisingly, null-prototype objects, whose prototype is `null` rather than a chain end. Plain-object actions are also what survives serialisation to the DevTools and across tabs.

### 16.2 Initialisation and `combineReducers`' sanity checks

The action types a reducer sees while `createStore(combineReducers({ spy }))` runs:

```
@@redux/INITa.g.h.l.6                    combineReducers' shape check: "what is your initial state?"
@@redux/PROBE_UNKNOWN_ACTION3.y.3.d.r    "do you return a state for an action you don't know?"
@@redux/INITa.g.h.l.6                    the store's own init dispatch
```

The random suffix exists so that **no reducer can handle these types on purpose**: your reducer must return its initial state for `state === undefined` and the same state for anything unknown. A slice reducer that returns `undefined` fails immediately: `The slice reducer for key "bad" returned undefined during initialization…` (use `null` for "no value"). Preloaded state with keys no reducer owns (old persisted state, a renamed slice) logs `Unexpected key "leftover" found in preloadedState argument passed to createStore. Expected to find one of the known reducer keys instead: "count". Unexpected keys will be ignored.` and that data is dropped, which matters for persistence and SSR hydration (§23).

### 16.3 Listener semantics

```
A sees 1        A subscribes B and unsubscribes C during dispatch 1
C sees 1        C still runs: the listener list is snapshotted when notification starts
--- second dispatch
A sees 2
B sees 2        B joins from the next dispatch
```

And a listener that dispatches during notification:

```
L1(1) → L1(2) → L2(2) → L2(2)
```

The inner dispatch notified everyone before the outer loop reached `L2`, so **L2 never observed state 1** and was called twice with the same state. Consequences: a store listener must always read `getState()` and must not assume one call per action or that it saw every intermediate state; it does not even learn which action happened (by design). Code that needs the action uses middleware or the listener middleware (§21.4). React components are fine with this because they only need the latest state.

---

## 17. Middleware and enhancers in depth

### 17.1 `dispatch` re-enters the chain, `next` continues it

With `applyMiddleware(first, translator, last)` where `translator` turns `legacy/ping` into `dispatch({ type: "pong" })`:

```
trail: first<legacy/ping> first<pong> last<pong>
reducer received: ["pong"]
```

`api.dispatch` starts again at the **outermost** middleware (so the new action is logged, analysed and thunk-handled like any other); `next` hands the action to the next middleware only. A middleware that calls `dispatch` with the action it is handling loops forever: guard by type. Dispatching while the middleware chain is being built throws `Dispatching while constructing your middleware is not allowed. Other middleware would not be applied to this dispatch.`

### 17.2 Enhancers wrap `createStore` itself

An enhancer has the signature `createStore => (reducer, preloadedState) => store` and can replace anything: `applyMiddleware` is one, the DevTools connection is another, RTK's `autoBatchEnhancer` (§21.5) a third. The lab's `monitor` enhancer times the reducer and counts dispatches; where it sits in `compose` decides what it sees:

| Composition | Dispatches made | Seen by `monitor` |
|-------------|-----------------|-------------------|
| `compose(applyMiddleware(thunk), monitor)` | 2 objects + 1 thunk | **2**: monitor is inside the middleware, so thunks never reach it |
| `compose(monitor, applyMiddleware(thunk))` | 1 object + 1 thunk | **2**: monitor is outside, it sees everything you dispatch |

It measured the reducer at `heavy=3.96ms, light=0.00ms`, which is the simplest reliable way to find the slow reducer in a big app. In RTK 1.9 you add enhancers with `enhancers: (defaults) => defaults.concat(mine)`.

### 17.3 `replaceReducer`: injecting reducers later

Code-split features ship their reducer with their chunk:

```
after injecting reviews: {"cart":{"items":1},"reviews":{"list":[]}}, listeners notified 1×
first action the injected reducer saw: @@redux/REPLACE<random>
```

`replaceReducer` dispatches `@@redux/REPLACE…`, so the new slice initialises itself and subscribers re-render. The usual pattern keeps a registry `{ ...staticReducers, ...asyncReducers }` and calls `store.replaceReducer(combineReducers(registry))` from `injectReducer(key, reducer)`. RTK 2 builds this in as `combineSlices(...).inject(slice)` (§25.4). Two rules: never remove a reducer whose state components still read, and remember that preloaded state for a not-yet-injected key triggers the "unexpected key" warning (§16.2) and is dropped.

---

## 18. Immer in depth

### 18.1 Structural sharing

One change at `cart.items[1].qty`:

```
changed path: root true, cart true, items true, items[1] true
shared (same reference): user true, ui true, items[0] true
assigning the same value (d.ui.open = false) returns the base itself: true
replace then restore (d.ui = { open: false }) still counts as a change: true
```

Only the path from the root to the change is copied. That is what makes `===` checks in `useSelector`, `memo` and reselect work. Writing back an equal object (the last line) is still a change, so write `if (d.ui.open !== next) d.ui.open = next` rather than replacing whole objects.

### 18.2 Auto-freeze

```
result frozen: root true, list true, new item true, untouched old item true, untouched meta true
the base object was frozen too (shared subtrees are frozen in place): base.meta frozen true
mutating the result later (ESM is strict mode): TypeError: Cannot assign to read only property 'id' of object '#<Object>'
```

Immer freezes the whole result, **including the objects it shares with the previous state**. So an object you put into the store (an API response you also keep in a module cache, say) becomes frozen and a later mutation elsewhere throws in strict mode, or silently does nothing in sloppy mode. Copy data on the way in if other code owns it.

### 18.3 Drafts are revoked

```
reading a draft kept after produce (e.g. captured by setTimeout or a promise): TypeError: Cannot perform 'get' on a proxy that has been revoked
```

A draft is a `Proxy` valid only during the producer. `console.log(draft)` prints Immer's bookkeeping (`[ { i: 1, A: [Object], P: true, I: false,…`), not your data; log `current(draft)` (a snapshot copy, `[1,2,3]`) or `original(draft)` (the untouched base, `[1,2]`). Never start async work inside a reducer: that is what thunks and listeners are for.

### 18.4 The reducer mistakes Immer turns into errors

| Case reducer | Result |
|--------------|--------|
| mutates the draft **and** returns a new object | `[Immer] An immer producer returned a new value *and* modified its draft. Either return a new value *or* modify the draft.` |
| `s => (s.items = [])` (arrow with an assignment expression body) | the **same error**: the assignment mutates the draft and its value `[]` is returned |
| `s => { s.items = []; }` | fine |
| `() => ({ items: [], n: 42 })` (returns a new value, draft untouched) | fine: replaces the state |
| returns `nothing` | state becomes `undefined` (returning `undefined` means "use the draft") |
| primitive state, `state => { state + 1; }` (forgot `return`) | `A case reducer on a non-draftable value must not return undefined` |

### 18.5 Non-draftable values are not protected

```
Date mutated through the 'draft': result === base true, base.when was 2024-01-01T00:00:00.000Z, is now 2000-01-01T00:00:00.000Z
class instance mutated in place: base.cls.x = 2
produce touching a Set without enableMapSet(): Error: [Immer] The plugin for 'MapSet' has not been loaded into Immer…
```

Immer drafts plain objects and arrays (and `Map`/`Set` after `enableMapSet()`, classes marked `[immerable]`). A `Date` or class instance in state is handed to you **as the original object**: calling its mutating methods changes the previous state too, and Immer even returns the same root because it saw no change. The serializability rule (§8) is therefore also a correctness rule.

### 18.6 Patches

```
patches:  [{"op":"replace","path":["todos",0,"done"],"value":true},{"op":"add","path":["todos",1],"value":{"id":2,"done":false}}]
inverse:  [{"op":"replace","path":["todos",0,"done"],"value":false},{"op":"replace","path":["todos","length"],"value":1}]
applyPatches(next, inverse) deep-equals base: true
```

`produceWithPatches` (after `enablePatches()`) records JSON-Patch-like changes and their inverses: the basis for undo/redo that stores small diffs instead of whole states, for syncing changes to a server or another tab, and for RTK Query's optimistic updates (§22.3).

### 18.7 What Immer costs

One `qty` update in an array of 10,000 items:

| Implementation | ms per update |
|----------------|---------------|
| hand-written: copy the array, replace one index | 0.030 |
| hand-written: `items.map(i => i.id === k ? { ...i, qty } : i)` | 0.101 |
| Immer, CommonJS build (what RTK 1.9 loads in Node and Jest) | 0.475 |
| same with auto-freeze off | 0.455 |
| Immer, **ESM build imported unbundled in Node** | **2.323** |
| same, after replacing `process.env` with a plain object | 0.862 |

Two findings the measurement exposed:

- **Immer 9's cost is proportional to the size of every container it copies**, not to the size of your change: when finalising, it walks every child of each modified array or object. Arrays of 1,000 / 10,000 / 100,000 cost 0.050 / 0.455 / 4.622 ms per update, and one entity in a normalized **object** of 10,000 cost **4.167 ms** (hand-written spread: 0.015 ms). Immer 11 fixes most of the object case (§25.6).
- **Immer 9's ESM build checks `process.env.NODE_ENV` for every child it finalises.** Bundlers replace that expression with a constant at build time (topic 27's `define`), but in unbundled Node ESM each check is a call into Node's native `process.env` getter. The lab measured one million reads at 149 ms through `process.env` versus 6 ms on a plain object. Always define `process.env.NODE_ENV` in bundles, and benchmark in the build configuration you ship.

Batching matters more than either: **1,000 updates inside one `produce` took 2.8 ms; 1,000 separate `produce` calls took 716 ms.** Dispatch one action with an array payload (`itemsReceived(list)`) instead of one action per item. Immer is still the right default: 0.5 ms is irrelevant for a click, and hand-written immutable updates are where most real Redux bugs lived. Profile before replacing it on a hot path.

### 18.8 RTK's dev checks catch what Immer cannot

```
Invariant failed: A state mutation was detected inside a dispatch, in the path: list.items.0. Take a look at the reducer(s) handling the action {"type":"add","payload":1}.
Invariant failed: A state mutation was detected between dispatches, in the path 'list.items.0'.  This may cause incorrect behavior.
```

The first is a hand-written (non-Immer) reducer that pushed into state; the second is a component that mutated a value it got from `useSelector`. The immutable-state check deep-walks the state on every dispatch, so it is development-only (it is off in production builds) and can be slow with very large states: exclude big, known-safe paths with `immutableCheck: { ignoredPaths: [...] }` instead of disabling it.

---

## 19. Selectors in depth

### 19.1 Cache size one

reselect 4 remembers **one** set of arguments per selector.

| Usage | Calls | Recomputations |
|-------|-------|----------------|
| one selector shared by two components passing `"fiction"` and `"history"` | 6 alternating | **6** (every call misses) |
| one selector instance per component (`makeSelector()` in `useMemo`) | 6 | 2 |
| shared, `createSelector(…, { memoizeOptions: { maxSize: 10 } })` | 9 over 3 arguments | 3 |

### 19.2 Do the work in the combiner, not in an input selector

reselect 4 also memoizes on the **arguments themselves**, so five calls with the same state object recompute nothing either way. The difference appears on unrelated updates:

```
5 unrelated updates (ui.theme): filter in the INPUT selector → recomputations 6, 5 distinct results; filter in the COMBINER → 1, 1 distinct result
```

An input selector that builds a value (`s => s.items.filter(…)`) returns a new reference every time, so the combiner always reruns and the "memoized" selector returns a new array on every dispatch, re-rendering every subscriber. Input selectors should only pick existing references. reselect 5 warns about this in development (§25.5).

### 19.3 When the input changed but the output did not

```
after a price change, default memo returns a new ids array: true  (useSelector would re-render)
with resultEqualityCheck (shallow): same reference as before: true  (no re-render)
a change elsewhere (ui.theme): combiner ran 0 times, same reference returned: true
```

A price change creates a new `items` array, so a selector deriving **ids** reruns and returns an equal but new array. `memoizeOptions: { resultEqualityCheck: shallowArrayEqual }` returns the previous reference when the new result is equal, so components selecting ids don't re-render on price changes.

### 19.4 Custom equality on inputs

`createSelectorCreator(defaultMemoize, deepEqual)` compares **inputs** deeply: for a `filters` object recreated with the same content (after JSON hydration), the default selector recomputed 2 times and the deep one once. Deep comparison runs on every call, so prefer reducers that keep references stable (return the existing object when nothing changed).

### 19.5 The cost model

react-redux runs every mounted subscriber's selector on every dispatch (§20.1). With 500 subscribers:

| Selector | ms per dispatch |
|----------|-----------------|
| unmemoized `filter` over 2,000 items | 5.189 |
| memoized (input unchanged) | 0.046 |
| `s => s.items[id]` lookup | 0.014 |

At 60 frames per second a frame has 16 ms. Five unmemoized derived selectors on a busy page and every keystroke dispatch drops frames. Rules: selectors that run per component must be O(1) lookups or memoized; derive collections once in a shared memoized selector; store data normalized so lookups are by id.

---

## 20. react-redux in depth

### 20.1 Selector runs versus renders

1,000 mounted rows, each `useSelector(s => s.byId[id])`:

| Dispatch | Selector runs | Row renders | Time |
|----------|---------------|-------------|------|
| an unrelated field changed | 1,000 | 0 | 0.8 ms |
| one row's `qty` changed | 1,001 | 1 | 4.3 ms |

Every subscriber's selector runs on every dispatch (that's how react-redux decides who re-renders); only components whose selected value changed (`===` by default) render. The extra run is the changed row's selector running again during its render. 200 badges each running an unmemoized O(n) selector over 1,000 rows cost 2.0 ms for one dispatch that changed nothing they cared about. The right shape is a parent that selects only `ids` and rows that select their own entity by id.

### 20.2 Zombie children

A parent renders `Child` for each id; each child selects `s.byId[id].text`. Removing item 1:

```
hooks: Child(1)'s selector threw 1× (TypeError reading .text of undefined) during the store-change check
hooks: error surfaced to the app: none, console.error calls: 0, DOM now: row 0row 2
connect: child mapState threw 0×, ran 2× after the removal; DOM now: row 0row 2
```

With hooks, every subscribed component's selector runs as soon as the store changes, **before** the parent re-renders and unmounts the removed child, so the child's selector sees state in which its item no longer exists: the "zombie child". React 18's `useSyncExternalStore` treats a throwing snapshot as "changed" (in `react-dom`: `try { … } catch (error) { return true; }`) and schedules a render; the parent's render removes the child first, so here the error was swallowed. Don't rely on that: a selector with side effects, or one whose result is used before the parent re-renders, still misbehaves. `connect` nests subscriptions so parents are notified before their children, and removed children never run `mapState`. Write defensive item selectors (`s.byId[id]?.text`) when a component's item can disappear.

### 20.3 Batching

```
3 dispatches in one synchronous block: store listeners notified 3×, component rendered 1×, shows 4
```

The store notified its listeners three times, React rendered once. React 18 batches all updates in the same tick, so `batch()` from react-redux is unnecessary; react-redux 9 keeps it only as a deprecated no-op (`const batch = defaultNoopBatch`). To reduce the store-side notifications too, use `autoBatchEnhancer` (§21.5).

### 20.4 Rules that follow

- Select the smallest value. Primitives and existing references are free; new objects and arrays need `shallowEqual` or a memoized selector.
- Lists: parent selects `ids` (stable while membership is unchanged), each row selects its entity by id and is wrapped in `memo`.
- Read state you don't render from with `useStore().getState()` inside handlers: it subscribes to nothing.
- Keep `connect` where it already works; its top-down subscription is an advantage for deeply nested lists that delete items.

---

## 21. Async in depth

### 21.1 The exact actions `createAsyncThunk` dispatches

```
{"type":"users/fetch/pending","meta":{"arg":7,"requestId":"<id>","requestStatus":"pending"}}
{"type":"users/fetch/fulfilled","payload":{"id":7,"name":"Ana"},"meta":{"arg":7,"requestId":"<id>","requestStatus":"fulfilled"}}
{"type":"users/fetch/rejected","meta":{"arg":0,…,"rejectedWithValue":false,"requestStatus":"rejected","aborted":false,"condition":false},"error":{"name":"TypeError","message":"id must be positive","stack":"<stack>"}}
{"type":"users/fetch/rejected","payload":{"status":404},"meta":{"arg":404,…,"rejectedWithValue":true,…},"error":{"message":"Rejected"}}
```

- `meta.arg` is the argument and `meta.requestId` a unique id per call: reducers use both to track per-request state.
- A **thrown** error is serialized to a plain `{ name, message, stack }` (Errors are not serializable). `.unwrap()` therefore throws that plain object, not your `TypeError`: `instanceof Error false, keys name,message,stack`. Use `rejectWithValue` for errors the UI must understand (status codes, field errors).
- `dispatch(thunk(arg))` resolves to the final action and never rejects; `.unwrap()` turns it into a value or a throw.

### 21.2 `condition` and abort

```
second dispatch while loading: actions dispatched for it 0, api calls 1, result: {"type":"products/load/rejected","meta":{"condition":true,"aborted":false},"error":{"name":"ConditionError","message":"Aborted due to condition callback returning false."}}
after first.abort(...): {"type":"products/load/rejected","error":{"name":"AbortError","message":"user left the page"},"meta":{"aborted":true,"condition":false}}
```

`condition` runs before anything is dispatched; returning `false` skips the call entirely (deduplication, caching). The promise returned by `dispatch` has `.abort(reason)`, which aborts the `signal` passed to your payload creator (pass it to `fetch`) and dispatches `rejected` with `meta.aborted: true`. Reducers should treat an aborted request as "not an error" (the lab sets status back to `idle`).

### 21.3 Out-of-order responses

Typing `s`, `sh`, `sho`, `book` 5 ms apart, where shorter queries answer more slowly (60, 40, 25, 10 ms):

| Reducer | Final results |
|---------|---------------|
| naive: store whatever arrives | `results for "s"`: the **oldest** request finished last and won |
| store `meta.requestId` on `pending`, ignore other `fulfilled` | `results for "book"` |
| abort the previous request before starting the next | `results for "book"` |

Every search box, filter panel and route change has this race. Use both fixes: aborting saves the network and server, the `requestId` check makes correctness independent of whether the API honours aborts. RTK Query handles it for you.

### 21.4 Listener middleware

```
5 keystrokes 10 ms apart, 30 ms debounce: searches dispatched = ["redux"]
  debounced effect ran once: text before the last keystroke "redu", searched for "redux"
  after login, waited for q/cartLoaded
a throwing effect does not break dispatch (returned q/boom); onError got: listenerMiddleware: getOriginalState can only be called synchronously (raisedBy effect); effect failed (raisedBy effect)
```

- **Debounce** = `cancelActiveListeners()` + `await delay(ms)`: each new action cancels the previous effect run, whose `delay` then rejects and ends it.
- **Workflows**: `await take(predicate, timeout)` waits for a future action; `unsubscribe()` makes a listener one-shot; `condition`, `fork`, `pause` cover the rest of what sagas were used for, with plain `async`/`await`.
- Effects run **after** the reducer: `getState()` is the new state. `getOriginalState()` is the state before the action, and it may only be called synchronously, before the first `await` (the lab's second listener broke that rule on purpose).
- An effect that throws never breaks `dispatch`; the error goes to `onError`.

### 21.5 `autoBatchEnhancer`

```
100 ticks without the enhancer: 100 notifications synchronously, 101 after the next tick and one normal action
100 ticks with autoBatchEnhancer({ type: "tick" }): 0 notifications synchronously, 2 after the next tick and one normal action
```

Actions created with `prepare: prepareAutoBatched()` are low priority: the enhancer delays subscriber notification and sends one for the whole burst (with `type: "raf"`, its default, it waits for an animation frame). A normal action flushes pending notifications immediately. Use it for high-frequency streams (websocket ticks, scroll, progress); RTK Query marks its own internal actions this way. RTK 2 installs it by default (§25.3).

### 21.6 Choosing the async tool

| Need | Use |
|------|-----|
| Fetch and cache server data, with loading state, dedup, refetch, invalidation | RTK Query (§22) |
| One-off async action triggered by the UI (submit, login) | `createAsyncThunk` with `rejectWithValue`, `condition`, `signal` |
| React to actions: debounce, analytics, persistence, multi-step workflows | listener middleware |
| Cross-cutting transformation of every action (logging, crash reporting, analytics data layer) | custom middleware |
| Existing sagas | keep them working; write new code with listeners |

---

## 22. RTK Query in depth

`deep/rtk-query.mjs` defines `getUsers`, `getUser(id)` and `renameUser` with `queryFn` against a fake server and drives the store directly with `api.endpoints.X.initiate()`, which is exactly what the generated React hooks do.

**Deduplication and cache keys.** Two subscribers to `getUsers` and one to `getUser(2)` made two server calls: `["GET /users","GET /users/2"]`. The cache is keyed by endpoint plus serialized argument, `getUsers(undefined) | getUser(2)`, with a subscription count per key: `{"getUsers(undefined)":2,"getUser(2)":1}`.

**Invalidation.** `getUsers` provides `[{ type: "User", id }…, { type: "User", id: "LIST" }]`, `getUser(id)` provides `{ type: "User", id }`, and `renameUser` invalidates `{ type: "User", id }`. Renaming user 2 caused `["PATCH /users/2","GET /users/2","GET /users"]`: every **subscribed** query that provided that tag refetched, and nothing else did. The `LIST` tag is the convention for "the collection changed" (create, delete).

**Optimistic update with rollback.** `onQueryStarted` patched the cached list immediately and undid it when the server failed:

```
[Ana, Benedict] → [Anastasia, Benedict] → [Ana, Benedict]
server calls: ["PATCH /users/1","GET /users"]
```

The failed mutation **still** invalidated `User:1`, so `getUsers` refetched: `invalidatesTags` runs for errors too. That refetch is often useful (re-sync with the server); return `[]` when `error` is set if you don't want it.

**Cache lifetime.** Removing one of two subscribers keeps the entry; removing the last starts the `keepUnusedDataFor` timer (default 60 s, 50 ms in the lab). 80 ms later the cache was `(empty)` and the next subscriber fetched again. Long lifetimes give instant back-navigation; short ones keep memory and staleness down.

What it replaces in your code: the hand-written `status`/`error`/`data` slices, the `condition` caching and the race handling of §21. What it does not do: client state, forms, or cross-cutting workflows.

---

## 23. SSR, persistence and security

### 23.1 One store per request, measured

Two concurrent server renders, Alice's data request slower than Bob's:

```
singleton store: alice's page = <p>Hello bob</p>, bob's page = <p>Hello bob</p>
store per request: alice's page = <p>Hello alice</p>, bob's page = <p>Hello bob</p>
```

With a module-level store, Alice was served Bob's name: a data leak between customers that never appears in single-user testing. The `makeStore()` factory in `src/store/index.js` is the fix; also never keep request data in module-level caches, memoized selectors created at module level with per-user data, or singletons inside thunks' extra arguments.

### 23.2 Serializing state into HTML

The server embeds `store.getState()` for the client's `preloadedState`. `JSON.stringify` does **not** escape `<`, so a product review containing `</script><script>…` closes your script tag and runs: escape `<` (and U+2028/U+2029) when embedding, as topic 22 §17 shows, or use a serializer built for it (`serialize-javascript`). Keep the embedded state minimal (it is in every HTML response), and remember §16.2: keys no reducer owns are dropped with a warning, so version persisted or cached state and migrate it.

### 23.3 Redux DevTools and personal data

With `devTools: true` in production, anyone with the browser extension can read every action and the entire state, including customer data, and replay actions. `configureStore`'s `devTools` option takes the extension's options: use `devTools: process.env.NODE_ENV !== "production"`, or in production keep it off and in shared environments pass `actionSanitizer`/`stateSanitizer` to redact personal fields, plus `maxAge` to bound memory. The same applies to logging middleware and crash reporters that attach the last actions to error reports (topic 28's analytics data layer has the same personal-data rules).

---

## 24. TypeScript in depth

`deep/types.ts` is checked by `tsc -p deep` (runner step 11). It contains 15 `Expect<Equal<…>>` assertions and 3 `@ts-expect-error` lines, so it fails if a type is wider or narrower than claimed:

- **`createAsyncThunk.withTypes<{ state; dispatch; extra; rejectValue }>()`** (RTK 1.9+) declares the thunk API types once. Inside the payload creator, `getState().users.status` is the exact union; in `extraReducers`, `fulfilled` has `payload: User` and `meta.arg: number`, and `rejected` has `payload: string | undefined` (undefined when the creator threw instead of calling `rejectWithValue`). Using `RootState` inside a thunk defined in a slice file is not circular as long as the slice's state type is written out, not inferred from something that uses the thunk.
- **`prepare` callbacks** shape the action creator: `renamed` has parameters `[id: number, name: string]` and `meta: { at: string }`; calling it with an object is a compile error.
- **`AppThunk<R>`** (`ThunkAction<R, RootState, Extra, AnyAction>`): `store.dispatch(renameIfLoaded(1, "Ben"))` returns `boolean`; `dispatch(fetchUser(1)).unwrap()` returns `Promise<User>`.
- **Typed listeners**: `listener.startListening as TypedStartListening<RootState, AppDispatch>` (RTK 2: `startListening.withTypes<RootState, AppDispatch>()`).
- **A real gotcha found while writing the tests**: in a listener, `matcher: isAnyOf(a, b)` written **inline** gives the effect `action: AnyAction` in RTK 1.9.7 with TypeScript 5.9, whose `payload` is `any`, so typos compile. Hoisting it (`const userChanged = isAnyOf(a, b)`) gives the correct union. RTK 2 still loses the narrowing inline, but to `Action`, so touching `payload` is at least an error.
- **Hand-written actions need `as const`**: without it `type` widens to `string` and a union of actions cannot narrow in `switch`; with it, `assertNever(action)` in `default` turns a forgotten case into a compile error (the `@ts-expect-error` proves it).
- **`actionCreator.match(action)`** is a type guard usable in middleware and tests.

---

## 25. Migrating to RTK 2, Redux 5, reselect 5 and react-redux 9

Many existing apps run RTK 1.9.7 with Redux 4.2, react-redux 8.1 and reselect 4.1. `deep/rtk2.mjs` runs the current versions side by side and checks what changes.

### 25.1 Redux 5

```
dispatch({ type: 42 }): Error: Action "type" property must be a string. Instead, the actual type was: 'number'. Value was: '42' (stringified)
dispatch(class instance): Error: Actions must be plain objects. Instead, the actual type was: 'object'. …
```

Action types must be strings (Symbols or numbers in old code break). TypeScript's `AnyAction` is deprecated in favour of `UnknownAction`, whose extra fields are `unknown` rather than `any`, so code that read `action.payload` from an untyped action stops compiling until it uses a type guard (`isAction`, `actionCreator.match`). `createStore` still works but is marked deprecated in favour of `configureStore` (`legacy_createStore` silences that).

### 25.2 RTK 2 removes the deprecated forms

```
createSlice extraReducers object syntax: Error: The object notation for `createSlice.extraReducers` has been removed. Please use the 'builder callback' notation instead…
createReducer object syntax: Error: The object notation for `createReducer` has been removed…
configureStore middleware as an array: Error: `middleware` field must be a callback
configureStore enhancers as an array: Error: `enhancers` field must be a callback
```

The official codemods rewrite the first two: `npx @reduxjs/rtk-codemods createSliceBuilder ./src` and `createReducerBuilder` (a third, `createSliceReducerBuilder`, converts `reducers` to the new `create` callback).

### 25.3 New defaults and features

- `autoBatchEnhancer` is installed by default: 100 auto-batched actions produced `0 notifications synchronously, 1 after a tick` without any configuration.
- **Slice selectors**: `selectors: { selectCount: s => s.items.length }` receive the slice's state; `cart.selectors.selectCount(rootState)` works because the slice knows its `reducerPath`.
- **`combineSlices(...).inject(slice)`** replaces hand-written reducer injection (§17.3): state keys went from `cart` to `cart, reviews` after injecting.
- **`create.asyncThunk`** inside `reducers: (create) => ({ … })` (enabled with `buildCreateSlice({ creators: { asyncThunk: asyncThunkCreator } })`) defines a thunk and its pending/fulfilled/rejected reducers in one place.
- **Real ESM**: `import { configureStore } from "rtk2"` works in Node; RTK 1.9 is CommonJS and Node can only give you a default import (`deep/immer.mjs` had to use `import RTK from "@reduxjs/toolkit"`).

### 25.4 reselect 5

```
shared selector, 6 calls alternating two arguments: recomputations = 2 (reselect 4 gave 6)
same with memoize: lruMemoize (the old defaultMemoize, size 1): recomputations = 6
input selector returning a new array → console.warn: An input selector returned a different result when passed same arguments.
combiner returning its input → console.warn: The result function returned its own inputs without modification. e.g
```

The default memoizer is now `weakMapMemoize`, a cache per argument combination, so the thrash of §19.1 disappears without factories (the cache holds entries until its argument objects are garbage-collected; primitive arguments stay cached for the selector's lifetime). Development checks catch §19.2's bug and identity combiners, once per selector by default. `defaultMemoize` is renamed `lruMemoize`.

### 25.5 react-redux 9

Read from its published 9.3.1 source: peer dependencies `react ^18.0 || ^19` (with `redux` optional), `batch` is a deprecated no-op, `Provider` takes `stabilityCheck` and `identityFunctionCheck` (both default `"once"`), and `useSelector`, `useDispatch` and `useStore` have `.withTypes<…>()` to replace the hand-typed hooks of §11.

### 25.6 Immer 11, measured against Immer 9

| Workload (ms per produce) | Immer 9 | Immer 11 |
|---------------------------|---------|----------|
| array of 10,000, one update | 0.499 | 0.432 |
| object of 10,000 entities, one update | **4.182** | **0.303** |
| array of 10,000, 1,000 updates in one produce | 2.494 | 1.224 |

The normalized-object case, the shape `createEntityAdapter` uses, became about 14× faster.

### 25.7 A migration order that keeps the app working

1. Upgrade TypeScript and React to 18 first; make `useSelector` selectors stable (§19.2).
2. In RTK 1.9, fix every deprecation warning: builder callbacks for `extraReducers` and `createReducer` (codemods), `middleware`/`enhancers` as callbacks, string action types everywhere (including `redux-actions` code and constants built with `Symbol`).
3. Upgrade RTK 2, Redux 5, reselect 5, react-redux 9 together; replace `AnyAction` with `UnknownAction` plus type guards; run the full test suite with the new dev checks on and fix the selector warnings.
4. Only then adopt new features (`combineSlices`, slice selectors, `withTypes`), one feature folder at a time.

---

## 26. Architecture: decisions and their reasons

- **Actions are events, not setters.** `orderPlaced` lets the cart, analytics, recommendations and order slices each react; `setCartItems([])` hard-codes one consequence in the caller. Many reducers responding to one action is the point of Redux.
- **Put logic in reducers when you can.** Reducers are pure, testable and replayable; thunks should gather data and dispatch one meaningful event, not dispatch five setters in a row (five actions, five notifications, intermediate states visible to listeners as §16.3 showed).
- **One store, many feature folders.** Slices own their state shape and export selectors; other features use those selectors, never reach into another slice's shape.
- **Normalize collections, store minimal facts, derive the rest** (§18.7, §19.5 measured why).
- **Status is an enum, errors are serializable, responses are versioned** (§16.2, §21.1).
- **Incremental migration works because a reducer is a reducer**: `src/store/index.js` already combines a hand-written reducer, a `redux-actions` reducer and RTK slices. Convert a feature when you touch it; never stop feature work for a rewrite.

---

## 27. Expert cheat sheet

```
store       plain-object actions · Redux 4 allows numeric types, Redux 5 requires strings · reducers can't dispatch/getState/subscribe
            INIT + PROBE_UNKNOWN_ACTION with random suffixes · unexpected preloadedState keys dropped with a warning
listeners   snapshot per dispatch · nested dispatch: later listeners see only the final state, maybe twice · read getState() always
middleware  api.dispatch → top of chain · next → rest of chain · guard self-dispatch · no dispatch during construction
enhancers   createStore => (reducer, preloaded) => store · inside applyMiddleware: no thunks seen · replaceReducer → @@redux/REPLACE
Immer       copies only the changed path · freezes result AND shared base subtrees · drafts revoked after produce · current()/original()
            never mutate + return · s => (s.x = v) is mutate + return · primitives: return a value · nothing = undefined
            Date/class/Set not drafted (Set needs enableMapSet) · patches for undo/sync · cost ∝ size of each copied container
            batch updates in one produce (2.8 ms vs 716 ms) · define process.env.NODE_ENV in bundles
reselect 4  cache size 1 → factory per component or maxSize · memoizes on args too · inputs pick, combiners compute
            resultEqualityCheck keeps output references · createSelectorCreator(defaultMemoize, eq)
react-redux every selector runs on every dispatch · renders only when result !== previous · parent selects ids, rows select by id
            hooks: zombie child selectors run on stale props · connect: top-down · React 18 batches renders, not store notifications
async       pending/fulfilled/rejected + meta.arg/requestId · thrown errors serialized · unwrap · condition → ConditionError, no actions
            abort(reason) → signal + meta.aborted · races: requestId check + abort previous · listener: cancelActiveListeners + delay
            take/condition/fork · getOriginalState only before the first await · autoBatchEnhancer + prepareAutoBatched
RTK Query   cache key endpoint(arg) · dedup · tags + LIST · invalidates on error too · onQueryStarted + updateQueryData + undo
            keepUnusedDataFor (seconds) after the last unsubscribe
SSR         store per request (singleton leaked bob to alice) · escape < when embedding state · devTools off or sanitized in prod
TS          createAsyncThunk.withTypes · prepare shapes creators · AppThunk<R> · hoist isAnyOf matchers · as const for hand-written actions
RTK 2       string types · builder callbacks only (codemods) · middleware/enhancers callbacks · autoBatch default · slice selectors
            combineSlices.inject · create.asyncThunk · real ESM · reselect 5 weakMapMemoize + dev checks · Immer 11 ~14× on big objects
```

---

## 28. Expert exercises

23. **Store from the spec.** Extend `src/plain/createStore.js` until it reproduces every behaviour in §16: the same error messages, listener snapshots, nested-dispatch order, INIT/PROBE checks in `combineMiniReducers`. Run `deep/core-internals.mjs`'s scenarios against both stores and diff the output.
24. **Performance enhancer.** Write `perfEnhancer({ warnAfterMs })` that times every reducer call per slice key and every listener notification, and reports the slowest action types. Apply it to `makeStore` and explain where in `compose` it must go to see thunks or not.
25. **Reducer injection.** Implement `injectReducer(store, key, reducer)` with a registry, then prove: the injected slice initialises, preloaded state for a not-yet-injected key survives until injection (hint: §16.2 says it doesn't by default; design around it), and removing a reducer is refused while subscribers read it.
26. **Undo with patches.** Build `undoable` again (exercise 16) using `produceWithPatches`, storing only inverse patches. Measure memory per step against storing whole states for a 10,000-item list.
27. **Selector audit.** Write a dev-only `useSelector` wrapper that counts selector runs and renders per component, warns when a selector returns a new reference for the same state, and prints the top 10 most expensive selectors after an interaction. Apply it to `src/components`.
28. **Race-proof search.** Implement typeahead three ways: `createAsyncThunk` with requestId + abort, listener middleware with debounce + `take`, and RTK Query with `skip` and a debounced argument. Test each against the latency table of §21.3 and an API that ignores aborts.
29. **Optimistic cart.** Using RTK Query, add-to-cart with an optimistic update, a server that fails 1 time in 3, rollback, and a toast. Decide whether a failure should invalidate the cart (§22) and justify it.
30. **SSR with Redux.** Render a page from topic 26's Express server with a store per request, embed the escaped state, hydrate on the client with `preloadedState`, and write a test that runs two overlapping requests and asserts no data crosses between them.
31. **Type the legacy.** Type `src/legacy/adTags.js` (the `redux-actions` feature) in TypeScript without changing its runtime behaviour, then migrate it to a slice and keep a `deep/types.ts`-style assertion file proving both produce the same `RootState` shape.
32. **Migration rehearsal.** Copy this topic's `src/` into a scratch folder that depends only on `rtk2`, run the codemods, fix what breaks, and write up every change against §25's list, including anything §25 missed.

---

## Further reading

- Redux Style Guide (the reasons behind §26): https://redux.js.org/style-guide/
- RTK 2.0 and Redux 5.0 migration guide: https://redux.js.org/usage/migrations/migrating-rtk-2
- Deriving data with selectors: https://redux.js.org/usage/deriving-data-selectors
- react-redux hooks, "stale props and zombie children": https://react-redux.js.org/api/hooks#stale-props-and-zombie-children
- Listener middleware: https://redux-toolkit.js.org/api/createListenerMiddleware
- RTK Query, automated re-fetching and optimistic updates: https://redux-toolkit.js.org/rtk-query/usage/automated-refetching
- Immer performance tips: https://immerjs.github.io/immer/performance
- RTK codemods: https://www.npmjs.com/package/@reduxjs/rtk-codemods

## Further reading (foundations)

- Redux Essentials tutorial (RTK-first): https://redux.js.org/tutorials/essentials/part-1-overview-concepts
- Redux Fundamentals (the core without RTK): https://redux.js.org/tutorials/fundamentals/part-1-overview
- Redux Style Guide: https://redux.js.org/style-guide/
- Redux Toolkit API: https://redux-toolkit.js.org/api/configureStore
- react-redux hooks: https://react-redux.js.org/api/hooks
- reselect: https://github.com/reduxjs/reselect
- redux-actions: https://redux-actions.js.org/
- Dan Abramov, "You Might Not Need Redux": https://medium.com/@dan_abramov/you-might-not-need-redux-be46360cf367
