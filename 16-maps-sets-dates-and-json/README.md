# 16. Map, Set, WeakMap, Date, JSON, and Binary Data

**What you will learn:** the keyed collections `Map` and `Set` and when they beat objects and arrays, the weak collections and garbage collection, how `Date` works and all the ways it bites, formatting dates for humans with `Intl`, JSON in full detail including custom serialization of Maps, Sets, and Dates, `structuredClone`, and the basics of binary data (`ArrayBuffer`, typed arrays, `Buffer`, `TextEncoder`).

**Prerequisites:** topics 01–15.

**How this topic is organised:** §1–§11 are the foundations, with their own cheat sheet and exercises. §12–§19 are the expert layer: Map and Set semantics, size limits and measured cost against objects, ES2025 set methods with set-like arguments, WeakMap ephemerons, the Date time value and its parsing rules, daylight saving time in a fixed zone, `Intl` date formatting across zones and calendars, and how to store and compare time.

---

## 1. Map

A `Map` holds key–value pairs like an object, but with important differences: **any value can be a key**, insertion order is preserved, there are no inherited keys, and it has a `size`.

### 1.1 API

```js
const m = new Map();
m.set("name", "Ada");          // returns the map, so you can chain
m.set(42, "a number key").set(true, "a boolean key");
m.get("name");                 // "Ada"
m.get("missing");              // undefined
m.has(42);                     // true
m.delete(42);                  // true (false if not present)
m.size;                        // 2
m.clear();                     // empty it

// From an iterable of [key, value] pairs
const m2 = new Map([["a", 1], ["b", 2]]);
const m3 = new Map(Object.entries({ a: 1, b: 2 }));
```

`get` on a missing key gives `undefined`, same as objects. There's no default-value feature; use `m.get(k) ?? default` or the pattern `if (!m.has(k)) m.set(k, initial)`.

### 1.2 Keys

Keys are compared with **SameValueZero**: like `===` but `NaN` equals `NaN`. Objects are keys by **identity**.

```js
const objKey = { id: 1 };
const m = new Map();
m.set(objKey, "value");
m.get(objKey);               // "value"
m.get({ id: 1 });            // undefined — different object
m.set(NaN, "nan");
m.get(NaN);                  // "nan"
m.set(0, "zero");
m.get(-0);                   // "zero" (0 and -0 are the same key)
m.set("1", "string").set(1, "number");
m.size;                      // distinct keys — no stringification, unlike objects
```

### 1.3 Iteration

Maps are iterable, in insertion order, yielding `[key, value]` pairs.

```js
for (const [key, value] of m) { ... }
for (const key of m.keys()) { ... }
for (const value of m.values()) { ... }
for (const [k, v] of m.entries()) { ... }   // same as iterating m directly
m.forEach((value, key) => { ... });        // note: value first, like Array.forEach

[...m];                 // array of [k, v] pairs
[...m.keys()];
Array.from(m.values());
```

No `map`/`filter` directly: convert to an array first, or use iterator helpers (`m.values().filter(...)`).

### 1.4 Converting

```js
// Object → Map
new Map(Object.entries(obj));
// Map → Object (keys become strings)
Object.fromEntries(map);
// Map → JSON
JSON.stringify([...map]);                       // '[["a",1],["b",2]]'
JSON.stringify(Object.fromEntries(map));        // '{"a":1,"b":2}' (if keys are strings)
// JSON → Map
new Map(JSON.parse(text));
```

`JSON.stringify(map)` gives `"{}"`. Always convert first.

### 1.5 Patterns

```js
// Counting
const counts = new Map();
for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);

// Grouping
const byRole = new Map();
for (const u of users) {
  if (!byRole.has(u.role)) byRole.set(u.role, []);
  byRole.get(u.role).push(u);
}
// ES2024:
const byRole2 = Map.groupBy(users, u => u.role);

// Cache keyed by object
const cache = new Map();
function expensive(obj) {
  if (!cache.has(obj)) cache.set(obj, compute(obj));
  return cache.get(obj);
}

// Lookup table
const statusText = new Map([[200, "OK"], [404, "Not Found"]]);
statusText.get(code) ?? "Unknown";

// Ordered "LRU-ish": delete + re-set moves a key to the end
m.delete(k); m.set(k, v);
const oldest = m.keys().next().value;
```

### 1.6 Map vs Object

| | Object | Map |
|---|---|---|
| Key types | string, symbol | anything |
| Accidental inherited keys | yes (`toString`, `constructor`) | no |
| Order | integer keys first, then insertion | insertion |
| Size | `Object.keys(o).length` | `.size` |
| Iterate | `Object.entries` | directly |
| JSON | native | convert |
| Performance for frequent add/delete | worse | better |
| Literal syntax, destructuring, spread | yes | no |
| Shape of a record (fixed fields) | ideal | overkill |

Rule: **records with known fields → object. Dynamic lookup tables → Map.**

---

## 2. Set

A `Set` is a collection of **unique** values, in insertion order.

### 2.1 API

```js
const s = new Set([1, 2, 2, 3]);   // Set {1, 2, 3} — duplicates dropped
s.add(4).add(4);                   // chainable; second add is a no-op
s.has(2);                          // true
s.delete(2);                       // true
s.size;                            // 3
s.clear();
```

Uniqueness uses SameValueZero (so `NaN` is deduplicated; objects by identity).

### 2.2 Iteration

```js
for (const v of s) { ... }
s.forEach(v => { ... });
[...s];                 // to array
s.values();             // iterator (keys() and entries() exist for Map-compatibility)
```

### 2.3 Set operations (ES2025, Node 22+)

```js
const a = new Set([1, 2, 3]), b = new Set([2, 3, 4]);
a.union(b);                  // Set {1, 2, 3, 4}
a.intersection(b);           // Set {2, 3}
a.difference(b);             // Set {1}
a.symmetricDifference(b);    // Set {1, 4}
a.isSubsetOf(b);             // false
a.isSupersetOf(new Set([1])); // true
a.isDisjointFrom(new Set([9])); // true
```

Manual versions for older environments:

```js
const union = (a, b) => new Set([...a, ...b]);
const intersection = (a, b) => new Set([...a].filter(x => b.has(x)));
const difference = (a, b) => new Set([...a].filter(x => !b.has(x)));
```

### 2.4 Patterns

