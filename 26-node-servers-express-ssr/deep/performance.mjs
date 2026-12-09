// README §22: performance, measured on this machine with a small closed-loop load generator (deep/lib/http.mjs).
// Absolute numbers depend on the machine; compare rows with each other.
import express from "express";
import compression from "compression";
import http from "node:http";
import { Worker } from "node:worker_threads";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { start, load, fmt } from "./lib/http.mjs";

const out = (...a) => console.log(...a);
const burn = (ms) => { const end = performance.now() + ms; let x = 0; while (performance.now() < end) x++; return x; };

out("--- §22.1 keep-alive on the client side ---");
{
  const app = express();
  app.get("/healthz", (req, res) => res.json({ ok: true }));
  const s = await start(app);
  out(`  Node ${process.versions.node}: http.globalAgent.keepAlive = ${http.globalAgent.keepAlive}; new http.Agent().keepAlive = ${new http.Agent().keepAlive}`);
  out(`  20 clients, keep-alive agent:    ${fmt(await load(`${s.base}/healthz`, { keepAlive: true }))}`);
  out(`  20 clients, new connection each: ${fmt(await load(`${s.base}/healthz`, { keepAlive: false }))}`);
  await s.close();
}

out("\n--- §22.2 one slow synchronous handler slows every request on the process ---");
{
  const pool = Array.from({ length: 4 }, () => new Worker(`const { parentPort } = require("node:worker_threads"); parentPort.on("message", (ms) => { const end = performance.now() + ms; while (performance.now() < end); parentPort.postMessage(ms); });`, { eval: true }));
  let next = 0;
  const offload = (ms) => new Promise((resolve) => { const w = pool[next++ % pool.length]; w.once("message", resolve); w.postMessage(ms); });
  const app = express();
  app.get("/healthz", (req, res) => res.json({ ok: true }));
  app.get("/cpu", (req, res) => { burn(30); res.json({ done: true }); });                         // 30 ms of synchronous work
  app.get("/cpu-worker", async (req, res) => { await offload(30); res.json({ done: true }); });  // the same work on a worker thread
  const s = await start(app);
  const lag = monitorEventLoopDelay({ resolution: 10 });
  const scenario = async (label, background) => {
    lag.reset(); lag.enable();
    const [health] = await Promise.all([load(`${s.base}/healthz`, { concurrency: 10, ms: 2000 }), background ? load(`${s.base}${background}`, { concurrency: 4, ms: 2000 }) : null]);
    lag.disable();
    out(`  ${label.padEnd(44)} /healthz: ${fmt(health)}   event-loop delay p99 ${(lag.percentile(99) / 1e6).toFixed(1)} ms`);
  };
  await scenario("/healthz alone", null);
  await scenario("while 4 clients hit /cpu (sync 30 ms)", "/cpu");
  await scenario("while 4 clients hit /cpu-worker (worker 30 ms)", "/cpu-worker");
  await s.close();
  await Promise.all(pool.map((w) => w.terminate()));
}

out("\n--- §22.3 compression: bytes versus CPU ---");
{
  const rows = Array.from({ length: 8000 }, (_, i) => ({ id: i, sku: `SKU-${100000 + i}`, name: `Product number ${i}`, price: { minor: 1999 + i, currency: "USD" }, inStock: i % 3 !== 0 }));
  const payload = JSON.stringify(rows);
  for (const [label, useCompression] of [["no compression", false], ["compression() (gzip)", true]]) {
    const app = express();
    if (useCompression) app.use(compression());
    app.get("/products", (req, res) => res.type("json").send(payload));
    const s = await start(app);
    const wire = await new Promise((resolve) => http.get(`${s.base}/products`, { headers: { "accept-encoding": "gzip" } }, (res) => { let n = 0; res.on("data", (c) => (n += c.length)); res.on("end", () => resolve({ bytes: n, encoding: res.headers["content-encoding"] ?? "identity" })); }));
    const eld = monitorEventLoopDelay({ resolution: 10 });
    const cpu0 = process.cpuUsage();
    const t0 = performance.now();
    eld.enable();
    const r = await load(`${s.base}/products`, { concurrency: 8, ms: 1500, headers: { "accept-encoding": "gzip" } });   // the client must ask for gzip
    eld.disable();
    const cpu = process.cpuUsage(cpu0);
    const cpuPct = ((cpu.user + cpu.system) / 1000 / (performance.now() - t0)) * 100;    // > 100% = more than one core busy
    out(`  ${label.padEnd(22)} ${String(wire.bytes).padStart(8)} bytes on the wire (${wire.encoding})   ${fmt(r)}   event-loop delay p99 ${(eld.percentile(99) / 1e6).toFixed(1)} ms   process CPU ${cpuPct.toFixed(0)}% of one core`);
    await s.close();
  }
  out(`  (payload ${(payload.length / 1024).toFixed(0)} KB. compression() pipes through zlib streams, which do the work on libuv's thread pool: compare the CPU column`);
  out("   (more than one core busy) with the event-loop delay column. On a real network the smaller response is the bigger win; for static assets, compress once at build time.)");
}

out("\n--- §22.4 JSON.stringify is synchronous ---");
{
  const big = Array.from({ length: 200_000 }, (_, i) => ({ id: i, name: `item ${i}`, tags: ["a", "b"], price: i * 1.5 }));
  const t0 = performance.now();
  const text = JSON.stringify(big);
  const t1 = performance.now();
  JSON.parse(text);
  out(`  ${(text.length / 1e6).toFixed(1)} MB: JSON.stringify ${(t1 - t0).toFixed(0)} ms, JSON.parse ${(performance.now() - t1).toFixed(0)} ms, during which this process answers nothing else`);
}
