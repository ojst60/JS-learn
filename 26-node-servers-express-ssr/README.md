# 26. Node Servers: Express, Middleware, Auth, Caching, Templating, SSR

**What you will learn:** how a Node HTTP server handles a request, Express's routing and middleware model, body and cookie parsing, error handling done once and well, authentication with JWTs in HttpOnly cookies, server-side templating with EJS, server-side rendering React and hydrating it safely, caching in memory and with HTTP headers, performance basics (keep-alive, compression, the event loop), security headers, structured logging and request correlation, configuration, graceful shutdown, Docker, and how to test all of it with `node:test` and `fetch`. Express appears in 9 of your manifests and 157 of your files define middleware; the SSR pattern is how your product pages render.

**Prerequisites:** topics 01–25 (13 for async and `node:http`, 22 for React).

**Files:**

| Path | Purpose |
|------|---------|
| `src/app.js` | `createApp()` factory: the middleware chain and routes, with injected dependencies |
| `src/middleware/` | `requestId`, `logger`, `errors` (HttpError, asyncHandler, 404, error handler), `auth` (JWT), `cache` (LRU + ETag) |
| `src/routes/` | `todos` (REST resource + in-memory store), `auth` (login/logout/me) |
| `src/ssr/` | `App.jsx` (rendered on both sides), `render.js` (HTML shell + safe state), `client.jsx` (hydration) |
| `views/legacy.ejs` | EJS template |
| `server.js` | production entry: env config, graceful shutdown, signals |
| `tests/app.test.js` | 14 tests over a real server on an ephemeral port |
| `index.js` | build, test, boot the app and print real responses, then the expert labs |
| `deep/*.mjs` | expert labs (§18–§26): request internals, Express 4 vs 5, middleware pitfalls, security, performance under load, streaming, shutdown, caching, observability |
| `deep/lib/http.mjs` | lab helpers: ephemeral servers, raw HTTP over a socket, a small load generator |

**Setup, once:**

```
cd 26-node-servers-express-ssr
npm install
node index.js        # build → tests → live responses → expert labs   (tests alone: npm test)
SKIP_BENCH=1 node index.js   # the same without the 15-second load test
npm run serve        # http://localhost:3000 ; try /, /legacy, /api/todos, /api/expensive (twice), /api/boom
```

`package.json` installs Express 5 under the alias `express5` (`"express5": "npm:express@^5.3.0"`) so §19 can run both versions side by side; the app itself stays on Express 4, like many existing apps.

**How this topic is organised:** §1–§17 are the foundations, with their own cheat sheet and exercises. §18–§28 are the expert layer: what a request is on the wire, Express 4 versus 5, middleware and error-handling pitfalls, attacks and defences, performance under load, streaming, graceful shutdown, HTTP caching mechanics, and observability. Measured on Node 24 with Express 4.22 and 5.3.

---

## 1. From `node:http` to Express

Topic 13 built a server with `http.createServer((req, res) => …)`: you get a readable stream (`req`) and a writable one (`res`), and everything else (routing, parsing bodies, cookies, static files, errors) is yours to write. **Express** is a thin layer over that: a **router** that matches method + path, and a **middleware pipeline** that each request flows through. Everything Express does, you could do by hand; it just gives the pipeline a shape everyone knows. Alternatives with the same model: Koa, Fastify (faster, schema-first), Hono (edge-friendly). Large organisations often wrap Express in an internal base-server package so every app gets the same logging, health checks, and security defaults; this topic shows what such a wrapper contains.

---

## 2. The app factory

```js
export function createApp({ log, store, secret, App } = {}) {
  const app = express();
  // middleware, routes…
  return app;
}
```

A **factory** (not a module-level `const app = express()`) means tests create a fresh app with fake dependencies (an in-memory store, a silent logger, a test secret), and production passes real ones. It's the same dependency-injection idea as topics 19, 23, and 24, applied to the server. `server.js` is the only file that reads the environment and starts listening.

---

## 3. Routing

```js
app.get("/healthz", (req, res) => res.json({ ok: true }));
app.post("/api/todos", handler);
app.use("/api/todos", todosRouter(store));            // mount a Router at a prefix

const router = Router();
router.get("/", list);                                 // → GET /api/todos
router.get("/:id", getOne);                            // → GET /api/todos/42 ; req.params.id === "42" (a STRING)
router.param("id", (req, res, next, raw) => { … });    // validate/convert :id once for all routes using it
```

Request data:

| Source | Access | Notes |
|--------|--------|-------|
| path params | `req.params.id` | strings; validate and convert |
| query string | `req.query.done` | strings (or arrays); `?done=true` is `"true"` |
| JSON body | `req.body` | only after `express.json()`; `undefined` otherwise |
| headers | `req.get("x-request-id")` | case-insensitive |
| cookies | `req.cookies.token` | only after `cookie-parser` |
| URL | `req.path`, `req.originalUrl`, `req.baseUrl` | `baseUrl` is the mount prefix inside a router |

Response: `res.status(201).json(data)`, `res.send(string|buffer)`, `res.type("html")`, `res.set(name, value)`, `res.location(url)`, `res.redirect(302, url)`, `res.cookie(name, value, options)`, `res.render(view, locals)`, `res.sendFile(path)`. Each request gets exactly **one** response; calling `res.json` twice throws `ERR_HTTP_HEADERS_SENT`. A matching pitfall from topic 25: write headers only after the awaited work succeeds, or the error path has nothing left to write with.

REST conventions the todos router follows: nouns in paths, methods for verbs, `201 + Location` on create, `204` on delete, `400` for invalid input with a machine-readable `details`, `404` for missing resources, pagination via `limit`/`offset`, filters via query params.

---

## 4. Middleware: the core idea

A middleware is `(req, res, next)`. Express calls them **in registration order**; each one either ends the response or calls `next()` to pass control on. Order is the semantics:

```
requestId → logger → helmet → compression → cookieParser → express.json → express.static
→ routes… → notFoundHandler → errorHandler
```

- Put parsers before routes that need bodies.
- `express.static` before the 404 handler, or static files 404.
- The 404 handler after all routes.
- The error handler **last**.

Middleware factories (`requestLogger(log)`, `requireAuth(secret)`, `cacheGet(options)`) return configured middleware; that's how options get in. Route-level middleware runs for one route only: `router.get("/me", requireAuth(secret), handler)`.

Forgetting `next()` hangs the request until the client gives up. Calling `next()` *and* sending a response double-handles it.

---

## 5. Errors, once and well

Three pieces (`src/middleware/errors.js`):

1. **Typed errors**: `class HttpError extends Error { status; details; expose }` with helpers `badRequest`, `unauthorized`, `notFound`. Handlers `throw` them (or `next(err)`).
2. **`asyncHandler`**: Express 4 does not catch rejected promises from `async` handlers; the rejection is unhandled, and since Node 15 that **crashes the process** (§19.1 shows one request taking an Express 4 server down with exit code 1). `const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);` fixes it. Express 5 handles this natively.
3. **The error handler**: a middleware with **four** parameters `(err, req, res, next)`, registered last. It logs (with the request id), maps the error to a status, and sends a JSON body. For 5xx it never exposes the message or stack in production (`"Internal Server Error"`); 4xx messages are safe by design. `res.headersSent` guards the case where a response had already started.

