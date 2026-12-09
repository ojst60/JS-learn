import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import { makeStore } from "./store/index.js";

// Real dependencies for the browser: fetch-based api, a fake identity
const api = {
  getUsers: async () => {
    const res = await fetch("./data.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
  getAdTags: async () => ({ email: "hashed-email", firstName: "hashed-first", lastName: "hashed-last" }),
};
const identity = { customer: { customerId: 42 } };

const store = makeStore({ api, identity });
window.store = store;      // poke at it in the console: store.getState(), store.dispatch({ type: "todos/add", payload: {...} })

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>
);
