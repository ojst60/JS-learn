import { basePrice } from "../../lib/pricing.js";
const fakePrice = 100;                                                      // const + pure initializer: hoisted WITH the mock
jest.mock("../../lib/pricing.js", () => ({ basePrice: () => fakePrice }));
test("allowed", () => { expect(basePrice("book")).toBe(100); });
