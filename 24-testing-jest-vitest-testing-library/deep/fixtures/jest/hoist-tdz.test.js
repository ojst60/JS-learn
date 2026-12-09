import { basePrice } from "../../lib/pricing.js";
const mockBase = jest.fn(() => 100);                                        // allowed name, but not hoisted
jest.mock("../../lib/pricing.js", () => ({ basePrice: mockBase }));         // factory runs when the import is required: before this const
test("uses the mock", () => { expect(basePrice("book")).toBe(100); });
