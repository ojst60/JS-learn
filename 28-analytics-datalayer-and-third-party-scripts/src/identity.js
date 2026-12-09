// §9 Identity without PII: hash normalized identifiers; keep a session id in a cookie shared across apps
// on the same domain so one visit stays one session when the user moves from catalog to product page to cart to order.
export async function sha256Hex(text, cryptoImpl = globalThis.crypto) {
  const normalized = text.trim().toLowerCase();                     // "Ada@Example.com " and "ada@example.com" must hash the same
  const bytes = new TextEncoder().encode(normalized);
  const digest = await cryptoImpl.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

// Returns hashed customer data with absent keys for unknowns, never nulls (schema-compatible)
export async function hashedCustomer({ customerId, email, firstName, lastName } = {}) {
  const out = { loggedIn: Boolean(customerId) };
  if (customerId) out.customerId = customerId;
  if (email) out.hashedEmail = await sha256Hex(email);
  if (firstName) out.hashedGivenName = await sha256Hex(firstName);
  if (lastName) out.hashedFamilyName = await sha256Hex(lastName);
  return out;
}

export function getOrCreateSessionId(doc, { name = "sid", ttlMinutes = 30, randomId = () => globalThis.crypto.randomUUID() } = {}) {
  const existing = doc.cookie.split("; ").find(c => c.startsWith(name + "="))?.slice(name.length + 1);
  const id = existing || randomId();
  // Refresh the expiry on every page: a session ends after `ttlMinutes` of inactivity
  doc.cookie = `${name}=${id}; Max-Age=${ttlMinutes * 60}; Path=/; SameSite=Lax`;
  return id;
}