```js
[...new Set(arr)];                            // dedupe an array
new Set(arr).size === arr.length;             // has duplicates?
const seen = new Set();                        // track visited
for (const x of items) { if (seen.has(x.id)) continue; seen.add(x.id); ... }
const allowed = new Set(["admin", "editor"]);  // fast membership test: O(1) vs Array.includes O(n)
allowed.has(user.role);
```

Use a `Set` whenever you're asking "have I seen this?" or "is this one of these?" more than a handful of times. `Array.includes` is fine for small, one-off checks.

---

## 3. WeakMap and WeakSet

**Weak** collections hold their keys (WeakMap) or values (WeakSet) **weakly**: they don't prevent garbage collection. If the only reference to an object is as a WeakMap key, the object (and its entry) can be collected.

Rules:

- Keys/values must be **objects** (or non-registered symbols), not primitives.
- **Not iterable**, no `size`, no `clear`. You can't list what's inside (because entries can vanish at any time).
- API: `set`, `get`, `has`, `delete` (WeakMap); `add`, `has`, `delete` (WeakSet).

### Use cases

```js
// 1. Private data per object, without leaking when the object dies
const privateData = new WeakMap();
class Person {
  constructor(name) { privateData.set(this, { name }); }
  get name() { return privateData.get(this).name; }
}
// (Today `#private` fields do this; WeakMap was the pre-2022 way and still works for objects you don't own.)

// 2. Caching derived data for objects
const areaCache = new WeakMap();
function area(shape) {
  if (!areaCache.has(shape)) areaCache.set(shape, computeArea(shape));
  return areaCache.get(shape);
}
// when `shape` is garbage collected, so is its cache entry. A Map would leak.

// 3. Marking objects without modifying them
const processed = new WeakSet();
function process(obj) {
  if (processed.has(obj)) return;
  processed.add(obj);
  ...
}
```

### WeakRef and FinalizationRegistry

`new WeakRef(obj).deref()` gives the object or `undefined` if collected. `FinalizationRegistry` runs a callback after an object is collected. Both are for advanced caching; GC timing is unpredictable, so don't build logic that depends on when collection happens.

---

## 4. Choosing a collection

| Need | Use |
|------|-----|
| Ordered list, index access, duplicates OK | Array |
| Record with fixed named fields | Object |
| Dynamic key → value lookup, any key type | Map |
| Unique values, fast membership | Set |
| Associate data with objects you don't own, no leaks | WeakMap |
| Mark objects as seen, no leaks | WeakSet |
| Queue/stack | Array (`push`/`pop`; `shift` is O(n)) |
| Priority queue, linked list, etc. | implement or use a library |

---

## 5. Date

`Date` represents a single instant in time, stored as **milliseconds since 1970-01-01T00:00:00 UTC** (the Unix epoch). It has a notoriously awkward API. Learn its traps and you'll be fine; for heavy date logic use a library (§5.10).

### 5.1 Creating

```js
new Date();                          // now
new Date(0);                         // 1970-01-01T00:00:00.000Z (ms since epoch)
new Date(1700000000000);
new Date("2024-11-12");              // ISO date-only: parsed as UTC midnight
new Date("2024-11-12T15:30:00");     // ISO without zone: parsed as LOCAL time
new Date("2024-11-12T15:30:00Z");    // ISO with Z: UTC
new Date("2024-11-12T15:30:00+02:00"); // ISO with offset
new Date(2024, 10, 12);              // year, MONTH (0-based!), day — local time. This is 12 Nov 2024.
new Date(2024, 10, 12, 15, 30, 0, 0); // + hours, minutes, seconds, ms
Date.now();                          // current ms as a number (no object)
Date.UTC(2024, 10, 12);              // ms for that UTC date
```

**Gotcha: months are 0-based.** January is 0, December is 11. Days of the month are 1-based. Everyone gets bitten.

**Gotcha: only ISO 8601 strings are reliably parsed.** `new Date("11/12/2024")` or `new Date("12 Nov 2024")` work in some engines, differently in others. Never parse non-ISO strings with `Date`. Parse them yourself or use a library.

**Gotcha: date-only ISO strings are UTC; date-time ISO strings without a zone are local.** `new Date("2024-11-12")` in a UTC−5 timezone displays as 11 Nov 19:00 local.

### 5.2 Invalid dates

```js
const bad = new Date("nonsense");
bad.getTime();                  // NaN
Number.isNaN(bad.getTime());    // true — the check for invalid
String(bad);                    // "Invalid Date"
bad.toISOString();              // RangeError: Invalid time value
```

### 5.3 Getters (local time)

```js
const d = new Date(2024, 10, 12, 15, 30, 45, 123);
d.getFullYear();     // 2024
d.getMonth();        // 10  (November!)
d.getDate();         // 12  (day of month)
d.getDay();          // 2   (day of week: 0 = Sunday … 6 = Saturday)
d.getHours();        // 15
d.getMinutes();      // 30
d.getSeconds();      // 45
d.getMilliseconds(); // 123
d.getTime();         // ms since epoch (same as +d or d.valueOf())
d.getTimezoneOffset(); // minutes between local and UTC (positive if local is BEHIND UTC; e.g. 300 for UTC−5)
```

`getYear()` is deprecated (returns years since 1900). `getDate` is the day; `getDay` is the weekday. Yes, really.

UTC variants: `getUTCFullYear`, `getUTCMonth`, `getUTCDate`, `getUTCDay`, `getUTCHours`, etc.

### 5.4 Setters and overflow

Setters mutate the date in place and **normalize overflow**, which is actually useful.

```js
const d = new Date(2024, 0, 31);   // 31 Jan 2024
d.setMonth(1);                     // tries 31 Feb → normalizes to 2 Mar 2024
d.setDate(d.getDate() + 30);       // add 30 days (handles month boundaries)
d.setDate(0);                      // day 0 = last day of the PREVIOUS month
d.setHours(0, 0, 0, 0);            // start of day
d.setFullYear(2025, 5, 1);         // year, month, day at once
```

Because setters mutate, copy first if you need the original: `const copy = new Date(d)`.

### 5.5 Arithmetic and comparison

Dates convert to numbers (ms), so arithmetic and comparison work via `getTime()`/coercion.

```js
const a = new Date("2024-01-01"), b = new Date("2024-03-01");
b - a;                            // 5184000000 (ms)
(b - a) / 86_400_000;             // 60 days
a < b;                            // true (coerces to numbers)
a.getTime() === new Date("2024-01-01").getTime();   // true
a === new Date("2024-01-01");     // false (object identity!)

