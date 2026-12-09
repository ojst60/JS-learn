// =====================================================================
// §9 The same tests in Vitest. Differences: explicit imports, vi instead of jest, native ESM.
// Run: npx vitest run vitest/cart.test.js
// =====================================================================
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addItem, applyDiscount, createCart, total } from "../src/cart.js";
import { debounce } from "../src/debounce.js";
import { greeting } from "../src/format.js";

const novel = { sku: "A", name: "Novel", price: 20 };

describe("cart (vitest)", () => {
  let cart;
  beforeEach(() => { cart = createCart(); });

  it("adds items immutably", () => {
    const next = addItem(cart, novel);
    expect(next).not.toBe(cart);
    expect(next.items).toEqual([{ ...novel, qty: 1 }]);
  });

  it.each([[0, 20], [50, 10], [100, 0]])("discount %i%% → %d", (pct, expected) => {
    expect(total(applyDiscount(addItem(cart, novel), pct))).toBe(expected);
  });

  it("rejects bad discounts", () => {
    expect(() => applyDiscount(cart, 101)).toThrowError(RangeError);
  });
});

describe("timers and spies (vitest)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("debounce with vi.fn and advanceTimersByTime", () => {
    const fn = vi.fn();
    const d = debounce(fn, 100);
    d("x"); d("y");
    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledOnce();              // vitest-only sugar
    expect(fn).toHaveBeenLastCalledWith("y");
  });

  it("system time", () => {
    vi.setSystemTime(new Date(2024, 10, 12, 8));
    expect(greeting("Ada")).toBe("Good morning, Ada");
  });

  it("spyOn with mockImplementation", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    console.log("hidden");
    expect(spy).toHaveBeenCalledWith("hidden");
  });
});
