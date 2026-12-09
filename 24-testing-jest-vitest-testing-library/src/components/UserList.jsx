import { useEffect, useState } from "react";
import { getUsers } from "../api.js";

export function UserList({ onSelect }) {
  const [state, setState] = useState({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    getUsers({ signal: controller.signal })
      .then(users => setState({ status: "success", users }))
      .catch(error => { if (error.name !== "AbortError") setState({ status: "error", error }); });
    return () => controller.abort();
  }, []);

  if (state.status === "loading") return <p role="status">Loading users…</p>;
  if (state.status === "error") return <p role="alert">{`Could not load users: ${state.error.message}`}</p>;
  if (state.users.length === 0) return <p>No users</p>;
  return (
    <ul aria-label="users">
      {state.users.map(u => (
        <li key={u.id}>
          <button onClick={() => onSelect?.(u)}>{u.name}</button>
        </li>
      ))}
    </ul>
  );
}
