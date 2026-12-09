// Modern syntax AND modern APIs. Babel transpiles the SYNTAX (?., ??, class fields) for old browsers and,
// with useBuiltIns: "usage", injects core-js polyfills for the APIs (Array.prototype.at, structuredClone, …).
// index.js prints this file's Babel output so you can see exactly what each target needs.
export function describeUser(user) {
  const city = user?.address?.city ?? "unknown";
  const lastTag = user.tags?.at(-1) ?? "none";
  const copy = structuredClone(user);
  const initials = Object.entries(user).map(([k]) => k[0]).join("");
  return { city, lastTag, initials, same: copy !== user };
}

export class Counter {
  #count = 0;                         // private field: syntax transform
  static created = 0;                 // static field
  increment() { return ++this.#count; }
}
