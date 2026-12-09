// The boundary tests a careful tester adds. Kept separate so the demo can show what they catch.
import { test } from "node:test";
import assert from "node:assert/strict";

const { shippingFee, discount } = await import(process.env.PRICING_PATH ?? new URL("../lib/pricing.mjs", import.meta.url).href);

test("exactly $50.00 gets free shipping", () => assert.equal(shippingFee(5000), 0));
test("one cent under $50.00 pays shipping", () => assert.equal(shippingFee(4999), 399));
test("exactly $100.00 gets no discount", () => assert.equal(discount(10000), 0));
test("one cent over $100.00 gets a discount", () => assert.equal(discount(10001), 1000));
