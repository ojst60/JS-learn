# 13. Asynchronous JavaScript

**What you will learn:** why JavaScript needs asynchrony, how the event loop schedules work, timers, callbacks and their problems, promises in depth (states, chaining, error propagation, combinators), `async`/`await`, error handling in async code, cancellation with `AbortController`, `fetch`, and the patterns you'll use daily: delay, timeout, retry, concurrency limits.

**Prerequisites:** topics 01–12.

**How this topic is organised:** §1–§15 are the foundations, with their own cheat sheet and exercises. §16–§25 are the expert layer: event-loop phases and an exact ordering puzzle, the CommonJS/ESM microtask difference, starvation, how many ticks `await` and `return await` cost, when rejections count as unhandled (and the `for await` crash), async race conditions, concurrency limits and cancellation, newer promise APIs, blocking versus worker threads (measured), and timer limits.

---

## 1. Why asynchrony

JavaScript runs on **one thread**: one thing at a time. But programs constantly **wait**: for a file to load, a network response, a timer, a user click. If the thread blocked while waiting, nothing else could happen: the UI would freeze, a server would handle one request at a time.

The solution: **non-blocking I/O**. When you ask for something slow, JavaScript hands the job to the environment (the browser or Node's C++ layer), **continues immediately**, and gets called back when the result is ready.

```js
console.log("1");
setTimeout(() => console.log("3"), 1000);   // ask for a 1s timer, don't wait for it
console.log("2");
// prints 1, 2, then (a second later) 3
```

**Synchronous** code runs in order, each line finishing before the next starts. **Asynchronous** code starts something now and finishes later, out of order with the surrounding lines.

---

## 2. The event loop

The mechanism that makes this work. Four parts:

1. **Call stack.** Where functions execute. One frame per active call. When it's empty, the current piece of synchronous work is done.
2. **Host APIs.** Timers, file I/O, network, DOM events. Provided by the browser or Node, run outside the JS thread.
3. **Task queue** (macrotask queue). When a host API finishes, it puts the callback here. `setTimeout`, `setInterval`, I/O callbacks, UI events.
4. **Microtask queue.** Promise reactions (`.then` callbacks), `queueMicrotask`, `MutationObserver`. Higher priority than the task queue.

The loop:

```
forever:
  run all synchronous code until the call stack is empty
  run ALL microtasks (including ones added while running microtasks) until the microtask queue is empty
  take ONE task from the task queue, run it
  (browser: maybe render)
  repeat
```

Consequences:

- Nothing asynchronous runs until the current synchronous code finishes, including the whole script on startup. A `setTimeout(fn, 0)` callback never runs "immediately"; it runs after the current stack empties and after all pending microtasks.
- Microtasks always run before the next task. A promise callback beats a timer, even a timer that was scheduled first.
- A microtask that queues another microtask runs it before any task. An infinite microtask chain starves the task queue (and the UI).

```js
console.log("sync 1");
setTimeout(() => console.log("timeout"), 0);
Promise.resolve().then(() => console.log("microtask"));
queueMicrotask(() => console.log("microtask 2"));
console.log("sync 2");
// sync 1, sync 2, microtask, microtask 2, timeout
```

### Node extras

- `process.nextTick(fn)`: runs before promise microtasks. Node-specific; avoid in new code.
- `setImmediate(fn)`: runs in the "check" phase, after I/O callbacks. Roughly "a task, after I/O". Rarely needed.

### Blocking the loop

A long synchronous computation (a `while` loop crunching numbers for 5 seconds) blocks everything: no timers fire, no requests are handled, the UI freezes. For CPU-heavy work, use Web Workers (browser) or `worker_threads` (Node), or chunk the work with `setTimeout`/`await` between chunks.

---

## 3. Timers

```js
const id = setTimeout(callback, delayMs, ...args);   // run once after delay
clearTimeout(id);                                     // cancel before it fires

const id2 = setInterval(callback, delayMs, ...args);  // run repeatedly every delay
clearInterval(id2);
```

- The delay is a **minimum**, not a guarantee. If the thread is busy, the callback waits.
- `setTimeout(fn, 0)` means "as soon as the stack and microtasks are clear."
- Extra arguments are passed to the callback: `setTimeout(greet, 100, "Ada")`.
- `setInterval` keeps going until cleared, even if the callback is slow (calls can pile up). Often a recursive `setTimeout` is better: schedule the next run after the current one finishes.
- In Node, timers return a `Timeout` object; `.unref()` lets the process exit even if the timer is pending.

Promise-based timers in Node:

```js
import { setTimeout as sleep } from "node:timers/promises";
await sleep(1000);
```

In browsers, write your own: `const sleep = ms => new Promise(r => setTimeout(r, ms));`.

---

## 4. Callbacks

The original async pattern: pass a function to be called when the work is done.

```js
function fetchUser(id, callback) {
  setTimeout(() => {
    callback(null, { id, name: "Ada" });   // Node convention: error first, then result
  }, 100);
}
fetchUser(1, (err, user) => {
  if (err) { console.error(err); return; }
  console.log(user.name);
});
```

### Error-first convention

Node callbacks receive `(err, result)`. Always check `err` first. If `err` is non-null, `result` is meaningless.

### Problems with callbacks

**Callback hell** (the pyramid of doom): sequential async steps nest deeper and deeper.

```js
getUser(id, (err, user) => {
  if (err) return handle(err);
  getOrders(user.id, (err, orders) => {
    if (err) return handle(err);
    getItems(orders[0].id, (err, items) => {
      if (err) return handle(err);
      // ...
    });
  });
});
```

**Inversion of control.** You hand your continuation to someone else's code and trust them to call it exactly once, with the right arguments, at the right time. Bugs in their code become bugs in yours.

**No composition.** Running things in parallel and waiting for all of them needs manual counters.

Promises fix all three.

---

## 5. Promises

A **promise** is an object representing a value that will be available later (or an error). It's a placeholder you can attach callbacks to.

### 5.1 States

- **pending**: not yet settled.
- **fulfilled**: settled with a value.
- **rejected**: settled with a reason (usually an Error).

A promise settles **exactly once**. After that, its state and value never change. "Settled" means fulfilled or rejected.

### 5.2 Creating

```js
const p = new Promise((resolve, reject) => {
  // this "executor" runs IMMEDIATELY and synchronously
  setTimeout(() => {
    if (Math.random() > 0.5) resolve("success");
    else reject(new Error("failure"));
  }, 100);
});
```

- `resolve(value)` fulfills it. `reject(reason)` rejects it. Only the first call counts.
- If the executor throws synchronously, the promise rejects with that error.
- Shortcuts: `Promise.resolve(v)` (already fulfilled), `Promise.reject(err)` (already rejected).
- If you `resolve` with another promise, the outer one follows the inner one (adopts its state).

Most of the time you don't create promises by hand. You consume promises returned by APIs (`fetch`, `fs.promises`) and write `async` functions (§8).

### 5.3 Consuming

```js
p.then(value => { /* on fulfillment */ })
 .catch(err => { /* on rejection */ })
 .finally(() => { /* either way, no arguments */ });
```

`then` takes two callbacks: `then(onFulfilled, onRejected)`. `catch(fn)` is `then(undefined, fn)`. `finally(fn)` runs `fn` and passes the original value/error through.

Callbacks always run **asynchronously** (as microtasks), even if the promise is already settled.

### 5.4 Chaining

**`then` returns a new promise.** What the callback returns determines that promise's result:

| Callback does | The returned promise |
|---------------|---------------------|
| returns a plain value `v` | fulfills with `v` |
| returns a promise `q` | follows `q` (adopts its state and value) |
| throws / returns `Promise.reject` | rejects with that error |
| returns nothing | fulfills with `undefined` |

```js
fetchUser(1)
  .then(user => fetchOrders(user.id))       // returns a promise → next then gets orders
  .then(orders => orders.length)            // returns a number → next then gets the number
  .then(count => console.log(count))
  .catch(err => console.error(err));        // catches ANY rejection above
```

This flattens the pyramid into a vertical chain.

### 5.5 Error propagation

A rejection **skips** every `then` until it hits a `catch` (or a `then` with an `onRejected`). After the `catch`, the chain continues with whatever `catch` returns (fulfilled), unless `catch` throws again.

```js
Promise.resolve(1)
  .then(x => { throw new Error("boom"); })
  .then(x => console.log("skipped"))
  .then(x => console.log("skipped too"))
  .catch(err => { console.log("caught", err.message); return "recovered"; })
  .then(x => console.log(x));             // "recovered"
```

A rejected promise with no handler produces an **unhandled rejection**. Node prints a warning and (since v15) crashes the process. Browsers log an error. Always end a chain with `catch` or `await` it inside `try`.

### 5.6 Common chaining mistakes

```js
// 1. Forgetting to return: the next then gets undefined and doesn't wait
p.then(user => { fetchOrders(user.id); })        // BAD: no return
 .then(orders => ...);                           // orders is undefined

// 2. Nesting instead of chaining (callback hell again)
p.then(user => {
  fetchOrders(user.id).then(orders => { ... });  // BAD: nest
});

// 3. catch in the wrong place
p.then(a).catch(h).then(b);   // errors in b are NOT caught by h; put catch at the end (or add another)

// 4. Creating a promise for something that already returns one
new Promise((resolve) => fetchUser(1).then(resolve));   // BAD: just use fetchUser(1)
```

### 5.7 Thenables

Any object with a `then` method is treated as a promise by `Promise.resolve` and `await`. That's how libraries' promise-likes interoperate.

---

## 6. Promise combinators

All take an iterable of promises (or values) and return one promise.

| Method | Fulfills when | Rejects when | Result |
|--------|---------------|--------------|--------|
| `Promise.all(ps)` | all fulfill | **any** rejects (immediately) | array of values, in input order |
| `Promise.allSettled(ps)` | all settle | never | array of `{ status, value }` / `{ status, reason }` |
| `Promise.race(ps)` | first settles (fulfilled) | first settles (rejected) | that value/reason |
| `Promise.any(ps)` | **any** fulfills | all reject | first value; `AggregateError` if all fail |

```js
// Parallel fetches, need all
const [user, orders] = await Promise.all([fetchUser(1), fetchOrders(1)]);

// Parallel, tolerate failures
const results = await Promise.allSettled(urls.map(fetch));
const ok = results.filter(r => r.status === "fulfilled").map(r => r.value);

// Timeout
const withTimeout = (p, ms) => Promise.race([
  p,
  new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
]);

// First successful mirror
const data = await Promise.any(mirrors.map(fetchFrom));
```

`Promise.all` with an empty array fulfills immediately with `[]`. `Promise.race` with an empty array stays pending forever. `Promise.any([])` rejects with an AggregateError.

**Gotcha:** `Promise.all` rejects as soon as one promise rejects, but the other promises **keep running**; they're not cancelled. Use `AbortController` (§9) to actually cancel.

---

## 7. Promisifying callback APIs

Wrap an error-first callback function in a promise:

```js
function readFilePromise(path) {
  return new Promise((resolve, reject) => {
    fs.readFile(path, "utf8", (err, data) => {
      if (err) reject(err);
      else resolve(data);
    });
  });
}
```

Node has a helper for this exact pattern:

```js
import { promisify } from "node:util";
const readFile = promisify(fs.readFile);
```

Most Node APIs now have promise versions built in: `fs/promises`, `timers/promises`, `stream/promises`, `dns/promises`.

---

## 8. `async` / `await`

Syntax that makes promise code read like synchronous code.

### 8.1 Rules

- An `async` function **always returns a promise**. `return v` fulfills it with `v`; `throw e` rejects it with `e`.
- `await p` pauses the function until `p` settles. If fulfilled, `await` evaluates to the value. If rejected, `await` **throws** the reason.
- `await` on a non-promise value just gives the value back (after a microtask tick).
- `await` is only valid inside `async` functions, or at the top level of ES modules.
- The pause only affects the async function. The rest of the program keeps running.

```js
async function getUserOrders(id) {
  const user = await fetchUser(id);         // waits
  const orders = await fetchOrders(user.id); // waits
  return orders.length;                      // fulfills the returned promise
}

getUserOrders(1).then(n => console.log(n));
// or, inside another async function:
const n = await getUserOrders(1);
```

### 8.2 Error handling

`try`/`catch` works again, because `await` turns rejections into thrown errors.

```js
async function load() {
  try {
    const data = await fetchData();
    return process(data);
  } catch (err) {
    console.error("load failed:", err);
    return fallback;
  } finally {
    hideSpinner();
  }
}
```

An error thrown anywhere in an async function (including from an `await`) rejects the returned promise. If no one handles that promise, it's an unhandled rejection. **Every top-level async call needs a `.catch` or to be awaited inside a try.**

### 8.3 Sequential vs parallel

`await` in sequence waits for each before starting the next. If the operations are independent, start them all first, then await.

```js
// Sequential: ~3 seconds total if each takes 1s
const a = await fetchA();
const b = await fetchB();
const c = await fetchC();

// Parallel: ~1 second total
const [a, b, c] = await Promise.all([fetchA(), fetchB(), fetchC()]);

// Also parallel (start all, then await each):
const pa = fetchA(), pb = fetchB(), pc = fetchC();
const a = await pa, b = await pb, c = await pc;
```

The second form is fine when you need the values separately, but if `pb` rejects while you're awaiting `pa`, you get an unhandled rejection warning before you reach `await pb`. `Promise.all` is safer.

### 8.4 Loops

```js
// Sequential processing (one at a time):
for (const item of items) {
  await process(item);
}

// Parallel processing (all at once):
await Promise.all(items.map(item => process(item)));

// forEach does NOT wait (the async callbacks fire and forget):
items.forEach(async item => { await process(item); });   // BAD: loop finishes immediately
console.log("done");   // prints before any processing is done
```

Use `for...of` for sequential, `Promise.all(map)` for parallel. Never `forEach` with async.

### 8.5 `return await` vs `return`

```js
async function f() { return fetchData(); }         // returns the promise; errors reject f's promise
async function g() { return await fetchData(); }   // same result, one extra tick
async function h() {
  try {
    return await fetchData();   // WITH try: await is needed, or the catch never sees the rejection
  } catch (e) { ... }
}
```

Inside a `try`, use `return await`. Otherwise either is fine.

### 8.6 Top-level await

In ES modules (`.mjs` or `"type": "module"`, topic 14) you can `await` at the top level of a file. In CommonJS you can't; wrap in an async IIFE:

```js
(async () => {
  const data = await load();
  console.log(data);
})().catch(console.error);
```

### 8.7 Async iteration

```js
for await (const chunk of stream) { ... }    // iterates an async iterable (topic 15)
```

---

## 9. Cancellation: `AbortController`

Promises can't be cancelled, but many APIs accept an `AbortSignal` and stop early when it's aborted.

```js
const controller = new AbortController();
const { signal } = controller;

setTimeout(() => controller.abort(), 5000);   // give up after 5s

try {
  const res = await fetch(url, { signal });
} catch (err) {
  if (err.name === "AbortError") console.log("cancelled");
  else throw err;
}
```

Also: `AbortSignal.timeout(ms)` creates a signal that aborts automatically. Node's `timers/promises` and `fs/promises` accept signals. Your own async functions can check `signal.aborted` or listen for `signal.addEventListener("abort", ...)`.

---

## 10. `fetch`

The standard HTTP client, available in browsers and Node 18+.

```js
const res = await fetch("https://api.example.com/users/1");
res.ok;          // true if status 200–299
res.status;      // 200
res.headers.get("content-type");
const data = await res.json();   // parse body as JSON (also .text(), .blob(), .arrayBuffer())
```

**Critical gotcha: `fetch` only rejects on network failure.** A 404 or 500 response is a *successful* fetch with `ok === false`. You must check it yourself:

```js
async function getJSON(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}
```

POST with JSON:

```js
const res = await fetch(url, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Ada" }),
  signal: AbortSignal.timeout(5000),
});
```

The body can be read **once**. Clone the response (`res.clone()`) if you need to read it twice.

---

## 11. Patterns

```js
// Sleep
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Timeout wrapper
const withTimeout = (promise, ms, msg = "timeout") =>
  Promise.race([promise, sleep(ms).then(() => { throw new Error(msg); })]);

// Retry with exponential backoff
async function retry(fn, { attempts = 3, baseMs = 100 } = {}) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn(i);
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) await sleep(baseMs * 2 ** i);
    }
  }
  throw lastErr;
}

// Sequential map (one at a time, results in order)
async function mapSeries(items, fn) {
  const out = [];
  for (const item of items) out.push(await fn(item));
  return out;
}

// Parallel with concurrency limit
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

// Polling until a condition is met
async function waitFor(check, { intervalMs = 100, timeoutMs = 5000 } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return true;
    await sleep(intervalMs);
  }
  throw new Error("waitFor timed out");
}

// Deferred (resolve from outside)
function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
// ES2024: Promise.withResolvers()

// Promise-based event
import { once } from "node:events";
const [data] = await once(emitter, "data");

// Memoized async (dedupe in-flight calls)
function memoAsync(fn) {
  const cache = new Map();
  return key => {
    if (!cache.has(key)) cache.set(key, fn(key).catch(err => { cache.delete(key); throw err; }));
    return cache.get(key);
  };
}
```

---

## 12. Events (Node)

Node's `EventEmitter` is callback-based pub/sub, used by streams, servers, and processes.

```js
import { EventEmitter } from "node:events";
const em = new EventEmitter();
em.on("data", x => console.log("got", x));
em.once("done", () => console.log("done once"));
em.emit("data", 1);
em.emit("done");
em.off("data", handler);
```

Errors emitted as `"error"` events with no listener crash the process. Always attach an error listener to streams and servers.

---

## 13. Common mistakes

- Expecting `setTimeout(fn, 0)` to run immediately.
- Blocking the event loop with heavy synchronous work.
- Forgetting `return` inside `.then`.
- Nesting `.then` instead of chaining.
- Missing `.catch` at the end of a chain / not awaiting inside `try`: unhandled rejections.
- `forEach` with async callbacks.
- Sequential `await`s for independent operations (slow).
- Not checking `res.ok` with `fetch`.
- Reading a response body twice.
- Assuming `Promise.all` cancels the others on failure.
- `await` inside a non-async function (SyntaxError).
- Creating `new Promise` around something that already returns a promise.
- Mixing `.then` chains and `await` in the same function (pick one).
- `try`/`catch` around a promise you didn't `await`.
- Using `setInterval` for work that might take longer than the interval.

---

## 14. Cheat sheet

```
Event loop:  sync code → ALL microtasks (promise .then, queueMicrotask) → ONE task (setTimeout, I/O) → repeat
Timers:      setTimeout(fn, ms, ...args)  clearTimeout(id)  setInterval  clearInterval
             sleep = ms => new Promise(r => setTimeout(r, ms))

Promise:     new Promise((resolve, reject) => {...})   states: pending → fulfilled | rejected (once)
             p.then(v => ...).catch(e => ...).finally(() => ...)
             then returns a NEW promise; return value → next; return promise → flattened; throw → reject
             rejection skips thens until a catch
             Promise.resolve(v)  Promise.reject(e)

Combinators: Promise.all (all or first failure)  allSettled (always resolves)  race (first)  any (first success)

async/await: async fn → always returns a promise;  await p → value or throws
             try { await } catch {}  works
             sequential: for...of + await   parallel: await Promise.all(items.map(fn))   NEVER forEach+async
             top-level await: ES modules only

Cancel:      const c = new AbortController(); fetch(url, { signal: c.signal }); c.abort();  AbortSignal.timeout(ms)

fetch:       const res = await fetch(url, { method, headers, body, signal });
             if (!res.ok) throw ...;   await res.json() / res.text()   (body readable once)

Patterns:    withTimeout(p, ms)  retry(fn, {attempts, baseMs})  mapLimit(items, n, fn)  waitFor(check)
```

---

## 15. Exercises

### Beginner

1. **Predict the order.** The file contains a snippet mixing `console.log`, `setTimeout`, `Promise.resolve().then`, and `queueMicrotask`. Write the output order in a comment before running. Then explain each position in terms of the event loop.
2. **sleep.** Implement `sleep(ms)` with a promise. Use it in an async function that prints "1", waits 100ms, prints "2", waits 100ms, prints "3". Measure total time with `console.time`.
3. **Promise basics.** Create a promise that resolves with `"done"` after 50ms. Consume it with `.then`, then rewrite the consumer with `await`. Then create one that rejects and handle it both ways.
4. **Chain.** Starting from `Promise.resolve(2)`, chain four `.then`s that double, add 3, square, and convert to string. Print the final value and its type.
5. **Error propagation.** Build a chain of five `.then`s where the second throws. Put `console.log` in each. Show which run, add a `.catch` at the end that recovers, and add a final `.then` that runs after recovery.
6. **Callback to promise.** Given the callback-style `readConfig(cb)` in the file, write `readConfigPromise()` by hand, then again with `util.promisify`. Call both with `await`.
7. **Sequential vs parallel.** Given three fake async tasks of 100ms each, run them sequentially and in parallel with `Promise.all`. Print the elapsed time for each approach.

### Intermediate

8. **forEach trap.** Show that `items.forEach(async ...)` finishes before the work is done, then fix it with `for...of` (sequential) and `Promise.all(map)` (parallel). Print timestamps to prove the behaviour.
9. **Combinators.** With three tasks (one of which rejects), demonstrate `all`, `allSettled`, `race`, and `any`. Print exactly what each gives you.
10. **Timeout.** Implement `withTimeout(promise, ms)`. Test with a task faster than the timeout and one slower. Make sure the timer is cleared when the task wins (hint: `finally` + `clearTimeout`) so Node can exit promptly.
11. **Retry with backoff.** Implement `retry(fn, { attempts, baseMs })` with exponential backoff. Test with a function that fails twice then succeeds; log the wait before each retry.
12. **Concurrency limit.** Implement `mapLimit(items, limit, fn)`. Run 10 tasks of 100ms each with limit 3 and show total time is about 400ms, not 1000ms or 100ms. Verify results are in input order.
13. **Local fetch.** The file starts a tiny HTTP server on a random port. Write `getJSON(url)` that fetches, checks `res.ok`, and parses JSON. Call it for `/users/1` (200) and `/users/999` (404) and show that only the second throws.
14. **AbortController.** Use `AbortSignal.timeout(50)` to abort a fetch to the server's `/slow` endpoint (which waits 500ms). Catch the error and check its `name`.
15. **Deferred / withResolvers.** Implement `deferred()` returning `{ promise, resolve, reject }`. Use it to turn a one-time `EventEmitter` event into a promise. Then do the same with `events.once`.
16. **Unhandled rejection.** Register `process.on("unhandledRejection")`, create a rejected promise with no handler, and show the handler fires. Then show that adding `.catch` prevents it.

### Advanced

17. **Implement Promise.all.** Write `myAll(promises)` using `new Promise` and a counter. It must preserve input order, reject on first failure, handle non-promise values, and return `[]` for an empty array. Test against the real one.
18. **Implement allSettled, race, any.** Same approach. `myAny` must reject with an `AggregateError`.
19. **Promise queue.** Implement `class PromiseQueue` with `add(fn)` that runs at most `concurrency` tasks at once, returns a promise for each task's result, and exposes `size` (waiting) and `pending` (running). Add `onIdle()` returning a promise that resolves when everything is done.
20. **Microtask starvation.** Write a microtask that re-queues itself 1,000,000 times and a `setTimeout(…, 0)`. Show the timeout only fires after all microtasks. Then rewrite the same work with `setTimeout` chunks and show the timer interleaves. Explain the UI implication.
21. **Async cache with dedupe.** Implement `memoAsync(fn, { ttlMs })`: concurrent calls with the same key share one in-flight promise; results are cached for `ttlMs`; a rejected call is not cached. Prove the dedupe by counting underlying calls.
22. **Cancellable async function.** Write `async function processAll(items, signal)` that processes items one by one with a 50ms `sleep` each, checks `signal.aborted` between items, and throws an `AbortError`-like error if aborted. Abort it halfway from outside and show how many items were processed.
23. **Event loop phases (Node).** Write a script using `setTimeout(…, 0)`, `setImmediate`, `process.nextTick`, and `Promise.resolve().then`, both at top level and inside an I/O callback (`fs.readFile`). Record the orders and explain them with reference to Node's event loop phases.
24. **Async iterator over paginated API.** The local server exposes `/items?page=N` returning `{ items, nextPage }`. Write an async generator `fetchAllItems()` that yields items page by page, and consume it with `for await`. (Generators are in topic 15; this previews them.)

---

# Expert layer

Every output below comes from `deepDive()` at the end of `index.js` (Node 24.21), which runs after the foundation examples. Event-loop experiments run in child processes (`deep/*.mjs`) so each one starts with an empty loop.

## 16. The event loop, precisely

### 16.1 Queues and phases in Node

Node's loop (libuv) runs in **phases**, each with its own queue of callbacks:

1. **timers**: expired `setTimeout`/`setInterval` callbacks.
2. **pending callbacks**: some deferred system callbacks (TCP errors).
3. **poll**: wait for and run I/O callbacks (sockets, files, most of your code's work).
4. **check**: `setImmediate` callbacks.
5. **close callbacks**: `'close'` events.

Two queues sit outside the phases and are drained **completely** after each individual callback (since Node 11, after every single timer callback too): the **`process.nextTick` queue**, then the **promise microtask queue** (`.then`, `await` continuations, `queueMicrotask`). Microtasks queued while draining are run in the same drain.

### 16.2 The full ordering puzzle

`deep/loop-order.mjs` registers callbacks in every queue and logs when each runs:

```
1  sync start
2  async function body runs synchronously        ← an async function runs until its first await
2a sync end
5  promise microtask                             ← (ES module top level: microtasks drain before nextTick, see 16.3)
6  queueMicrotask
6a after await null
3  nextTick
4  nextTick 2
7  microtask queued from nextTick
11 immediate                                     ← check phase ran before this loop's timers phase
8  timeout 1
9a nextTick queued inside timeout 1              ← drained right after timeout 1, before timeout 2
9  microtask queued inside timeout 1
10 timeout 2
```

Two details deserve attention. Microtasks and `nextTick`s queued **inside** a timer callback run before the **next** timer callback (`9a`, `9` before `10`). And whether `setImmediate` or `setTimeout(fn, 0)` runs first from the main script is **not deterministic** (it depends on how much time passed before the loop started; here `immediate` won); **inside an I/O callback** it is deterministic: `["immediate","timeout"]`, because the check phase comes straight after poll.

### 16.3 CommonJS and ES modules order microtasks differently

The same three lines at the top level of a file:

```js
Promise.resolve().then(() => order.push("promise"));
queueMicrotask(() => order.push("queueMicrotask"));
process.nextTick(() => order.push("nextTick"));
```

| Module type | Order |
|-------------|-------|
| CommonJS | `["nextTick","promise","queueMicrotask"]` |
| ES module | `["promise","queueMicrotask","nextTick"]` |

An ES module's body is evaluated inside a promise job, so the microtask queue is drained before Node gets a chance to process `nextTick`s. Inside later callbacks (a `setTimeout` in an ES module) the familiar `nextTick`-first order returns. Code that depends on `nextTick` running before promise callbacks can therefore behave differently after converting a file to ESM. Do not depend on the relative order of the two queues.

### 16.4 In browsers

The HTML event loop has **tasks** (timers, events, `postMessage`, network callbacks), **microtasks** (promises, `queueMicrotask`, `MutationObserver`), and a **rendering** step that runs at most once per frame (~16.7 ms at 60 Hz): `requestAnimationFrame` callbacks, style, layout, paint. Microtasks run after each task and before rendering; a long task or an endless microtask chain blocks rendering and input. `setTimeout` nesting deeper than five levels is clamped to at least 4 ms, background tabs are throttled to roughly once per second, and `scheduler.postTask`/`scheduler.yield()` (Chromium) let you break up long tasks with priorities.

---

## 17. Starvation

Microtasks run **to exhaustion**. A chain of promise callbacks that keeps queueing more never lets the loop reach the timers phase:

| Chain running for 100 ms | Callbacks run | When a `setTimeout(0)` registered at the start fired |
|--------------------------|---------------|------------------------------------------------------|
| promise microtasks | 1,916,569 | after **100.2 ms** (only when the chain stopped) |
| `setImmediate` | 7,824 | after **1 ms** (each immediate yields to the next loop iteration) |

The same applies to recursive `process.nextTick`. Use microtasks for "as soon as possible, before anything else", never for long-running work; use `setImmediate` (Node) or `setTimeout(0)` / `scheduler.yield()` (browsers) to split long work into chunks that let I/O and rendering in.

---

## 18. How many ticks `await` costs

A chain of `.then` callbacks makes a clock: each callback queues the next, one tick per microtask. Recording the tick at which each variant resumes (`deep/loop-order.mjs`):

| Expression | Resumes at tick |
|-----------|-----------------|
| `Promise.resolve(nativePromise)` | 1 (returns the **same** promise: `Promise.resolve(p) === p` is `true`) |
| `async () => value` (non-promise return) | 1 |
| `await nativePromise` | 2 |
| `await 42` (non-promise) | 2 |
| `async () => await nativePromise` (`return await`) | 2 |
| `await thenable` | 3 |
| `async () => nativePromise` (`return` a promise) | **3** |
| `new Promise((r) => r(nativePromise))` | **3** |

Lessons:

- Since V8 7.2, `await` on a native promise costs one extra tick, not three: awaiting is cheap.
- **Resolving a promise with another promise costs two extra ticks** (it schedules a job to call the inner promise's `then`). That is why `return nativePromise` from an async function (3) is slower than **`return await nativePromise`** (2). The old advice "avoid `return await`, it is redundant" is wrong today: `return await` is faster, keeps the function in async stack traces (topic 01 §18.4), and is required inside `try` blocks for `catch` to see the rejection.
- Thenables (non-native promise-likes) cost an extra tick and run arbitrary code: resolving with an object whose `then` is a **getter** executes that getter (§20).
- These ticks only matter for ordering puzzles and very hot paths; never write code whose correctness depends on them.

---

## 19. Unhandled rejections, exactly

Node decides a rejection is unhandled when it has no handler **after the microtask queue drains** following the rejection. Default mode `throw` then crashes the process:

| Case | Result |
|------|--------|
| `p.catch()` attached one microtask later (`await null` first) | fine: `caught within the same turn`, exit 0 |
| `p.catch()` attached 10 ms later in a `setTimeout` | **crash**, exit 1, before the catch is ever attached |
| `for await (const v of [slow, failsFast])` where the second promise rejects while the loop waits on the first | **crash**, exit 1: the loop's `try/catch` never sees it |
| the same two promises through `await Promise.all([...])` | fine: `Promise.all caught: second promise rejected` |

The `for await` case is a real trap: iterating an array of **already-running** promises awaits them one at a time, so a later promise's rejection has no handler yet when it happens. Use `Promise.all`/`allSettled` for arrays of promises, and reserve `for await` for genuinely asynchronous iterables (async generators, streams) that produce values on demand. The general rule behind both crashes: **attach handlers to a promise in the same synchronous run of code that creates it**.

---

## 20. Concurrency control and race conditions

### 20.1 Async race conditions exist

JavaScript is single-threaded, but every `await` is a point where other code runs. A read-modify-write split by an `await` loses updates:

```js
const buyUnsafe = async () => { const s = await getStock(); await setStock(s - 1); };
await Promise.all(Array.from({ length: 5 }, buyUnsafe));   // stock = 9, not 5: all five read 10
```

A **promise-chain mutex** serialises the critical section (`stock = 5` with the lock):

```js
function createMutex() {
  let tail = Promise.resolve();
  return (fn) => { const run = tail.then(fn, fn); tail = run.catch(() => {}); return run; };
}
```

Across processes and servers, an in-memory lock is not enough: use database transactions, conditional updates (`UPDATE … WHERE version = ?`), or a distributed lock.

### 20.2 Limiting concurrency

`Promise.all(items.map(fetchOne))` starts **everything at once**: 10,000 items means 10,000 simultaneous requests, rate-limit errors and exhausted sockets. A limiter keeps a fixed number in flight:

```js
function limit(concurrency) {
  let active = 0; const queue = [];
  const next = () => {
    if (active >= concurrency || !queue.length) return;
    active++;
    const { fn, resolve, reject } = queue.shift();
    fn().then(resolve, reject).finally(() => { active--; next(); });
  };
  return (fn) => new Promise((resolve, reject) => { queue.push({ fn, resolve, reject }); next(); });
}
```

Twelve tasks through `limit(3)` peaked at exactly **3** in flight and still returned results **in input order**. The `p-limit` package is the production version.

### 20.3 `Promise.all` does not cancel

When one promise rejects, `Promise.all` rejects immediately, but **the other operations keep running**: `fast-fail finished → slow-a finished → slow-b finished`. Their results are discarded and their side effects still happen. Wiring an `AbortController` to the first failure cancels the siblings: `fast-fail finished → slow-a cancelled → slow-b cancelled`. Pass one signal to every operation in a group.

### 20.4 `Promise.race` timeouts leak timers

`Promise.race([work, timeout(ms)])` without clearing the timer leaves it pending after `work` wins: 20 races left **20** live timers, which also keep a Node process alive (this script lingers 1.5 s because of them; with 60-second timeouts a CLI tool would hang for a minute after finishing). Clear the timer in `finally` (0 left), or use `AbortSignal.timeout(ms)` passed to the operation.

---

## 21. Newer promise APIs

- **`Promise.withResolvers()`** (ES2024) returns `{ promise, resolve, reject }`, replacing the "deferred" pattern of capturing resolvers from the executor; useful when the code that settles a promise lives elsewhere (event handlers, queues).
- **`Promise.try(fn)`** (ES2025) calls `fn` and returns a promise, turning a **synchronous throw** into a rejection: one error path for functions that may be sync or async.
- **`Array.fromAsync(asyncIterable)`** collects an async iterable into an array (`[ 1, 2 ]` from an async generator).
- **`Promise.any`** resolves with the first fulfilment; if all reject it rejects with an **`AggregateError`** whose `errors` holds every reason (`a,b`).
- **Thenable assimilation runs code**: `Promise.resolve(obj)` and `await obj` read `obj.then` once; a getter there executed during resolution. Never resolve promises with untrusted objects that might define `then`.

---

## 22. CPU work: blocking vs worker threads

Promises do not make CPU-bound work asynchronous; they only schedule its start. `deep/blocking.mjs` runs 150 million square roots while a 10 ms `setInterval` stands in for a server that wants to respond:

| Where the work ran | Work time | Interval ticks during it | Max event-loop delay |
|--------------------|-----------|--------------------------|----------------------|
| main thread | 153 ms | **2** | **153 ms** |
| `worker_threads` Worker | 214 ms | 21 | 12 ms |

On the main thread the "server" was frozen for the whole computation: every request would have waited 153 ms. In a worker the total time was similar (plus worker start-up), but the main thread stayed responsive. Measure your own service with `perf_hooks.monitorEventLoopDelay()` (p99 delay is a key health metric) and move parsing of huge payloads, image processing, compression of large data and heavy crypto to workers or a separate service. Two lessons from writing this demo: code at the **top level of a worker script** ran far slower than the same loop inside a function (script-scope variables are not optimised like locals), and a worker has a start-up cost, so pool workers (`piscina`) for repeated jobs.

---

## 23. Timers, precisely

From `deep/timers.mjs`:

- **Maximum delay**: delays must fit in a signed 32-bit integer (up to 2³¹ − 1 ms ≈ 24.8 days). `setTimeout(fn, 2 ** 31)` fired after **3 ms** with `TimeoutOverflowWarning: 2147483648 does not fit into a 32-bit signed integer. Timeout duration was set to 1.` Browsers silently overflow the same way. Schedule long delays by chaining shorter ones, or with a job scheduler.
- **Minimum delay**: `setTimeout(fn, 0)` is at least 1 ms in Node (median measured 1.18 ms); browsers clamp nested timers to 4 ms.
- **`setInterval` drifts**: ticks at 20 ms intervals landed at `21, 42, 63, 84, 104, 126, 146, 167, 188, 209`. Each tick is scheduled after the previous one *ran*, so delays accumulate. For wall-clock alignment, compute each delay from the target time (`next = start + n * period`).
- **`unref()`**: a timer that should not keep the process alive. With a 50 ms referenced timer and a 100 ms unreferenced one, only `ref timer fired` printed. (`AbortSignal.timeout` is unreferenced too: topic 12 §18.)
- **`node:timers/promises`**: `await setTimeout(ms, value, { signal })` and `for await (const _ of setInterval(ms))`; aborting rejects with `AbortError`.

---

## 24. Expert cheat sheet

```
loop          timers → pending → poll (I/O) → check (setImmediate) → close · nextTick queue then microtasks after EVERY callback
order         sync → (CJS: nextTick → promises) → immediate/timeout (main script: either first; in I/O callback: immediate first)
ESM           top level of an ES module drains promises BEFORE nextTick · don't depend on cross-queue order
browser       task → microtasks → (render: rAF, style, layout, paint) · nested setTimeout ≥ 4 ms · background tabs throttled
starvation    endless microtasks/nextTicks block timers and I/O (setTimeout(0) waited 100 ms) · chunk with setImmediate / scheduler.yield
ticks         await promise = +1 · resolve with a promise = +2 → return await (2) beats return p (3) · thenables +1 and run code
rejections    unhandled = no handler after microtasks drain → crash (exit 1) · attach handlers synchronously
              for await over an array of running promises can crash → Promise.all / allSettled
races         await splits read-modify-write → lost updates (stock 9 not 5) → mutex / transactions / conditional updates
limit         Promise.all starts everything → limit(n) (p-limit) · results stay in input order
cancel        Promise.all rejects fast but siblings keep running → share an AbortController
leaks         Promise.race timeouts leave timers (and keep Node alive) → clearTimeout in finally or AbortSignal.timeout
APIs          Promise.withResolvers · Promise.try (sync throw → rejection) · Array.fromAsync · Promise.any → AggregateError
CPU           main thread: loop frozen for the whole job · worker_threads keep it responsive · monitorEventLoopDelay p99
timers        max 2**31-1 ms (overflow → 1 ms + warning) · min ~1 ms · setInterval drifts · unref() · timers/promises with signal
```

---

## 25. Expert exercises

16. **Predict the order.** Write a file that uses `setTimeout`, `setImmediate`, `process.nextTick`, `queueMicrotask`, promise chains, an async function with two `await`s, and an `fs.readFile` callback that schedules more of each. Predict the full log order for CommonJS and for ESM, run both, and explain each difference.
17. **Tick budget.** Using the `.then` clock from `deep/loop-order.mjs`, measure the ticks for: `await` inside `try/finally`, `for await` over an async generator per iteration, `Promise.all` of three resolved promises, `Promise.race`, and an async generator `yield` of a promise. Write the rule each result follows.
18. **Chunked processing.** Process one million records synchronously and measure `monitorEventLoopDelay` p99. Then rewrite it to yield every 5 ms with `setImmediate` and measure again; then move it to a worker. Report total time and p99 delay for all three.
19. **Safe concurrency helpers.** Implement `mapLimit(items, concurrency, fn, { signal })` that preserves order, stops starting new work after the first failure, aborts in-flight work through the signal, and rejects with an `AggregateError` containing every failure. Test with fake timers.
20. **Mutex and semaphore.** Implement a `Semaphore(n)` with `acquire()` returning a release function, `tryAcquire()`, a timeout on `acquire`, and `using`-compatible releases (`Symbol.dispose`). Reproduce the lost-update bug against a fake async store and fix it.
21. **Unhandled-rejection lint.** Write a test helper that runs a function and fails if any unhandled rejection occurs while it runs (listen to `process.on("unhandledRejection")`), then use it to prove the `for await` footgun and its `Promise.all` fix.
22. **Accurate interval.** Write `preciseInterval(fn, periodMs, { signal })` that schedules each tick relative to the start time so drift does not accumulate, skips ticks if the callback overran, and logs the error versus ideal time. Compare against `setInterval` over 10 seconds.
23. **Event-loop lag monitor.** Build a tiny HTTP server with a `/health` endpoint that reports event-loop delay percentiles, plus an endpoint that blocks for 300 ms. Load-test with `autocannon` or a simple script and show how one blocking endpoint raises latency for all endpoints.

---

## Further reading

- Node.js, "The Node.js Event Loop": https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick
- V8 blog, "Faster async functions and promises" (await ticks): https://v8.dev/blog/fast-async
- HTML Standard, event loops: https://html.spec.whatwg.org/multipage/webappapis.html#event-loops
- Jake Archibald, "Tasks, microtasks, queues and schedules": https://jakearchibald.com/2015/tasks-microtasks-queues-and-schedules/
- Node.js `worker_threads` and `perf_hooks.monitorEventLoopDelay`: https://nodejs.org/api/worker_threads.html · https://nodejs.org/api/perf_hooks.html
- `p-limit`: https://github.com/sindresorhus/p-limit · `piscina` (worker pool): https://github.com/piscinajs/piscina

## Further reading (foundations)

- MDN Using promises: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises
- MDN async function: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function
- MDN Event loop: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Event_loop
- Jake Archibald, "In the loop" (talk): https://www.youtube.com/watch?v=cCOL7MC4Pl0
- Node.js event loop guide: https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick
- MDN fetch: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch
