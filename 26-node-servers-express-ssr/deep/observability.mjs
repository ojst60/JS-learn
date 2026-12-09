// README §26: request context without passing req around, built-in instrumentation hooks, and Server-Timing.
import express from "express";
import { AsyncLocalStorage } from "node:async_hooks";
import diagnostics_channel from "node:diagnostics_channel";
import { randomUUID } from "node:crypto";
import { start } from "./lib/http.mjs";

const out = (...a) => console.log(...a);

out("--- §26.1 AsyncLocalStorage: the request id everywhere, without threading req through every call ---");
{
  const context = new AsyncLocalStorage();
  const lines = [];
  const log = (message) => lines.push(JSON.stringify({ requestId: context.getStore()?.requestId ?? null, message }));   // any module can log with context
  const priceService = async (sku) => { await new Promise((r) => setTimeout(r, Math.random() * 20)); log(`priced ${sku}`); return 80; };
  const app = express();
  app.use((req, res, next) => context.run({ requestId: req.get("x-request-id") ?? randomUUID().slice(0, 8) }, next));
  app.get("/price/:sku", async (req, res) => { log("handler start"); const price = await priceService(req.params.sku); res.json({ price }); });
  const s = await start(app);
  await Promise.all(["A", "B", "C"].map((id) => fetch(`${s.base}/price/sku-${id}`, { headers: { "x-request-id": `req-${id}` } })));
  lines.forEach((l) => out(`  ${l}`));
  out("  three concurrent requests interleave, yet every line carries its own request id: the context follows async continuations");
  await s.close();
}

out("\n--- §26.2 diagnostics_channel: what Node itself publishes ---");
{
  const seen = [];
  const names = ["http.server.request.start", "http.server.response.created", "http.server.response.finish", "http.client.request.start", "http.client.response.finish", "undici:request:create", "undici:request:headers"];
  const handlers = names.map((name) => { const fn = (msg) => seen.push(`${name}${msg?.request?.path ? ` ${msg.request.path}` : msg?.request?.url ? ` ${msg.request.url}` : ""}`); diagnostics_channel.subscribe(name, fn); return [name, fn]; });
  const app = express();
  app.get("/hello", (req, res) => res.send("hi"));
  const s = await start(app);
  await fetch(`${s.base}/hello`);
  await new Promise((r) => setTimeout(r, 20));
  handlers.forEach(([name, fn]) => diagnostics_channel.unsubscribe(name, fn));
  out(`  one fetch() to one Express route published: ${[...new Set(seen.map((x) => x.split(" ")[0]))].join(", ")}`);
  out("  instrumentation can subscribe to these channels instead of patching modules (OpenTelemetry's fetch/undici instrumentation does)");
  await s.close();
}

out("\n--- §26.3 Server-Timing: server-side timings visible in the browser's network panel ---");
{
  const app = express();
  app.get("/product", async (req, res) => {
    const marks = [];
    const timed = async (name, fn) => { const t0 = performance.now(); const v = await fn(); marks.push(`${name};dur=${(performance.now() - t0).toFixed(1)}`); return v; };
    const product = await timed("db", () => new Promise((r) => setTimeout(() => r({ name: "Field guide" }), 25)));
    const price = await timed("pricing", () => new Promise((r) => setTimeout(() => r(80), 10)));
    res.set("Server-Timing", marks.join(", ")).json({ ...product, price });
  });
  const s = await start(app);
  const r = await fetch(`${s.base}/product`);
  out(`  Server-Timing: ${r.headers.get("server-timing")}`);
  out("  DevTools shows these under the request's Timing tab; keep names coarse and never expose internals to the public internet without care");
  await s.close();
}
