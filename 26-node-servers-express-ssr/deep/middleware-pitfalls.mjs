// README §20: ordering and error-handling mistakes, each reproduced against Express 4.
import express from "express";
import helmet from "helmet";
import { spawn } from "node:child_process";
import { start } from "./lib/http.mjs";

const out = (...a) => console.log(...a);
const PUBLIC = new URL("../public", import.meta.url).pathname;
// Express's fallback handler logs the stack with console.error AFTER responding (unless env is "test"),
// so capture across the request and a short grace period.
async function fetchCapturingStderr(url) {
  const printed = [];
  const realError = console.error;
  console.error = (m) => printed.push(String(m).split("\n")[0]);
  const r = await fetch(url);
  const body = await r.text();
  await new Promise((resolve) => setTimeout(resolve, 30));
  console.error = realError;
  return { r, body, printed };
}

out("--- §20.1 order decides which responses get which headers ---");
for (const [label, build] of [
  ["helmet BEFORE express.static", (app) => { app.use(helmet()); app.use(express.static(PUBLIC)); }],
  ["helmet AFTER express.static", (app) => { app.use(express.static(PUBLIC)); app.use(helmet()); }],
]) {
  const app = express();
  build(app);
  app.get("/api/x", (req, res) => res.json({}));
  const s = await start(app);
  const css = await fetch(`${s.base}/styles.css`);
  const api = await fetch(`${s.base}/api/x`);
  out(`  ${label.padEnd(30)} /styles.css X-Content-Type-Options: ${css.headers.get("x-content-type-options") ?? "(missing)"}   /api/x: ${api.headers.get("x-content-type-options") ?? "(missing)"}`);
  await s.close();
}

out("\n--- §20.2 an error handler with three parameters is not an error handler ---");
for (const [label, handler] of [
  ["(err, req, res, next) => …", (err, req, res, next) => res.status(500).json({ error: "handled" })],
  ["(err, req, res) => …", (err, req, res) => res.status(500).json({ error: "handled" })],
]) {
  const app = express();
  app.set("env", "development");
  app.get("/boom", () => { throw new Error("kaboom"); });
  app.use(handler);
  const s = await start(app);
  const { r, body, printed } = await fetchCapturingStderr(`${s.base}/boom`);
  out(`  ${label.padEnd(28)} → ${r.status} ${r.headers.get("content-type")}  ${body.slice(0, 50).replace(/\s+/g, " ")}${body.length > 50 ? "…" : ""}${printed.length ? `  (and Express wrote to stderr: ${printed[0]})` : ""}`);
  await s.close();
}

out("\n--- §20.3 Express's built-in fallback handler, development vs production ---");
for (const env of ["development", "production"]) {
  const app = express();
  app.set("env", env);
  app.get("/boom", () => { throw new Error("secret detail in the message"); });
  const s = await start(app);
  const { r, body, printed } = await fetchCapturingStderr(`${s.base}/boom`);
  out(`  env=${env.padEnd(11)} → ${r.status}, stack in the page: ${/at Layer|at .*\.mjs/.test(body)}, message in the page: ${body.includes("secret detail")}; Express also wrote to stderr: ${printed[0] ?? "(nothing)"}`);
  await s.close();
}

out("\n--- §20.4 responses: hanging, double-sent, next() after sending ---");
{
  const app = express();
  const errors = [];
  app.get("/forgot-next", (req, res, next) => { /* neither responds nor calls next() */ });
  app.get("/twice", (req, res) => { res.json({ first: true }); res.json({ second: true }); });
  app.get("/next-after-send", (req, res, next) => { res.json({ sent: true }); next(); });
  app.use((req, res) => res.status(404).json({ error: "not found" }));
  app.use((err, req, res, next) => { errors.push(`${req.path}: ${err.code ?? err.name}: ${err.message}`); if (!res.headersSent) res.status(500).end(); });
  const s = await start(app);
  const hang = await fetch(`${s.base}/forgot-next`, { signal: AbortSignal.timeout(500) }).then((r) => r.status, (e) => `client gave up: ${e.name}`);
  const twice = await fetch(`${s.base}/twice`).then(async (r) => `${r.status} ${await r.text()}`);
  const after = await fetch(`${s.base}/next-after-send`).then(async (r) => `${r.status} ${await r.text()}`);
  await new Promise((r) => setTimeout(r, 50));
  out(`  forgot next():       ${hang}`);
  out(`  res.json twice:      client got ${twice}`);
  out(`  next() after send:   client got ${after}`);
  out(`  the error handler saw: ${errors.join(" | ")}`);
  await s.close();
}

out("\n--- §20.5 a throw inside a timer callback escapes every framework ---");
for (const name of ["express", "express5"]) {
  const child = spawn(process.execPath, ["deep/async-crash-server.mjs", name], { stdio: ["ignore", "pipe", "pipe"] });
  const exited = new Promise((r) => child.on("exit", (code) => r(`process exited with code ${code}`)));
  const port = await new Promise((resolve) => child.stdout.on("data", (d) => { const m = String(d).match(/PORT (\d+)/); if (m) resolve(m[1]); }));
  const result = await fetch(`http://localhost:${port}/timer-boom`, { signal: AbortSignal.timeout(1000) }).then((r) => `${r.status}`, (e) => `request failed (${e.cause?.code ?? e.name})`);
  out(`  ${name.padEnd(8)} → ${result}; ${await Promise.race([exited, new Promise((r) => setTimeout(() => r("still running"), 800))])}`);
  child.kill();
}
