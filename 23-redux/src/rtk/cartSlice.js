import { createSlice, createSelector, nanoid } from "@reduxjs/toolkit";

// §8 Redux Toolkit: createSlice generates action types, action creators and the reducer.
// Reducers can "mutate" because Immer records the changes and produces a new immutable state.

const initialState = { items: [], discountPercent: 0, lastAddedId: null };

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    // Simple case reducer: action.payload is whatever you dispatch
    itemAdded(state, action) {
      const { sku, name, price } = action.payload;
      const existing = state.items.find(i => i.sku === sku);
      if (existing) existing.qty += 1;                       // looks like mutation; Immer makes it immutable
      else state.items.push({ sku, name, price, qty: 1 });
      state.lastAddedId = sku;
    },
    itemRemoved(state, action) {
      state.items = state.items.filter(i => i.sku !== action.payload);
    },
    // `prepare` customises the payload (ids, timestamps) so the reducer stays pure
    noteAdded: {
      reducer(state, action) {
        state.notes ??= [];
        state.notes.push(action.payload);
      },
      prepare(text) {
        return { payload: { id: nanoid(), text, createdAt: 0 } };
      },
    },
    discountApplied(state, action) {
      state.discountPercent = action.payload;
    },
    cartCleared() {
      return initialState;                                   // returning a new value replaces the state
    },
  },
});

export const { itemAdded, itemRemoved, noteAdded, discountApplied, cartCleared } = cartSlice.actions;
export const cartReducer = cartSlice.reducer;

// Memoized selectors (RTK re-exports reselect's createSelector)
export const selectCartItems = state => state.cart.items;
export const selectDiscount = state => state.cart.discountPercent;
export const selectCartTotal = createSelector([selectCartItems, selectDiscount], (items, discount) =>
  items.reduce((sum, i) => sum + i.price * i.qty, 0) * (1 - discount / 100)
);
export const selectCartCount = createSelector([selectCartItems], items => items.reduce((n, i) => n + i.qty, 0));
