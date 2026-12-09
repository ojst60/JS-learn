// jest.mock is hoisted above the imports by babel-plugin-jest-hoist, so the import below receives the mock.
import { recorder } from "../lib/record.cjs";
import { basePrice, priceWithTax } from "../lib/pricing.js";
jest.mock("../lib/pricing.js", () => ({
  ...jest.requireActual("../lib/pricing.js"),
  basePrice: jest.fn(() => 100),
}));

test("partial module mock: the replaced export, and the real function that calls it", () => {
  recorder("jest-automock")(`partial mock with requireActual: basePrice("book") = ${basePrice("book")}, priceWithTax("book") = ${priceWithTax("book")} (the real priceWithTax calls the real, unmocked basePrice)`);
});