// Add time
const later = new Date(a.getTime() + 7 * 24 * 60 * 60 * 1000);   // +7 days
// or
const later2 = new Date(a); later2.setDate(later2.getDate() + 7);  // +7 days, DST-safe

// Difference in whole days (ignoring time of day)
const days = Math.round((startOfDay(b) - startOfDay(a)) / 86_400_000);
```

**Gotcha:** adding `24 * 60 * 60 * 1000` ms is not always "one calendar day" when Daylight Saving Time changes (some days are 23 or 25 hours in local time). `setDate(getDate() + 1)` handles it.

### 5.6 Formatting

```js
const d = new Date(Date.UTC(2024, 10, 12, 15, 30));

d.toISOString();          // "2024-11-12T15:30:00.000Z"   (always UTC; use for storage/APIs)
d.toJSON();               // same (what JSON.stringify uses)
d.toString();             // "Tue Nov 12 2024 16:30:00 GMT+0100 (Central European Standard Time)" — local, verbose
d.toDateString();         // "Tue Nov 12 2024"
d.toTimeString();         // "16:30:00 GMT+0100 (...)"
d.toUTCString();          // "Tue, 12 Nov 2024 15:30:00 GMT"

// Locale-aware (what users should see):
d.toLocaleDateString("en-US");                      // "11/12/2024"
d.toLocaleDateString("en-GB");                      // "12/11/2024"
d.toLocaleDateString("de-DE");                      // "12.11.2024"
d.toLocaleTimeString("en-US");                      // "4:30:00 PM"
d.toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" });   // "November 12, 2024 at 4:30 PM"
d.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
// "Tuesday, November 12, 2024"
d.toLocaleString("en-US", { timeZone: "Asia/Tokyo" });   // display in another zone
d.toLocaleDateString(undefined, { month: "short" });     // "Nov" (undefined = user's locale)

// Reusable formatter (faster in loops)
const fmt = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });
fmt.format(d);            // "12 Nov 2024"
fmt.formatToParts(d);     // array of { type, value } for custom assembly

// Relative time
new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(-1, "day");   // "yesterday"
```

**YYYY-MM-DD in local time** (a common need; `toISOString` would give UTC):

```js
const pad = n => String(n).padStart(2, "0");
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// or: d.toLocaleDateString("en-CA")   (Canadian English happens to use ISO order)
```

### 5.7 Timezones

A `Date` has **no timezone**. It's an instant. "Local" getters use the machine's zone; UTC getters use UTC; `toLocaleString` with `timeZone` can display in any zone. You can't create a Date "in" a zone other than local or UTC without computing the offset yourself or using `Intl`/a library.

Store and transmit as ISO UTC strings or epoch ms. Convert to local only for display.

### 5.8 Common tasks

```js
const startOfDay = d => { const c = new Date(d); c.setHours(0, 0, 0, 0); return c; };
const endOfDay = d => { const c = new Date(d); c.setHours(23, 59, 59, 999); return c; };
const addDays = (d, n) => { const c = new Date(d); c.setDate(c.getDate() + n); return c; };
const addMonths = (d, n) => { const c = new Date(d); c.setMonth(c.getMonth() + n); return c; };
const isSameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const daysBetween = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 86_400_000);
const daysInMonth = (year, month0) => new Date(year, month0 + 1, 0).getDate();
const isLeapYear = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const isWeekend = d => [0, 6].includes(d.getDay());
const age = (birth, now = new Date()) => {
  let a = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) a--;
  return a;
};
const parseYMD = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };  // local midnight
```

### 5.9 Measuring time

For durations and benchmarks, don't use `Date`: use `performance.now()` (sub-ms, monotonic, unaffected by clock changes) or `process.hrtime.bigint()` in Node.

### 5.10 The future: Temporal, and libraries

`Temporal` is a new standard API (Stage 3, shipping in some engines, Node behind a flag as of 2025) that fixes everything: immutable, explicit timezones, separate types for dates vs instants vs durations. Until it's everywhere, popular libraries: **date-fns** (functions over native Date), **Day.js** (tiny, chainable), **Luxon** (Intl-based, zone-aware).

---

## 6. JSON in depth

Topic 10 introduced `JSON.stringify`/`parse`. Here's the complete picture.

### 6.1 The format

JSON is a text format, a subset of JavaScript literal syntax:

- Values: object, array, string, number, `true`, `false`, `null`.
- Object keys **must** be double-quoted strings.
- Strings use **double quotes** only. Escapes: `\" \\ \/ \b \f \n \r \t \uXXXX`.
- Numbers: no leading zeros, no `NaN`, no `Infinity`, no hex, no trailing dot.
- No trailing commas, no comments, no `undefined`, no functions, no Dates (they become strings).

```json
{ "name": "Ada", "tags": ["a", "b"], "n": 1.5e3, "ok": true, "nothing": null }
```

### 6.2 `JSON.stringify(value, replacer, space)`

Conversion rules:

| Value | Output |
|-------|--------|
| object | `{"key":value,...}` own enumerable string keys, in key order (§5 of topic 10) |
| array | `[...]`; holes and unsupported values become `null` |
| string / number / boolean / null | as JSON |
| `undefined`, function, symbol | omitted from objects; `null` in arrays; `undefined` at top level |
| `NaN`, `±Infinity` | `null` |
| `Date` | ISO string (via `toJSON`) |
| `Map`, `Set` | `{}` |
| `BigInt` | TypeError |
| object with `toJSON()` | result of `toJSON(key)` |
| circular reference | TypeError |
| boxed primitives (`new Number(1)`) | unboxed |

Arguments:

```js
JSON.stringify(obj, null, 2);           // pretty-print, 2 spaces
JSON.stringify(obj, null, "\t");        // tab indent (max 10 chars of indent)
JSON.stringify(obj, ["name", "age"]);   // only these keys (at every level)
JSON.stringify(obj, (key, value) => {   // replacer function: called for every key, top-down, "" first for the root
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Map) return { $map: [...value] };
  if (value instanceof Set) return { $set: [...value] };
  return value;                          // return undefined to omit
});
```

Inside the replacer, `this` is the object containing the key, and `value` has already had `toJSON` applied (so Dates arrive as strings; check `this[key] instanceof Date` to see the original).

