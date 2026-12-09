// README §25: HTTP caching mechanics in Express 4, and the cache stampede.
import express from "express";
import { LRUCache } from "lru-cache";
import http from "node:http";
import { start } from "./lib/http.mjs";

const out = (...a) => console.log(...a);
const PUBLIC = new URL("../public", import.meta.url).pathname;

out("--- §25.1 ETags and conditional requests ---");
{
  // A plain http.get sends exactly the headers we give it (unlike fetch, see below).
  const revalidate = (url, etag) => new Promise((resolve) => http.get(url, { headers: { "If-None-Match": etag } }, (res) => { let n = 0; res.on("data", (c) => (n += c.length)); res.on("end", () => resolve(`${res.statusCode} with ${n} body bytes`)); }));
  for (const setting of [true, "strong", false]) {
    const app = express();
    app.set("etag", setting);
    app.get("/data", (req, res) => res.json({ price: 80 }));
    const s = await start(app);
    const first = await fetch(`${s.base}/data`);
    const etag = first.headers.get("etag");
    out(`  app.set("etag", ${JSON.stringify(setting).padEnd(8)}) → ETag ${String(etag).padEnd(36)} revalidation: ${etag ? await revalidate(`${s.base}/data`, etag) : "impossible without an ETag"}`);
    await s.close();
  }
  out("  W/ = weak: 'semantically equal'; Express's default hashes the body, so it behaves strongly but is labelled weak");

  const app = express();
  let seen;
  app.get("/data", (req, res) => { seen = { "cache-control": req.get("cache-control"), pragma: req.get("pragma") }; res.json({ price: 80 }); });
  const s = await start(app);
  const etag = (await fetch(`${s.base}/data`)).headers.get("etag");
  const viaFetch = await fetch(`${s.base}/data`, { headers: { "If-None-Match": etag } });
  out(`  the same revalidation with fetch(): ${viaFetch.status}, because fetch added ${JSON.stringify(seen)} (the Fetch standard does this for conditional requests), and Express's freshness check honours no-cache`);
  await s.close();
}

out("\n--- §25.2 static files: Last-Modified, ETag, Cache-Control ---");
{
  const app = express();
  app.use(express.static(PUBLIC, { maxAge: "1y", immutable: true }));
  const s = await start(app);
  const r = await fetch(`${s.base}/styles.css`);
  out(`  /styles.css → Cache-Control: ${r.headers.get("cache-control")} · Last-Modified: ${r.headers.get("last-modified")} · ETag: ${r.headers.get("etag")}`);
  const conditional = await new Promise((resolve) => http.get(`${s.base}/styles.css`, { headers: { "If-Modified-Since": r.headers.get("last-modified") } }, (res) => { res.resume(); resolve(res.statusCode); }));
  out(`  If-Modified-Since with that date (sent with http.get) → ${conditional}`);
  out("  immutable + max-age=1y is only safe for files whose NAME changes when the content does (content hashes, topic 27)");
  await s.close();
}

out("\n--- §25.3 the cache stampede ---");
{
  let computations = 0;
  const expensive = async () => { computations++; await new Promise((r) => setTimeout(r, 100)); return { report: "ready" }; };

  // naive: check the cache, compute on a miss, fill the cache
  const naive = new LRUCache({ max: 100, ttl: 60_000 });
  const naiveGet = async (key) => naive.get(key) ?? (naive.set(key, await expensive()), naive.get(key));

  // coalesced: concurrent misses share ONE in-flight promise ("single flight")
  const coalesced = new LRUCache({ max: 100, ttl: 60_000 });
  const inflight = new Map();
  const coalescedGet = (key) => {
    const hit = coalesced.get(key);
    if (hit) return Promise.resolve(hit);
    if (!inflight.has(key)) inflight.set(key, expensive().then((v) => { coalesced.set(key, v); return v; }).finally(() => inflight.delete(key)));
    return inflight.get(key);
  };

  // lru-cache's own fetchMethod does the same coalescing
  const builtIn = new LRUCache({ max: 100, ttl: 60_000, fetchMethod: () => expensive() });

  for (const [label, get] of [["naive get/compute/set", naiveGet], ["single-flight (Map of promises)", coalescedGet], ["lru-cache fetchMethod + cache.fetch()", (k) => builtIn.fetch(k)]]) {
    computations = 0;
    const t0 = performance.now();
    await Promise.all(Array.from({ length: 50 }, () => get("/api/report")));
    out(`  50 concurrent requests for a cold key, ${label.padEnd(38)} → ${String(computations).padStart(2)} computations, ${Math.round(performance.now() - t0)} ms`);
  }
  out("  a cold cache after a deploy or an expiry under load turns into N identical upstream calls; coalesce them");
}
