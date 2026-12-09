// Helpers for the expert labs: start an app on an ephemeral port, speak raw HTTP, and generate load.
import net from "node:net";
import http from "node:http";

export async function start(appOrHandler) {
  const server = typeof appOrHandler.listen === "function" ? appOrHandler.listen(0) : http.createServer(appOrHandler).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://localhost:${server.address().port}`;
  return { server, base, port: server.address().port, close: () => new Promise((resolve) => { server.closeAllConnections?.(); server.close(resolve); }) };
}

// Send bytes exactly as written and return everything the server sends back until it closes or goes quiet.
export function raw(port, request, { quietMs = 150 } = {}) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, "localhost", () => socket.write(request));
    let data = "";
    let timer;
    const done = () => { clearTimeout(timer); socket.destroy(); resolve(data); };
    socket.on("data", (chunk) => { data += chunk; clearTimeout(timer); timer = setTimeout(done, quietMs); });
    socket.on("end", done);
    socket.on("error", (e) => (data ? resolve(data) : reject(e)));
    timer = setTimeout(done, 2000);
  });
}

// A tiny closed-loop load generator: `concurrency` virtual users each send requests back to back for `ms`.
export async function load(url, { concurrency = 20, ms = 1500, keepAlive = true, method = "GET", headers = {} } = {}) {
  const agent = new http.Agent({ keepAlive, maxSockets: concurrency });
  const latencies = [];
  let errors = 0;
  const deadline = performance.now() + ms;
  const one = () => new Promise((resolve) => {
    const t0 = performance.now();
    const req = http.request(url, { agent, method, headers }, (res) => { res.resume(); res.on("end", () => { latencies.push(performance.now() - t0); resolve(); }); });
    req.on("error", () => { errors++; resolve(); });
    req.end();
  });
  await Promise.all(Array.from({ length: concurrency }, async () => { while (performance.now() < deadline) await one(); }));
  agent.destroy();
  latencies.sort((a, b) => a - b);
  const pct = (p) => latencies[Math.min(latencies.length - 1, Math.floor((p / 100) * latencies.length))] ?? NaN;
  return { requests: latencies.length, rps: Math.round(latencies.length / (ms / 1000)), p50: pct(50), p99: pct(99), max: latencies.at(-1), errors };
}

export const fmt = (r) => `${String(r.rps).padStart(6)} req/s   p50 ${r.p50.toFixed(1).padStart(6)} ms   p99 ${r.p99.toFixed(1).padStart(7)} ms   max ${r.max.toFixed(0).padStart(5)} ms${r.errors ? `   errors ${r.errors}` : ""}`;
