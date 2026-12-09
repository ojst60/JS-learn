// Child process for deep/shutdown.mjs. argv[2]:
//   "close-once"  server.close() + closeIdleConnections() once (what ../server.js did before the §24 fix)
//   "drain"       the same, plus: while shutting down, every finished response closes its connection (what ../server.js does now)
//   "exit"        process.exit(0) at once
import express from "express";
const mode = process.argv[2];
const t0 = performance.now();
const log = (m) => console.log(`[${String(Math.round(performance.now() - t0)).padStart(4)} ms] ${m}`);
let shuttingDown = false;
const app = express();
app.use((req, res, next) => {
  if (mode === "drain") res.on("finish", () => { if (shuttingDown) setImmediate(() => server.closeIdleConnections()); });
  next();
});
app.get("/fast", (req, res) => res.send("fast"));
app.get("/slow", (req, res) => { log("slow request started"); setTimeout(() => { res.send("slow done"); log("slow request answered"); }, 800); });
const server = app.listen(0, () => console.log(`PORT ${server.address().port}`));
process.on("SIGTERM", () => {
  log("SIGTERM received");
  shuttingDown = true;
  if (mode === "exit") { log("process.exit(0) immediately"); process.exit(0); }
  server.close(() => { log("server.close callback: every connection finished, exiting 0"); process.exit(0); });
  server.closeIdleConnections();
  setTimeout(() => { log("deadline reached (5 s), forcing exit 1"); process.exit(1); }, 5000).unref();
});
