import { createAsyncThunk, createEntityAdapter, createSlice } from "@reduxjs/toolkit";

// §8 createAsyncThunk + createEntityAdapter: the standard way to load and store server data.

// Normalized storage: { ids: [...], entities: { [id]: user } } plus generated CRUD reducers and selectors
const usersAdapter = createEntityAdapter({
  selectId: user => user.id,
  sortComparer: (a, b) => a.name.localeCompare(b.name),
});

// Thunk lifecycle: dispatches users/fetchAll/pending, then /fulfilled or /rejected automatically.
// `extra` is the extraArgument from the store (our injected api), so tests can pass a fake.
export const fetchUsers = createAsyncThunk("users/fetchAll", async (_, { extra, rejectWithValue }) => {
  try {
    return await extra.api.getUsers();
  } catch (err) {
    return rejectWithValue(err.message);          // becomes action.payload on the rejected action
  }
});

const usersSlice = createSlice({
  name: "users",
  initialState: usersAdapter.getInitialState({ status: "idle", error: null }),
  reducers: {
    userUpdated: usersAdapter.updateOne,         // adapter reducers can be used directly: { id, changes }
    userRemoved: usersAdapter.removeOne,
  },
  extraReducers: builder => {
    builder
      .addCase(fetchUsers.pending, state => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.status = "success";
        usersAdapter.setAll(state, action.payload);
      })
      .addCase(fetchUsers.rejected, (state, action) => {
        state.status = "error";
        state.error = action.payload ?? action.error.message;
      });
  },
});

export const { userUpdated, userRemoved } = usersSlice.actions;
export const usersReducer = usersSlice.reducer;

// Generated memoized selectors: selectAll, selectById, selectIds, selectTotal
export const usersSelectors = usersAdapter.getSelectors(state => state.users);
export const selectUsersStatus = state => state.users.status;
export const selectUsersError = state => state.users.error;
