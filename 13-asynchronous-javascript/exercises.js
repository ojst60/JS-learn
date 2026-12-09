"use strict";
// =====================================================================
// 13. ASYNCHRONOUS JAVASCRIPT — exercises
// Run:  node 13-asynchronous-javascript/exercises.js
// Full descriptions in README.md §15.
// Write your async code inside main() so you can use await.
// =====================================================================

const http = require("node:http");
const { promisify } = require("node:util");
const { EventEmitter, once } = require("node:events");

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Callback-style function for exercise 6
function readConfig(cb) {
  setTimeout(() => cb(null, { debug: true, port: 3000 }), 10);
}

// Local server for exercises 13, 14, 24. Call startServer() to get a base URL.
function startServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    const json = (status, body) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
    if (url.pathname === "/users/1") return json(200, { id: 1, name: "Ada" });
    if (url.pathname === "/slow") return setTimeout(() => json(200, { slow: true }), 500);
    if (url.pathname === "/items") {
      const page = Number(url.searchParams.get("page") ?? 1);
      const items = Array.from({ length: 3 }, (_, i) => `item-${page}-${i + 1}`);
      return json(200, { items, nextPage: page < 4 ? page + 1 : null });
    }
    return json(404, { error: "not found" });
  });
  return new Promise(resolve => server.listen(0, () => {
    resolve({ base: `http://localhost:${server.address().port}`, close: () => server.close() });
  }));
}


async function main() {

  // ===================== BEGINNER =====================

  // 1. Predict the order BEFORE running. Write it in the comment.
  //    Your prediction:
  console.log("A");
  setTimeout(() => console.log("B"), 0);
  Promise.resolve().then(() => console.log("C"));
  queueMicrotask(() => console.log("D"));
  console.log("E");
  await sleep(5);
  // Explanation:
  // TODO


  // 2. sleep(ms) already provided. Print 1, wait 100ms, 2, wait 100ms, 3. Time it.
  // TODO


  // 3. Promise resolving "done" after 50ms: consume with .then, then with await.
  //    Then a rejecting one, handled both ways.
  // TODO


  // 4. Chain from Promise.resolve(2): double, +3, square, String. Print value and type.
  // TODO


  // 5. Five .then's, second throws; log in each; catch recovers; final then runs.
  // TODO


  // 6. readConfigPromise() by hand, then with promisify. Await both.
  // TODO


  // 7. Three 100ms tasks: sequential vs Promise.all. Print elapsed for each.
  // TODO


  // ===================== INTERMEDIATE =====================

  // 8. forEach trap: show it, fix with for...of and Promise.all(map).
  // TODO


  // 9. all / allSettled / race / any with three tasks, one rejecting.
  // TODO


  // 10. withTimeout(promise, ms) that clears its timer when the task wins.
  // TODO


  // 11. retry(fn, { attempts, baseMs }) with exponential backoff.
  // TODO


  // 12. mapLimit(items, limit, fn): 10 tasks × 100ms, limit 3 → ~400ms, ordered results.
  // TODO


  // 13. Local fetch: getJSON(url) checks res.ok. /users/1 ok, /users/999 throws.
  // const { base, close } = await startServer();
  // TODO
  // close();


  // 14. AbortSignal.timeout(50) on /slow. Check err.name.
  // TODO


  // 15. deferred() → wrap a one-time EventEmitter event; then with events.once.
  // TODO


  // 16. process.on("unhandledRejection"); show it fires; show .catch prevents it.
  // TODO


  // ===================== ADVANCED =====================

  // 17. myAll(promises): order preserved, first failure rejects, non-promises ok, [] → [].
  // TODO


  // 18. myAllSettled, myRace, myAny (AggregateError).
  // TODO


  // 19. class PromiseQueue { add(fn), size, pending, onIdle() } with concurrency.
  // TODO


  // 20. Microtask starvation vs setTimeout chunking.
  // TODO


  // 21. memoAsync(fn, { ttlMs }): shared in-flight, TTL cache, failures not cached.
  // TODO


  // 22. processAll(items, signal) cancellable between items.
  // TODO


  // 23. Node event loop phases: timeout/immediate/nextTick/promise at top level and inside fs.readFile.
  // TODO


  // 24. Async generator fetchAllItems(base) over /items?page=N; consume with for await.
  // TODO

}

main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
