// =====================================================================
// §6 Snapshots: the first run writes jest/__snapshots__/snapshot.test.js.snap; later runs compare.
// Update deliberately with `npx jest -u` after reviewing the diff. Never update blindly.
// =====================================================================
import { render } from "@testing-library/react";
import { addItem, applyDiscount, createCart, summary } from "../src/cart.js";
import { Counter } from "../src/components/Counter.jsx";

it("cart summary text is stable", () => {
  const cart = applyDiscount(addItem(addItem(createCart(), { sku: "A", name: "Novel", price: 20 }), { sku: "B", name: "Atlas", price: 50 }), 10);
  expect(summary(cart)).toMatchSnapshot();
});

it("inline snapshot lives in the test file", () => {
  const cart = addItem(createCart(), { sku: "A", name: "Novel", price: 20 });
  expect(summary(cart)).toMatchInlineSnapshot(`
"Cart: 1 item(s)
  Novel × 1 @ $20.00
  Discount: 0%
  Total: $20.00"
`);
});

it("component markup snapshot (use sparingly: brittle, and it tests nothing specific)", () => {
  const { container } = render(<Counter initial={2} />);
  expect(container.firstChild).toMatchSnapshot();
});
