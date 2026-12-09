// README §24: checks the topic's real entry point (../server.js): SIGTERM while a keep-alive request is in flight.
import { spawn } from "node:child_process";
import http from "node:http";

const port = 3900 + Math.floor(Math.random() * 90);
const child = spawn(process.execPath, ["server.js"], { env: { ...process.env, PORT: String(port) }, stdio: ["ignore", "pipe", "pipe"] });
const exited = new Promise((r) => child.on("exit", (code) => r(code)));
await new Promise((resolve) => child.stdout.on("data", (d) => { if (String(d).includes("listening")) resolve(); }));
const agent = new http.Agent({ keepAlive: true });
const t0 = performance.now();
const inflight = new Promise((resolve) => http.get(`http://localhost:${port}/api/expensive`, { agent }, (res) => { res.resume(); res.on("end", () => resolve(res.statusCode)); }).on("error", (e) => resolve(e.code)));
setTimeout(() => child.kill("SIGTERM"), 10);                       // /api/expensive takes 30 ms, so it is in flight
const status = await inflight;
const code = await exited;
agent.destroy();
console.log(`  server.js: in-flight keep-alive request → ${status}; process exited with code ${code} after ${Math.round(performance.now() - t0)} ms`);
