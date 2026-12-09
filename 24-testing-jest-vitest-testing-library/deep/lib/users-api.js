// The code under test for the msw labs: it calls the real fetch, nothing is injected.
export async function fetchUsers(base = "http://localhost/api") {
  const res = await fetch(`${base}/users`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