### 6.3 `JSON.parse(text, reviver)`

Throws `SyntaxError` on invalid input. The reviver is called **bottom-up** (leaves first, root last) with `(key, value)`; return the value to keep, or `undefined` to delete the key.

```js
JSON.parse(text, (key, value) => {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) return new Date(value);
  if (value && typeof value === "object" && "$map" in value) return new Map(value.$map);
  if (value && typeof value === "object" && "$set" in value) return new Set(value.$set);
  return value;
});
```

`JSON.parse` does not pollute prototypes: a `"__proto__"` key becomes an ordinary own property. (Merging that object into another with a naive deep merge *can* pollute; topic 10 ex. 19.)

### 6.4 Round-trip pattern for rich types

```js
const replacer = (k, v) => {
  const orig = this?.[k];   // use a function, not arrow, if you need `this`
  if (v instanceof Map) return { __type: "Map", entries: [...v] };
  if (v instanceof Set) return { __type: "Set", values: [...v] };
  if (typeof v === "bigint") return { __type: "BigInt", value: v.toString() };
  return v;
};
const reviver = (k, v) => {
  if (v?.__type === "Map") return new Map(v.entries);
  if (v?.__type === "Set") return new Set(v.values);
  if (v?.__type === "BigInt") return BigInt(v.value);
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v)) return new Date(v);
  return v;
};
```

### 6.5 `JSON.rawJSON` (ES2025 / Node 21+)

Emit a pre-formatted number or value verbatim, e.g. to preserve a BigInt as a JSON number without precision loss:

```js
JSON.stringify({ id: JSON.rawJSON("12345678901234567890") });   // '{"id":12345678901234567890}'
```

### 6.6 Safety and performance

