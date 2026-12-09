// A thin API client. Two ways to test it: inject fetchImpl, or stub globalThis.fetch.
const defaultFetch = (...args) => globalThis.fetch(...args);

export async function getUsers({ fetchImpl = defaultFetch, signal } = {}) {
  const res = await fetchImpl("/api/users", { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function getUser(id, { fetchImpl = defaultFetch } = {}) {
  if (!Number.isInteger(id)) throw new TypeError("id must be an integer");
  const res = await fetchImpl(`/api/users/${id}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
