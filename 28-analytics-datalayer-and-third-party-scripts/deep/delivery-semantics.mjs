// README §19 and §22: what "delivered" means (at-least-once, duplicates, ordering), retry storms, and sampling.
// Run: node deep/delivery-semantics.mjs   (from the topic folder)
import http from "node:http";
import { createHash, randomUUID } from "node:crypto";

const out = (...a) => console.log(...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

out("--- §19 part 1: a collector that loses acknowledgements ---");
// The collector STORES every batch it receives, but for every 3rd request it then drops the connection instead of answering,
// like a load balancer timeout or a phone going into a tunnel after the upload. The client cannot tell "not received" from "received, ack lost".
async function runCollector({ dedupe }) {
  const stored = [], seen = new Set();
  let requests = 0;
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      requests++;
      for (const e of JSON.parse(body).events) { if (dedupe && seen.has(e.id)) continue; seen.add(e.id); stored.push(e); }
      if (requests % 3 === 0) return req.socket.destroy();          // stored, but the client never hears back
      res.writeHead(204).end();
    });
  });
  await new Promise((r) => server.listen(0, r));
  const url = `http://localhost:${server.address().port}/collect`;
  const agent = new http.Agent({ keepAlive: false });
  const post = (events) => new Promise((resolve) => {
    const req = http.request(url, { method: "POST", agent, headers: { "content-type": "application/json" } }, (res) => { res.resume(); res.on("end", () => resolve(res.statusCode < 300)); });
    req.on("error", () => resolve(false));
    req.end(JSON.stringify({ events }));
  });
  const events = Array.from({ length: 100 }, (_, i) => ({ id: randomUUID(), seq: i + 1, name: "productView" }));
  let attempts = 0;
  for (let i = 0; i < events.length; i += 10) {
    const batch = events.slice(i, i + 10);
    for (let attempt = 0; attempt < 5; attempt++) { attempts++; if (await post(batch)) break; await sleep(5 * 2 ** attempt); }
  }
  server.close();
  return { sent: events.length, stored: stored.length, unique: new Set(stored.map((e) => e.id)).size, attempts, inOrder: stored.every((e, i) => i === 0 || e.seq > stored[i - 1].seq) };
}
for (const dedupe of [false, true]) {
  const r = await runCollector({ dedupe });
  out(`  ${dedupe ? "dedupe by event id on the server" : "no deduplication                "}: 100 events, ${r.attempts} requests (10 batches + retries) → stored ${r.stored}, unique ${r.unique}`);
}
out("→ retrying makes delivery AT-LEAST-ONCE: without an idempotency key every lost acknowledgement doubles a batch (inflated page views,");
out("  double-counted revenue). A client-generated event id plus server-side dedupe makes the EFFECT exactly-once.");

out("\n--- §19 part 2: ordering ---");
{
  const arrivals = [1, 2, 3, 7, 8, 4, 5, 6, 9, 10];                  // a retried batch (4–6) arrived after a later one (7–8)
  const restored = [...arrivals].sort((a, b) => a - b);
  out(`  an illustration, not a measurement: suppose arrivals ${arrivals.join(",")} → sorted by per-session seq: ${restored.join(",")}`);
  out("  timestamps from devices are not enough (clocks skew, two events in one millisecond); a per-session counter is.");
}

out("\n--- §19 part 3: retry storms: 1,000 clients after a 2-second outage ---");
{
  const buckets = (delays) => { const counts = new Map(); for (const d of delays) { const b = Math.floor(d / 100); counts.set(b, (counts.get(b) ?? 0) + 1); } return Math.max(...counts.values()); };
  let seed = 42;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);    // deterministic, so the output is reproducible
  const clients = 1000;
  const noJitter = Array.from({ length: clients }, () => 2000 + 1000);                  // everyone waits exactly 1 s after the outage
  const fullJitter = Array.from({ length: clients }, () => 2000 + rand() * 1000);       // "full jitter": random in [0, 1 s)
  out(`  peak requests in any 100 ms window: fixed backoff ${buckets(noJitter)}, full jitter ${buckets(fullJitter)}`);
  out("→ identical backoff schedules synchronise every client into waves that knock the recovering collector over again; add jitter.");
}

out("\n--- §22 sampling: per session, not per event ---");
{
  let seed = 7;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const sessions = Array.from({ length: 200_000 }, (_, i) => {
    const viewed = rand() < 0.6, added = viewed && rand() < 0.15, bought = added && rand() < 0.4;
    return { id: `s${i}`, events: [viewed && "productView", added && "addToCart", bought && "purchase"].filter(Boolean) };
  });
  const funnel = (list) => { const cart = list.filter((s) => s.events.includes("addToCart")).length; const bought = list.filter((s) => s.events.includes("addToCart") && s.events.includes("purchase")).length; return cart ? bought / cart : 0; };
  const truth = funnel(sessions);
  const inSample = (id) => parseInt(createHash("sha256").update(id).digest("hex").slice(0, 8), 16) / 0xffffffff < 0.1;
  const bySession = sessions.filter((s) => inSample(s.id));
  const byEvent = sessions.map((s) => ({ ...s, events: s.events.filter(() => rand() < 0.1) }));
  const n = bySession.filter((s) => s.events.includes("addToCart")).length;
  const p = funnel(bySession), z = 1.96;
  const centre = (p + z * z / (2 * n)) / (1 + z * z / n), half = (z / (1 + z * z / n)) * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  out(`  true session funnel (of sessions with addToCart, how many also purchased) (all ${sessions.length.toLocaleString("en-GB")} sessions): ${(truth * 100).toFixed(2)}%`);
  out(`  10% of SESSIONS (hash of session id): ${(p * 100).toFixed(2)}%, 95% Wilson interval ${((centre - half) * 100).toFixed(2)}–${((centre + half) * 100).toFixed(2)}% from ${n.toLocaleString("en-GB")} cart sessions`);
  out(`  10% of EVENTS (independently per event): ${(funnel(byEvent) * 100).toFixed(2)}%  ← a funnel needs both events of one session; per-event sampling keeps both of a session's events only 10% × 10% of the time`);
  const ratio = (l) => l.filter((s) => s.events.includes("purchase")).length / l.filter((s) => s.events.includes("addToCart")).length;
  out(`  (the plain RATIO purchases ÷ addToCarts survives per-event sampling: ${(ratio(byEvent) * 100).toFixed(2)}%; only questions about one session's journey break)`);
  out("→ sample whole sessions or users, deterministically (a hash, so every app and page agrees), and report intervals, not point values.");
}
