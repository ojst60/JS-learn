// README §22: RTK Query (in RTK 1.9.7) without React and without a network: request deduplication,
// cache keys, subscriptions and keepUnusedDataFor, tag invalidation, optimistic updates with rollback.
// Run: node deep/rtk-query.mjs   (from 23-redux)
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { configureStore } = require("@reduxjs/toolkit");
const { createApi, fakeBaseQuery } = require("@reduxjs/toolkit/query");

const out = (...a) => console.log(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A fake server: the queryFn functions below call it instead of fetch().
const server = { users: [{ id: 1, name: "Ana" }, { id: 2, name: "Ben" }], calls: [], failNextRename: false };
const serverCall = async (name, fn) => { server.calls.push(name); await sleep(10); return fn(); };

const api = createApi({
  reducerPath: "api",
  baseQuery: fakeBaseQuery(),
  tagTypes: ["User"],
  keepUnusedDataFor: 0.05,                              // seconds (default 60): drop unused cache entries after 50 ms
  endpoints: (build) => ({
    getUsers: build.query({
      queryFn: () => serverCall("GET /users", () => ({ data: server.users.map((u) => ({ ...u })) })),
      providesTags: (result) => [...(result ?? []).map(({ id }) => ({ type: "User", id })), { type: "User", id: "LIST" }],
    }),
    getUser: build.query({
      queryFn: (id) => serverCall(`GET /users/${id}`, () => ({ data: { ...server.users.find((u) => u.id === id) } })),
      providesTags: (_r, _e, id) => [{ type: "User", id }],
    }),
    renameUser: build.mutation({
      queryFn: ({ id, name }) => serverCall(`PATCH /users/${id}`, () => {
        if (server.failNextRename) { server.failNextRename = false; return { error: { status: 500, data: "boom" } }; }
        server.users.find((u) => u.id === id).name = name;
        return { data: { id, name } };
      }),
      invalidatesTags: (_r, _e, { id }) => [{ type: "User", id }],
      async onQueryStarted({ id, name }, { dispatch, queryFulfilled }) {
        const patch = dispatch(api.util.updateQueryData("getUsers", undefined, (draft) => { draft.find((u) => u.id === id).name = name; }));
        try { await queryFulfilled; } catch { patch.undo(); }          // optimistic update, rolled back on failure
      },
    }),
  }),
});

const store = configureStore({ reducer: { [api.reducerPath]: api.reducer }, middleware: (gdm) => gdm().concat(api.middleware) });
const names = () => api.endpoints.getUsers.select()(store.getState()).data?.map((u) => u.name).join(", ");
const cacheKeys = () => Object.keys(store.getState().api.queries).join(" | ") || "(empty)";

out("--- §22.1 deduplication and cache keys ---");
const subA = store.dispatch(api.endpoints.getUsers.initiate());
const subB = store.dispatch(api.endpoints.getUsers.initiate());       // a second component asking for the same data
const subUser = store.dispatch(api.endpoints.getUser.initiate(2));
await Promise.all([subA, subB, subUser]);
out(`two subscribers to getUsers + one to getUser(2): server calls = ${JSON.stringify(server.calls)}`);
out(`cache keys: ${cacheKeys()}`);
out(`subscriptions per key: ${JSON.stringify(store.getState().api.subscriptions, (k, v) => (typeof v === "object" && v && !Array.isArray(v) && Object.keys(v).every((x) => x.length > 10) ? Object.keys(v).length : v))}`);

out("\n--- §22.2 invalidation refetches only what is subscribed and tagged ---");
server.calls.length = 0;
await store.dispatch(api.endpoints.renameUser.initiate({ id: 2, name: "Benedict" }));
await sleep(30);
out(`rename user 2 → server calls: ${JSON.stringify(server.calls)}`);
out(`getUsers now: ${names()}; getUser(2) now: ${api.endpoints.getUser.select(2)(store.getState()).data.name}`);

out("\n--- §22.3 optimistic update and rollback ---");
server.calls.length = 0;
server.failNextRename = true;
const timeline = [];
const unsubscribe = store.subscribe(() => { const n = names(); if (timeline.at(-1) !== n) timeline.push(n); });
await store.dispatch(api.endpoints.renameUser.initiate({ id: 1, name: "Anastasia" }));
await sleep(30);
unsubscribe();
out(`server rejects the rename: getUsers names over time → ${timeline.map((t) => `[${t}]`).join(" → ")}`);
out(`server calls: ${JSON.stringify(server.calls)} (invalidatesTags runs for failed mutations too, so getUsers refetched; return [] when error is set to avoid that)`);

out("\n--- §22.4 unused data is removed after keepUnusedDataFor ---");
subA.unsubscribe();
out(`after one of two getUsers subscribers leaves: ${cacheKeys()}`);
subB.unsubscribe();
subUser.unsubscribe();
out(`right after the last subscribers leave: ${cacheKeys()}`);
await sleep(80);
out(`80 ms later (keepUnusedDataFor 50 ms): ${cacheKeys()}`);
server.calls.length = 0;
const again = store.dispatch(api.endpoints.getUsers.initiate());
await again;
out(`subscribing again fetches again: ${JSON.stringify(server.calls)}`);
again.unsubscribe();
