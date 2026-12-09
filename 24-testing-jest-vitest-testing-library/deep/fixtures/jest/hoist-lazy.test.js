import { basePrice } from "../../lib/pricing.js";
const mockBase = jest.fn(() => 100);
jest.mock("../../lib/pricing.js", () => ({ basePrice: (...args) => mockBase(...args) }));   // read mockBase lazily, at call time
test("uses the mock", () => { expect(basePrice("book")).toBe(100); expect(mockBase).toHaveBeenCalledWith("book"); });
