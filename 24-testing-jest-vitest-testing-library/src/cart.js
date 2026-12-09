// Pure logic: the easiest and most valuable thing to unit-test.
export function createCart() {
  return { items: [], discountPercent: 0 };
}

export function addItem(cart, item) {
  if (!item?.sku) throw new TypeError("item needs a sku");
  const existing = cart.items.find(i => i.sku === item.sku);
  const items = existing
    ? cart.items.map(i => (i.sku === item.sku ? { ...i, qty: i.qty + (item.qty ?? 1) } : i))
    : [...cart.items, { ...item, qty: item.qty ?? 1 }];
  return { ...cart, items };
}

export function removeItem(cart, sku) {
  return { ...cart, items: cart.items.filter(i => i.sku !== sku) };
}

export function applyDiscount(cart, percent) {
  // The table test in jest/cart.test.js caught a bug here: NaN slipped through because every
  // comparison with NaN is false (topic 03 §3.2). Number.isFinite rejects NaN and ±Infinity in one check.
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw new RangeError("percent must be 0–100");
  return { ...cart, discountPercent: percent };
}

export function total(cart) {
  const gross = cart.items.reduce((sum, i) => sum + i.price * i.qty, 0);
  return Math.round(gross * (1 - cart.discountPercent / 100) * 100) / 100;
}

export function itemCount(cart) {
  return cart.items.reduce((n, i) => n + i.qty, 0);
}

export function summary(cart) {
  const lines = cart.items.map(i => `  ${i.name} × ${i.qty} @ $${i.price.toFixed(2)}`);
  return [`Cart: ${itemCount(cart)} item(s)`, ...lines, `  Discount: ${cart.discountPercent}%`, `  Total: $${total(cart).toFixed(2)}`].join("\n");
}
