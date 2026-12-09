// README §23: streaming responses: time to first byte with renderToString vs renderToPipeableStream,
// cancelling upstream work when the client goes away, and backpressure.
import express from "express";
import http from "node:http";
import { createRequire } from "node:module";
import { Readable, pipeline } from "node:stream";
import { start } from "./lib/http.mjs";

const require = createRequire(import.meta.url);
const React = require("react");
const { renderToString, renderToPipeableStream } = require("react-dom/server");
const h = React.createElement;
const out = (...a) => console.log(...a);
const sleep = (ms, signal) => new Promise((resolve, reject) => { const t = setTimeout(resolve, ms); signal?.addEventListener("abort", () => { clearTimeout(t); reject(signal.reason); }, { once: true }); });

// Measures when the first byte and the last byte of a response arrive.
const timing = (url) => new Promise((resolve) => {
  const t0 = performance.now();
  let first = null, heading = null, reviews = null, body = "";
  http.get(url, (res) => {
    res.on("data", (c) => { const now = performance.now() - t0; first ??= now; body += c; if (heading === null && body.includes("<h1>")) heading = now; if (reviews === null && body.includes("Fits well")) reviews = now; });
    res.on("end", () => resolve({ ttfb: first, heading, reviews, total: performance.now() - t0, body }));
  });
});

out("--- §23.1 time to first byte: renderToString vs renderToPipeableStream ---");
{
  const loadReviews = () => sleep(300).then(() => ["Fits well", "Great colour"]);     // a slow upstream call
  const Page = ({ reviews }) => h("main", null, h("h1", null, "Field guide"), h("p", null, "$80"), reviews);
  const app = express();
  app.get("/string", async (req, res) => {
    const reviews = await loadReviews();                                              // must wait for ALL data first
    res.send(`<!doctype html>${renderToString(h(Page, { reviews: h("ul", null, reviews.map((r) => h("li", { key: r }, r))) }))}`);
  });
  app.get("/stream", (req, res) => {
    const cache = { promise: null, value: null };
    function Reviews() {                                                              // suspends until the data arrives
      if (cache.value) return h("ul", null, cache.value.map((r) => h("li", { key: r }, r)));
      cache.promise ??= loadReviews().then((v) => { cache.value = v; });
      throw cache.promise;
    }
    const { pipe } = renderToPipeableStream(h(Page, { reviews: h(React.Suspense, { fallback: h("p", null, "Loading reviews…") }, h(Reviews)) }), {
      onShellReady() { res.status(200).type("html"); res.write("<!doctype html>"); pipe(res); },
      onShellError() { res.status(500).end(); },
    });
  });
  const s = await start(app);
  for (const path of ["/string", "/stream"]) {
    const r = await timing(`${s.base}${path}`);
    out(`  ${path.padEnd(8)} first byte ${r.ttfb.toFixed(0).padStart(4)} ms · heading visible ${r.heading.toFixed(0).padStart(4)} ms · reviews ${r.reviews.toFixed(0).padStart(4)} ms · complete ${r.total.toFixed(0).padStart(4)} ms`);
  }
  out("  the streamed page sends the shell (heading, price, fallback) immediately; the reviews arrive in the same response when ready");
  await s.close();
}

out("\n--- §23.2 the client leaves: cancel the upstream work ---");
{
  const upstreamLog = [];
  const upstream = await start((req, res) => {
    const t0 = performance.now();
    req.on("close", () => { if (!res.writableEnded) upstreamLog.push(`${req.url}: client of upstream went away after ${Math.round(performance.now() - t0)} ms`); });
    setTimeout(() => { if (!res.destroyed) { upstreamLog.push(`${req.url}: upstream finished the full 1000 ms of work`); res.end("report"); } }, 1000);
  });
  const app = express();
  app.get("/naive", async (req, res) => { const r = await fetch(`${upstream.base}/naive`); res.send(await r.text()); });
  app.get("/cancellable", async (req, res, next) => {
    const controller = new AbortController();
    res.on("close", () => { if (!res.writableFinished) controller.abort(new Error("client disconnected")); });
    try { const r = await fetch(`${upstream.base}/cancellable`, { signal: controller.signal }); res.send(await r.text()); }
    catch (e) { if (!controller.signal.aborted) next(e); }
  });
  const s = await start(app);
  for (const path of ["/naive", "/cancellable"]) await fetch(`${s.base}${path}`, { signal: AbortSignal.timeout(100) }).catch(() => {});
  await sleep(1200);
  upstreamLog.forEach((l) => out(`  ${l}`));
  out("  browsers abort on navigation and typeahead keystrokes; without the AbortController the upstream keeps working for nobody");
  await s.close(); await upstream.close();
}

out("\n--- §23.3 backpressure: a slow client and 64 MB of data ---");
{
  const chunk = (i) => Buffer.alloc(64 * 1024, i % 256);                              // fresh memory per chunk, like real data
  const TOTAL = 1024;                                                                   // 1024 × 64 KB = 64 MB
  const stats = {};
  const app = express();
  app.get("/ignore-backpressure", (req, res) => {
    let peak = 0;
    for (let i = 0; i < TOTAL; i++) { res.write(chunk(i)); peak = Math.max(peak, res.writableLength); }   // write() returned false; we kept going
    stats.ignore = peak;
    res.end();
  });
  app.get("/pipeline", (req, res) => {
    let peak = 0;
    async function* chunks() { for (let i = 0; i < TOTAL; i++) { peak = Math.max(peak, res.writableLength); yield chunk(i); } }
    pipeline(Readable.from(chunks()), res, () => { stats.pipeline = peak; });
  });
  const s = await start(app);
  const slowClient = (path) => new Promise((resolve) => {
    http.get(`${s.base}${path}`, (res) => {
      res.pause();                                                                       // a client on a slow connection
      setTimeout(() => { res.destroy(); resolve(); }, 300);
    });
  });
  for (const path of ["/ignore-backpressure", "/pipeline"]) {
    const rssBefore = process.memoryUsage().rss;
    await slowClient(path);
    await sleep(100);
    out(`  ${path.padEnd(22)} peak data buffered inside the server: ${((stats[path === "/pipeline" ? "pipeline" : "ignore"] ?? 0) / 1e6).toFixed(1).padStart(5)} MB   RSS grew ${((process.memoryUsage().rss - rssBefore) / 1e6).toFixed(0).padStart(4)} MB`);
  }
  out("  res.write() returns false when its buffer is full; ignoring it queues everything in memory. pipeline() waits for 'drain' and stops when the client disconnects.");
  await s.close();
}
