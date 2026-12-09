// A small module with a deliberate, realistic bug, used by the coverage, mutation and property demos.
// All amounts are integer cents.

export function lineTotal(unitCents, quantity) {
  if (!Number.isInteger(unitCents) || unitCents < 0) throw new RangeError("unitCents must be a non-negative integer");
  if (!Number.isInteger(quantity) || quantity < 1) throw new RangeError("quantity must be a positive integer");
  return unitCents * quantity;
}

// Business rule: orders of $50.00 (5000¢) OR MORE get free shipping; otherwise shipping costs 399¢.
export function shippingFee(subtotalCents) {
  return subtotalCents > 5000 ? 0 : 399;            // BUG: should be >=, so exactly $50.00 is charged shipping
}

// Business rule: 10% off orders over $100.00, rounded to the nearest cent.
export function discount(subtotalCents) {
  if (subtotalCents > 10000) return Math.round(subtotalCents * 0.1);
  return 0;
}

export function orderTotal(lines) {
  const subtotal = lines.reduce((sum, l) => sum + lineTotal(l.unitCents, l.quantity), 0);
  return subtotal - discount(subtotal) + shippingFee(subtotal);
}
