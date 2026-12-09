const cart = [];                                          // shared mutable state between tests
test("starts empty", () => { expect(cart).toHaveLength(0); });
test("adds an item", () => { cart.push("book"); expect(cart).toHaveLength(1); });
test("unrelated", () => { expect(1).toBe(1); });
