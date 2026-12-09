import { useFetch } from "../hooks/useFetch.js";

// §16 Data fetching: render by status. Never `if (data)`: model loading/error explicitly.
export function UserLoader({ url = "./data.json", fetchImpl }) {
  const state = useFetch(url, fetchImpl ? { fetchImpl } : undefined);

  if (state.status === "idle" || state.status === "loading") return <p role="status">Loading…</p>;
  if (state.status === "error") return <p role="alert">Failed: {state.error.message}</p>;
  return (
    <ul className="users">
      {state.data.map(u => (
        <li key={u.id}>{u.name} <small>({u.role})</small></li>
      ))}
    </ul>
  );
}
