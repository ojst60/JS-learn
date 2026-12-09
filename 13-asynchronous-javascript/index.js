"use strict";
// =====================================================================
// 13. ASYNCHRONOUS JAVASCRIPT — runnable examples
// Run:  node 13-asynchronous-javascript/index.js
// Everything here is self-contained: the fetch demo uses a local server
// started in this file, so no internet is needed.
// =====================================================================

const http = require("node:http");
const { promisify } = require("node:util");
const { EventEmitter, once } = require("node:events");

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const t0 = Date.now();
const elapsed = () => `${String(Date.now() - t0).padStart(4)}ms`;
const log = (...args) => console.log(elapsed(), ...args);


// ---------------------------------------------------------------------
// §2 Event loop ordering
// ---------------------------------------------------------------------
console.log("=== §2 event loop ===");

console.log("sync 1");
setTimeout(() => console.log("timeout 0"), 0);
setImmediate(() => console.log("setImmediate"));
Promise.resolve().then(() => console.log("microtask (promise)"));
queueMicrotask(() => console.log("microtask (queueMicrotask)"));
process.nextTick(() => console.log("nextTick (before promise microtasks in Node)"));
console.log("sync 2");
// Expected: sync 1, sync 2, nextTick, microtask (promise), microtask (queueMicrotask), timeout 0, setImmediate
// (timeout 0 vs setImmediate order at top level can vary; inside I/O callbacks setImmediate is first)


