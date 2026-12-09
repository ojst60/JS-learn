// Node 24 test-runner features: plan, snapshots, mocked timers AND Date, method mocks, todo, per-test timeout.
import { test, describe, mock } from "node:test";
import assert from "node:assert/strict";

describe("runner features", () => {
  test("t.plan fails if the expected number of assertions does not run", (t) => {
    t.plan(2);
    t.assert.equal(1 + 1, 2);
    t.assert.ok(true);
  });

  test("snapshot of a rendered receipt", (t) => {
    const receipt = { items: [{ sku: "123456", qty: 2 }], totalCents: 1998, currency: "USD" };
    t.assert.snapshot(receipt);
  });

  test("mock.timers controls setTimeout AND Date", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: new Date("2026-01-01T00:00:00Z") });
    const fired = [];
    setTimeout(() => fired.push(new Date().toISOString()), 60_000);
    t.mock.timers.tick(60_000);
    t.assert.deepStrictEqual(fired, ["2026-01-01T00:01:00.000Z"]);
  });

  test("mock.method records calls and restores itself", (t) => {
    const api = { fetchPrice: (sku) => 999 };
    const spy = t.mock.method(api, "fetchPrice", () => 123);
    assert.equal(api.fetchPrice("A"), 123);
    assert.equal(spy.mock.callCount(), 1);
    assert.deepEqual(spy.mock.calls[0].arguments, ["A"]);
  });

  test("a todo test runs but does not fail the suite", { todo: "write after the API exists" }, () => {
    throw new Error("not implemented");
  });

  test("per-test timeout", { timeout: 50 }, async () => {
    await new Promise((r) => setTimeout(r, 10));
  });
});

test.skip("skipped tests are reported", () => {});
void mock;
