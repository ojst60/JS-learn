// The application under test: static pages + a JSON API with an in-memory store and a cookie session.
// Run alone with: node app/server.js   (Playwright starts it automatically via webServer in the config)
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");
const PORT = Number(process.env.PORT) || 4173;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json" };

const seed = () => [
  { id: 1, text: "Read the Playwright docs", done: true },
  { id: 2, text: "Write a page object", done: false },
];
// One store PER NAMESPACE. Tests send an X-Namespace header (see tests/fixtures.js), so parallel tests
// each get their own freshly seeded data and never interfere. A browser visiting normally uses "default".
const stores = new Map();
function storeFor(req) {
  const ns = req.headers["x-namespace"] ?? "default";
  if (!stores.has(ns)) stores.set(ns, { todos: seed(), nextId: 3 });
  return stores.get(ns);
}
const users = { ada: { password: "lovelace", name: "Ada" } };

const json = (res, status, body) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
const readBody = req => new Promise(resolve => { let b = ""; req.on("data", c => (b += c)); req.on("end", () => { try { resolve(b ? JSON.parse(b) : {}); } catch { resolve({}); } }); });
const cookies = req => Object.fromEntries((req.headers.cookie ?? "").split(";").map(c => c.trim().split("=")).filter(([k]) => k));

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const { pathname } = url;

  // ---- API ----
  if (pathname === "/healthz") return json(res, 200, { ok: true });
  const store = storeFor(req);
  if (pathname === "/api/reset" && req.method === "POST") { store.todos = seed(); store.nextId = 3; return json(res, 200, { ok: true }); }
  if (pathname === "/api/todos" && req.method === "GET") return json(res, 200, store.todos);
  if (pathname === "/api/todos" && req.method === "POST") {
    const { text } = await readBody(req);
    if (typeof text !== "string" || !text.trim()) return json(res, 400, { error: "text is required" });
    const todo = { id: store.nextId++, text: text.trim(), done: false };
    store.todos.push(todo);
    return json(res, 201, todo);
  }
  const todoMatch = pathname.match(/^\/api\/todos\/(\d+)$/);
  if (todoMatch) {
    const id = Number(todoMatch[1]);
    const todo = store.todos.find(t => t.id === id);
    if (!todo) return json(res, 404, { error: "not found" });
    if (req.method === "PATCH") { Object.assign(todo, await readBody(req)); return json(res, 200, todo); }
    if (req.method === "DELETE") { store.todos = store.todos.filter(t => t.id !== id); res.writeHead(204); return res.end(); }
  }
  if (pathname === "/api/login" && req.method === "POST") {
    const { username, password } = await readBody(req);
    const user = users[username];
    if (!user || user.password !== password) return json(res, 401, { error: "Invalid username or password" });
    res.setHeader("Set-Cookie", `session=${username}; Path=/; HttpOnly; SameSite=Lax`);
    return json(res, 200, { name: user.name });
  }
  if (pathname === "/api/logout" && req.method === "POST") {
    res.setHeader("Set-Cookie", "session=; Path=/; Max-Age=0");
    return json(res, 200, { ok: true });
  }
  if (pathname === "/api/me") {
    const user = users[cookies(req).session];
    return user ? json(res, 200, { name: user.name }) : json(res, 401, { error: "not logged in" });
  }
  if (pathname === "/api/slow") {
    await new Promise(r => setTimeout(r, 1500));
    return json(res, 200, { message: "finally" });
  }

  // ---- static ----
  const file = path.normalize(path.join(root, pathname === "/" ? "index.html" : pathname));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  try {
    // Read FIRST, then write headers. Writing the 200 before the await meant a missing file threw after
    // headers were sent, the catch tried to write a 404, Node threw ERR_HTTP_HEADERS_SENT and the whole
    // server died, which failed every test that followed. Found by the "unknown pages" smoke test.
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": types[path.extname(file)] ?? "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    res.end("<!doctype html><html lang=\"en\"><head><title>Not found</title></head><body><main><h1>Not found</h1></main></body></html>");
  }
}).listen(PORT, () => console.log(`app under test: http://localhost:${PORT}`));