- Always wrap `JSON.parse` of external input in `try`/`catch`.
- Validate the parsed shape before using it (it's `any`).
- Very large JSON (100s of MB) should be streamed (libraries like `stream-json`); `JSON.parse` needs the whole string in memory.
- `JSON.stringify` of deep structures can be slow; avoid in hot paths.
- JSON is not a safe deep-clone (loses types). Use `structuredClone`.

---

## 7. `structuredClone`

Deep copy via the structured clone algorithm (the same one used by `postMessage` and IndexedDB).

Supports: plain objects, arrays, primitives, `Date`, `RegExp`, `Map`, `Set`, `ArrayBuffer`, typed arrays, `Blob`, `Error` objects, `BigInt`, **circular references**.

Does **not** support: functions, symbols as values, DOM nodes, class instances' prototypes (you get a plain object with the own properties), getters (the value is copied, not the accessor), `WeakMap`/`WeakSet`.

```js
const original = { d: new Date(), m: new Map([[1, 2]]), nested: { arr: [1, 2] } };
original.self = original;                     // circular
const copy = structuredClone(original);
copy.d instanceof Date;                       // true
copy.m instanceof Map;                        // true
copy.self === copy;                           // true (circularity preserved)
copy.nested !== original.nested;              // true (deep)

structuredClone({ fn() {} });                 // DataCloneError
```

Transfer option (moves `ArrayBuffer`s instead of copying): `structuredClone(obj, { transfer: [buffer] })`.

---

## 8. Binary data (brief)

Strings and numbers aren't enough for files, images, network protocols, or crypto.

### 8.1 ArrayBuffer and typed arrays

An `ArrayBuffer` is a fixed-length block of raw bytes. You read/write it through a **typed array view**:

```js
const buf = new ArrayBuffer(8);           // 8 bytes
const u8 = new Uint8Array(buf);           // view as 8 unsigned bytes
const u32 = new Uint32Array(buf);         // view as 2 unsigned 32-bit ints (same memory!)
u8[0] = 255;
u32[0];                                   // 255 (little-endian on most machines)

new Uint8Array([1, 2, 3]);                // from values (own buffer)
new Float64Array(4);                      // 4 doubles, zero-filled
Uint8Array.from("abc", c => c.charCodeAt(0));
```

Types: `Int8/Uint8/Uint8Clamped/Int16/Uint16/Int32/Uint32/Float32/Float64/BigInt64/BigUint64Array`. They have most array methods (`map`, `slice`, `subarray` for a shared view) but fixed length and numeric elements only.

`DataView` reads/writes mixed types at byte offsets with explicit endianness: `new DataView(buf).getUint16(0, true)`.

### 8.2 Text ↔ bytes

```js
const bytes = new TextEncoder().encode("héllo");        // Uint8Array of UTF-8 bytes
new TextDecoder().decode(bytes);                        // "héllo"
new TextDecoder("utf-16le").decode(someBytes);
```

### 8.3 Node `Buffer`

Node's `Buffer` is a `Uint8Array` subclass with extra conveniences (encodings, concat, compare).

```js
const b = Buffer.from("hello", "utf8");
b.toString("hex");            // "68656c6c6f"
b.toString("base64");         // "aGVsbG8="
Buffer.from("aGVsbG8=", "base64").toString();   // "hello"
Buffer.concat([b, Buffer.from("!")]).toString(); // "hello!"
b.length;                     // 5 (bytes, not characters)
```

In browsers: `btoa`/`atob` for base64 of Latin-1 strings (for UTF-8, go through `TextEncoder` and a byte loop, or `Uint8Array.prototype.toBase64()` where available).

### 8.4 Blob and streams

Browsers use `Blob`/`File` for binary payloads and `ReadableStream` for incremental data. `fetch`'s `response.arrayBuffer()`, `.blob()`, `.body` (a stream). Node uses `Buffer` and `node:stream`. Both environments support the web streams API (`ReadableStream`, `WritableStream`, `TransformStream`).

### 8.5 Hashing and random values: `node:crypto`

Production servers hash identifiers (emails for analytics matching, passwords never without a slow KDF), sign tokens, and generate IDs. Node's `crypto` module covers all of it; the web-standard subset (`crypto.randomUUID`, `crypto.getRandomValues`, `crypto.subtle`) is also available as a global in Node 19+ and in browsers.

```js
const crypto = require("node:crypto");

crypto.randomUUID();                                   // "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d"
crypto.randomInt(1, 7);                                // secure integer in [1, 7): a fair die
crypto.randomBytes(16).toString("hex");                // 32 hex chars
crypto.createHash("sha256").update("ada@example.com").digest("hex");   // deterministic 64-hex-char digest
crypto.createHmac("sha256", secret).update(payload).digest("base64");  // keyed hash: verify a webhook signature
crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b)); // compare secrets without leaking timing (same length required)
await crypto.subtle.digest("SHA-256", new TextEncoder().encode("x"));  // web API, returns an ArrayBuffer
```

Rules: hash **normalized** input (trim, lowercase) or two spellings of one email produce two hashes. Never use `Math.random` for anything security related. Passwords need `crypto.scrypt`/`pbkdf2`/argon2 with a salt, not a plain hash. A hash is not encryption: it cannot be reversed but can be looked up if the input space is small.

---

## 9. Common mistakes

- `map[key] = value` on a Map (sets a property on the object, not a map entry). Use `map.set`.
- `JSON.stringify(map)` → `"{}"`.
- Expecting `map.get({})` to find an entry set with a different `{}`.
- Using `Array.includes` in a loop over large arrays where a `Set` would be O(1).
- WeakMap with primitive keys (TypeError).
- Months 0-based: `new Date(2024, 12, 1)` is 1 Jan **2025**.
- `getDay` vs `getDate`.
- Parsing non-ISO date strings.
- Comparing dates with `===`.
- Adding 24h in ms across a DST change.
- `toISOString` for a local date (gives UTC; may shift the day).
- Mutating a Date you didn't mean to (setters mutate; copy first).
- Not checking for Invalid Date.
- `JSON.parse` without try/catch on external input.
- Expecting JSON to preserve Dates, Maps, Sets, undefined, or class types.
- Reviver mutating `this` or forgetting to return `value` (deletes everything).
- `Buffer.length` as a character count.

---

## 10. Cheat sheet

```
Map:   new Map([[k, v]])  .set(k, v) .get(k) .has(k) .delete(k) .clear() .size
       for (const [k, v] of m)  m.keys() m.values() m.entries() m.forEach((v, k) => ...)
       Object.fromEntries(m)  new Map(Object.entries(o))  JSON: stringify([...m])  Map.groupBy(arr, fn)
Set:   new Set(iter)  .add(v) .has(v) .delete(v) .size  [...s]  dedupe: [...new Set(arr)]
       .union .intersection .difference .symmetricDifference .isSubsetOf .isSupersetOf .isDisjointFrom
Weak:  WeakMap/WeakSet: object keys only, not iterable, no size, GC-friendly. Use for per-object metadata/caches.

Date:  new Date()  new Date(ms)  new Date("2024-11-12T15:30:00Z")  new Date(y, m0, d, h, mi, s, ms)  Date.now()
       MONTHS ARE 0-BASED.  getDate() = day of month, getDay() = weekday (0 = Sun)
       getFullYear getMonth getDate getDay getHours getMinutes getSeconds getMilliseconds getTime getTimezoneOffset
       setX mutate + normalize overflow: setDate(0) = last day of prev month;  copy first: new Date(d)
       Invalid: Number.isNaN(d.getTime())
       b - a → ms;  a < b works;  a === b doesn't (identity)
       toISOString() (UTC, for storage)  toLocaleDateString(locale, opts) (for display)  Intl.DateTimeFormat
       timeZone option to display in another zone.  performance.now() for durations.

JSON:  stringify(v, replacer | keysArray, indent)  toJSON()  drops undefined/fn/symbol, NaN→null, Map/Set→{}, BigInt throws
       parse(text, reviver)  reviver is bottom-up  always try/catch external input
structuredClone(v): deep, handles Date/Map/Set/circular; not functions/class prototypes

Binary: ArrayBuffer + Uint8Array/Float64Array/... views;  DataView for mixed;  TextEncoder/TextDecoder
        Node Buffer.from(str, enc) .toString("hex" | "base64")
```

---

## 11. Exercises

### Beginner

1. **Map basics.** Build a Map of three countries → capitals. Add one, update one, delete one, check `has`, print `size`, and iterate printing `"country: capital"`.
2. **Object keys.** Create two objects with identical contents, use both as Map keys with different values, and show `get` distinguishes them. Then show an object used as a plain-object key gets stringified to `"[object Object]"`.
3. **Count words.** Count word frequency in a sentence with a Map, then print the top 3 by count (convert to array and sort).
4. **Set dedupe.** Remove duplicates from an array of numbers and from an array of strings (case-insensitive). Check whether an array has duplicates in one line.
5. **Set ops.** With `a = {1,2,3,4}` and `b = {3,4,5}`, compute union, intersection, a−b, b−a, symmetric difference, using the built-in methods and then manually.
6. **Date creation.** Create the date 25 December 2024 at 18:00 local time three ways (components, ISO string, `Date.UTC`-based). Print `getMonth()`, `getDate()`, `getDay()` and the weekday name.
7. **Formatting.** Format today's date as `"2024-11-12"`, `"12/11/2024"`, `"Tuesday, 12 November 2024"`, and `"Nov 12"` using `Intl`/`toLocale*` (not string hacks), plus the local YYYY-MM-DD helper.
8. **JSON round-trip.** Stringify an object with a nested array, a Date, a `undefined`, and `NaN`; pretty-print it; parse it back and note what changed.

### Intermediate

9. **groupBy and index.** Use `Map.groupBy` to group an array of products by category, then build a `Map` index from id → product. Print the category with the most products.
10. **LRU cache.** Implement `class LRU(capacity)` with `get(k)` and `set(k, v)` using a single Map and the delete-and-reinsert trick. Evict the least recently used when over capacity. Test with capacity 2.
11. **WeakMap cache.** Write `memoizeByObject(fn)` that caches results per object argument in a WeakMap. Show that a Map version keeps the object alive (count entries) while the WeakMap version can't be inspected (explain why that's the point).
12. **Date arithmetic.** Implement `addDays`, `addMonths` (clamping to the last valid day: Jan 31 + 1 month = Feb 29/28), `daysBetween`, `startOfWeek` (Monday), `endOfMonth`, and `isSameDay`. Test around month ends and a leap day.
13. **Age and countdown.** Write `age(birthDate)` and `daysUntil(dateString)` (next occurrence of a month/day, e.g. a birthday). Handle today and past dates.
14. **Timezones.** Print the same instant in UTC, your local zone, `"Asia/Tokyo"`, and `"America/New_York"` using `toLocaleString` with `timeZone`. Print `getTimezoneOffset()` and explain its sign in a comment.
15. **Invalid dates.** Write `parseDateSafe(input)` that accepts ISO strings or `"DD/MM/YYYY"`, returns a valid Date or `null`, and never throws. Test with 8 inputs including `"31/02/2024"` (must be `null`, not 2 March).
16. **Rich JSON.** Write `serialize(obj)` and `deserialize(text)` that round-trip Maps, Sets, Dates, BigInts, and `undefined` properties (as an explicit marker). Prove with `deepEqual` from topic 10 (extended to handle Map/Set/Date).
17. **Reviver order.** Add `console.log(key)` to a reviver on a nested object and show the bottom-up order. Then use a reviver to delete every key starting with `_`.

