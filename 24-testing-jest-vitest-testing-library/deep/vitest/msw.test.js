// README §17.6: Mock Service Worker 3 in Vitest: the component code calls the real fetch; msw answers at the network layer.
import { test, expect, beforeAll, afterEach, afterAll } from "vitest";
import { setupServer } from "msw/node";
import { http, HttpResponse } from "msw";
import { createRequire } from "node:module";
import { fetchUsers } from "../lib/users-api.js";
const require = createRequire(import.meta.url);
const record = require("../lib/record.cjs").recorder("vitest-msw");

const requests = [];
const server = setupServer(
  http.get("http://localhost/api/users", ({ request }) => {
    requests.push(`${request.method} ${new URL(request.url).pathname} accept=${request.headers.get("accept")}`);
    return HttpResponse.json([{ id: 1, name: "Ana" }]);
  }),
);
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());                    // drop per-test overrides
afterAll(() => server.close());

test("happy path through the real fetch", async () => {
  record(`200: ${JSON.stringify(await fetchUsers())}; the handler saw: ${requests.at(-1)}`);
});

test("per-test override with server.use", async () => {
  server.use(http.get("http://localhost/api/users", () => new HttpResponse(null, { status: 500 })));
  await expect(fetchUsers()).rejects.toThrow("HTTP 500");
  record("server.use(500) for one test: fetchUsers rejected with HTTP 500");
});

test("the override is gone in the next test", async () => {
  record(`after resetHandlers: ${JSON.stringify(await fetchUsers())}`);
});

test("network failure", async () => {
  server.use(http.get("http://localhost/api/users", () => HttpResponse.error()));
  const err = await fetchUsers().catch((e) => e);
  record(`HttpResponse.error(): ${err.constructor.name}: ${err.message}`);
});

test("a request nobody handles", async () => {
  const printed = [];
  const orig = { error: console.error, warn: console.warn };
  console.error = (...a) => printed.push(String(a[0]));
  console.warn = (...a) => printed.push(String(a[0]));
  const err = await fetch("http://localhost/api/orders").catch((e) => e);
  Object.assign(console, orig);
  record(`msw printed: ${printed.map((p) => p.split("\n")[0]).join(" | ") || "(nothing)"}`);
  record(`onUnhandledRequest: "error" → fetch rejected: ${err.constructor.name}: ${err.message}${err.cause ? ` (cause: ${String(err.cause.message ?? err.cause).split("\n")[0].slice(0, 90)})` : ""}`);
});