Also: body-parser's "malformed JSON" error has `type: "entity.parse.failed"` and should be a 400, not a 500 (`tests/app.test.js` checks). Distinguish **operational** errors (bad input, upstream down, timeouts: expected, handle) from **programmer** errors (undefined is not a function: fix the code; let the process restart if state may be corrupt).

---

## 6. Bodies, cookies, static files

- `express.json({ limit: "100kb" })`: parses `application/json`; the limit prevents memory abuse. `express.urlencoded({ extended: false })` for HTML forms. Multipart uploads need `multer`/`busboy`.
- `cookie-parser` populates `req.cookies` (and `req.signedCookies` with a secret). `res.cookie(name, value, { httpOnly, secure, sameSite, maxAge, path, domain })`, `res.clearCookie(name, { path })`. Topic 18 §10 explains the attributes; on the server, `secure: true` in production, `httpOnly: true` for anything a script must not read.
- `express.static(dir, { maxAge, index })`: serves files with correct content types, ETags, and `Cache-Control`. In production, long `maxAge` with hashed filenames (topic 27) and a CDN in front.

---

## 7. Authentication

Two families:

- **Server-side sessions**: a random session id in a cookie, state in a store (memory, Redis, database). Revocable, simple to reason about, needs shared storage across instances.
- **Tokens (JWT)**: a signed, self-contained claim set (`header.payload.signature`, base64url). The server verifies the signature and expiry without storage. Stateless, scales horizontally, **not revocable before expiry** (keep them short-lived and add a refresh token). The payload is **readable by anyone** (base64, not encryption): never put secrets in it.

`src/middleware/auth.js`: `jwt.sign({ sub, name }, secret, { expiresIn: "1h" })` on login; set it as an **HttpOnly, SameSite=Lax, Secure (prod)** cookie so scripts can't steal it and cross-site requests don't send it; `requireAuth` verifies on protected routes and sets `req.user`; expired tokens produce `401 Session expired`. Passwords are compared in constant time and, in real systems, stored as bcrypt/argon2 hashes, never plaintext. Real apps use `jsonwebtoken` and an auth-client library for the identity provider flow (OAuth/OpenID Connect), which issues tokens the same way.

---

## 8. Caching

Two layers (`src/middleware/cache.js`):

1. **Server memory**: `lru-cache` keyed by URL with a TTL. Saves recomputation or upstream calls for hot endpoints. Bounded (`max`) so it can't grow forever. `X-Cache: HIT|MISS` makes it observable.
2. **HTTP caching**: `ETag` (a hash of the body) + `Cache-Control`. A client that sends `If-None-Match` with the same ETag gets `304 Not Modified` and no body. `Cache-Control: private, max-age=60` lets the browser reuse the response for a minute; `public, s-maxage=…` lets a CDN cache it; `no-store` for anything personal that must not be cached; `stale-while-revalidate` serves stale while refreshing. `Vary` tells caches which request headers change the response (e.g. `Accept-Language`, `Cookie`).

Cache invalidation is the hard part: clear on writes (`store.delete(key)` in the POST handler), keep TTLs short, and never cache responses that depend on the user without `private` and a user-specific key.

---

## 9. Templating and server-side rendering

### EJS (legacy pages)

`app.set("view engine", "ejs")`; `res.render("legacy", locals)`. In templates: `<%= value %>` **escapes** HTML (safe for user data), `<%- value %>` inserts raw HTML (trusted markup only), `<% code %>` runs JavaScript (loops, conditionals). Partials with `<%- include("header") %>`. Many server-rendered pages work this way; `xss-filters` is used where raw insertion is unavoidable.

### React SSR

```js
const html = renderToString(createElement(App, { state }));         // HTML string, synchronous; effects don't run
res.send(`<div id="root">${html}</div><script>window.__STATE__ = ${serializeState(state)}</script><script src="/client.js">`);
// client.jsx
hydrateRoot(document.getElementById("root"), <App state={window.__STATE__} />);
```

Rules learned the hard way:

- **Load data before rendering** (`await usersApi()`), pass it as props/state, and send the same state to the client so hydration renders identically and doesn't refetch.
- **Serialize state safely.** `JSON.stringify` into a `<script>` is an XSS vector: `</script>` inside a string ends the tag. Escape `<` as `<` (and U+2028/U+2029), or use `serialize-javascript`/`jsesc`/`devalue`. `tests/app.test.js` proves the escape and that the JSON still parses.
- **No time, randomness, or `window` in the first render.** Hydration compares server HTML with the client's first render; mismatches cause warnings and broken UI.
- **Code splitting on the server** needs `@loadable/component` + `ChunkExtractor` to know which chunks the page needs (your SSR apps); plain `React.lazy` suspends on the server.
- **Streaming**: `renderToPipeableStream` sends the shell immediately and streams Suspense boundaries as data resolves (exercise 15).
- **Caching SSR output**: ETag the HTML; cache per URL only when it doesn't depend on the user.
- Build twice: a browser bundle for hydration and a Node bundle (or transpile on the fly) for rendering (`build.js`).

Frameworks (Next.js, Remix) do all of this with conventions; the mechanics are identical.

---

## 10. Performance

- **The event loop is shared.** A synchronous loop of 200 ms blocks every request on that process. Keep handlers async and small; move CPU work to worker threads or a job queue.
- **Keep-alive**: reuse TCP connections. For **upstream** calls (your APIs call other APIs constantly), make sure connections are reused or every call pays a TCP+TLS handshake. Since Node 19, `http.globalAgent` and `https.globalAgent` keep connections alive by default, and `fetch` pools connections; but `new http.Agent()` still defaults to `keepAlive: false` (§22.1), and libraries that create their own agents may too. `agentkeepalive` (9 of your manifests) dates from before that default and adds socket TTLs and free-socket timeouts. For **inbound**, tune `server.keepAliveTimeout` to be longer than the load balancer's idle timeout to avoid races.
- **Compression**: `compression()` gzips responses over a size threshold; brotli for static assets at build time.
- **Timeouts** on every outbound call (`AbortSignal.timeout(2000)`), retries with backoff for idempotent requests only, and a circuit breaker for flaky dependencies (topic 12 exercise 20).
- **Multiple processes**: Node is single-threaded; run one process per CPU with `cluster`/PM2, or let the container orchestrator scale instances (your Kubernetes/Docker setup). Stateless processes make that trivial; hence tokens over in-memory sessions.
- **Measure**: request duration in logs (`logger.js`), p95/p99 in your APM (New Relic), `autocannon`/`k6` for load tests.

---

## 11. Security essentials for servers

