import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";

// §2 Mounting: one root per app. StrictMode double-invokes renders and effects in
// development to surface impure code; it does nothing in production.
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