### Advanced

18. **Bidirectional map.** Implement `class BiMap` with `set(a, b)`, `getByKey(a)`, `getByValue(b)`, `deleteByKey`, `deleteByValue`, enforcing one-to-one (setting an existing value under a new key removes the old pairing). Make it iterable.
19. **Multi-key Map.** Implement `class TupleMap` where keys are arrays of primitives (`[1, "a"]`) compared by content, not identity. Use nested Maps or a serialized key; discuss the trade-offs in a comment.
20. **Calendar grid.** Write `monthGrid(year, month0)` returning a 2D array of weeks (Mon–Sun) for the month, padding with `null`. Print November 2024 as a text calendar. Handle months starting on Sunday and 6-row months.
21. **Recurring events.** Write `occurrences(rule, from, to)` for rules like `{ every: "week", on: [1, 3] }` (Mon/Wed) or `{ every: "month", day: 15 }` returning all matching Dates in `[from, to]`. Skip invalid days (Feb 30).
22. **Streaming JSON lines.** Write a function that takes a multi-line string of JSON objects (NDJSON), parses each line in a `for...of` over `split("\n")`, skips blank lines, collects parse errors with line numbers instead of throwing, and returns `{ records, errors }`. Then rewrite it as a generator that yields records lazily.
23. **Binary.** Encode a string to UTF-8 bytes, print them in hex, compute a simple checksum (sum of bytes mod 256), base64-encode via `Buffer`, decode back, and verify equality. Then use a `DataView` to pack `{ id: uint32, score: float32, flag: uint8 }` into 9 bytes and unpack it.
24. **Benchmark.** Compare `Array.includes` vs `Set.has` for membership tests on collections of size 10, 1,000, and 100,000, with 100,000 lookups each, using `performance.now()`. Chart the results in a comment and state where the crossover is.

---

# Expert layer

Every output below comes from `deepDive()` at the end of `index.js` (Node 24.21). Time-zone experiments run in child processes with the `TZ` environment variable set, so results do not depend on your machine's zone. JSON is covered in depth in topic 10 §26 and topic 03 §21.1, binary data in topic 09 §24.

## 12. Map and Set in depth

### 12.1 Semantics worth knowing exactly

- **Keys use SameValueZero**: `NaN` finds `NaN`, a `-0` key is stored as `+0` and found by `0`, `1` and `"1"` are different keys, and objects match **by identity** only (a look-alike `{ id: 1 }` returns `undefined`).
- **Insertion order is the iteration order**. Updating an existing key keeps its position; deleting and re-adding moves it to the end (`[ 'b', 'a' ]`). This makes `Map` a ready-made LRU structure (topic 07 §20.2). Plain objects reorder integer-like keys (`{ b, 10, 2 }` iterates as `2, 10, b`); Maps never reorder.
- **Size limit**: V8 stops both `Map` and `Set` at **2²⁴ = 16,777,216 entries** with `RangeError: Map maximum size exceeded` (measured by filling them in a child process). Data sets beyond that need sharding across several Maps, typed arrays, or a database.

### 12.2 Map or object: measured

200,000 string keys (median of five):

| Operation | `Map` | object |
|-----------|-------|--------|
| insert | 18.1 ms | 19.3 ms |
| look up every key | 12.7 ms | **7.7 ms** |
| insert then delete half | 22.4 ms | 23.4 ms |
| count entries | **0 ms** (`.size`) | 22.8 ms (`Object.keys().length`) |

Memory per entry with one million entries (each measured in its own process, key strings allocated beforehand):

| Structure | Bytes per entry |
|-----------|-----------------|
| `Map` int → int | 29 |
| `Map` string → int | 29 |
| object with string keys (dictionary mode at this size) | 50 |
| object with integer keys (stored as elements) | 10 |
| `Set` of ints | 21 |
| array of ints | 10 |

So for a large dynamic dictionary a `Map` uses less memory than an object, gives `size` for free, accepts any key type, has no prototype keys to trip over (topic 10 §23), and was only somewhat slower at lookups here. Objects remain the right choice for **records** with a fixed, known set of fields (hidden classes make them fast and compact, topic 01 §11.3) and for anything you need to serialise to JSON directly.

### 12.3 Set methods (ES2025) accept set-likes

`union`, `intersection`, `difference`, `symmetricDifference`, `isSubsetOf`, `isSupersetOf` and `isDisjointFrom` accept any **set-like** argument: an object with a numeric `size`, a `has(x)` method and a `keys()` method returning an iterator. A `Map` qualifies (its keys are used): `new Set([1, 2, 3, 4]).union(new Map([[3, …], [4, …], [5, …]]))` is `[1, 2, 3, 4, 5]`. An **array does not** (`TypeError: The .size property is NaN`); wrap it in `new Set(array)` first. The algorithms iterate whichever side is smaller and call `has` on the other: intersecting a 1,000-element set with a size-3 set-like never called the set-like's `has`, it iterated its 3 keys instead. Results are always new `Set`s; the receiver is never modified.

---

## 13. WeakMap is an ephemeron table

A `WeakMap` entry keeps its **value** alive only as long as its **key** is alive, and the value's references to the key do not count. `index.js` (in a child process with forced GC) stored a value that points back at its own key and holds a large array:

```
collected: [ 'key A (WeakMap value points back to it)' ]   ← key and value collected together
mapStillHolds: 1                                            ← the same shape in a Map is never freed
```

That property (an **ephemeron**) is what makes `WeakMap` correct for attaching metadata to objects you do not own: caches keyed by DOM nodes or request objects, private data for proxies (topic 11 §17), memoisation keyed by object identity. Constraints: keys must be objects or non-registered symbols; a `WeakMap` cannot be iterated or sized (that would expose garbage-collection timing); and `WeakRef`/`FinalizationRegistry` (topic 08 §20) are for observation, not for program logic.

