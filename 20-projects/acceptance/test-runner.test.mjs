// Acceptance tests for Project 15: a test runner. Run: node --test "20-projects/acceptance/*.test.mjs"
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { loadProject } from "./helpers.mjs";

const { skip, mod } = await loadProject("test-runner");

describe("Project 15: test runner", { skip }, () => {
  test("counts passing and failing synchronous tests and names them 'suite > test'", async () => {
    const r = mod.createRunner();
    r.describe("math", () => {
      r.it("adds", () => { if (1 + 1 !== 2) throw new Error("bad"); });
      r.it("fails", () => { throw new Error("expected failure"); });
    });
    const report = await r.run();
    assert.equal(report.passed, 1);
    assert.equal(report.failed, 1);
    assert.deepEqual(report.results.map((x) => [x.name, x.status]), [["math > adds", "passed"], ["math > fails", "failed"]]);
    assert.equal(report.results[1].error.message, "expected failure");
    assert.equal(typeof report.results[0].durationMs, "number");
  });

  test("awaits async tests and treats a rejection as a failure", async () => {
    const r = mod.createRunner();
    r.it("resolves", async () => { await new Promise((res) => setTimeout(res, 5)); });
    r.it("rejects", async () => { await new Promise((res) => setTimeout(res, 5)); throw new Error("async boom"); });
    const report = await r.run();
    assert.deepEqual(report.results.map((x) => x.status), ["passed", "failed"]);
    assert.match(report.results[1].error.message, /async boom/);
  });

  test("fails a test that exceeds the timeout, then carries on", async () => {
    const r = mod.createRunner({ timeoutMs: 50 });
    r.it("hangs", () => new Promise(() => {}));
    r.it("after the hang", () => {});
    const t0 = performance.now();
    const report = await r.run();
    assert.ok(performance.now() - t0 < 1000, "the runner must not wait forever");
    assert.equal(report.results[0].status, "failed");
    assert.match(report.results[0].error.message, /timeout/i);
    assert.equal(report.results[1].status, "passed");
  });

  test("runs beforeEach outer → inner and afterEach inner → outer, even when the test fails", async () => {
    const r = mod.createRunner();
    const log = [];
    r.describe("outer", () => {
      r.beforeEach(() => log.push("outer before"));
      r.afterEach(() => log.push("outer after"));
      r.describe("inner", () => {
        r.beforeEach(() => log.push("inner before"));
        r.afterEach(() => log.push("inner after"));
        r.it("test", () => { log.push("test"); throw new Error("x"); });
      });
    });
    await r.run();
    assert.deepEqual(log, ["outer before", "inner before", "test", "inner after", "outer after"]);
  });

  test("hooks only apply inside their describe block", async () => {
    const r = mod.createRunner();
    const log = [];
    r.describe("a", () => { r.beforeEach(() => log.push("a hook")); r.it("a1", () => log.push("a1")); });
    r.it("top", () => log.push("top"));
    await r.run();
    assert.deepEqual(log, ["a hook", "a1", "top"]);
  });

  test("skips tests marked { skip: true } without running them", async () => {
    const r = mod.createRunner();
    let ran = false;
    r.it("skipped", () => { ran = true; }, { skip: true });
    const report = await r.run();
    assert.equal(ran, false);
    assert.equal(report.skipped, 1);
    assert.equal(report.results[0].status, "skipped");
  });

  test("reports results in definition order across nested suites", async () => {
    const r = mod.createRunner();
    r.it("first", () => {});
    r.describe("s", () => { r.it("second", () => {}); r.describe("t", () => r.it("third", () => {})); });
    r.it("fourth", () => {});
    const report = await r.run();
    assert.deepEqual(report.results.map((x) => x.name), ["first", "s > second", "s > t > third", "fourth"]);
  });
});
