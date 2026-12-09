export function formatPrice(amount, currency = "USD", locale = "en-US") {
  if (!Number.isFinite(amount))
    throw new TypeError(`formatPrice: amount must be a finite number, got ${amount}`);
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount);
}

export function slugify(text) {
  return String(text)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "") // strip combining marks left by NFKD (é → e + U+0301)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
