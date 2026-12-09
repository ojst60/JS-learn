// =====================================================================
// §2–3 Jest basics: describe/it, matchers, each, hooks, errors.
// Run: npx jest jest/cart.test.js
// =====================================================================
import { addItem, applyDiscount, createCart, itemCount, removeItem, summary, total } from "../src/cart.js";

const novel = { sku: "A", name: "Novel", price: 20 };
const atlas = { sku: "B", name: "Atlas", price: 50 };

describe("cart", () => {
  let cart;
  beforeEach(() => {
    cart = createCart();                       // fresh state for every test: tests must not share state
  });

  it("starts empty", () => {
    expect(cart.items).toEqual([]);            // toEqual: deep structural equality
    expect(cart.items).toHaveLength(0);
    expect(total(cart)).toBe(0);               // toBe: Object.is (use for primitives and identity)
  });

  it("adds items immutably", () => {
    const next = addItem(cart, novel);
    expect(next).not.toBe(cart);               // a new object…
    expect(cart.items).toHaveLength(0);        // …and the original is untouched
    expect(next.items[0]).toEqual({ ...novel, qty: 1 });
    expect(next.items[0]).toMatchObject({ sku: "A" });          // partial match
    expect(next.items).toEqual([expect.objectContaining({ name: "Novel" })]);   // asymmetric matcher
  });

  it("increments quantity for a repeated sku", () => {
    const next = addItem(addItem(cart, novel), { ...novel, qty: 2 });
    expect(next.items).toHaveLength(1);
    expect(itemCount(next)).toBe(3);
  });

  it("removes by sku and ignores unknown skus", () => {
    const withBoth = addItem(addItem(cart, novel), atlas);
    expect(removeItem(withBoth, "A").items.map(i => i.sku)).toEqual(["B"]);
    expect(removeItem(withBoth, "ZZZ").items).toHaveLength(2);
  });

  it("rejects items without a sku", () => {
    expect(() => addItem(cart, { name: "nope" })).toThrow(TypeError);
    expect(() => addItem(cart, {})).toThrow("item needs a sku");    // substring match on the message
  });

  // Table-driven tests: one case per row, with a readable name
  it.each([
    [0, 70],
    [10, 63],
    [50, 35],
    [100, 0],
  ])("applies %i%% discount → total %d", (percent, expected) => {
    const withBoth = addItem(addItem(cart, novel), atlas);
    expect(total(applyDiscount(withBoth, percent))).toBe(expected);
  });

  it.each([-1, 101, "10", NaN])("rejects discount %p", bad => {
    expect(() => applyDiscount(cart, bad)).toThrow(RangeError);
  });

  it("rounds totals to cents", () => {
    const next = addItem(cart, { sku: "C", name: "Odd", price: 0.1 });
    expect(total(addItem(next, { sku: "D", name: "Odd2", price: 0.2 }))).toBe(0.3);   // 0.1 + 0.2 handled by rounding
    expect(total(applyDiscount(addItem(cart, { sku: "E", name: "X", price: 19.99 }), 33))).toBeCloseTo(13.39, 2);
  });

  it("produces a readable summary", () => {
    const withBoth = applyDiscount(addItem(addItem(cart, novel), atlas), 10);
    expect(summary(withBoth)).toMatch(/Total: \$63\.00$/);
    expect(summary(withBoth)).toContain("Atlas × 1");
  });

  it.todo("merges carts");                    // shows up in the report as a reminder
});
