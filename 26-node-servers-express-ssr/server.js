// =====================================================================
// Production-style entry point: config from the environment, graceful shutdown, structured logs.
// Run:  node server.js        (after node build.js)      or   PORT=3000 NODE_ENV=production node server.js
// =====================================================================
import { createRequire } from "node:module";
import { createApp } from "./src/app.js";
import { consoleLogger } from "./src/middleware/logger.js";

// §12 Configuration comes from the environment (12-factor). Fail fast on anything required.
const PORT = Number(process.env.PORT) || 3000;
const SECRET = process.env.JWT_SECRET ?? (process.env.NODE_ENV === "production" ? null : "dev-secret-change-me");
if (!SECRET) {
  console.error("JWT_SECRET is required in production");
  process.exit(1);
}

// The SSR component is a CommonJS bundle (esbuild output); load it if it exists
let App;
try {
  App = createRequire(import.meta.url)("./dist/App.cjs").App;
} catch {
  consoleLogger.error({ message: "dist/App.cjs missing; run `node build.js`. The / route will return 503." });
}

const app = createApp({ log: consoleLogger, secret: SECRET, App });
const server = app.listen(PORT, () => consoleLogger.info({ message: `listening on http://localhost:${PORT}`, pid: process.pid }));

// Keep-alive connections: tune so idle sockets don't pile up behind a load balancer
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

// §13 Graceful shutdown: stop accepting connections, let in-flight requests finish, then exit.
// server.close() waits for EVERY open connection. A request that is in flight when SIGTERM arrives finishes on a
// keep-alive connection, which then sits idle for keepAliveTimeout (65 s here) and holds close() open until the
// forced exit. So once shutting down, close each connection as soon as its response has finished (README §24).
let shuttingDown = false;
server.on("request", (req, res) => {
  res.on("finish", () => { if (shuttingDown) setImmediate(() => server.closeIdleConnections()); });
});

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  consoleLogger.info({ message: `received ${signal}, shutting down` });
  server.close(err => {
    if (err) { consoleLogger.error({ message: err.message }); process.exit(1); }
    process.exit(0);
  });
  server.closeIdleConnections?.();
  setTimeout(() => { consoleLogger.error({ message: "forced exit after 10s" }); process.exit(1); }, 10_000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("unhandledRejection", reason => { consoleLogger.error({ message: "unhandledRejection", reason: String(reason) }); shutdown("unhandledRejection"); });
process.on("uncaughtException", err => { consoleLogger.error({ message: "uncaughtException", stack: err.stack }); process.exit(1); });
