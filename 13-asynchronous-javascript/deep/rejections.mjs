// Run by index.js: node deep/rejections.mjs <case>
// Each case runs in its own process because the default unhandled-rejection mode kills the process.
const which = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (which === "late-catch") {
  const p = Promise.reject(new Error("rejected now, handled 10 ms later"));
  setTimeout(() => p.catch(() => console.log("caught it, but too late")), 10);
  await sleep(50);
  console.log("still alive");
}

if (which === "same-tick-catch") {
  const p = Promise.reject(new Error("rejected"));
  await null;                                 // one microtask later is still fine
  p.catch(() => console.log("caught within the same turn: fine"));
  await sleep(20);
  console.log("still alive");
}

if (which === "for-await-footgun") {
  const slow = sleep(30).then(() => "slow ok");
  const failsFast = sleep(5).then(() => { throw new Error("second promise rejected while the loop waited on the first"); });
  try {
    for await (const v of [slow, failsFast]) console.log("got", v);
  } catch (e) {
    console.log("loop caught:", e.message);
  }
  console.log("end of script");
}

if (which === "promise-all-safe") {
  const slow = sleep(30).then(() => "slow ok");
  const failsFast = sleep(5).then(() => { throw new Error("second promise rejected"); });
  try { for (const v of await Promise.all([slow, failsFast])) console.log("got", v); }
  catch (e) { console.log("Promise.all caught:", e.message); }
  console.log("end of script");
}