// Everything below is wrapped in an async main so we can await in CommonJS.
async function main() {
  await sleep(10);   // let the §2 output settle first

  // -------------------------------------------------------------------
  // §3 Timers
  // -------------------------------------------------------------------
  console.log("=== §3 timers ===");

  const id = setTimeout(() => console.log("this never prints"), 50);
  clearTimeout(id);
  setTimeout((name, n) => log("timer with args:", name, n), 20, "Ada", 42);
  await sleep(40);

  let ticks = 0;
  const interval = setInterval(() => {
    ticks++;
    if (ticks === 3) {
      clearInterval(interval);
      log("interval stopped after", ticks, "ticks");
    }
  }, 10);
  await sleep(60);


  // -------------------------------------------------------------------
  // §4 Callbacks
  // -------------------------------------------------------------------
  console.log("=== §4 callbacks ===");

  function fetchUserCb(id, callback) {
    setTimeout(() => {
      if (id <= 0) callback(new Error("invalid id"));
      else callback(null, { id, name: `User${id}` });
    }, 10);
  }
  await new Promise(resolve => {
    fetchUserCb(1, (err, user) => {
      if (err) { console.log("error:", err.message); return resolve(); }
      console.log("callback got:", user.name);
      fetchUserCb(-1, (err2) => {
        console.log("callback error-first:", err2.message);
        resolve();
      });
    });
  });


  // -------------------------------------------------------------------
  // §5 Promises
  // -------------------------------------------------------------------
  console.log("=== §5 promises ===");

  const p = new Promise((resolve, reject) => {
    console.log("  executor runs synchronously");
    resolve("first");
    resolve("ignored");                      // only the first settle counts
    reject(new Error("also ignored"));
  });
  console.log("  after creating promise");
  console.log("  then value:", await p);     // first

  // Chaining: return value → next; return promise → flattened; throw → reject
  const chained = await Promise.resolve(2)
    .then(x => x * 2)                         // 4
    .then(x => sleep(5).then(() => x + 3))    // 7 (promise flattened)
    .then(x => x ** 2)                        // 49
    .then(String);                            // "49"
  console.log("chained:", chained, typeof chained);

  // Error propagation skips thens until catch
  await Promise.resolve(1)
    .then(() => { throw new Error("boom"); })
    .then(() => console.log("skipped 1"))
    .then(() => console.log("skipped 2"))
    .catch(err => { console.log("caught:", err.message); return "recovered"; })
    .then(v => console.log("after catch:", v))
    .finally(() => console.log("finally (no args)"));

  // Executor throwing → rejection
  await new Promise(() => { throw new Error("sync throw in executor"); })
    .catch(err => console.log("executor threw:", err.message));

  // Forgetting return
  const forgot = await Promise.resolve({ id: 1 })
    .then(user => { sleep(1).then(() => user.id); })   // no return!
    .then(v => v);
  console.log("forgot return →", forgot);              // undefined

  // Thenable
  const thenable = { then(resolve) { resolve("from thenable"); } };
  console.log(await thenable);                          // from thenable


  // -------------------------------------------------------------------
  // §6 Combinators
  // -------------------------------------------------------------------
  console.log("=== §6 combinators ===");

  const ok = (v, ms) => sleep(ms).then(() => v);
  const fail = (msg, ms) => sleep(ms).then(() => { throw new Error(msg); });

  console.log("all:", await Promise.all([ok("a", 30), ok("b", 10), ok("c", 20)]));   // [ 'a', 'b', 'c' ] (input order)
  try {
    await Promise.all([ok("a", 30), fail("b failed", 10)]);
  } catch (err) {
    console.log("all rejected fast:", err.message);
  }
  console.log("allSettled:", JSON.stringify(
    (await Promise.allSettled([ok("a", 5), fail("nope", 5)]))
      .map(r => r.status === "fulfilled" ? r.value : `rejected:${r.reason.message}`)
  ));
  console.log("race:", await Promise.race([ok("slow", 50), ok("fast", 5)]));          // fast
  console.log("any:", await Promise.any([fail("x", 5), ok("first success", 15)]));    // first success
  try {
    await Promise.any([fail("x", 1), fail("y", 1)]);
  } catch (err) {
    console.log("any all failed:", err.constructor.name, err.errors.map(e => e.message));   // AggregateError [ 'x', 'y' ]
  }
  console.log("all([]):", await Promise.all([]));                                      // []


  // -------------------------------------------------------------------
  // §7 Promisify
  // -------------------------------------------------------------------
  console.log("=== §7 promisify ===");

  const fetchUserManual = id => new Promise((resolve, reject) =>
    fetchUserCb(id, (err, user) => (err ? reject(err) : resolve(user))));
  const fetchUserUtil = promisify(fetchUserCb);
  console.log((await fetchUserManual(2)).name, (await fetchUserUtil(3)).name);        // User2 User3
  try {
    await fetchUserUtil(0);
  } catch (err) {
    console.log("promisified rejection:", err.message);
  }


  // -------------------------------------------------------------------
  // §8 async / await
  // -------------------------------------------------------------------
  console.log("=== §8 async/await ===");

  async function returnsValue() { return 42; }
  async function throwsError() { throw new Error("async throw"); }
  console.log(returnsValue() instanceof Promise, await returnsValue());               // true 42
  try {
    await throwsError();
  } catch (err) {
    console.log("caught async throw:", err.message);
  }
  console.log("await non-promise:", await 7);                                          // 7

  // Sequential vs parallel
  const task = (name, ms) => sleep(ms).then(() => name);
  let start = Date.now();
  await task("a", 50); await task("b", 50); await task("c", 50);
  console.log(`sequential: ~${Date.now() - start}ms`);                                 // ~150ms
  start = Date.now();
  await Promise.all([task("a", 50), task("b", 50), task("c", 50)]);
  console.log(`parallel:   ~${Date.now() - start}ms`);                                 // ~50ms

  // Loops
  const items = [1, 2, 3];
  start = Date.now();
  const seq = [];
  for (const i of items) seq.push(await task(i, 20));
  console.log("for...of sequential:", seq, `~${Date.now() - start}ms`);               // ~60ms

  start = Date.now();
  const par = await Promise.all(items.map(i => task(i, 20)));
  console.log("Promise.all parallel:", par, `~${Date.now() - start}ms`);              // ~20ms

  const done = [];
  items.forEach(async i => { await sleep(5); done.push(i); });
  console.log("forEach finished immediately; done =", done);                           // []
  await sleep(20);
  console.log("…and later done =", done);                                              // [1, 2, 3]

  // return await inside try
  async function withTry() {
    try {
      return await fail("inner", 1);
    } catch (err) {
      return "caught in withTry";
    }
  }
  async function withoutAwait() {
    try {
      return fail("inner", 1);   // returned promise rejects AFTER leaving the try
    } catch (err) {
      return "never";
    }
  }
  console.log(await withTry());                                                        // caught in withTry
  console.log(await withoutAwait().catch(e => `escaped: ${e.message}`));               // escaped: inner


  // -------------------------------------------------------------------
  // §9 AbortController
  // -------------------------------------------------------------------
  console.log("=== §9 AbortController ===");

  const { setTimeout: sleepAbortable } = require("node:timers/promises");
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 20);
  try {
    await sleepAbortable(1000, null, { signal: controller.signal });
  } catch (err) {
    console.log("aborted:", err.name);                                                 // AbortError
  }


  // -------------------------------------------------------------------
  // §10 fetch against a local server
  // -------------------------------------------------------------------
  console.log("=== §10 fetch ===");

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/users/1") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ id: 1, name: "Ada" }));
    } else if (url.pathname === "/slow") {
      setTimeout(() => { res.writeHead(200); res.end("finally"); }, 500);
    } else if (url.pathname === "/echo" && req.method === "POST") {
      let body = "";
      req.on("data", chunk => (body += chunk));
      req.on("end", () => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(body); });
    } else {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "not found" }));
    }
  });
  await new Promise(resolve => server.listen(0, resolve));
  const base = `http://localhost:${server.address().port}`;

  async function getJSON(url, options) {
    const res = await fetch(url, options);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return res.json();
  }

  console.log("200:", await getJSON(`${base}/users/1`));                               // { id: 1, name: 'Ada' }
  const r404 = await fetch(`${base}/users/999`);
  console.log("fetch did NOT throw on 404:", r404.ok, r404.status);                    // false 404
  try {
    await getJSON(`${base}/users/999`);
  } catch (err) {
    console.log("getJSON threw:", err.message);
  }
  const echoed = await getJSON(`${base}/echo`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ hello: "world" }),
  });
  console.log("POST echo:", echoed);
  try {
    await fetch(`${base}/slow`, { signal: AbortSignal.timeout(50) });
  } catch (err) {
    console.log("fetch timeout:", err.name);                                           // TimeoutError
  }
  try {
    await fetch("http://localhost:1");                                                 // nothing listening
  } catch (err) {
    console.log("network failure DOES throw:", err.name);                              // TypeError
  }
  server.close();


  // -------------------------------------------------------------------
  // §11 Patterns
  // -------------------------------------------------------------------
  console.log("=== §11 patterns ===");

  const withTimeout = (promise, ms, msg = "timeout") => {
    let timer;
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(msg)), ms); });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
  };
  console.log("withTimeout fast:", await withTimeout(ok("fast", 5), 50));
  console.log("withTimeout slow:", await withTimeout(ok("slow", 100), 10).catch(e => e.message));

  async function retry(fn, { attempts = 3, baseMs = 5 } = {}) {
    let lastErr;
    for (let i = 0; i < attempts; i++) {
      try {
        return await fn(i);
      } catch (err) {
        lastErr = err;
        if (i < attempts - 1) {
          const wait = baseMs * 2 ** i;
          console.log(`  attempt ${i + 1} failed (${err.message}), waiting ${wait}ms`);
          await sleep(wait);
        }
      }
    }
    throw lastErr;
  }
  let flakyCalls = 0;
  console.log("retry:", await retry(async () => {
    flakyCalls++;
    if (flakyCalls < 3) throw new Error(`fail #${flakyCalls}`);
    return `success on call ${flakyCalls}`;
  }));

  async function mapLimit(list, limit, fn) {
    const results = new Array(list.length);
    let next = 0;
    async function worker() {
      while (next < list.length) {
        const i = next++;
        results[i] = await fn(list[i], i);
      }
    }
    await Promise.all(Array.from({ length: Math.min(limit, list.length) }, worker));
    return results;
  }
  start = Date.now();
  const limited = await mapLimit([1, 2, 3, 4, 5, 6], 3, async n => { await sleep(20); return n * 10; });
  console.log("mapLimit(6 tasks, limit 3):", limited, `~${Date.now() - start}ms (≈40, not 120 or 20)`);

  function deferred() {
    let resolve, reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
  }
  const d = deferred();
  setTimeout(() => d.resolve("resolved from outside"), 5);
  console.log("deferred:", await d.promise);
  const { promise: wr, resolve: wrResolve } = Promise.withResolvers();
  wrResolve("withResolvers works");
  console.log(await wr);

  // Events → promise
  const em = new EventEmitter();
  setTimeout(() => em.emit("ready", { port: 80 }), 5);
  const [payload] = await once(em, "ready");
  console.log("events.once:", payload);

  // Dedupe in-flight
  function memoAsync(fn) {
    const cache = new Map();
    return key => {
      if (!cache.has(key)) cache.set(key, fn(key).catch(err => { cache.delete(key); throw err; }));
      return cache.get(key);
    };
  }
  let underlying = 0;
  const cached = memoAsync(async key => { underlying++; await sleep(5); return key.toUpperCase(); });
  const three = await Promise.all([cached("a"), cached("a"), cached("a")]);
  console.log("memoAsync:", three, "underlying calls:", underlying);                   // [ 'A', 'A', 'A' ] 1


  // -------------------------------------------------------------------
  // §5.5 Unhandled rejection demo (last, so it doesn't interfere)
  // -------------------------------------------------------------------
  console.log("=== unhandled rejection ===");
  process.on("unhandledRejection", reason => {
    console.log("  [unhandledRejection handler]:", reason.message);
  });
  Promise.reject(new Error("nobody caught me"));
  Promise.reject(new Error("this one is handled")).catch(() => {});
  await sleep(10);

  console.log("=== done ===");
}

