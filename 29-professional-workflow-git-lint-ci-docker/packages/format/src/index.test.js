import assert from "node:assert/strict";
import { test } from "node:test";
import { formatPrice, slugify } from "./index.js";

test("formatPrice formats USD", () => {
  assert.equal(formatPrice(19.99), "$19.99");
});

test("formatPrice rejects non-numbers", () => {
  assert.throws(() => formatPrice("19.99"), /finite number/);
});

test("slugify strips accents and punctuation", () => {
  assert.equal(slugify("  Crème Brûlée & Co.  "), "creme-brulee-co");
});
