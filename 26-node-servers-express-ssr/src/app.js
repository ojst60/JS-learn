import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import { requestId } from "./middleware/requestId.js";
import { requestLogger, silentLogger } from "./middleware/logger.js";
import { errorHandler, notFoundHandler, asyncHandler, HttpError } from "./middleware/errors.js";
import { cacheGet } from "./middleware/cache.js";
import { todosRouter, memoryStore } from "./routes/todos.js";
import { authRouter } from "./routes/auth.js";
import { renderPage } from "./ssr/render.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");

// §2 An app FACTORY (not a module-level singleton): tests create many, each with injected dependencies.
export function createApp({
  log = silentLogger,
  store = memoryStore([{ id: 1, text: "Read the Express docs", done: true }, { id: 2, text: "Write a middleware", done: false }]),
  users = { ada: { password: "lovelace", name: "Ada" } },
  secret = "dev-secret-change-me",
  usersApi = async () => [{ id: 1, name: "Ada Lovelace", role: "admin" }, { id: 2, name: "Grace Hopper", role: "admin" }],
  env = process.env.NODE_ENV ?? "development",
  App,                                   // the SSR component (loaded from dist/ by server.js; optional for API-only tests)
} = {}) {
  const app = express();
  const isProd = env === "production";

  app.set("trust proxy", 1);                                   // behind a load balancer: req.ip / req.secure from X-Forwarded-*
  app.disable("x-powered-by");
  app.set("view engine", "ejs");                               // §9 server templates (EJS, as in your legacy pages)
  app.set("views", path.join(root, "views"));

  // ---- Global middleware, in order. Order IS the semantics. ----
  app.use(requestId);
  app.use(requestLogger(log));
  app.use(helmet({ contentSecurityPolicy: false }));           // security headers (CSP needs app-specific config)
  app.use(compression());                                      // gzip/brotli responses
  app.use(cookieParser());                                     // req.cookies
  app.use(express.json({ limit: "100kb" }));                   // req.body for application/json, with a size limit
  app.use(express.urlencoded({ extended: false }));            // classic form posts
  app.use(express.static(path.join(root, "public"), { maxAge: isProd ? "1y" : 0, index: false }));

  // ---- Routes ----
  app.get("/healthz", (req, res) => res.json({ ok: true, uptime: process.uptime() }));

  app.use("/api/todos", todosRouter(store));
  app.use("/api", authRouter({ users, secret, secureCookies: isProd }));

  // An "expensive" endpoint behind the cache middleware: second request is served from memory, and a
  // client that sends If-None-Match gets a 304 with no body.
  let computations = 0;
  app.get("/api/expensive", cacheGet({ ttlMs: 30_000 }), asyncHandler(async (req, res) => {
    computations++;
    await new Promise(r => setTimeout(r, 30));                 // pretend to work
    res.json({ result: 42, computations });
  }));

  // Deliberate failures, to see the error handler at work
  app.get("/api/boom", () => { throw new Error("Unexpected failure in a sync handler"); });
  app.get("/api/boom-async", asyncHandler(async () => { throw new Error("Unexpected failure in an async handler"); }));
  app.get("/api/teapot", (req, res, next) => next(new HttpError(418, "I'm a teapot", { hint: "RFC 2324" })));

  // §9 Server-rendered React page, with data loaded BEFORE rendering
  app.get("/", asyncHandler(async (req, res) => {
    if (!App) return res.status(503).type("text/plain").send("SSR bundle not built. Run: node build.js");
    const users = await usersApi();
    const state = { title: "Server-rendered React", users, generatedAt: null };   // nothing time-dependent in the first render
    res.type("html").send(renderPage({ App, state }));
  }));

  // §9 Classic server templating with EJS
  app.get("/legacy", (req, res) => {
    res.render("legacy", {
      title: "EJS page",
      items: ["<%= escapes %>", "HTML & entities", "are handled"],
      userInput: req.query.q ?? "<script>alert('xss')</script>",   // rendered with <%= %>, so it is escaped
    });
  });

  // ---- Tail: 404 then the error handler. Nothing may come after these. ----
  app.use(notFoundHandler);
  app.use(errorHandler(log, { exposeStack: !isProd }));

  return app;
}
