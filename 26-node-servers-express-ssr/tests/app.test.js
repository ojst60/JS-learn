// =====================================================================
// Server tests with node:test + fetch against an ephemeral port. No supertest needed.
// Run: node --test "tests/*.test.js"      (after node build.js, for the SSR test)
// =====================================================================
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createApp } from "../src/app.js";
import { memoryStore } from "../src/routes/todos.js";

let App;
try { App = createRequire(import.meta.url)("../dist/App.cjs").App; } catch { App = undefined; }

// Start one app per test file on port 0 (the OS picks a free port) and close it afterwards
function startApp(options) {
  const app = createApp({ App, ...options });
  return new Promise(resolve => {
    const server = app.listen(0, () => resolve({ server, base: `http://localhost:${server.address().port}` }));
  });
}

describe("express app", () => {
  let server, base;
  before(async () => ({ server, base } = await startApp()));
  after(() => new Promise(r => server.close(r)));

  const json = (path, init) => fetch(base + path, { headers: { "content-type": "application/json" }, ...init });

  test("health check and request id", async () => {
    const res = await fetch(`${base}/healthz`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("x-request-id"), /^[0-9a-f-]{36}$/);
    assert.equal(res.headers.get("x-powered-by"), null, "fingerprint header disabled");
    assert.ok(res.headers.get("x-content-type-options"), "helmet added security headers");
    assert.equal((await res.json()).ok, true);
  });

  test("echoes an upstream request id", async () => {
    const res = await fetch(`${base}/healthz`, { headers: { "x-request-id": "trace-123" } });
    assert.equal(res.headers.get("x-request-id"), "trace-123");
  });

  test("lists, filters and paginates todos", async () => {
    const all = await (await fetch(`${base}/api/todos`)).json();
    assert.equal(all.total, 2);
    const done = await (await fetch(`${base}/api/todos?done=true`)).json();
    assert.deepEqual(done.items.map(t => t.id), [1]);
    const page = await (await fetch(`${base}/api/todos?limit=1&offset=1`)).json();
    assert.equal(page.items.length, 1);
    assert.equal(page.items[0].id, 2);
  });

  test("creates with 201 + Location, validates, updates, deletes", async () => {
    const created = await json("/api/todos", { method: "POST", body: JSON.stringify({ text: "  Test it  " }) });
    assert.equal(created.status, 201);
    const todo = await created.json();
    assert.equal(todo.text, "Test it");
    assert.equal(created.headers.get("location"), `/api/todos/${todo.id}`);

    const bad = await json("/api/todos", { method: "POST", body: JSON.stringify({ text: "" }) });
    assert.equal(bad.status, 400);
    assert.deepEqual(await bad.json().then(b => ({ error: b.error, details: b.details })), { error: "text is required", details: { field: "text" } });

    const badType = await json(`/api/todos/${todo.id}`, { method: "PATCH", body: JSON.stringify({ done: "yes" }) });
    assert.equal(badType.status, 400);

    const patched = await json(`/api/todos/${todo.id}`, { method: "PATCH", body: JSON.stringify({ done: true }) });
    assert.equal((await patched.json()).done, true);

    assert.equal((await fetch(`${base}/api/todos/${todo.id}`, { method: "DELETE" })).status, 204);
    assert.equal((await fetch(`${base}/api/todos/${todo.id}`)).status, 404);
    assert.equal((await fetch(`${base}/api/todos/abc`)).status, 400, "router.param validation");
  });

  test("malformed JSON body is a 400, not a crash", async () => {
    const res = await json("/api/todos", { method: "POST", body: "{not json" });
    assert.equal(res.status, 400);
  });

  test("unknown routes return JSON 404 with the request id", async () => {
    const res = await fetch(`${base}/api/nope`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.error, "Cannot GET /api/nope");
    assert.equal(body.requestId, res.headers.get("x-request-id"));
  });

  test("sync and async handler failures both reach the error handler", async () => {
    for (const path of ["/api/boom", "/api/boom-async"]) {
      const res = await fetch(base + path);
      assert.equal(res.status, 500, path);
      const body = await res.json();
      assert.equal(body.error, "Internal Server Error", "5xx details are not exposed");
      assert.ok(body.stack, "stack is included in development only");
    }
    const teapot = await fetch(`${base}/api/teapot`);
    assert.equal(teapot.status, 418);
    assert.deepEqual((await teapot.json()).details, { hint: "RFC 2324" });
  });

  test("login sets an HttpOnly JWT cookie that unlocks /api/me", async () => {
    assert.equal((await fetch(`${base}/api/me`)).status, 401);

    const wrong = await json("/api/login", { method: "POST", body: JSON.stringify({ username: "ada", password: "nope" }) });
    assert.equal(wrong.status, 401);

    const login = await json("/api/login", { method: "POST", body: JSON.stringify({ username: "ada", password: "lovelace" }) });
    assert.equal(login.status, 200);
    const cookie = login.headers.get("set-cookie");
    assert.match(cookie, /^token=[\w-]+\.[\w-]+\.[\w-]+; Max-Age=3600; Path=\/; Expires=.*; HttpOnly; SameSite=Lax$/);

    const me = await fetch(`${base}/api/me`, { headers: { cookie: cookie.split(";")[0] } });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).name, "Ada");

    const tampered = await fetch(`${base}/api/me`, { headers: { cookie: "token=abc.def.ghi" } });
    assert.equal(tampered.status, 401);
    assert.equal((await tampered.json()).error, "Invalid token");

    const logout = await fetch(`${base}/api/logout`, { method: "POST" });
    assert.match(logout.headers.get("set-cookie"), /^token=;/);
  });

  test("cache middleware: MISS, HIT, then 304 with If-None-Match", async () => {
    const first = await fetch(`${base}/api/expensive`);
    assert.equal(first.headers.get("x-cache"), "MISS");
    const etag = first.headers.get("etag");
    assert.ok(etag.startsWith('"'));
    assert.equal(first.headers.get("cache-control"), "private, max-age=60");
    const body1 = await first.json();

    const second = await fetch(`${base}/api/expensive`);
    assert.equal(second.headers.get("x-cache"), "HIT");
    assert.deepEqual(await second.json(), body1, "computations did not increase");

    const third = await fetch(`${base}/api/expensive`, { headers: { "if-none-match": etag } });
    assert.equal(third.status, 304);
    assert.equal(await third.text(), "");
  });

  test("static files and EJS templating with escaping", async () => {
    const css = await fetch(`${base}/styles.css`);
    assert.equal(css.status, 200);
    assert.match(css.headers.get("content-type"), /text\/css/);

    const page = await fetch(`${base}/legacy?q=${encodeURIComponent("<b>bold</b>")}`);
    const html = await page.text();
    assert.match(html, /<title>EJS page<\/title>/);
    assert.match(html, /<li>HTML &amp; entities<\/li>/, "<%= %> escapes");
    assert.match(html, /<strong id="user-input">&lt;b&gt;bold&lt;\/b&gt;<\/strong>/, "user input is escaped");
  });

  test("server-side rendering with safely serialized state", { skip: !App && "run node build.js first" }, async () => {
    const res = await fetch(`${base}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /<h1>Server-rendered React<\/h1>/);
    assert.match(html, /<li>Ada Lovelace/);
    assert.match(html, /Clicked 0 times/, "initial state rendered on the server");
    assert.match(html, /window\.__STATE__ = \{"title":"Server-rendered React"/);
    assert.match(html, /<script type="module" src="\/client\.js">/);
    assert.equal((await fetch(`${base}/client.js`)).status, 200, "hydration bundle is served");
  });
});

describe("state serialization", () => {
  test("escapes </script> and line terminators while staying valid JSON", async () => {
    const { serializeState } = await import("../src/ssr/render.js");
    const LINE_SEPARATOR = String.fromCharCode(0x2028);
    const BACKSLASH_U = "\\" + "u";
    const input = { x: "</script><script>alert(1)</script>", y: `a${LINE_SEPARATOR}b` };
    const out = serializeState(input);
    assert.ok(!out.includes("</script>"), "no literal closing tag survives");
    assert.ok(out.includes(`${BACKSLASH_U}003c/script>`), "every < is written as the escape sequence");
    assert.ok(!out.includes(LINE_SEPARATOR), "the line separator is written as an escape sequence");
    assert.deepEqual(JSON.parse(out), input, "a JSON parser reads back exactly the original value");
  });
});

describe("dependency injection", () => {
  test("a custom store and users", async () => {
    const { server, base } = await startApp({ store: memoryStore([]), users: { bob: { password: "pw", name: "Bob" } } });
    try {
      assert.equal((await (await fetch(`${base}/api/todos`)).json()).total, 0);
      const login = await fetch(`${base}/api/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "bob", password: "pw" }) });
      assert.equal((await login.json()).name, "Bob");
    } finally {
      await new Promise(r => server.close(r));
    }
  });

  test("production mode hides stacks", async () => {
    const { server, base } = await startApp({ env: "production" });
    try {
      const body = await (await fetch(`${base}/api/boom`)).json();
      assert.equal(body.stack, undefined);
    } finally {
      await new Promise(r => server.close(r));
    }
  });
});
