// README §19: Express 4 (still common) and Express 5 (current) side by side. "express5" is an npm alias.
import express4 from "express";
import express5 from "express5";
import { spawn } from "node:child_process";
import { start } from "./lib/http.mjs";

const out = (...a) => console.log(...a);
const pkg = (name) => import(`${name}/package.json`, { with: { type: "json" } }).then((m) => m.default.version);
out(`express ${await pkg("express")} vs express ${await pkg("express5")}\n`);

out("--- §19.1 a rejected promise in an async handler (no asyncHandler wrapper) ---");
for (const name of ["express", "express5"]) {
  const child = spawn(process.execPath, ["deep/async-crash-server.mjs", name], { stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  const exited = new Promise((r) => child.on("exit", (code, signal) => r(`process exited with code ${code}${signal ? ` (${signal})` : ""}`)));   // attach at once: it may die quickly
  child.stderr.on("data", (d) => (stderr += d));
  const port = await new Promise((resolve) => child.stdout.on("data", (d) => { const m = String(d).match(/PORT (\d+)/); if (m) resolve(m[1]); }));
  const result = await fetch(`http://localhost:${port}/async-boom`).then(async (r) => `${r.status} ${await r.text()}`, (e) => `request failed: ${e.cause?.code ?? e.message}`);
  const exit = await Promise.race([exited, new Promise((r) => setTimeout(() => r("process still running"), 800))]);
  child.kill();
  out(`  ${name.padEnd(8)} → ${result}; ${exit}${stderr ? `; stderr: ${stderr.split("\n").find((l) => /Error|rejected/.test(l))?.trim()}` : ""}`);
}

out("\n--- §19.2 route path syntax (path-to-regexp 0.1 → 8) ---");
for (const [path, url] of [["/*", "/123"], ["/files/:name?", "/files"], ["/files/*splat", "/files/a/b.txt"], ["/files{/:name}", "/files"], ["/:id(\\d+)", "/123"]]) {
  const results = [];
  for (const [label, express] of [["4", express4], ["5", express5]]) {
    try { const app = express(); app.get(path, (req, res) => res.json(req.params)); const s = await start(app); const r = await fetch(`${s.base}${url}`); results.push(`v${label}: ${r.status} ${r.status === 200 ? JSON.stringify(await r.json()) : ""}`); await s.close(); }
    catch (e) { results.push(`v${label}: throws "${e.message.split(";")[0]}"`); }
  }
  out(`  ${JSON.stringify(path).padEnd(18)} GET ${url.padEnd(15)} ${results.join("   ")}`);
}

out("\n--- §19.3 query strings, bodies, status codes, removed APIs ---");
async function probe(express) {
  const app = express();
  app.use(express.json());
  app.get("/q", (req, res) => res.json(req.query));
  app.post("/body", (req, res) => res.json({ body: req.body === undefined ? "undefined" : req.body }));
  app.get("/status", (req, res) => {                                   // two steps, to see WHICH call throws
    const steps = [];
    try { res.status(1000); steps.push("res.status(1000) returned"); } catch (e) { steps.push(`res.status(1000) threw ${e.name}: ${e.message}`); return res.status(500).send(steps.join("; ")); }
    try { res.send("x"); } catch (e) { steps.push(`res.send() threw ${e.code ?? e.name}: ${e.message}`); res.statusCode = 500; res.removeHeader("Content-Length"); res.end(steps.join("; ")); }
  });
  const sloppyAssign = new Function("req", "req.query = { injected: 1 }; return JSON.stringify(req.query);"); // non-strict code, like CommonJS without "use strict"
  app.get("/assign-strict", (req, res) => { try { req.query = { injected: 1 }; res.send(JSON.stringify(req.query)); } catch (e) { res.send(`throws ${e.name}: ${e.message}`); } });
  app.get("/assign-sloppy", (req, res) => { try { res.send(`no error; req.query is now ${sloppyAssign(req)}`); } catch (e) { res.send(`throws ${e.name}: ${e.message}`); } });
  app.get("/send-number", (req, res) => { try { res.send(404); } catch (e) { res.status(500).send(`threw: ${e.message}`); } });
  app.get("/param/:id", (req, res) => { try { res.send(`req.param("id") = ${req.param("id")}`); } catch (e) { res.send(`threw: ${e.message}`); } });
  const s = await start(app);
  const q = await (await fetch(`${s.base}/q?a[b]=1&a[c]=2&tags=x&tags=y&__proto__[admin]=1`)).json();
  const noType = await (await fetch(`${s.base}/body`, { method: "POST", body: "{}" })).json();
  const status = await fetch(`${s.base}/status`).then(async (r) => `${r.status} ${await r.text()}`);
  const sendNumber = await fetch(`${s.base}/send-number`).then(async (r) => `${r.status} ${JSON.stringify(await r.text())}`);
  const param = await (await fetch(`${s.base}/param/7`)).text();
  const assignStrict = await (await fetch(`${s.base}/assign-strict?x=1`)).text();
  const assignSloppy = await (await fetch(`${s.base}/assign-sloppy?x=1`)).text();
  await s.close();
  return { q, noType, status, sendNumber, param, assignStrict, assignSloppy };
}
const [v4, v5] = [await probe(express4), await probe(express5)];
const deprecations = [];
process.on("warning", (w) => deprecations.push(w.message));
for (const [label, key, describe] of [
  ["?a[b]=1&a[c]=2&tags=x&tags=y&__proto__[admin]=1 → req.query", "q", (v) => JSON.stringify(v)],
  ["POST without Content-Type, express.json() → req.body", "noType", (v) => JSON.stringify(v.body)],
  ["res.status(1000)", "status", (v) => v],
  ["res.send(404)", "sendNumber", (v) => v],
  ["req.param(\"id\")", "param", (v) => v],
  ["?x=1, then req.query = { injected: 1 } in strict code (ESM)", "assignStrict", (v) => v],
  ["?x=1, then req.query = { injected: 1 } in sloppy code (CommonJS without \"use strict\")", "assignSloppy", (v) => v],
]) out(`  ${label}\n      v4: ${describe(v4[key])}\n      v5: ${describe(v5[key])}`);
