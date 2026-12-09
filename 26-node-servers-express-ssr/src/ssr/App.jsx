import { useState } from "react";

// Rendered on the server to HTML, then hydrated in the browser. The same component, both places.
// Rule: the first client render must match the server HTML exactly, so no Date.now(), no window, no random.
export function App({ state }) {
  const [count, setCount] = useState(0);
  return (
    <main>
      <h1>{state.title}</h1>
      <p>Rendered on the server at request time, hydrated in the browser.</p>
      <ul aria-label="users">
        {state.users.map(u => <li key={u.id}>{u.name} <small>({u.role})</small></li>)}
      </ul>
      <p>
        <button onClick={() => setCount(c => c + 1)}>{`Clicked ${count} times`}</button>
        <small> (works only after hydration: the server HTML has the button but no handler)</small>
      </p>
      <p><a href="/legacy">EJS page</a> · <a href="/api/todos">API</a> · <a href="/api/expensive">cached endpoint</a></p>
    </main>
  );
}
