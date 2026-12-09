import { test, expect, beforeAll, afterAll } from "@jest/globals";     // no injected globals in ESM mode
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
// (inlined: in ESM mode a .js file in a package without "type": "module" is loaded as CommonJS)
async function fetchUsers(base = "http://localhost/api") { const res = await fetch(`${base}/users`); if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); }
const server = setupServer(http.get("http://localhost/api/users", () => HttpResponse.json([{ id: 1, name: "Ana" }])));
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
test("msw 3 in Jest's native ESM mode (node environment)", async () => {
  expect(await fetchUsers()).toEqual([{ id: 1, name: "Ana" }]);
});