- `helmet()`: sensible security headers (`X-Content-Type-Options`, `X-Frame-Options`, HSTS, `Referrer-Policy`). Configure **Content-Security-Policy** explicitly for your app (nonces for inline scripts like the state script; exercise 20).
- `app.disable("x-powered-by")`: don't advertise the framework.
- **Validate every input** (body, query, params, headers, cookies) at the edge; schemas (TypeBox/zod/Joi) make it declarative. Reject early with 400.
- **Limits**: body size, rate limiting per IP/user (`express-rate-limit`), request timeouts.
- **Cookies**: HttpOnly, Secure, SameSite. **CSRF**: SameSite cookies plus checking `Origin` on state-changing requests (or CSRF tokens for cookie-authenticated form posts).
- **CORS**: only if browsers from other origins must call the API; allow-list origins, never `*` with credentials.
- **Secrets** in environment variables or a secrets manager, never in code or logs. Rotate them.
- **Dependencies**: `npm audit`, Snyk, Dependabot. Pin versions; review lockfile changes.
- **Don't leak**: generic 5xx messages, no stacks in production, no internal hostnames in errors.
- `trust proxy` only when actually behind a proxy, or clients can spoof `X-Forwarded-For`.

---

## 12. Observability and configuration

- **Structured logs**: one JSON object per event with `level`, `time`, `requestId`, `method`, `path`, `status`, `ms`. Machines parse JSON; humans use the log platform's UI. `pino` is the standard fast logger.
- **Request ids**: generate one per request (or accept the proxy's), return it in a header, include it in every log line and error response. When a user reports "it failed", that id finds the exact logs.
- **Health checks**: `/healthz` (process alive, cheap) for load balancers; `/readyz` (dependencies reachable) for orchestrators (exercise 21).
- **APM**: New Relic or Application Insights: `require("newrelic")` as the **first** line of the entry file so it can instrument `http`, Express, and your upstream clients; it reports transactions, errors, and traces. Custom attributes (`newrelic.addCustomAttribute("customerId", …)`) make traces searchable.
- **Metrics**: request rate, error rate, latency percentiles, event-loop lag, memory. Alert on error rate and p99.
- **Configuration**: environment variables (`PORT`, `JWT_SECRET`, `NODE_ENV`, upstream URLs), loaded from `.env` locally (`dotenv` in 43 files, `--env-file`), injected by the platform in production. Validate at startup and **fail fast** when something required is missing (`server.js`). `NODE_ENV=production` also makes Express cache views and skip debug paths.

---

## 13. Lifecycle: startup, shutdown, containers

`server.js` shows the production shape:

1. Read config, validate, exit non-zero if invalid.
2. Create the app, `listen`.
3. On `SIGTERM`/`SIGINT` (what Kubernetes/Docker send): stop accepting new connections (`server.close`), let in-flight requests finish, close idle keep-alive sockets, **and close each connection as soon as its in-flight response finishes**, exit 0; force-exit after a deadline. The last part was missing from this topic's `server.js` until the expert pass: a request in flight at `SIGTERM` left its keep-alive connection open, and shutdown always ended in the forced exit with code 1 (§24).
4. `unhandledRejection` → log and shut down; `uncaughtException` → log and exit (state may be corrupt; the orchestrator restarts a clean process).

**Docker**: multi-stage builds (`deps` → `build` → slim `runtime` on `node:24-alpine`), non-root `USER node`, `npm ci --omit=dev`, copy only `dist` and `node_modules`, `HEALTHCHECK` hitting `/healthz`, `CMD ["node", "server.js"]` (not `npm start`, so signals reach Node directly). Exercise 22.

---

## 14. Testing servers

`tests/app.test.js` pattern: `createApp()` with fakes → `listen(0)` (ephemeral port) → `fetch` real HTTP → assert status, headers, body → `server.close()` in `after`. No mocking of Express internals, no `supertest` needed (though `supertest` is common and fine). Cover: happy paths, validation (400 with details), 404 JSON shape, error handler (sync and async throws, production hides stacks), auth (401, cookie flags, tampered token), caching headers (MISS/HIT/304), templating escapes, SSR output and state serialization, and dependency injection. These run in under a second; keep them that fast.

---

## 15. Common mistakes

- Module-level `app`/`store` singletons (untestable; shared state across SSR requests).
- `async` route handlers without `asyncHandler` in Express 4 (unhandled rejections).
- Error handler not last, or with three parameters (Express won't treat it as one).
- Forgetting `next()`; double responses; writing headers before awaited work.
- Trusting `req.query`/`req.params` types (they're strings) or shapes (validate).
- `JSON.stringify` straight into a `<script>`.
- Rendering `Date.now()` or `window`-dependent output on the server (hydration mismatch).
- Caching personalized responses as `public`; forgetting `Vary`.
- Secrets in code, logs, or JWT payloads; `expiresIn` missing; cookies without HttpOnly/Secure.
- Blocking the event loop with CPU work or sync file I/O in handlers.
- Exposing stacks and framework headers in production.
- No timeouts on upstream calls; retrying non-idempotent requests.
- `process.exit()` on SIGTERM without draining; `npm start` as the container CMD (signals get swallowed).
- Logging unstructured strings; no request ids.

---

## 16. Cheat sheet

```
Factory:   export function createApp(deps) { const app = express(); …; return app; }   server.js listens
Order:     requestId → logger → helmet → compression → cookieParser → express.json → static → routes → 404 → errorHandler(err, req, res, next)
Routes:    app.get/post/patch/delete(path, ...mw, handler)  app.use(prefix, Router())  router.param("id", fn)
Request:   req.params req.query req.body req.get(h) req.cookies req.ip req.path req.originalUrl
Response:  res.status(n).json(o)  .send  .type  .set  .location  .redirect  .cookie(n, v, { httpOnly, secure, sameSite, maxAge })  .clearCookie  .render(view, locals)
Errors:    class HttpError { status, details, expose }  asyncHandler(fn)  notFoundHandler  errorHandler: 4xx expose message, 5xx generic, stack only in dev
Auth:      jwt.sign({ sub }, secret, { expiresIn })  jwt.verify(token, secret)  HttpOnly+Secure+SameSite cookie  requireAuth(secret) → req.user
Cache:     LRUCache({ max, ttl })  ETag + If-None-Match → 304  Cache-Control: private|public, max-age, s-maxage, no-store, stale-while-revalidate  Vary
EJS:       app.set("view engine", "ejs")  res.render("name", locals)  <%= escaped %>  <%- raw %>  <% code %>
SSR:       data → renderToString(<App state/>) → HTML shell + serializeState (escape <, U+2028/9) → hydrateRoot on client; no time/window in first render
Perf:      async handlers; keep-alive agents for upstream; compression; timeouts + retries (idempotent only); one process per core
Security:  helmet  disable x-powered-by  validate inputs  body limits  rate limit  SameSite/CSRF  CORS allowlist  secrets in env
Observe:   JSON logs with requestId/status/ms  X-Request-Id  /healthz /readyz  APM agent first line  metrics p95/p99
Lifecycle: validate env → listen → SIGTERM: server.close → drain → exit 0 (force after N s)  Docker: multi-stage, USER node, CMD ["node","server.js"]
Test:      createApp(fakes).listen(0) → fetch → assert → server.close()
```

---

## 17. Exercises

Listed as `test.todo` entries in `tests/exercises.test.js`. Implement the code in `src/` and turn each todo into a passing test.

### Beginner

1. `GET /api/todos/:id`: found, missing (404 JSON), invalid id (400).
2. Text length limit with `details { field, max }`.
3. `GET /api/version` reading `package.json` once at startup.
4. An `Accept` middleware returning 406 on `/api/*`.
5. EJS escaping of `&` and quotes; a `<%- %>` block for trusted markup.
6. Missing static file falls through to the JSON 404.

### Intermediate

7. Rate limiting per IP with `Retry-After`.
8. A `validate(schema)` middleware applied to POST/PATCH.
9. Token expiry and a refresh endpoint.
10. `requireRole("admin")`.
11. Cache invalidation on a write.
12. CORS with an allow-list, including preflight.
13. Assert structured log entries with a fake logger.
14. Server-side translation by `?lang=` with matching hydration state.

### Advanced

15. Streaming SSR with `renderToPipeableStream` and a Suspense boundary.
16. Upstream calls with keep-alive agent, retry on 503, 2 s timeout.
17. Graceful shutdown test with a child process and SIGTERM mid-request.
18. Server-side sessions alongside JWT; compare.
19. ETag for the SSR page.
20. CSP with a nonce for the inline state script, verified end-to-end with Playwright.
21. `/healthz` vs `/readyz`.
22. Multi-stage Dockerfile with a health check.

---

# Expert layer

Every output below is printed by the labs in `deep/` (runner steps 4–13). Timings are from one run on one machine: compare rows with each other, not with production.

## 18. What a request really is

### 18.1 On the wire

`deep/internals.mjs` opens a TCP socket and writes the request by hand:

```
GET /small HTTP/1.1            (what the lab sent)
Host: localhost

HTTP/1.1 200 OK                (what Express 4 sent back)
X-Powered-By: Express
Content-Type: application/json; charset=utf-8
Content-Length: 11
ETag: W/"b-Ai2R8hgEarLmHKwesT1qcY913ys"
Date: Mon, 23 Nov 2026 15:35:39 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"ok":true}
```

- `res.json` knows the whole body, so it sends `Content-Length`. A response written in pieces (`res.write("part 1\n")`, later `res.end("part 2\n")`) cannot, so Node switches to `Transfer-Encoding: chunked`: each chunk is prefixed by its length in hex (`"7"`, `"part 1\n"`, `"7"`, `"part 2\n"`) and a `"0"` chunk ends the body. Streaming (§23) is built on this.
- `ETag: W/"…"` is Express's default weak ETag (§25.1); `X-Powered-By: Express` is why `createApp` calls `app.disable("x-powered-by")`.
- `Connection: keep-alive` with `Keep-Alive: timeout=5` invites the client to reuse the socket for 5 seconds. Two requests written back to back on one socket got two responses, and the one that asked for `Connection: close` got `Connection: close` back.

### 18.2 Node's server defaults

```
headersTimeout 60000 ms · requestTimeout 300000 ms · keepAliveTimeout 5000 ms · socket timeout 0 (0 = none)
maxRequestsPerSocket 0 (0 = unlimited) · http.maxHeaderSize 16384 bytes
```

| Setting | Meaning | Production note |
|---------|---------|-----------------|
| `headersTimeout` | time allowed to receive the complete request headers | §21.8 shows a slow client getting `408` |
| `requestTimeout` | time allowed to receive the whole request, body included | 5 minutes is generous; lower it for APIs without uploads |
| `keepAliveTimeout` | how long an idle keep-alive socket waits for the next request | must be **longer** than the load balancer's idle timeout, or the balancer reuses a socket Node just closed and the client gets a 502; `server.js` uses 65 s |
| `timeout` | socket inactivity timeout | 0 = none, so pair it with upstream timeouts |
| `maxRequestsPerSocket` | requests before a connection is closed | useful to rebalance long-lived connections across instances |
| `http.maxHeaderSize` | total size of request headers | exceeded → `431` (§21.1); raise with `--max-http-header-size` only if cookies legitimately grow |

Incomplete-request timeouts are checked every `connectionsCheckingInterval` (30 s by default), so in practice a slow client is cut off somewhere between the timeout and the timeout plus 30 s.

### 18.3 Express's layer stack

```
app._router.stack (Express 4): query → expressInit → jsonParser → requestId → router → bound dispatch [GET /healthz] → notFound → errorHandler (4 params: error middleware)
a request for an unknown path in an app with 200 routes reached the 404 middleware only after 202 layers (2 built-ins + 200 routes)
```

An Express app is one array of **layers**. Each `app.use` and each route adds one; a request walks the array in order, testing each layer's path pattern, until something responds. Express 4 inserts two layers of its own first (`query` parses the query string, `expressInit` sets up `req.res`, `res.req` and the `X-Powered-By` header). A mounted `Router` is a single layer containing its own stack. The 4-parameter function is recognised as error middleware purely by `fn.length` (§20.2). The linear scan is cheap even for hundreds of routes; what it really means is that **order is behaviour**.

### 18.4 Mounting rewrites the URL

```
inside a router mounted at /api/todos, GET /api/todos/42?expand=1 →
{"url":"/42?expand=1","baseUrl":"/api/todos","originalUrl":"/api/todos/42?expand=1","path":"/42","params":{"id":"42"}}
```

Inside a router, `req.url` and `req.path` are relative to the mount point; `req.baseUrl` holds the prefix and `req.originalUrl` the untouched URL. Log and build redirects from `originalUrl`; route matching uses `url`. That is why the same router can be mounted at several prefixes.

### 18.5 `next("route")`

```
/item/1 → "modern", /item/legacy → "legacy"; order: check → modern handler → check → legacy handler
```

`next("route")` skips the remaining handlers of the current route and continues with the next route that matches, which is a clean way to branch between two implementations of one URL (a migration, an A/B test, a legacy fallback). `next(err)` jumps to error middleware; `next()` continues normally.

---

## 19. Express 4 and Express 5, side by side

Many existing apps run Express 4 (4.22.3 here). Express 5 (5.3.0, requires Node 18 or newer) is installed under the alias `express5`, and `deep/express5.mjs` runs the same code on both.

### 19.1 Rejected promises

```
express  → request failed: UND_ERR_SOCKET; process exited with code 1
express5 → 500 {"handledBy":"error middleware","message":"rejected inside an async handler"}; process still running
```

One request to an `async` handler that throws, with no `asyncHandler` wrapper, **killed the Express 4 server**: the rejection is unhandled and Node exits. Express 5 awaits the returned promise and routes the rejection to the error middleware. This single difference is the strongest reason to migrate, and the reason every Express 4 codebase needs `asyncHandler` (or `express-async-errors`) on every async route.

### 19.2 Route syntax

| Pattern | Request | Express 4 | Express 5 |
|---------|---------|-----------|-----------|
| `/*` | `GET /123` | 200 `{"0":"123"}` | throws `Missing parameter name at index 2: /*` |
| `/files/:name?` | `GET /files` | 200 `{}` | throws `Unexpected ? at index 12` |
| `/files/*splat` | `GET /files/a/b.txt` | 404 | 200 `{"splat":["a","b.txt"]}` |
| `/files{/:name}` | `GET /files` | 404 | 200 `{}` |
| `/:id(\d+)` | `GET /123` | 200 `{"id":"123"}` | throws `Unexpected ( at index 4` |

Express 5 uses path-to-regexp 8: wildcards must be named (`*splat`, an array of segments), optional parts use braces (`{/:name}`), and inline regular expressions are gone (validate in the handler or with `router.param`). The errors are thrown **when the route is registered**, so an upgraded app fails at startup rather than at request time: good.

### 19.3 Query strings, bodies, status codes, removed APIs

| Behaviour | Express 4 | Express 5 |
|-----------|-----------|-----------|
| `?a[b]=1&a[c]=2&tags=x&tags=y&__proto__[admin]=1` → `req.query` | `{"a":{"b":"1","c":"2"},"tags":["x","y"]}` (the `qs` "extended" parser; it drops `__proto__`) | `{"a[b]":"1","a[c]":"2","tags":["x","y"],"__proto__[admin]":"1"}` (the "simple" parser: no nesting) |
| POST without `Content-Type`, `express.json()` → `req.body` | `{}` | `undefined` |
| `res.status(1000)` | accepted; Node throws `ERR_HTTP_INVALID_STATUS_CODE: Invalid status code: 1000` later, when `res.send()` writes the head | `res.status()` itself throws `RangeError: Invalid status code: 1000. Status code must be greater than 99 and less than 1000.` |
| `res.send(404)` | status 404, body `"Not Found"` (plus a runtime deprecation warning) | status **200**, body `"404"` |
| `req.param("id")` | `7` (plus a deprecation warning) | `TypeError: req.param is not a function` |
| `req.query = { injected: 1 }` in strict code (ESM, classes, `"use strict"`) | allowed: `{"injected":1}` | `TypeError: Cannot set property query of #<IncomingMessage> which has only a getter` |
| the same in sloppy code (CommonJS without `"use strict"`) | allowed: `{"injected":1}` | **no error, and nothing changes**: `req.query` is still `{"x":"1"}` |

Express 4 already prints the deprecations at runtime (`express deprecated res.send(status): Use res.sendStatus(status) instead`, `express deprecated req.param(name): Use req.params, req.body, or req.query instead`), so search production logs for `express deprecated` before migrating. The silent ones are the dangerous ones: `res.send(404)` now answers **200** with the text "404", and code that relied on nested query objects (`?filter[size]=M`) now receives flat keys unless you set `app.set("query parser", "extended")`. The official `npx @expressjs/codemod upgrade` handles the mechanical renames (magic `"back"` redirects, pluralised `req.accepts*` methods, v4 deprecated signatures, `req.param`); the behaviour changes above need tests.

`req.query` is a getter in Express 5, so assigning to it fails loudly only in strict code. In sloppy CommonJS (a file without `"use strict"`) the assignment is silently ignored, so middleware that "sanitises" `req.query` by replacing it stops working without an error. Put cleaned values somewhere else, such as `res.locals`, or redefine the property with `Object.defineProperty`.

---

## 20. Middleware order and error-handling pitfalls

```
helmet BEFORE express.static   /styles.css X-Content-Type-Options: nosniff     /api/x: nosniff
helmet AFTER express.static    /styles.css X-Content-Type-Options: (missing)   /api/x: nosniff

(err, req, res, next) => …   → 500 application/json; charset=utf-8  {"error":"handled"}
(err, req, res) => …         → 500 text/html; charset=utf-8  <!DOCTYPE html> …  (and Express wrote to stderr: Error: kaboom)

env=development → 500, stack in the page: true,  message in the page: true;  Express also wrote to stderr: Error: secret detail in the message
env=production  → 500, stack in the page: false, message in the page: false; Express also wrote to stderr: Error: secret detail in the message

forgot next():       client gave up: TimeoutError
res.json twice:      client got 200 {"first":true}
next() after send:   client got 200 {"sent":true}
the error handler saw: /twice: ERR_HTTP_HEADERS_SENT: Cannot set headers after they are sent to the client | /next-after-send: ERR_HTTP_HEADERS_SENT: …

a throw inside a timer callback:  express → request failed (UND_ERR_SOCKET); process exited with code 1
                                  express5 → request failed (UND_ERR_SOCKET); process exited with code 1
```

- **Order decides coverage.** `express.static` answers the request and never calls `next()`, so middleware registered after it never runs for static files: here every CSS file lost its security headers. Headers, logging and request ids go **before** anything that can respond.
- **Error middleware is detected by arity.** With three parameters, Express treats the function as normal middleware, skips it for errors, and falls back to its built-in handler, which renders an HTML page.
- **The built-in handler hides details only when `env` is `production`** (`NODE_ENV=production`), and it logs the full stack to stderr in every environment except `test`. Never depend on it: register your own JSON error handler.
- **Double responses don't reach the client** (the first one wins) but raise `ERR_HTTP_HEADERS_SENT` inside the server; a request that nobody answers hangs until the client gives up.
- **Code that runs outside the request's call chain** (timers, event emitters, callbacks of non-promise libraries) escapes Express 4 *and* 5: a throw there is an uncaught exception and the process exits. Wrap such callbacks, promisify them, or use `AbortSignal`-aware APIs.

---

## 21. Security in depth

### 21.1 Size limits

```
150 KB JSON body, limit 100kb → 413 {"type":"entity.too.large","message":"request entity too large"}
a 20 KB request header (Node's default limit is 16 KB) → HTTP/1.1 431 Request Header Fields Too Large
```

Body limits belong to each parser (`express.json({ limit })`, `express.urlencoded({ limit })`, uploads in `multer`). Header limits belong to Node itself and are answered before Express sees the request.

### 21.2 Header injection

```
?lang=en%0D%0ASet-Cookie:%20admin=1 → 400 ERR_INVALID_CHAR: Invalid character in header content ["Content-Language"]; Set-Cookie on the response: none
```

Copying user input into a response header with a CR/LF would let an attacker add headers or split the response. Node refuses such header values outright (`ERR_INVALID_CHAR`), so the risk today is a 500 from unvalidated input rather than injection: validate values you echo into headers, and especially into `Location`.

### 21.3 JSON Web Tokens

| Token | `jwt.verify(token, secret, { algorithms: ["HS256"] })` |
|-------|----------------------------------------------------------|
| valid | accepted, role customer |
| payload edited to `role: "admin"`, old signature | `JsonWebTokenError: invalid signature` |
| header `alg: "none"`, no signature | `JsonWebTokenError: jwt signature is required` |
| signed with a different secret | `JsonWebTokenError: invalid signature` |
| expired 10 s ago | `TokenExpiredError: jwt expired` |
| expired 10 s ago, `clockTolerance: 30` | accepted |

And without the secret, the lab decoded the payload: `{"sub":"ada","role":"customer"}`. A JWT is **signed, not encrypted**: never put anything secret or personal in it. Always pass `algorithms` so a token can never choose how it is verified; with asymmetric keys (RS256/ES256), verify with the public key and pin the algorithm. Keep `clockTolerance` small (seconds) and expiries short; revocation needs a deny-list or short-lived tokens plus refresh tokens (exercise 9).

### 21.4 Open redirects

Three versions of a login route that honours `?next=`. A browser resolves the `Location` header against the page it came from; the last column shows where it would land:

```
/naive-login        next=/account                     → Location: /account                     browser lands on our site
/naive-login        next=https://evil.example/phish   → Location: https://evil.example/phish   browser lands on https://evil.example
/naive-login        next=//evil.example               → Location: //evil.example               browser lands on https://evil.example
/naive-login        next=/\evil.example/account       → Location: /\evil.example/account       browser lands on https://evil.example
/prefix-check-login next=/account                     → Location: /account                     browser lands on our site
/prefix-check-login next=https://evil.example/phish   → Location: /                            browser lands on our site
/prefix-check-login next=//evil.example               → Location: /                            browser lands on our site
/prefix-check-login next=/\evil.example/account       → Location: /\evil.example/account       browser lands on https://evil.example
/safe-login         next=/account                     → Location: /account                     browser lands on our site
/safe-login         next=https://evil.example/phish   → Location: /                            browser lands on our site
/safe-login         next=//evil.example               → Location: /                            browser lands on our site
/safe-login         next=/\evil.example/account       → Location: /                            browser lands on our site
```

`?next=` on a login page is a phishing tool if it redirects anywhere: the link starts on your real domain. `//evil.example` is a protocol-relative URL, so "starts with `/`" is not enough, and neither is "starts with one `/` but not two": URL parsers and browsers treat `\` like `/` in `http(s)` URLs, so `/\evil.example/account` is protocol-relative too. The prefix check even resolved the URL to test the allow-list, but then redirected to the raw string it had not checked. The safe version parses `next` once against your own origin, requires that origin and an allow-listed path, and redirects to the normalised result it checked.

### 21.5 Prototype pollution through a JSON body

```
POST {"theme":"dark","__proto__":{"isAdmin":true}} →
{"bodyHasOwnProtoKey":true,"objectAssignResultIsAdmin":true,"everyObjectIsAdminAfterDeepMerge":true,
 "structuredCloneIsAdmin":false,"structuredCloneKeptAnOwnProtoKey":true,"plainObjectsAdminBeforeDeepMerge":false}
```

`JSON.parse` (inside `express.json()`) creates an ordinary own property called `"__proto__"`. Harmless until it is copied: `Object.assign` writes it with normal assignment, which calls the `__proto__` setter and gives the copy an attacker-chosen prototype; a naive recursive merge walks into `target.__proto__`, which **is** `Object.prototype`, and every object in the process gains `isAdmin`. `structuredClone` copied the key as plain data. Defences: validate bodies against a schema that rejects unknown keys (topic 28's TypeBox), skip `__proto__`, `constructor` and `prototype` in any merge, use `Object.create(null)` maps for user-keyed data, and consider Node's `--disable-proto=delete` flag. Topic 10 §23.2 covers the mechanism.

### 21.6 What helmet 8 sets

| Header | Value |
|--------|-------|
| `Content-Security-Policy` | `default-src 'self';base-uri 'self';font-src 'self' https: data:;form-action 'self';frame-ancestors 'self';img-src 'self' data:;object-src 'none';script-src 'self';script-src-attr 'none';style-src 'self' https: 'unsafe-inline';upgrade-insecure-requests` |
| `Cross-Origin-Opener-Policy` / `-Resource-Policy` | `same-origin` / `same-origin` |
| `Origin-Agent-Cluster` | `?1` |
| `Referrer-Policy` | `no-referrer` |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |
| `X-Content-Type-Options` | `nosniff` |
| `X-DNS-Prefetch-Control`, `X-Download-Options`, `X-Frame-Options`, `X-Permitted-Cross-Domain-Policies` | `off`, `noopen`, `SAMEORIGIN`, `none` |
| `X-XSS-Protection` | `0` (deliberately disables the old, exploitable browser XSS filter) |
| `X-Powered-By` | removed |

The default CSP blocks every inline script, which breaks server-rendered state scripts; that is why `createApp` turns CSP off and why §21.7 matters. `Referrer-Policy: no-referrer` also hides your own origin from analytics on outbound links: decide deliberately (topic 28).

### 21.7 A CSP nonce for the state script

The page writes its state script with the response's nonce, plus two "injected" scripts: an inline one and a `<script src>` pointing at a file on the same origin (an old library file, an upload, a JSONP endpoint). Loaded in Chromium under two policies:

```
'self' + nonce                 script-src 'self' 'nonce-…'
                               scripts that ran: ["state script","same-origin <script src>"]
nonce only + 'strict-dynamic'  script-src 'nonce-…' 'strict-dynamic'
                               scripts that ran: ["state script"]
```

A fresh random nonce per response, placed in both the `script-src` directive and the `nonce` attribute of the scripts you write, lets your inline state script run and blocks injected inline scripts. With `'self'` in the policy, an injected `<script src>` that points at your own origin still runs. A nonce-only policy (`script-src 'nonce-…' 'strict-dynamic'`, with `object-src 'none'` and `base-uri 'none'`) closes that gap: only scripts you wrote, and scripts they load, can run. Nonces must be unpredictable and never reused, so a page with a nonce cannot be served from a shared cache as-is.

### 21.8 Slow clients

```
headers never completed, headersTimeout 1000 ms → after 1008 ms: HTTP/1.1 408 Request Timeout
```

A client that opens connections and dribbles headers (a "slowloris" attack) ties up sockets. Node answers `408` after `headersTimeout`, checked every `connectionsCheckingInterval`. Behind a load balancer the balancer usually absorbs this; for directly exposed services, lower both values.

---

## 22. Performance under load

`deep/performance.mjs` drives the server with `deep/lib/http.mjs`'s closed-loop load generator:

| Scenario | /healthz req/s | p50 | p99 | Event-loop delay p99 |
|----------|----------------|-----|-----|----------------------|
| 20 clients, keep-alive agent | 8,908 | 2.0 ms | 3.6 ms | |
| 20 clients, new connection per request | 7,503 | 1.0 ms | 8.8 ms | |
| 10 clients, `/healthz` alone | 9,762 | 1.0 ms | 1.8 ms | 10.9 ms |
| same, while 4 clients hit `/cpu` (30 ms of synchronous work) | **102** | **122.3 ms** | 122.8 ms | **91.4 ms** |
| same, while 4 clients hit `/cpu-worker` (the same work on a worker thread) | 9,341 | 1.0 ms | 1.9 ms | 13.4 ms |

```
Node 24.21.0: http.globalAgent.keepAlive = true; new http.Agent().keepAlive = false
no compression           920448 bytes on the wire (identity)      641 req/s   p50   12.3 ms   p99    19.9 ms   max    35 ms   event-loop delay p99 16.3 ms   process CPU 142% of one core
compression() (gzip)      95055 bytes on the wire (gzip)      689 req/s   p50   11.2 ms   p99    20.3 ms   max    47 ms   event-loop delay p99 13.7 ms   process CPU 431% of one core
13.3 MB: JSON.stringify 36 ms, JSON.parse 57 ms, during which this process answers nothing else
```

- **One synchronous handler degrades every route.** Four clients asking for 30 ms of CPU took `/healthz` from 9,762 to 102 requests per second, and its median latency from 1 ms to 122 ms: requests queue behind the busy event loop. Moving the same work to a pool of `worker_threads` restored throughput. `monitorEventLoopDelay` (its 10 ms resolution sets the 10 ms floor) is the metric to alert on.
- **Keep-alive matters most for upstream calls with real latency and TLS.** On loopback, new connections cost little (p99 8.8 ms vs 3.6 ms). Node 24's global agents already keep connections alive, but `new http.Agent()` does not unless you ask.
- **Compression** cut the payload tenfold and did not reduce throughput here. `compression()` streams through zlib, which runs on libuv's thread pool rather than the event loop: process CPU rose from 142% to 431% of one core, while the event loop's p99 delay stayed where it was (13.7 ms vs 16.3 ms without compression). Over a real network the smaller response is the bigger win. Compress static assets once at build time.
- **`JSON.stringify`/`JSON.parse` are synchronous**: 13 MB costs tens of milliseconds of total unavailability. Paginate, stream (NDJSON, §23), or move the work off the main thread.

---

## 23. Streaming

### 23.1 Time to first byte: `renderToString` vs `renderToPipeableStream`

```
/string  first byte  317 ms · heading visible  317 ms · reviews  317 ms · complete  317 ms
/stream  first byte    4 ms · heading visible    4 ms · reviews  305 ms · complete  305 ms
```

With `renderToString` the server must wait for **all** data (a 300 ms reviews call) before sending a byte. With `renderToPipeableStream` and a `<Suspense>` boundary, the shell (heading, price, a "Loading reviews…" fallback) leaves in 4 ms and the reviews follow in the same response. Topic 22 §31 shows what React puts in the stream.

### 23.2 Cancel work when the client leaves

```
/cancellable: client of upstream went away after 98 ms
/naive: upstream finished the full 1000 ms of work
```

Both clients gave up after 100 ms. The naive route kept the upstream busy for the full second; the cancellable one tied an `AbortController` to `res.on("close")` (when the response had not finished) and passed its `signal` to `fetch`, so the upstream request was aborted at once. Browsers abort constantly (navigation, typeahead, closed tabs); under load, uncancelled work is wasted capacity on your service and every service behind it.

### 23.3 Backpressure

```
/ignore-backpressure   peak data buffered inside the server:  67.1 MB   RSS grew   69 MB
/pipeline              peak data buffered inside the server:   0.1 MB   RSS grew    6 MB
```

To a client reading slowly, a loop of `res.write(chunk)` that ignores the `false` return value queued the whole 64 MB in memory. `pipeline(Readable.from(generator), res, callback)` waits for `'drain'` before producing more and stops when the client disconnects. With many slow clients, the first version is how a server runs out of memory.

---

## 24. Graceful shutdown, observed

`deep/shutdown.mjs` starts a child server, opens a keep-alive connection that stays idle, starts an 800 ms request on a second connection, sends `SIGTERM` at about 200 ms, and tries a new connection at about 300 ms:

| Strategy | Idle connection | In-flight request | New connection | Process exit |
|----------|-----------------|-------------------|----------------|--------------|
| `process.exit(0)` on SIGTERM | closed | `ECONNRESET` | `ECONNREFUSED` | code 0 at 211 ms: a "clean" exit that dropped a customer's request |
| `server.close()` + `closeIdleConnections()` once | closed within 1 ms | `200` with `Connection: keep-alive` | `ECONNREFUSED` | **code 1 at 5,220 ms**: the forced-exit deadline |
| same, plus closing idle connections whenever a response finishes during shutdown | closed within 2 ms | `200` | `ECONNREFUSED` | code 0 at 811 ms, right after the response |

`server.close()` stops accepting connections and calls back only when **every** connection has closed. Idle keep-alive sockets are closed at once, but a connection that was busy at `SIGTERM` becomes idle **after** its response and then waits `keepAliveTimeout` for another request. This topic's own `server.js` had exactly this bug: with a keep-alive request in flight, `deep/shutdown-entry.mjs` measured

```
before: server.js: in-flight keep-alive request → 200; process exited with code 1 after 10026 ms
after:  server.js: in-flight keep-alive request → 200; process exited with code 0 after 48 ms
```

The fix, now in `server.js`:

```js
let shuttingDown = false;
server.on("request", (req, res) => {
  res.on("finish", () => { if (shuttingDown) setImmediate(() => server.closeIdleConnections()); });
});
```

In Kubernetes, also: make readiness fail first so the pod leaves the load balancer before connections are closed, keep the forced-exit deadline shorter than `terminationGracePeriodSeconds`, and run `node` directly as PID 1 (or with `tini`) so the signal arrives at all (§13).

---

## 25. HTTP caching mechanics

### 25.1 ETags and revalidation

```
app.set("etag", true    ) → ETag W/"c-YeU/2Wru38k29PWqGTcMaTHxzZ8"    revalidation: 304 with 0 body bytes
app.set("etag", "strong") → ETag "c-YeU/2Wru38k29PWqGTcMaTHxzZ8"      revalidation: 304 with 0 body bytes
app.set("etag", false   ) → ETag null                                 revalidation: impossible without an ETag
the same revalidation with fetch(): 200, because fetch added {"cache-control":"no-cache","pragma":"no-cache"} (the Fetch standard does this for conditional requests), and Express's freshness check honours no-cache
```

Express computes an ETag from the body of every `res.send`/`res.json` and answers `304` when `If-None-Match` matches, sending no body. The default is labelled weak (`W/`) although it hashes the exact bytes. A trap for tests: **Node's `fetch` follows the Fetch standard, which adds `Cache-Control: no-cache` and `Pragma: no-cache` to any request you give an `If-None-Match` header**, so Express (correctly) answers `200`. Test revalidation with `http.request`, or know that your custom middleware (like `cache.js`, which compares the ETag itself) behaves differently from Express's built-in check.

### 25.2 Static files

```
/styles.css → Cache-Control: public, max-age=31536000, immutable · Last-Modified: Fri, 13 Nov 2026 17:13:36 GMT · ETag: W/"13f-1a1d5e685b6"
If-Modified-Since with that date (sent with http.get) → 304
```

`express.static` sends `Last-Modified` and an ETag built from file size and modification time, and answers conditional requests. `max-age=1y, immutable` tells browsers never to revalidate: only correct for content-hashed file names (topic 27), never for `index.html`.

### 25.3 The cache stampede

```
50 concurrent requests for a cold key, naive get/compute/set                 → 50 computations, 102 ms
50 concurrent requests for a cold key, single-flight (Map of promises)       →  1 computations, 100 ms
50 concurrent requests for a cold key, lru-cache fetchMethod + cache.fetch() →  1 computations, 102 ms
```

A cache that only stores **results** does nothing for requests that arrive while the first computation is still running: after a deploy or an expiry under load, every one of them misses and calls the upstream. Store the **promise** of the in-flight computation ("single flight"), or use `lru-cache`'s `fetchMethod`, which does it for you (and supports stale-while-revalidate with `allowStale`).

---

## 26. Observability

### 26.1 Request context with `AsyncLocalStorage`

```
{"requestId":"req-B","message":"handler start"}
{"requestId":"req-A","message":"handler start"}
{"requestId":"req-B","message":"priced sku-B"}
{"requestId":"req-C","message":"handler start"}
{"requestId":"req-A","message":"priced sku-A"}
{"requestId":"req-C","message":"priced sku-C"}
```

Three concurrent requests interleaved, and the logger, called from a service function that never saw `req`, still printed the right request id. `context.run(store, next)` in the first middleware makes `store` available to everything that request does asynchronously. This is how request-scoped logging, tracing and per-request caches work without threading `req` through every function; topic 19 §22.1 shows the same API for debugging and logging (context that survives `await`, timers and callbacks).

### 26.2 `diagnostics_channel`

```
one fetch() to one Express route published: undici:request:create, http.server.response.created, http.server.request.start,
http.server.response.finish, undici:request:headers
```

Node and undici publish named events for HTTP clients and servers. Subscribing (`diagnostics_channel.subscribe(name, fn)`) costs nothing when nobody listens and needs no monkey-patching, which is why newer instrumentation is built on it.

### 26.3 `Server-Timing`

```
Server-Timing: db;dur=26.2, pricing;dur=11.2
```

The browser's network panel shows these durations next to the request, so a slow page can be attributed to the server's database or pricing call without opening the logs. Keep the names coarse; on public sites they reveal some architecture.

---

## 27. Expert cheat sheet

```
wire        Content-Length when the body is known · chunked when written in parts · Keep-Alive: timeout=5 · disable x-powered-by
defaults    headersTimeout 60 s · requestTimeout 300 s · keepAliveTimeout 5 s (> LB idle!) · maxHeaderSize 16 KB → 431 · checks every 30 s
express     one layer array, scanned in order · error middleware = 4 params · req.url/baseUrl/originalUrl · next("route")
v5          async rejections handled · /*splat, {/:opt}, no inline regex · simple query parser · req.body undefined · req.query getter (assignment throws in strict code, silently ignored in sloppy)
            res.send(404) → 200 "404" · req.param gone · `express deprecated` lines in v4 logs · npx @expressjs/codemod upgrade
order       helmet/logging/request id BEFORE static · 404 then error handler last · built-in handler hides stack only in production
crashes     Express 4 async throw → exit 1 · timer/callback throw → exit 1 in v4 and v5 · double send → ERR_HTTP_HEADERS_SENT
security    body limit 413 · header limit 431 · CR/LF in headers → ERR_INVALID_CHAR · JWT: algorithms pinned, alg none rejected
            open redirect: parse against your origin, allow-list, redirect to what you checked (//host and /\host escape) · __proto__ in JSON + Object.assign/merge → pollution · structuredClone safe
            helmet defaults (CSP blocks inline) · nonce per response; 'self' still runs same-origin script tags · slowloris → 408 after headersTimeout
perf        sync work blocks everything (9,762 → 102 req/s) · worker_threads · event-loop delay metric · zlib off-thread · JSON is sync
stream      renderToPipeableStream: shell in ms · abort upstream on res "close" · pipeline() respects backpressure (67 MB vs 0.1 MB)
shutdown    close() waits for every socket · close idle connections as responses finish · readiness first · deadline < grace period
cache       ETag → 304 · fetch adds no-cache to conditional requests · static: Last-Modified + immutable for hashed names · single-flight
observe     AsyncLocalStorage request context · diagnostics_channel · Server-Timing · monitorEventLoopDelay
```

---

## 28. Expert exercises

23. **Wire-level client.** Extend `deep/lib/http.mjs` with a function that sends a chunked request body by hand, and show how `express.json()` handles a request whose `Content-Length` lies (too short, too long).
24. **Express 5 migration.** Copy `src/` to a scratch folder, switch it to `express5`, run `npx @expressjs/codemod upgrade`, fix every route-syntax error, remove `asyncHandler` where it is now redundant, and make `tests/app.test.js` pass. List every behaviour change you hit.
25. **Middleware linter.** Write a script that loads `createApp()` and inspects `app._router.stack` to fail when: an error handler is not last, a 3-parameter function follows the 404 handler, or `express.static` comes before `helmet`.
26. **Security regression suite.** Turn every attack in §21 into a `node:test` test against `createApp()` (body limit, header limit, header injection, JWT tampering, open redirect, prototype pollution), so a future change that reopens one fails CI.
27. **Worker pool.** Replace the lab's naive round-robin pool with one that queues work when all workers are busy, propagates errors, and supports `AbortSignal`; measure `/healthz` latency under `/cpu-worker` load again.
28. **Streamed product page.** Serve `/` with `renderToPipeableStream`, two Suspense boundaries with different delays, the state script with a CSP nonce, and a test that measures time to the shell and time to completion.
29. **Cancellation end to end.** Thread an `AbortSignal` from `res.on("close")` through every upstream call in a route (two `fetch`es and a database stub) and prove all three stop when the client disconnects.
30. **Zero-downtime deploy.** With two child servers behind a tiny round-robin proxy, simulate a rolling restart under load: the old server fails readiness, drains, and exits 0 while the load generator records zero errors.
31. **Stampede-proof cache.** Make `src/middleware/cache.js` coalesce concurrent misses and serve stale content while revalidating; test both with 50 concurrent requests and a fake clock.
32. **Observability kit.** Add an `AsyncLocalStorage` request context to `createApp`, include the request id in every log line and error response, add `Server-Timing` for the SSR route, and export event-loop delay at `/metrics`.

---

## Further reading

- Node.js HTTP server options and timeouts: https://nodejs.org/api/http.html
- Express 5 migration guide: https://expressjs.com/en/guide/migrating-5.html
- `@expressjs/codemod`: https://www.npmjs.com/package/@expressjs/codemod
- OWASP Node.js Security Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Nodejs_Security_Cheat_Sheet.html
- React streaming SSR (`renderToPipeableStream`): https://react.dev/reference/react-dom/server/renderToPipeableStream
- Node.js streams and backpressure: https://nodejs.org/en/learn/modules/backpressuring-in-streams
- `AsyncLocalStorage`: https://nodejs.org/api/async_context.html
- `diagnostics_channel`: https://nodejs.org/api/diagnostics_channel.html
- `Server-Timing` (MDN): https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Server-Timing
- HTTP caching, RFC 9111: https://www.rfc-editor.org/rfc/rfc9111

## Further reading (foundations)

- Express 4 guide: https://expressjs.com/en/guide/routing.html and https://expressjs.com/en/guide/using-middleware.html
- Express error handling: https://expressjs.com/en/guide/error-handling.html
- Express production best practices: https://expressjs.com/en/advanced/best-practice-performance.html and /best-practice-security.html
- React `renderToString` / `hydrateRoot` / `renderToPipeableStream`: https://react.dev/reference/react-dom/server
- MDN HTTP caching: https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching
- JWT introduction: https://jwt.io/introduction
- helmet: https://helmetjs.github.io/
- The Twelve-Factor App: https://12factor.net/
- Node.js Docker best practices: https://github.com/nodejs/docker-node/blob/main/docs/BestPractices.md
