// =====================================================================
// 23. REDUX — exercises
// Run:  node 23-redux/exercises.js   (after npm install; imports from node_modules)
// Pure Redux exercises run here with no React. UI exercises go in src/ and the demo page.
// Full descriptions in README.md §14.
// =====================================================================
import assert from "node:assert/strict";
import { legacy_createStore as createStore, combineReducers, applyMiddleware } from "redux";
// @reduxjs/toolkit 1.9 ships CommonJS whose exports Node cannot detect statically, so named ESM imports fail.
// Import the default (module.exports) and destructure: the standard workaround for such packages (topic 14 §4).
import rtk from "@reduxjs/toolkit";
const { createSlice, configureStore, createAsyncThunk, createSelector, createEntityAdapter } = rtk;

void [assert, createStore, combineReducers, applyMiddleware, createSlice, configureStore, createAsyncThunk, createSelector, createEntityAdapter];


// ===================== BEGINNER =====================

// 1. Counter: write a reducer for "inc", "dec", "set" (payload) and "reset"; create a store; dispatch
//    a sequence and assert the final state. Prove an unknown action returns the same state reference.
// TODO


// 2. Action creators + constants for a `notifications` slice (add with id/text/level, dismiss by id,
//    clearAll). Reducer with immutable updates. Assert that dismissing leaves other notifications untouched.
// TODO


// 3. combineReducers: combine your counter and notifications; show that an action for one slice does
//    not change the other slice's reference.
// TODO


// 4. subscribe: count how many times a listener fires for 5 dispatches, and that unsubscribe stops it.
// TODO


// 5. Selectors: write selectUnreadCount and selectByLevel(level) for notifications; use them instead
//    of reaching into state shape in a small "render" function that prints a summary string.
// TODO


// 6. createSlice version of exercise 2: compare line counts, and assert both reducers produce
//    deep-equal state for the same sequence of actions.
// TODO


// ===================== INTERMEDIATE =====================

// 7. Middleware: write a `timing` middleware that records how long each action's reducer took, and a
//    `denyList` middleware that drops actions whose type is in a list. Prove order matters by swapping them.
// TODO


// 8. Thunk with extraArgument: write `loadProfile(id)` that calls `api.getProfile(id)`, dispatches
//    request/success/failure actions, and skips the call if the profile is already loaded. Test with a
//    fake api that counts calls and one that throws.
// TODO


// 9. reselect: `selectExpensive` over a 10,000-item list; prove with recomputations() that it recomputes
//    only when the list changes, not when an unrelated slice changes. Then show a parametric selector
//    created per call (wrong) vs. a selector factory (right).
// TODO


// 10. createAsyncThunk + entity adapter: a `products` slice with fetchProducts, upsert/remove, and
//     selectors sorted by price. Test fulfilled and rejected (rejectWithValue) paths.
// TODO


// 11. Redux-actions migration: take src/legacy/adTags.js and rewrite it as an RTK slice with a
//     discriminated `status`. Keep the same thunk behaviour (cache check, silent failure). Prove with
//     the same assertions as store-check.js.
// TODO


// 12. Serializability: dispatch an action carrying a Date and an Error; observe the warnings; fix by
//     storing `date.toISOString()` and `error.message`. Configure `serializableCheck.ignoredActions` for one type.
// TODO


// ===================== ADVANCED =====================

// 13. Implement `createSlice` yourself (minimal): takes { name, initialState, reducers }, returns
//     { reducer, actions } with namespaced types, using a tiny copy-on-write helper instead of Immer.
// TODO


// 14. Undo/redo: a higher-order reducer `undoable(reducer)` that keeps past/present/future and handles
//     "undo"/"redo"; wrap the todos reducer and prove 3 actions + 2 undos + 1 redo give the right state.
// TODO


// 15. Normalized state: given nested API data (orders with customers and items), write a normalizer
//     into { customers: {byId, allIds}, orders: …, items: … } and selectors that denormalize one order.
// TODO


// 16. Optimistic update: a thunk that dispatches an optimistic "favourited" update, calls a fake api,
//     and rolls back on failure. Test both outcomes and that the rollback restores the exact prior state.
// TODO


// 17. Store per request (SSR): write makeStore() usage that creates two stores, dispatches to one, and
//     proves the other is untouched; explain in a comment why a module-level store breaks SSR.
// TODO


// 18. Listener middleware (RTK createListenerMiddleware): when a todo is added, after 50ms dispatch a
//     "notification" unless it was removed meanwhile. Test with real timers and a short delay.
// TODO


// 19. RTK Query (research): read the docs and write, in comments, how the `users` fetch in this topic
//     would look as an RTK Query api slice, and what you'd gain (caching, invalidation, hooks).
// TODO


// 20. TypeScript: convert src/plain/todos.js to todos.ts with a discriminated `TodoAction` union, typed
//     selectors over RootState, and no `any`; keep npm run check:types green by adding it to tsconfig include.
// TODO

console.log("exercises.js ran (fill in the TODOs; assertions will run as you add them)");
