// README §24: Redux + TypeScript at expert level, checked by `tsc -p deep` (no runtime).
// Every `Expect<Equal<…>>` must hold and every `@ts-expect-error` must really be an error, or tsc fails.
import {
  configureStore, createSlice, createAsyncThunk, createListenerMiddleware, isAnyOf, createAction,
  type PayloadAction, type TypedStartListening, type ThunkAction, type AnyAction,
} from "@reduxjs/toolkit";
import { useDispatch, useSelector, type TypedUseSelectorHook } from "react-redux";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type Expect<T extends true> = T;

interface User { id: number; name: string }
interface Api { getUser(id: number): Promise<User> }
interface UsersState { byId: Record<number, User>; status: "idle" | "loading" | "failed"; error: string | null }

// 1. One pre-typed createAsyncThunk for the whole app (RTK 1.9+): state, dispatch, extra and rejectValue declared once.
//    RootState is defined further down from the store; this is not circular because UsersState is written out
//    explicitly instead of being inferred from something that uses the thunk.
const createAppAsyncThunk = createAsyncThunk.withTypes<{ state: RootState; dispatch: AppDispatch; extra: { api: Api }; rejectValue: string }>();

export const fetchUser = createAppAsyncThunk("users/fetch", async (id: number, { extra, getState, rejectWithValue }) => {
  type _state = Expect<Equal<ReturnType<typeof getState>["users"]["status"], "idle" | "loading" | "failed">>;
  try { return await extra.api.getUser(id); } catch (e) { return rejectWithValue(e instanceof Error ? e.message : "unknown"); }
});

const initialUsers: UsersState = { byId: {}, status: "idle", error: null };
const usersSlice = createSlice({
  name: "users",
  initialState: initialUsers,
  reducers: {
    // prepare callbacks: the action creator's parameters come from prepare, the payload/meta types from its return
    renamed: {
      reducer(state, action: PayloadAction<{ id: number; name: string }, string, { at: string }>) { state.byId[action.payload.id].name = action.payload.name; },
      prepare(id: number, name: string) { return { payload: { id, name }, meta: { at: new Date().toISOString() } }; },
    },
    cleared: () => initialUsers,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUser.fulfilled, (state, action) => {
        type _payload = Expect<Equal<typeof action.payload, User>>;
        type _arg = Expect<Equal<typeof action.meta.arg, number>>;
        state.byId[action.payload.id] = action.payload;
      })
      .addCase(fetchUser.rejected, (state, action) => {
        type _payload = Expect<Equal<typeof action.payload, string | undefined>>;   // undefined when it threw instead
        state.status = "failed";
        state.error = action.payload ?? action.error.message ?? null;
      });
  },
});
export const { renamed, cleared } = usersSlice.actions;
type _renamedParams = Expect<Equal<Parameters<typeof renamed>, [id: number, name: string]>>;
type _renamedMeta = Expect<Equal<ReturnType<typeof renamed>["meta"], { at: string }>>;

// 2. Store-derived types, typed hooks, typed thunks, typed listeners.
const listener = createListenerMiddleware();
const store = configureStore({
  reducer: { users: usersSlice.reducer },
  middleware: (gdm) => gdm({ thunk: { extraArgument: { api: { getUser: async (id: number) => ({ id, name: "Ana" }) } } } }).prepend(listener.middleware),
});
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export type AppThunk<R = void> = ThunkAction<R, RootState, { api: Api }, AnyAction>;
type _root = Expect<Equal<RootState, { users: UsersState }>>;

export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

export const renameIfLoaded = (id: number, name: string): AppThunk<boolean> => (dispatch, getState) => {
  if (!getState().users.byId[id]) return false;
  dispatch(renamed(id, name));
  return true;
};
const loaded: boolean = store.dispatch(renameIfLoaded(1, "Ben"));         // dispatch returns the thunk's return type

async function component() {
  const user = await store.dispatch(fetchUser(1)).unwrap();               // unwrap() → the fulfilled payload
  type _unwrapped = Expect<Equal<typeof user, User>>;
  // @ts-expect-error fetchUser takes a number
  store.dispatch(fetchUser("1"));
  // @ts-expect-error renamed takes (id, name), not an object
  store.dispatch(renamed({ id: 1, name: "x" }));
  return loaded;
}

export const startAppListening = listener.startListening as TypedStartListening<RootState, AppDispatch>;
// Gotcha (RTK 1.9.7 + TS 5.9): isAnyOf(...) written INLINE in `matcher` loses the narrowing: action is AnyAction,
// whose payload is `any`, so typos compile. Hoisting the matcher into a const keeps the union.
startAppListening({
  matcher: isAnyOf(fetchUser.fulfilled, renamed),
  effect: (action) => {
    type _inlineLost = Expect<Equal<typeof action, AnyAction>>;
  },
});
const userChanged = isAnyOf(fetchUser.fulfilled, renamed);
startAppListening({
  matcher: userChanged,                                                    // hoisted: narrows correctly
  effect: (action, api) => {
    type _narrowed = Expect<Equal<typeof action.payload, User | { id: number; name: string }>>;
    const status = api.getState().users.status;
    type _status = Expect<Equal<typeof status, UsersState["status"]>>;
  },
});

// 3. Hand-written actions: without `as const` the type widens to string and the union cannot narrow.
const widened = (n: number) => ({ type: "counter/add", payload: n });
const literal = (n: number) => ({ type: "counter/add", payload: n }) as const;
const reset = () => ({ type: "counter/reset" }) as const;
type _widened = Expect<Equal<ReturnType<typeof widened>["type"], string>>;
type _literal = Expect<Equal<ReturnType<typeof literal>["type"], "counter/add">>;

type CounterAction = ReturnType<typeof literal> | ReturnType<typeof reset>;
const assertNever = (x: never): never => { throw new Error(`unhandled ${JSON.stringify(x)}`); };
export function counter(state = 0, action: CounterAction): number {
  switch (action.type) {
    case "counter/add": return state + action.payload;                     // payload narrowed to number
    case "counter/reset": return 0;
    default: return assertNever(action);                                   // a new action type without a case → compile error
  }
}
export function counterMissingCase(state = 0, action: CounterAction): number {
  switch (action.type) {
    case "counter/add": return state + action.payload;
    // @ts-expect-error "counter/reset" is not handled, so action is not never
    default: return assertNever(action);
  }
}

// 4. createAction's .match is a type guard usable anywhere (middleware, listeners, tests).
const itemAdded = createAction<{ sku: string }>("cart/itemAdded");
export function onAnyAction(action: AnyAction) {
  if (itemAdded.match(action)) {
    type _sku = Expect<Equal<typeof action.payload.sku, string>>;
  }
}
export { component };
