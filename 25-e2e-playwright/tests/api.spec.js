// §11 API testing with the `request` fixture: no browser involved, same runner and assertions.
import { test, expect } from "./fixtures.js";

test.describe("API", () => {
  test("lists seeded todos", async ({ request }) => {
    const res = await request.get("/api/todos");
    expect(res.ok()).toBeTruthy();
    expect(res.headers()["content-type"]).toContain("application/json");
    const todos = await res.json();
    expect(todos).toHaveLength(2);
    expect(todos[0]).toMatchObject({ id: 1, done: true });
  });

  test("creates, updates and deletes", async ({ request }) => {
    const created = await request.post("/api/todos", { data: { text: "From the API" } });
    expect(created.status()).toBe(201);
    const todo = await created.json();

    const patched = await request.patch(`/api/todos/${todo.id}`, { data: { done: true } });
    expect(await patched.json()).toMatchObject({ id: todo.id, done: true });

    const deleted = await request.delete(`/api/todos/${todo.id}`);
    expect(deleted.status()).toBe(204);

    const missing = await request.get(`/api/todos/${todo.id}`);
    expect(missing.status()).toBe(404);
  });

  test("validates input", async ({ request }) => {
    const res = await request.post("/api/todos", { data: { text: "   " } });
    expect(res.status()).toBe(400);
    expect(await res.json()).toEqual({ error: "text is required" });
  });

  test("protects /api/me with the session cookie", async ({ request }) => {
    expect((await request.get("/api/me")).status()).toBe(401);
    await request.post("/api/login", { data: { username: "ada", password: "lovelace" } });   // the context keeps the cookie
    expect(await (await request.get("/api/me")).json()).toEqual({ name: "Ada" });
  });
});
