// Example-based tests that reach 100% line coverage of pricing.mjs and still miss its bug.
// PRICING_PATH lets the mutation tester point these tests at a mutated copy.
import { test } from "node:test";
import assert from "node:assert/strict";

const { lineTotal, shippingFee, discount, orderTotal } = await import(process.env.PRICING_PATH ?? new URL("../lib/pricing.mjs", import.meta.url).href);

test("lineTotal multiplies", () => assert.equal(lineTotal(250, 4), 1000));
test("lineTotal rejects bad input", () => {
  assert.throws(() => lineTotal(-1, 1), RangeError);
  assert.throws(() => lineTotal(1, 0), RangeError);
});
test("small orders pay delivery", () => assert.equal(shippingFee(1000), 399));
test("big orders get free shipping", () => assert.equal(shippingFee(8000), 0));
test("discount over $100", () => assert.equal(discount(20000), 2000));
test("no discount for small orders", () => assert.equal(discount(500), 0));
test("orderTotal combines everything", () => assert.equal(orderTotal([{ unitCents: 6000, quantity: 2 }]), 12000 - 1200 + 0));
