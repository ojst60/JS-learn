import { Router } from "express";
import { asyncHandler, badRequest, notFound } from "../middleware/errors.js";

// §3 A Router groups related routes and middleware; app.use("/api/todos", router) mounts it.
// The store is injected so tests can pass an in-memory one and production a database client.
export function todosRouter(store) {
  const router = Router();

  router.get("/", asyncHandler(async (req, res) => {
    const { done, limit = "50", offset = "0" } = req.query;                  // query strings are always strings
    let items = await store.list();
    if (done !== undefined) items = items.filter(t => String(t.done) === done);
    res.json({ items: items.slice(Number(offset), Number(offset) + Number(limit)), total: items.length });
  }));

  router.post("/", asyncHandler(async (req, res) => {
    const { text } = req.body ?? {};                                       // express.json() parsed it (or req.body is undefined)
    if (typeof text !== "string" || !text.trim()) throw badRequest("text is required", { field: "text" });
    if (text.length > 200) throw badRequest("text too long", { field: "text", max: 200 });
    const todo = await store.create({ text: text.trim() });
    res.status(201).location(`${req.baseUrl}/${todo.id}`).json(todo);
  }));

  // Param middleware: validates :id once for every route below that uses it
  router.param("id", (req, res, next, raw) => {
    const id = Number(raw);
    if (!Number.isInteger(id) || id <= 0) return next(badRequest("id must be a positive integer"));
    req.todoId = id;
    next();
  });

  router.get("/:id", asyncHandler(async (req, res) => {
    const todo = await store.get(req.todoId);
    if (!todo) throw notFound(`todo ${req.todoId} not found`);
    res.json(todo);
  }));

  router.patch("/:id", asyncHandler(async (req, res) => {
    const patch = {};
    if ("text" in req.body) patch.text = String(req.body.text).trim();
    if ("done" in req.body) {
      if (typeof req.body.done !== "boolean") throw badRequest("done must be a boolean", { field: "done" });
      patch.done = req.body.done;
    }
    const todo = await store.update(req.todoId, patch);
    if (!todo) throw notFound(`todo ${req.todoId} not found`);
    res.json(todo);
  }));

  router.delete("/:id", asyncHandler(async (req, res) => {
    const removed = await store.remove(req.todoId);
    if (!removed) throw notFound(`todo ${req.todoId} not found`);
    res.status(204).end();
  }));

  return router;
}

// A minimal in-memory store with the async interface a database adapter would have
export function memoryStore(seed = []) {
  let items = seed.map(t => ({ ...t }));
  let nextId = items.reduce((m, t) => Math.max(m, t.id), 0) + 1;
  return {
    async list() { return items; },
    async get(id) { return items.find(t => t.id === id) ?? null; },
    async create(data) { const todo = { id: nextId++, done: false, ...data }; items.push(todo); return todo; },
    async update(id, patch) { const t = items.find(x => x.id === id); if (!t) return null; Object.assign(t, patch); return t; },
    async remove(id) { const before = items.length; items = items.filter(t => t.id !== id); return items.length < before; },
  };
}
