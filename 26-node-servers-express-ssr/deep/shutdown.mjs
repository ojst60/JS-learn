// README §24: graceful shutdown, observed from outside: an in-flight request, an idle keep-alive socket,
// a new connection after SIGTERM, and the exit code. Compared with exiting immediately.
import { spawn } from "node:child_process";
import http from "node:http";

const out = (...a) => console.log(...a);
for (const mode of ["close-once", "drain", "exit"]) {
  out(`--- mode: ${mode} ---`);
  const child = spawn(process.execPath, ["deep/shutdown-server.mjs", mode], { stdio: ["ignore", "pipe", "inherit"] });
  const lines = [];
  const exited = new Promise((r) => child.on("exit", (code) => r(code)));
  const port = await new Promise((resolve) => child.stdout.on("data", (d) => { for (const l of String(d).split("\n").filter(Boolean)) { const m = l.match(/PORT (\d+)/); if (m) resolve(m[1]); else lines.push(`  server: ${l}`); } }));
  const t0 = performance.now();
  const at = () => `[${String(Math.round(performance.now() - t0)).padStart(4)} ms]`;
  const agent = new http.Agent({ keepAlive: true });
  const get = (path, via = agent) => new Promise((resolve) => http.get(`http://localhost:${port}${path}`, { agent: via }, (res) => { let b = ""; res.on("data", (c) => (b += c)); res.on("end", () => resolve(`${res.statusCode} ${b} (Connection: ${res.headers.connection})`)); }).on("error", (e) => resolve(`error ${e.code}`)));
  await get("/fast");                                                    // leaves an idle keep-alive socket open in the agent
  const idle = Object.values(agent.freeSockets).flat()[0];
  lines.push(`  client: ${at()} idle keep-alive connection open (${Object.values(agent.freeSockets).flat().length} free socket in the agent)`);
  idle.on("close", () => lines.push(`  client: ${at()} the server closed the idle keep-alive connection`));
  const busyAgent = new http.Agent({ keepAlive: true });                 // a second connection, so the idle one stays idle
  const slow = get("/slow", busyAgent).then((r) => lines.push(`  client: ${at()} in-flight /slow → ${r}`));
  await new Promise((r) => setTimeout(r, 200));
  child.kill("SIGTERM");
  lines.push(`  client: ${at()} sent SIGTERM`);
  await new Promise((r) => setTimeout(r, 100));
  const fresh = new http.Agent({ keepAlive: false });
  const late = await new Promise((resolve) => http.get(`http://localhost:${port}/fast`, { agent: fresh }, (res) => resolve(`${res.statusCode}`)).on("error", (e) => resolve(`error ${e.code}`)));
  lines.push(`  client: ${at()} new connection after SIGTERM → ${late}`);
  await slow;
  const code = await exited;
  lines.push(`  client: ${at()} process exited with code ${code}`);
  agent.destroy();
  busyAgent.destroy();
  out(lines.join("\n"));
}
