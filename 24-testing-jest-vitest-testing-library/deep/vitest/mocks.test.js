// README §17 / §21: the same mock experiments in Vitest 4 (native ESM, no Babel).
import { test, expect, vi, describe } from "vitest";
import { createRequire } from "node:module";
import * as pricing from "../lib/pricing.js";
const require = createRequire(import.meta.url);
const record = require("../lib/record.cjs").recorder("vitest-mocks");

const fetchUser = vi.fn();
describe("once-values queued in one test", () => {
  test("test 1 queues two values and consumes one", () => {
    fetchUser.mockReturnValueOnce("A").mockReturnValueOnce("B");
    expect(fetchUser()).toBe("A");
  });
  test("test 2 calls the 'same' mock again", () => {
    record(`clearMocks + restoreMocks: test 2 got ${JSON.stringify(fetchUser())} from a mockReturnValueOnce queued in test 1`);
  });
});

test("vi.spyOn on an ES module namespace", () => {
  let outcome;
  try { vi.spyOn(pricing, "basePrice").mockReturnValue(100); outcome = `allowed: basePrice("book") = ${pricing.basePrice("book")}, priceWithTax("book") = ${pricing.priceWithTax("book")}`; }
  catch (e) { outcome = `${e.constructor.name}: ${e.message.split("\n")[0]}`; }
  record(`vi.spyOn(namespace, "basePrice") → ${outcome}`);
});

test("what vi.useFakeTimers() replaces by default", async () => {
  const realSetImmediate = globalThis.setImmediate;
  const perfBefore = performance.now();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2030-01-01T00:00:00Z"));
  const seen = [];
  process.nextTick(() => seen.push("nextTick"));
  queueMicrotask(() => seen.push("queueMicrotask"));
  setTimeout(() => seen.push("setTimeout 0"), 0);
  await new Promise((r) => realSetImmediate(r));
  record(`Vitest defaults, after a real event-loop turn: ran ${JSON.stringify(seen)}; Date ${new Date().toISOString()}; performance.now ${performance.now() < perfBefore ? "faked" : "real"}`);
  vi.useRealTimers();
});
