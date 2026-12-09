// AsyncLocalStorage: per-request context that survives await, timers and callbacks (debugging and logging),
// and process.report: the diagnostic report Node can write on demand or on a crash.
import { AsyncLocalStorage } from "node:async_hooks";

const requestContext = new AsyncLocalStorage();
const logLines = [];
const log = (msg) => logLines.push(`[${requestContext.getStore()?.requestId ?? "no-request"}] ${msg}`);

async function loadUser() { await new Promise((r) => setTimeout(r, Math.random() * 10)); log("loaded user"); }
async function handle(requestId) {
  return requestContext.run({ requestId }, async () => {
    log("start");
    await loadUser();
    setTimeout(() => log("timer callback still knows its request"), 1);
    await Promise.all([loadUser(), loadUser()]);
    log("done");
  });
}
await Promise.all([handle("req-A"), handle("req-B")]);
await new Promise((r) => setTimeout(r, 20));
log("outside any request");

const report = process.report.getReport();
console.log(JSON.stringify({
  asyncLocalStorage: logLines,
  "process.report sections": Object.keys(report),
  "report.header (excerpt)": { nodejsVersion: report.header.nodejsVersion, arch: report.header.arch, trigger: report.header.trigger },
  "javascriptStack.message": report.javascriptStack.message,
  "libuv handles listed": report.libuv.length,
}));