// =====================================================================
// DEEP DIVE (expert level). README §16–§25. Runs after main() so its output does not interleave.
// Event-loop experiments run in child processes (deep/*.mjs) so each starts from a clean loop.
// =====================================================================
async function deepDive() {
  const { spawnSync } = require("node:child_process");
  const path = require("node:path");
  const run = (file, ...args) => spawnSync(process.execPath, [path.join(__dirname, "deep", file), ...args], { encoding: "utf8" });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  console.log("=== §16 event-loop order (child process, ES module) ===");
  console.log(run("loop-order.mjs").stdout.trim());
  const cjsOrder = spawnSync(process.execPath, ["-e", "const o=[];Promise.resolve().then(()=>o.push('promise'));queueMicrotask(()=>o.push('queueMicrotask'));process.nextTick(()=>o.push('nextTick'));setTimeout(()=>console.log(JSON.stringify(o)),5)"], { encoding: "utf8" }).stdout.trim();
  const esmOrder = spawnSync(process.execPath, ["--input-type=module", "-e", "const o=[];Promise.resolve().then(()=>o.push('promise'));queueMicrotask(()=>o.push('queueMicrotask'));process.nextTick(()=>o.push('nextTick'));setTimeout(()=>console.log(JSON.stringify(o)),5)"], { encoding: "utf8" }).stdout.trim();
  console.log("same three lines at top level — CommonJS:", cjsOrder, "| ES module:", esmOrder);

  console.log("=== §17 starvation (child process) ===");
  console.log(run("starvation.mjs").stdout.trim());

  console.log("=== §18 unhandled rejections (child processes) ===");
  for (const c of ["late-catch", "same-tick-catch", "for-await-footgun", "promise-all-safe"]) {
    const r = run("rejections.mjs", c);
    const firstErrorLine = (r.stderr.split("\n").find((l) => /^Error: /.test(l)) || "").trim();
    console.log(`  ${c.padEnd(18)} exit ${r.status} | stdout: ${JSON.stringify(r.stdout.trim().split("\n").filter(Boolean))}${firstErrorLine ? ` | crashed with: ${firstErrorLine}` : ""}`);
  }

  console.log("=== §19 concurrency control and async race conditions ===");
  let stock = 10;
  const getStock = async () => { await sleep(1); return stock; };
  const setStock = async (v) => { await sleep(1); stock = v; };
  const buyUnsafe = async () => { const s = await getStock(); await setStock(s - 1); };
  await Promise.all(Array.from({ length: 5 }, buyUnsafe));
  console.log("5 concurrent read-modify-write purchases, no lock: stock =", stock, "(expected 5: lost updates)");
  function createMutex() { let tail = Promise.resolve(); return (fn) => { const run = tail.then(fn, fn); tail = run.catch(() => {}); return run; }; }
  stock = 10;
  const withLock = createMutex();
  await Promise.all(Array.from({ length: 5 }, () => withLock(buyUnsafe)));
  console.log("same with a promise-chain mutex: stock =", stock);

  function limit(concurrency) {
    let active = 0; const queue = [];
    const next = () => { if (active >= concurrency || !queue.length) return; active++; const { fn, resolve, reject } = queue.shift(); fn().then(resolve, reject).finally(() => { active--; next(); }); };
    return (fn) => new Promise((resolve, reject) => { queue.push({ fn, resolve, reject }); next(); });
  }
  let inFlight = 0, peak = 0;
  const task = async (i) => { inFlight++; peak = Math.max(peak, inFlight); await sleep(5 + (i % 3)); inFlight--; return i; };
  const limited = limit(3);
  const t0 = performance.now();
  const results = await Promise.all(Array.from({ length: 12 }, (_, i) => limited(() => task(i))));
  console.log("12 tasks through limit(3): peak in flight", peak, "| results in input order:", results.join(","), "| took", Math.round(performance.now() - t0), "ms");

  const siblingLog = [];
  const sibling = (name, ms, fail, signal) => new Promise((resolve, reject) => {
    const t = setTimeout(() => { siblingLog.push(`${name} finished`); fail ? reject(new Error(`${name} failed`)) : resolve(name); }, ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); siblingLog.push(`${name} cancelled`); reject(signal.reason); });
  });
  await Promise.all([sibling("fast-fail", 5, true), sibling("slow-a", 30), sibling("slow-b", 40)]).catch(() => {});
  await sleep(50);
  console.log("Promise.all rejects fast but does NOT stop the others:", siblingLog.join(" → "));
  siblingLog.length = 0;
  const ac = new AbortController();
  await Promise.all([sibling("fast-fail", 5, true).catch((e) => { ac.abort(e); throw e; }), sibling("slow-a", 30, false, ac.signal), sibling("slow-b", 40, false, ac.signal)]).catch(() => {});
  await sleep(50);
  console.log("with an AbortController wired to the first failure:", siblingLog.join(" → "));

  const activeTimers = () => process.getActiveResourcesInfo().filter((r) => r === "Timeout").length;
  const before = activeTimers();
  const leakyTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
  await Promise.all(Array.from({ length: 20 }, () => leakyTimeout(sleep(1), 1500)));
  const leaked = activeTimers() - before;
  const cleanTimeout = (p, ms) => { let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error("timeout")), ms); })]).finally(() => clearTimeout(t)); };
  const before2 = activeTimers();
  await Promise.all(Array.from({ length: 20 }, () => cleanTimeout(sleep(1), 1500)));
  console.log("Promise.race timeout without clearTimeout leaves", leaked, "pending timers after the work finished (this script lingers 1.5 s because of them; with 60 s timeouts a CLI would hang a minute) | with finally/clearTimeout:", activeTimers() - before2);

  console.log("=== §20 newer promise APIs ===");
  const { promise, resolve } = Promise.withResolvers();
  setTimeout(() => resolve("resolved from outside"), 1);
  console.log("Promise.withResolvers:", await promise);
  const syncThrow = () => { throw new Error("thrown synchronously"); };
  console.log("Promise.try turns a synchronous throw into a rejection:", await Promise.try(syncThrow).catch((e) => `rejected: ${e.message}`));
  console.log("Array.fromAsync over an async generator:", await Array.fromAsync((async function* () { yield 1; await sleep(1); yield 2; })()));
  let thenReads = 0;
  const sneaky = { get then() { thenReads++; return (res) => res("from a thenable"); } };
  console.log("resolving with a thenable reads .then:", await Promise.resolve(sneaky), "| getter ran", thenReads, "time(s) (a malicious getter runs during resolution)");
  console.log("Promise.any with all rejected:", await Promise.any([Promise.reject(new Error("a")), Promise.reject(new Error("b"))]).catch((e) => `${e.constructor.name}: ${e.errors.map((x) => x.message).join(",")}`));

  console.log("=== §21 blocking vs worker threads (child process) ===");
  console.log(run("blocking.mjs").stdout.trim());

  console.log("=== §22 timers (child process) ===");
  console.log(run("timers.mjs").stdout.trim());
}

main().then(deepDive).catch(err => {
  console.error("main failed:", err);
  process.exitCode = 1;
});