---

## 14. `Date` fundamentals

### 14.1 What a Date is

A `Date` wraps a single number: the **time value**, milliseconds since 1970-01-01T00:00:00Z, ignoring leap seconds. It has no time zone of its own; "local" methods interpret it in the process's current zone. The range is ±8.64 × 10¹⁵ ms (±100,000,000 days): `new Date(8.64e15)` is `+275760-09-13T00:00:00.000Z`, one millisecond more is `Invalid Date`, and the earliest is `-271821-04-20T00:00:00.000Z`.

### 14.2 Parsing rules

`new Date(string)` is only specified for the ISO format; everything else is implementation-defined. Parsed in a process with `TZ=America/New_York`:

| Input | Result (UTC) | Why |
|-------|--------------|-----|
| `"2024-03-10"` | `2024-03-10T00:00:00.000Z` | **date-only ISO is UTC** |
| `"2024-03-10T00:00"` | `2024-03-10T05:00:00.000Z` | **date-time without offset is LOCAL** |
| `"2024-03-10T00:00Z"` | `2024-03-10T00:00:00.000Z` | explicit UTC |
| `"2024-03-10T00:00+05:30"` | `2024-03-09T18:30:00.000Z` | explicit offset |
| `"03/10/2024"` | `2024-03-10T05:00:00.000Z` | V8 reads non-ISO slashes as US month/day, local |
| `"10/03/2024"` | `2024-10-03T04:00:00.000Z` | so this is **October 3**, not 10 March |
| `"2024-02-30"` | `2024-03-01T00:00:00.000Z` | V8 **rolls an impossible date over** instead of rejecting it |
| `"March 10, 2024 5:00 PM"` | `2024-03-10T21:00:00.000Z` | V8 accepts many English formats; other engines may not |
| `"tomorrow"` | `Invalid Date` | |

The first two rows are the most common date bug in web applications: a birthday sent as `"1990-05-01"` is midnight **UTC**, which displays as 30 April in the Americas when formatted in local time. Rules: parse only ISO strings with an explicit offset (or `Z`), parse user-entered dates with explicit components (`new Date(y, m - 1, d)` or a library), and never use `Date` to **validate** a date (it happily rolls `2024-02-30` forward).

### 14.3 Constructor and setter quirks

- **Months are 0-based**, days are 1-based.
- **Two-digit years**: `new Date(24, 0, 1).getFullYear()` is **1924** (years 0–99 mean 1900–1999 in the constructor and `Date.UTC`); `setFullYear(24)` really means year 24. Use `setFullYear` or four-digit years.
- **Overflow normalises silently**: setting February on 31 January gives **2 March**. Month arithmetic must clamp to the month's last day (`addMonthsClamped`: 31 Jan + 1 month → 29 Feb 2024; 31 Mar + 1 month → 30 Apr).
- **Dates are mutable** objects: a function that calls `d.setDate(...)` on its argument changes the caller's date. Copy (`new Date(d)`) before modifying, and compare with `getTime()` (two equal dates are never `===`).

---

## 15. Daylight saving time

With `TZ=Europe/London` (clocks go forward at 01:00 on 31 March 2024, back at 02:00 on 27 October 2024):

| Operation | Result |
|-----------|--------|
| 30 March 12:00 local | `Sat Mar 30 2024 12:00:00 GMT+0000` |
| … + 24 × 3600 × 1000 ms | `Sun Mar 31 2024 13:00:00 GMT+0100` (**13:00**: the day had only 23 hours) |
| … `setDate(getDate() + 1)` | `Sun Mar 31 2024 12:00:00 GMT+0100` (same wall-clock time next day) |
| local 01:30 on 31 March (does not exist) | shifted to **02:30** BST |
| local 01:30 on 27 October (happens twice) | resolved to the **first** occurrence, 01:30 BST |
| length of 31 March / 27 October | **23** / **25** hours |
| `getTimezoneOffset()` in January / July | `0` / **`-60`** (minutes *behind* UTC: the sign is inverted) |

Rules that follow:

- "Add a day" means **calendar arithmetic** (`setDate`), not adding 86,400,000 ms, whenever wall-clock time matters (reminders, schedules, "same time tomorrow").
- Durations measured in elapsed time (timeouts, rate limits, session lengths) use milliseconds and are DST-proof.
- Never assume a day has 24 hours or that every local time exists exactly once. Schedulers that run "at 01:30 every night" skip or double-run on transition days.
- Run servers in UTC (`TZ=UTC`), store instants in UTC, and convert to the user's zone only for display.

---

## 16. Formatting dates with `Intl`

`Intl.DateTimeFormat` formats an instant in **any** IANA time zone, independent of the process's zone. The same instant, `2024-07-15T14:30:00Z`:

```
UTC                  15 Jul 2024, 14:30:00 UTC
Europe/London        15 Jul 2024, 15:30:00 BST
America/New_York     15 Jul 2024, 10:30:00 GMT-4
Asia/Kolkata         15 Jul 2024, 20:00:00 GMT+5:30
Australia/Adelaide   16 Jul 2024, 00:00:00 GMT+9:30      ← a different calendar day
Pacific/Chatham      16 Jul 2024, 03:15:00 GMT+12:45     ← offsets are not always whole hours
```

- **Get a zone's offset at an instant** from `formatToParts` with `timeZoneName: "longOffset"` → `GMT+05:30`.
- **Locales change order, separators, digits and calendars**: `en-US: 7/15/24 | en-GB: 15/07/2024 | de-DE: 15.07.24 | ja-JP: 2024/07/15 | ar-SA: ١٥‏/٧‏/٢٠٢٤ | fa-IR: ۱۴۰۳/۴/۲۵` (Saudi Arabia and Iran default to non-Gregorian calendars: the Persian year is 1403). Never build date strings by hand for display.
- **`Intl.RelativeTimeFormat`** with `numeric: "auto"`: `yesterday`, `in 2 weeks`, `this year`, Spanish `mañana`.
- **`formatRange`**: `15 – 19 Jul 2024`, collapsing shared parts.
- **`Intl.DurationFormat`** is available in Node 24 (`1 hour, 46 minutes`); `Intl.supportedValuesOf("timeZone")` lists 418 zones.
- **"What day is it?" depends on the zone**: `2024-07-15T23:30Z` is 16 July in London and 15 July in Los Angeles. Business rules such as "orders placed before midnight ship today" must name the zone they mean.

