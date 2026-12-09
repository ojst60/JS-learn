"use strict";
// =====================================================================
// 19. A real test file for calculator.js
// Run:  node --test "19-testing-debugging-and-tooling/*.test.js"
//   or  node --test 19-testing-debugging-and-tooling/calculator.test.js
// Try:  node --test --watch "19-testing-debugging-and-tooling/*.test.js"
//       node --test --test-name-pattern="divide" "19-testing-debugging-and-tooling/*.test.js"
// NOT:  node --test 19-testing-debugging-and-tooling/   (that resolves to index.js, not the tests)
// =====================================================================

const { test, describe, it, beforeEach, mock } = require("node:test");
const assert = require("node:assert/strict");
const { add, subtract, divide, greeting, delayedDouble, notifyAll } = require("./calculator.js");


// §2.1 The simplest test
test("add sums two numbers", () => {
  assert.equal(add(2, 3), 5);
});

test("add handles negatives and decimals", () => {
  assert.equal(add(-2, 3), 1);
  assert.equal(add(0.1, 0.2), 0.30000000000000004);   // floating point is a fact; the test documents it
});

test("subtract", () => {
  assert.equal(subtract(10, 4), 6);
});


// §2.2 describe / it / beforeEach
describe("divide", () => {
  let inputs;
  beforeEach(() => {
    inputs = { a: 10, b: 2 };          // fresh for every test
  });

  it("divides", () => {
    assert.equal(divide(inputs.a, inputs.b), 5);
  });

  it("returns decimals", () => {
    assert.equal(divide(1, 4), 0.25);
  });

  it("throws RangeError on zero divisor", () => {
    assert.throws(() => divide(1, 0), RangeError);
    assert.throws(() => divide(1, 0), /zero/);
    assert.throws(() => divide(1, 0), { name: "RangeError", message: "Cannot divide by zero" });
  });

  it("throws TypeError on non-numbers", () => {
    assert.throws(() => divide("10", 2), TypeError);
  });

  it.todo("handles Infinity");           // placeholder, shown in output
});


// §5.1 Dependency injection: control time
describe("greeting", () => {
  const at = hour => () => new Date(2024, 0, 1, hour);
  it("morning before 12", () => assert.equal(greeting("Ada", { now: at(9) }), "Good morning, Ada"));
  it("afternoon 12–17", () => assert.equal(greeting("Ada", { now: at(15) }), "Good afternoon, Ada"));
  it("evening from 18", () => assert.equal(greeting("Ada", { now: at(20) }), "Good evening, Ada"));
});


// §2.4 Async
test("delayedDouble resolves", async () => {
  assert.equal(await delayedDouble(21, 1), 42);
});

test("assert.rejects for failing promises", async () => {
  await assert.rejects(Promise.reject(new Error("nope")), { message: "nope" });
});


// §5.2 Spies with mock.fn
test("notifyAll sends only to active users", () => {
  const send = mock.fn();
  const users = [
    { email: "a@x.com", active: true },
    { email: "b@x.com", active: false },
    { email: "c@x.com", active: true },
  ];
  const count = notifyAll(users, send, "hello");
  assert.equal(count, 2);
  assert.equal(send.mock.callCount(), 2);
  assert.deepEqual(send.mock.calls[0].arguments, ["a@x.com", "hello"]);
  assert.deepEqual(send.mock.calls[1].arguments, ["c@x.com", "hello"]);
});


// §5.3 Fake timers
test("fake timers make delayedDouble instant", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const p = delayedDouble(5, 10_000);        // would take 10 seconds for real
  t.mock.timers.tick(10_000);
  assert.equal(await p, 10);
});


// §2.5 Subtests
test("deepEqual on structures", async (t) => {
  await t.test("arrays", () => assert.deepEqual([1, [2, 3]], [1, [2, 3]]));
  await t.test("objects ignore key order", () => assert.deepEqual({ a: 1, b: 2 }, { b: 2, a: 1 }));
  await t.test("Maps and Sets", () => assert.deepEqual(new Map([[1, new Set([2])]]), new Map([[1, new Set([2])]])));
});
