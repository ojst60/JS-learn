// README §18: fake timers in depth (Jest 29 "modern" timers = @sinonjs/fake-timers).
import { recorder } from "../lib/record.cjs";
import { retry } from "../lib/retry.js";

const record = recorder("jest-timers");
afterEach(() => jest.useRealTimers());

const failTwice = () => { let calls = 0; const fn = jest.fn(async () => { calls++; if (calls < 3) throw new Error(`fail ${calls}`); return "ok"; }); return fn; };

test("synchronous advance cannot get past an await", async () => {
  jest.useFakeTimers();
  const fn = failTwice();
  const result = retry(fn, { retries: 3, delay: 100 });
  jest.advanceTimersByTime(10_000);                 // fires nothing: the first sleep has not been scheduled yet
  const afterSync = fn.mock.calls.length;
  await jest.advanceTimersByTimeAsync(10_000);      // advances, and lets promise callbacks run between timers
  record(`retry with backoff: attempts after advanceTimersByTime(10s) = ${afterSync}; after advanceTimersByTimeAsync(10s) = ${fn.mock.calls.length}, result ${await result}`);
});

test("what modern fake timers replace", async () => {
  const before = { now: Date.now(), perf: performance.now() };
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2030-01-01T00:00:00Z"));
  const seen = [];
  process.nextTick(() => seen.push("nextTick"));
  queueMicrotask(() => seen.push("queueMicrotask"));
  Promise.resolve().then(() => seen.push("promise.then"));
  setTimeout(() => seen.push("setTimeout 0"), 0);
  await new Promise((r) => jest.requireActual("timers").setImmediate(r));       // a REAL macrotask turn
  record(`after a real event-loop turn, ran: ${JSON.stringify(seen)}`);
  jest.runAllTicks();
  record(`after jest.runAllTicks(): ${JSON.stringify(seen)}`);
  jest.runAllTimers();
  record(`after jest.runAllTimers(): ${JSON.stringify(seen)}`);
  record(`Date.now() = ${new Date(Date.now()).toISOString()}; performance.now() jumped from ${before.perf.toFixed(0)} to ${performance.now().toFixed(0)} (faked too)`);
});

test("doNotFake keeps selected APIs real", async () => {
  jest.useFakeTimers({ doNotFake: ["nextTick", "queueMicrotask"] });
  const seen = [];
  process.nextTick(() => seen.push("nextTick"));
  queueMicrotask(() => seen.push("queueMicrotask"));
  await new Promise((r) => jest.requireActual("timers").setImmediate(r));     // the same real event-loop turn as above
  record(`with doNotFake ["nextTick","queueMicrotask"], after the same real turn: ran ${JSON.stringify(seen)} without advancing`);
});

test("timers left pending at the end of a test", () => {
  jest.useFakeTimers();
  setTimeout(() => {}, 5_000);
  setInterval(() => {}, 1_000);
  record(`jest.getTimerCount() before cleanup = ${jest.getTimerCount()}; jest.runAllTimers() with an interval → ${(() => { try { jest.runAllTimers(); return "ran"; } catch (e) { return e.message.split("\n")[0]; } })()}`);
  jest.clearAllTimers();
});
