import { hydrateRoot } from "react-dom/client";
import { App } from "./App.jsx";

// §9 Hydration: attach React to the server-rendered DOM instead of re-creating it.
// The state the server used is read back from the inline script it wrote.
hydrateRoot(document.getElementById("root"), <App state={window.__STATE__} />);
