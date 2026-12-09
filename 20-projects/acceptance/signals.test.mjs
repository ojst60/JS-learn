// Acceptance tests for Project 16: a reactive signals library.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { loadProject } from "./helpers.mjs";

const { skip, mod } = await loadProject("signals");

describe("Project 16: signals", { skip }, () => {
  test("signal reads and writes; peek reads without tracking", () => {
    const s = mod.signal(1);
    assert.equal(s.value, 1);
    s.value = 2;
    assert.equal(s.value, 2);
    assert.equal(s.peek(), 2);
  });

  test("computed is lazy and cached", () => {
    const a = mod.signal(2);
    let runs = 0;
    const double = mod.computed(() => { runs++; return a.value * 2; });
    assert.equal(runs, 0, "not computed until read");
    assert.equal(double.value, 4);
    assert.equal(double.value, 4);
    assert.equal(runs, 1, "cached between reads");
    a.value = 5;
    assert.equal(runs, 1, "still lazy after a dependency changes");
    assert.equal(double.value, 10);
    assert.equal(runs, 2);
  });

  test("effect runs immediately, re-runs on change, and stops when disposed", () => {
    const a = mod.signal("x");
    const seen = [];
    const dispose = mod.effect(() => { seen.push(a.value); });
    a.value = "y";
    dispose();
    a.value = "z";
    assert.deepEqual(seen, ["x", "y"]);
  });

  test("setting the same value does not notify", () => {
    const a = mod.signal(1);
    let runs = 0;
    mod.effect(() => { a.value; runs++; });
    a.value = 1;
    assert.equal(runs, 1);
  });

  test("dependencies are dynamic: only signals read in the last run are tracked", () => {
    const useA = mod.signal(true), a = mod.signal("a1"), b = mod.signal("b1");
    const seen = [];
    mod.effect(() => { seen.push(useA.value ? a.value : b.value); });
    b.value = "b2";                    // not read yet: no re-run
    useA.value = false;                // now reads b
    a.value = "a2";                    // no longer read: no re-run
    b.value = "b3";
    assert.deepEqual(seen, ["a1", "b2", "b3"]);
  });

  test("diamond dependencies are glitch-free: one consistent re-run per change", () => {
    const a = mod.signal(1);
    const b = mod.computed(() => a.value * 2);
    const c = mod.computed(() => a.value + 1);
    let dRuns = 0;
    const d = mod.computed(() => { dRuns++; return b.value + c.value; });
    const seen = [];
    mod.effect(() => { seen.push(d.value); });
    a.value = 2;
    a.value = 3;
    assert.deepEqual(seen, [4, 7, 10], "never an inconsistent intermediate value");
    assert.equal(dRuns, 3, "d recomputed exactly once per change");
  });

  test("batch defers effects until the end and returns the callback's result", () => {
    const first = mod.signal("Ada"), last = mod.signal("Lovelace");
    const seen = [];
    mod.effect(() => { seen.push(`${first.value} ${last.value}`); });
    const result = mod.batch(() => { first.value = "Grace"; last.value = "Hopper"; return "done"; });
    assert.equal(result, "done");
    assert.deepEqual(seen, ["Ada Lovelace", "Grace Hopper"]);
  });

  test("peek inside an effect does not create a dependency", () => {
    const a = mod.signal(1), b = mod.signal(10);
    const seen = [];
    mod.effect(() => { seen.push(a.value + b.peek()); });
    b.value = 20;
    a.value = 2;
    assert.deepEqual(seen, [11, 22]);
  });
});
