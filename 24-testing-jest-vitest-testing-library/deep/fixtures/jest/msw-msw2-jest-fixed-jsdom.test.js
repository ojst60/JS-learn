/** @jest-environment jest-fixed-jsdom */
import { setupServer } from "msw2/node";
import { http, HttpResponse } from "msw2";
import { fetchUsers } from "../../lib/users-api.js";
const server = setupServer(http.get("http://localhost/api/users", () => HttpResponse.json([{ id: 1, name: "Ana" }])));
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterAll(() => server.close());
test("msw2 in jest-fixed-jsdom", async () => { expect(await fetchUsers()).toEqual([{ id: 1, name: "Ana" }]); });
