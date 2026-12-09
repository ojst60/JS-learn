import { configureStore } from "@reduxjs/toolkit";
import { todosReducer } from "../plain/todos.js";
import { adTagsReducer } from "../legacy/adTags.js";
import { cartReducer } from "../rtk/cartSlice.js";
import { usersReducer } from "../rtk/usersSlice.js";
import { prefsReducer } from "../rtk/typed.ts";

// §8 One store for the whole app. configureStore adds thunk, the DevTools connection, and in
// development two checks: no mutation of state, no non-serializable values in actions/state.
// The root reducer mixes a hand-written reducer, a redux-actions reducer and RTK slices: they are all just reducers.
export const rootReducer = {
  todos: todosReducer,
  adTags: adTagsReducer,
  cart: cartReducer,
  users: usersReducer,
  prefs: prefsReducer,
};

// A factory, not a singleton, so every test (and every SSR request!) gets a fresh store.
export function makeStore({ api, identity, preloadedState } = {}) {
  return configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: getDefaultMiddleware =>
      getDefaultMiddleware({ thunk: { extraArgument: { api, identity } } }),   // injected dependencies for thunks
    devTools: true,
  });
}
