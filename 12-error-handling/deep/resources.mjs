// Run by index.js with: node resources.mjs
// Explicit resource management (using / await using / DisposableStack) and cancellation errors.
const log = [];
const resource = (name, { failOnDispose = false } = {}) => ({
  name,
  [Symbol.dispose]() {
    log.push(`dispose ${name}`);
    if (failOnDispose) throw new Error(`failed to dispose ${name}`);
  },
});

// 1. using disposes in reverse order at the end of the block, even on error
try {
  using a = resource("A");
  using b = resource("B");
  log.push("body runs");
  throw new Error("body failed");
} catch (err) {
  log.push(`caught: ${err.message}`);
}
console.log("using, reverse disposal:", JSON.stringify(log));

// 2. Errors from disposal are combined with the body's error in a SuppressedError
log.length = 0;
try {
  using a = resource("A", { failOnDispose: true });
  using b = resource("B", { failOnDispose: true });
  throw new Error("body failed");
} catch (err) {
  const chain = [];
  let e = err;
  while (e instanceof SuppressedError) { chain.push(`SuppressedError(error: ${e.error.message})`); e = e.suppressed; }
  chain.push(`innermost: ${e.message}`);
  console.log("disposal errors:", JSON.stringify(chain));
}

// 3. await using with an async disposer
log.length = 0;
{
  await using conn = { async [Symbol.asyncDispose]() { await new Promise((r) => setTimeout(r, 5)); log.push("connection closed (async)"); } };
  log.push("query ran");
}
console.log("await using:", JSON.stringify(log));

// 4. DisposableStack: register cleanup dynamically, move ownership
log.length = 0;
function openAll(names) {
  using stack = new DisposableStack();
  const handles = names.map((n) => stack.use(resource(n)));
  if (names.includes("bad")) throw new Error("open failed midway");   // everything opened so far is disposed
  const owned = stack.move();                                         // success: hand ownership to the caller
  return { handles, [Symbol.dispose]: () => owned.dispose() };
}
try { openAll(["x", "y", "bad"]); } catch (err) { log.push(`caught: ${err.message}`); }
{ using group = openAll(["p", "q"]); log.push(`using ${group.handles.length} handles`); }
console.log("DisposableStack:", JSON.stringify(log));

// 5. Cancellation: AbortSignal reasons and error names
// AbortSignal.timeout() uses an UNREFERENCED timer: on its own it does not keep the process alive.
// Awaiting only such a signal at top level ended this script with exit code 13 ("unsettled top-level await")
// the first time it was written, so a referenced keep-alive timer is held while waiting below.
const keepAlive = setInterval(() => {}, 1000);
const ac = new AbortController();
ac.abort();
const aborted = await fetch("http://127.0.0.1:9", { signal: ac.signal }).catch((e) => e);
const timedOut = await new Promise((resolve) => { const s = AbortSignal.timeout(10); s.addEventListener("abort", () => resolve(s.reason)); });
const custom = new AbortController();
custom.abort(new Error("user navigated away"));
let thrown;
try { custom.signal.throwIfAborted(); } catch (e) { thrown = e; }
const any = AbortSignal.any([new AbortController().signal, AbortSignal.timeout(5)]);
await new Promise((r) => any.addEventListener("abort", r));
clearInterval(keepAlive);
const unrefCheck = await import("node:child_process").then(({ spawnSync }) => spawnSync(process.execPath, ["--input-type=module", "-e", "await new Promise((r) => AbortSignal.timeout(50).addEventListener('abort', r)); console.log('reached')"], { encoding: "utf8" }));
console.log("cancellation:", JSON.stringify({
  abortedFetch: `${aborted.name} (${aborted.constructor.name})`,
  timeoutReason: `${timedOut.name} (${timedOut.constructor.name})`,
  customReason: thrown.message,
  anySignalReason: any.reason.name,
  awaitingOnlyATimeoutSignal: `exit ${unrefCheck.status}, printed: ${JSON.stringify(unrefCheck.stdout.trim())}`,
}));