### 16.1 Temporal

`Temporal` (a modern date-time API with separate types for instants, zoned date-times, plain dates and durations, and correct DST arithmetic) is **not in Node 24** (`typeof Temporal` is `"undefined"`). Until it ships, use the `@js-temporal/polyfill`, or a library: `date-fns` with `date-fns-tz`, `Luxon`, `Day.js` with its timezone plugin. Avoid Moment.js in new code (in maintenance mode, large, mutable).

---

## 17. Storing and comparing time

- **Store instants as UTC ISO 8601 strings** (`2024-10-27T00:30:00.000Z`) or epoch milliseconds. ISO strings in the **same format with `Z`** sort chronologically as plain text, which databases and logs rely on.
- Strings with **different offsets do not** sort correctly as text: `'2024-01-01T01:00+01:00' < '2024-01-01T00:30Z'` is `false` as strings but `true` as instants. Normalise to UTC before storing or comparing.
- **Store the zone separately** when the *local* time is the fact (a meeting at 09:00 in Berlin must stay at 09:00 Berlin time even if Berlin's DST rules change): store `2025-03-30T09:00` plus `Europe/Berlin`, not a UTC instant computed today.
- **Dates without times** (birthdays, holidays, due dates) are not instants. Store them as `YYYY-MM-DD` strings and never pass them through `new Date(...)` and local formatting (§14.2's first row).

---

## 18. Expert cheat sheet

```
Map/Set      SameValueZero keys (NaN ok, -0 → +0, objects by identity) · insertion order, update keeps place
             max 2**24 = 16,777,216 entries (RangeError) · Map 29 B/entry vs object-dictionary 50 B · size O(1)
             objects for fixed records, Maps for dynamic dictionaries
Set methods  union intersection difference symmetricDifference isSubsetOf isSupersetOf isDisjointFrom
             accept set-likes (size, has, keys) e.g. a Map · arrays are not set-like · iterate the smaller side
WeakMap      ephemeron: value lives only while key lives, even if value references key · not iterable · object/unregistered-symbol keys
Date         a UTC millisecond count, no zone inside · range ±8.64e15 ms · months 0-based · mutable
parse        date-only ISO = UTC · date-time without offset = LOCAL · non-ISO implementation-defined (V8: US M/D)
             V8 rolls 2024-02-30 over to Mar 1 → never validate with Date · two-digit years → 19xx in the constructor
arithmetic   month overflow normalises (31 Jan + 1 month = 2 Mar) → clamp · setDate for calendar days, ms for elapsed time
DST          days of 23/25 hours · nonexistent local times shift forward · repeated ones resolve to the first
             getTimezoneOffset is minutes BEHIND UTC (-60 for BST) · run servers in TZ=UTC
Intl         DateTimeFormat({ timeZone }) for any zone · longOffset via formatToParts · calendars and digits vary by locale
             RelativeTimeFormat · formatRange · DurationFormat (Node 24) · supportedValuesOf("timeZone")
store        UTC ISO with Z (sorts as text) · zone stored separately for local-time facts · plain dates as YYYY-MM-DD
Temporal     not in Node 24 → polyfill or date-fns/Luxon/Day.js
```

---

## 19. Expert exercises

18. **Map vs object, your workload.** Benchmark `Map` versus object for 1,000, 100,000 and 1,000,000 keys with three key shapes (short strings, long strings, integers), for insert, lookup, delete and iteration. Write the decision rule your numbers support.
19. **Bounded multi-map.** Implement `MultiMap` (`add(key, value)`, `get(key)` → array, `delete(key, value)`, `size`), then `LRUMultiMap` with a maximum total entry count, using `Map` insertion order for eviction. Test eviction order.
20. **Set algebra for permissions.** Model roles as `Set`s of permissions; compute effective permissions for users with several roles, the permissions two roles share, and a minimal role set covering a required permission set (greedy set cover). Use the ES2025 Set methods throughout.
21. **WeakMap cache.** Write `memoizeByObject(fn)` that caches results per object argument in a `WeakMap`, and prove with `--expose-gc` and `FinalizationRegistry` that cached entries disappear when the object does, while a `Map`-based version leaks.
22. **Date parser.** Write `parseDateStrict("YYYY-MM-DD")` returning `{ year, month, day }` or throwing for impossible dates (30 February, month 13, year 0), without using `Date` to validate. Then `toUTCDate` and `toLocalDate` conversions, with tests in two time zones (`TZ=Pacific/Auckland`, `TZ=America/Los_Angeles`) run as child processes.
23. **DST-safe scheduler.** Write `nextOccurrence(timeOfDay, timeZone, after)` that returns the next instant when the local time in `timeZone` is `timeOfDay`, handling nonexistent times (skip forward) and repeated times (first occurrence). Test across both UK and US transitions using `Intl.DateTimeFormat` with `timeZone`, not the process zone.
24. **Business-day arithmetic.** Implement `addBusinessDays(date, n, { timeZone, holidays })` that skips weekends and a list of holiday dates, working in the given zone's calendar days. Test around month ends, leap days and DST transitions.
25. **Relative time component.** Write `formatRelative(instant, now, locale)` that picks the right unit (seconds to years) and uses `Intl.RelativeTimeFormat` with `numeric: "auto"`, falling back to an absolute date beyond 7 days. Snapshot-test it in five locales.

---

## Further reading

- ECMAScript time values and the Date Time String Format: https://tc39.es/ecma262/#sec-date-time-string-format
- MDN Set composition methods: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set#set_composition
- V8 features, "Weak references and finalizers": https://v8.dev/features/weak-references
- Temporal proposal and polyfill: https://tc39.es/proposal-temporal/docs/ · https://github.com/js-temporal/temporal-polyfill
- "Falsehoods programmers believe about time": https://gist.github.com/timvisee/fcda9bbdff88d45cc9061606b4b923ca
- IANA time zone database: https://www.iana.org/time-zones

## Further reading (foundations)

- MDN Map: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
- MDN Set: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set
- MDN WeakMap: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakMap
- MDN Date: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date
- MDN Intl.DateTimeFormat: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat
- MDN JSON: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON
- MDN Typed arrays: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Typed_arrays
- Temporal proposal docs: https://tc39.es/proposal-temporal/docs/
