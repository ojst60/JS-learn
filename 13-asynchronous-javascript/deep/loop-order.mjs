// Run by index.js: node deep/loop-order.mjs
// 1) A full ordering puzzle across every queue. 2) setTimeout(0) vs setImmediate inside an I/O callback.
// 3) How many microtask ticks await / return await / resolving with a promise take.
import { readFile } from "node:fs";

const order = [];
const log = (s) => order.push(s);

log("1 sync start");
setTimeout(() => {
  log("8 timeout 1");
  Promise.resolve().then(() => log("9 microtask queued inside timeout 1"));
  process.nextTick(() => log("9a nextTick queued inside timeout 1"));
}, 0);
setTimeout(() => log("10 timeout 2"), 0);
setImmediate(() => log("11 immediate"));
Promise.resolve().then(() => log("5 promise microtask"));
queueMicrotask(() => log("6 queueMicrotask"));
process.nextTick(() => log("3 nextTick"));
process.nextTick(() => { log("4 nextTick 2"); Promise.resolve().then(() => log("7 microtask queued from nextTick")); });
(async () => { log("2 async function body runs synchronously"); await null; log("6a after await null"); })();
log("2a sync end");

await new Promise((r) => setTimeout(r, 30));
console.log("ordering:", JSON.stringify(order));

// setTimeout vs setImmediate: inside an I/O callback, immediate always wins (check phase comes before timers)
const ioOrder = [];
await new Promise((resolve) => readFile(import.meta.filename, () => {
  setTimeout(() => { ioOrder.push("timeout"); if (ioOrder.length === 2) resolve(); }, 0);
  setImmediate(() => { ioOrder.push("immediate"); if (ioOrder.length === 2) resolve(); });
}));
console.log("inside an I/O callback:", JSON.stringify(ioOrder));

// Tick counting: a chain of .then() callbacks acts as a clock; record the tick at which each variant resumes
async function tickOf(fn) {
  let tick = 0, done = -1, stop = false;
  const clock = () => { if (stop) return; tick++; Promise.resolve().then(clock); };
  Promise.resolve().then(clock);
  await fn().then(() => { done = tick; });
  stop = true;
  return done;
}
const native = Promise.resolve(1);
const thenable = { then(res) { res(1); } };
const results = {
  "await nativePromise": await tickOf(async () => { await native; }),
  "await 42 (non-promise)": await tickOf(async () => { await 42; }),
  "await thenable": await tickOf(async () => { await thenable; }),
  "async fn: return value": await tickOf(async () => 1),
  "async fn: return nativePromise": await tickOf(async () => native),
  "async fn: return await nativePromise": await tickOf(async () => await native),
  "new Promise(r => r(nativePromise))": await tickOf(() => new Promise((r) => r(native))),
  "Promise.resolve(nativePromise)": await tickOf(() => Promise.resolve(native)),
};
console.log("ticks before resumption:", JSON.stringify(results));
console.log("Promise.resolve(p) === p:", Promise.resolve(native) === native);
