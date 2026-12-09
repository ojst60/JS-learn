// Two tests that pass only in file order, because they share module-level state. Classic flakiness.
import { test } from "node:test";
import assert from "node:assert/strict";

const cart = [];

test("A adds an item", () => {
  cart.push("book");
  assert.equal(cart.length, 1);
});

test("B expects the item from A to be there", () => {
  assert.deepEqual(cart, ["book"]);
});
