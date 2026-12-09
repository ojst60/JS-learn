// Run by index.js: node deep/blocking.mjs
// Measures event-loop delay while CPU work runs on the main thread vs in a worker thread.
import { monitorEventLoopDelay } from "node:perf_hooks";
import { Worker } from "node:worker_threads";

const work = (n) => { let x = 0; for (let i = 0; i < n; i++) x += Math.sqrt(i); return x; };
const N = 150_000_000;

async function measure(label, runWork) {
  const h = monitorEventLoopDelay({ resolution: 10 });
  h.enable();
  let ticks = 0;
  const interval = setInterval(() => ticks++, 10);       // a "server" that wants to run every 10 ms
  const t0 = performance.now();
  await runWork();
  const elapsed = performance.now() - t0;
  await new Promise((r) => setTimeout(r, 20));
  clearInterval(interval);
  h.disable();
  return { label, "work ms": Math.round(elapsed), "interval ticks (want ~1 per 10 ms)": ticks, "max loop delay ms": Math.round(h.max / 1e6) };
}

const mainThread = await measure("on the main thread", async () => { await new Promise((r) => setTimeout(r, 5)); work(N); });
const worker = await measure("in a worker thread", () => new Promise((resolve, reject) => {
  // The loop is inside a function: top-level script variables are slower to access than function locals
  const w = new Worker(`const { parentPort, workerData } = require("node:worker_threads"); function work(n) { let x = 0; for (let i = 0; i < n; i++) x += Math.sqrt(i); return x; } parentPort.postMessage(work(workerData));`, { eval: true, workerData: N });
  w.once("message", resolve);
  w.once("error", reject);
}));
console.log(JSON.stringify([mainThread, worker]));
