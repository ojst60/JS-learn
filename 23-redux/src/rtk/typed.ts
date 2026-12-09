// §8/§11 Redux Toolkit with TypeScript: the standard "typed hooks" pattern.
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { useDispatch, useSelector, type TypedUseSelectorHook } from "react-redux";
import type { makeStore } from "../store/index.js";

// Derive the types from the store itself, never write them by hand
export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];

// Pre-typed hooks: every component imports these instead of the raw react-redux ones
export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

// A typed slice: PayloadAction<T> types each action's payload; state type comes from initialState
interface PrefsState {
  theme: "light" | "dark";
  fontSize: number;
}

const initialState: PrefsState = { theme: "light", fontSize: 14 };

export const prefsSlice = createSlice({
  name: "prefs",
  initialState,
  reducers: {
    themeSet(state, action: PayloadAction<PrefsState["theme"]>) {
      state.theme = action.payload;
    },
    fontSizeBumped(state, action: PayloadAction<number | undefined>) {
      state.fontSize += action.payload ?? 1;
    },
  },
});

export const { themeSet, fontSizeBumped } = prefsSlice.actions;
export const prefsReducer = prefsSlice.reducer;
export const selectPrefs = (state: { prefs: PrefsState }): PrefsState => state.prefs;
