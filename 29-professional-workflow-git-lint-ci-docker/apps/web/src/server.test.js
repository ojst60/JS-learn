import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "./server.js";

let server;
let base;
before(async () => {
  server = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());

test("GET /healthz", async () => {
  const res = await fetch(`${base}/healthz`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
});

test("GET /price uses the shared formatter", async () => {
  const res = await fetch(`${base}/price?amount=19.99&name=Poetry book`);
  assert.deepEqual(await res.json(), { price: "$19.99", slug: "poetry-book" });
});

test("GET /price validates", async () => {
  const res = await fetch(`${base}/price?amount=abc`);
  assert.equal(res.status, 400);
});
