// A module whose functions call each other: shows what module mocks and spies can and cannot intercept.
export function basePrice(sku) {
  return sku === "book" ? 10 : 5;
}
export function priceWithTax(sku) {
  return basePrice(sku) * 1.2;          // a call to the LOCAL binding, not to the module's export object
}
