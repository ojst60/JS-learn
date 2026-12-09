# 10. Objects

**What you will learn:** how objects store data as key–value pairs, every way to create, read, change, iterate, copy, compare, freeze, and serialize them, destructuring, getters/setters, property descriptors, JSON, and when to use a `Map` instead. Objects are the backbone of JavaScript: arrays, functions, dates, and classes are all objects.

**Prerequisites:** topics 01–09.

**How this topic is organised:** §1–§19 are the foundations, with their own cheat sheet and exercises. §20–§30 are the expert layer: the internal-method object model and `Reflect`, how assignment walks the prototype chain (including the "override mistake"), attribute defaults and one-way changes, `__proto__` and prototype pollution reproduced and defended, which API sees which keys, `Object.assign` versus spread, JSON in depth, the measured cost of `delete`, and deep equality.

---

## 1. What an object is

An object is an **unordered collection of key–value pairs** called properties. Keys are strings (or symbols); values can be anything.

```js
const user = {
  name: "Ada",          // key "name", value "Ada"
  age: 36,
  isAdmin: true,
  tags: ["math", "cs"], // values can be arrays
  address: {            // or other objects
    city: "London",
  },
  greet() {             // or functions (then called methods)
    return `Hi, I'm ${this.name}`;
  },
};
```

Facts:

- Objects are **reference types** (topic 02). Assigning or passing shares the same object.
- Objects are **mutable**. Properties can be added, changed, and removed after creation, even on `const` objects.
- Keys are always **strings or symbols**. Numbers used as keys are converted to strings.
- Almost everything in JS is an object or can act like one. Arrays are objects with numeric keys; functions are callable objects.

Use an object when you have a **thing with named attributes** (a user, a config, a point). Use an array when you have a **list of similar things**.

---

## 2. Creating objects

### 2.1 Object literal (use this)

```js
const empty = {};
const point = { x: 1, y: 2 };
```

### 2.2 Shorthand properties

When the variable name matches the key:

```js
const name = "Ada", age = 36;
const user = { name, age };        // same as { name: name, age: age }
```

### 2.3 Method shorthand

```js
const calc = {
  add(a, b) { return a + b; },     // same as add: function(a, b) {...}
};
```

### 2.4 Computed keys

Use an expression as a key with `[ ]`:

```js
const field = "email";
const user = {
  [field]: "ada@x.com",            // key is "email"
  [`${field}Verified`]: true,      // key is "emailVerified"
  [1 + 1]: "two",                  // key is "2"
};
```

### 2.5 Other ways

```js
new Object();                       // same as {}, never used
Object.create(proto);               // object with given prototype (topic 11)
Object.create(null);                // object with NO prototype: a pure dictionary
Object.fromEntries([["a", 1], ["b", 2]]);   // { a: 1, b: 2 }
```

---

## 3. Reading properties

### Dot notation

```js
user.name;           // "Ada"
user.address.city;   // "London"
```

Works when the key is a valid identifier and known at write time.

### Bracket notation

```js
user["name"];              // "Ada"
const key = "age";
user[key];                 // 36  — dynamic key
user["first name"];        // keys with spaces/dashes need brackets
user[`${prefix}Id`];       // computed
```

Use brackets when the key is in a variable, computed, or not a valid identifier.

### Missing properties

Reading a property that doesn't exist gives `undefined`, not an error.

```js
user.phone;          // undefined
user.phone.number;   // TypeError: Cannot read properties of undefined
user.phone?.number;  // undefined  (optional chaining, topic 05)
```

### Checking existence

```js
"name" in user;                      // true   (includes inherited properties)
Object.hasOwn(user, "name");         // true   (own properties only, ES2022)
user.hasOwnProperty("name");         // true   (older; fails on Object.create(null))
user.name !== undefined;             // true   (but can't distinguish missing from set-to-undefined)
```

`in` and `hasOwn` distinguish "property exists with value undefined" from "property doesn't exist":

```js
const o = { a: undefined };
o.a;                  // undefined
"a" in o;             // true
"b" in o;             // false
```

---

## 4. Writing properties

```js
user.age = 37;              // update
user.phone = "555-1234";    // add
user["zip"] = "12345";      // add with bracket
delete user.isAdmin;        // remove (returns true)
user.phone = undefined;     // property still exists, value is undefined (not the same as delete)
```

Even if `user` is `const`, all of this works. `const` prevents reassigning `user` to a different object, not changing its contents.

---

## 5. Keys

### Keys are strings

```js
const o = {};
o[1] = "one";
o["1"];               // "one"   — same key
o[true] = "yes";
o["true"];            // "yes"
o[{}] = "obj";
o["[object Object]"]; // "obj"   — the object was stringified!
Object.keys(o);       // ["1", "true", "[object Object]"]
```

Non-string keys are converted with `String()`. If you need object keys, use `Map` (topic 16). Symbols are the exception: they stay as symbols (topic 15).

### Key order

Although objects are described as "unordered", the spec guarantees an order:

1. Integer-like keys (`"0"`, `"1"`, `"42"`) in ascending numeric order.
2. String keys in insertion order.
3. Symbol keys in insertion order.

```js
const o = { b: 1, 2: 1, a: 1, 1: 1 };
Object.keys(o);       // ["1", "2", "b", "a"]
```

Don't rely on order for anything important. If order matters, use an array or `Map`.

---

## 6. Iterating

```js
const user = { name: "Ada", age: 36 };

// Keys
Object.keys(user);        // ["name", "age"]
// Values
Object.values(user);      // ["Ada", 36]
// Pairs
Object.entries(user);     // [["name", "Ada"], ["age", 36]]

for (const key of Object.keys(user)) { ... }
for (const [key, value] of Object.entries(user)) { ... }

// for...in: keys, INCLUDING inherited enumerable ones
for (const key in user) { ... }
```

`Object.keys/values/entries` return only **own, enumerable, string-keyed** properties. Prefer them over `for...in`.

Objects aren't iterable, so `for...of` and spread into arrays don't work directly: `for (const x of user)` is a TypeError.

### Transform an object

Go through entries, map, come back with `fromEntries`:

```js
const prices = { apple: 1, pear: 2 };

// Map values
const doubled = Object.fromEntries(
  Object.entries(prices).map(([k, v]) => [k, v * 2])
);   // { apple: 2, pear: 4 }

// Filter
const cheap = Object.fromEntries(
  Object.entries(prices).filter(([, v]) => v < 2)
);   // { apple: 1 }

// Invert
const inverted = Object.fromEntries(
  Object.entries(prices).map(([k, v]) => [v, k])
);   // { 1: "apple", 2: "pear" }

// Count
Object.keys(prices).length;   // 2
```

---

## 7. Copying and merging

### Reference, not copy

```js
const a = { x: 1 };
const b = a;
b.x = 2;
a.x;        // 2  — same object
```

### Shallow copy

```js
const copy1 = { ...a };                 // spread (preferred)
const copy2 = Object.assign({}, a);     // older
```

Shallow means nested objects are still shared:

```js
const orig = { n: 1, nested: { m: 1 } };
const copy = { ...orig };
copy.n = 2;            // orig.n still 1 ✓
copy.nested.m = 2;     // orig.nested.m is now 2 ✗ shared
```

### Deep copy

```js
const deep = structuredClone(orig);   // handles nesting, arrays, Dates, Maps, Sets, circular refs
```

`structuredClone` cannot copy functions (throws), DOM nodes, or class instances' prototypes (they become plain objects). For those, write a custom copier or use a library.

`JSON.parse(JSON.stringify(x))` is the old way: drops functions, `undefined`, and symbols; turns Dates into strings; throws on circular references and BigInt.

### Merging

```js
const defaults = { theme: "light", fontSize: 14, lang: "en" };
const userPrefs = { theme: "dark" };
const settings = { ...defaults, ...userPrefs };   // { theme: "dark", fontSize: 14, lang: "en" }
```

**Later spreads win.** Put defaults first, overrides last.

Merging is shallow: nested objects from the later spread replace, not merge:

```js
const a = { opts: { x: 1, y: 2 } };
const b = { opts: { y: 3 } };
({ ...a, ...b });                       // { opts: { y: 3 } }  — x is gone
({ ...a, opts: { ...a.opts, ...b.opts } });   // { opts: { x: 1, y: 3 } }  — manual deep merge
```

`Object.assign(target, ...sources)` mutates `target` and returns it. `Object.assign({}, a, b)` is the non-mutating form, same as spread.

---

## 8. Destructuring

Pull properties into variables by name (not position, unlike arrays).

```js
const user = { name: "Ada", age: 36, address: { city: "London" } };

const { name, age } = user;                 // name="Ada", age=36
const { name: userName } = user;            // rename: userName="Ada"
const { phone = "none" } = user;            // default: phone="none"
const { phone: tel = "none" } = user;       // rename + default
const { address: { city } } = user;         // nested: city="London" (address itself NOT declared)
const { name: n, ...rest } = user;          // rest: { age: 36, address: {...} }

// In parameters (very common)
function greet({ name, greeting = "Hello" }) {
  return `${greeting}, ${name}`;
}
greet(user);                                // "Hello, Ada"
greet({ name: "Bob", greeting: "Hi" });

// With a default for the whole object
function configure({ host = "localhost", port = 80 } = {}) { ... }
configure();   // works

// From function return
function getStats() { return { min: 1, max: 9 }; }
const { min, max } = getStats();

// Assignment to existing variables needs parentheses
let x, y;
({ x, y } = { x: 1, y: 2 });   // without parens, { starts a block

// In loops
for (const { name, age } of users) { ... }
```

Destructuring a missing nested object throws:

```js
const { address: { city } } = {};   // TypeError: Cannot read properties of undefined
const { address: { city } = {} } = {};   // city=undefined, no error
```

---

## 9. Methods and `this` (preview)

A **method** is a function stored as a property. Inside a method, `this` refers to the object the method was called on.

```js
const counter = {
  count: 0,
  increment() {
    this.count++;
    return this;      // return this to allow chaining
  },
};
counter.increment().increment();
counter.count;        // 2
```

**Arrow functions don't have their own `this`**, so they don't work as methods that need `this`:

```js
const bad = {
  name: "x",
  getName: () => this.name,    // this is NOT bad; it's whatever the surrounding this is
};
bad.getName();                 // undefined
```

Use method shorthand or `function` for methods. Use arrows for callbacks *inside* methods. Full rules in topic 11.

---

## 10. Getters and setters

Properties that run code when read or written. Defined with `get` and `set`.

```js
const temp = {
  _celsius: 25,
  get fahrenheit() {
    return this._celsius * 9 / 5 + 32;
  },
  set fahrenheit(f) {
    this._celsius = (f - 32) * 5 / 9;
  },
};
temp.fahrenheit;          // 77      (looks like a property, runs the getter)
temp.fahrenheit = 212;    // runs the setter
temp._celsius;            // 100
```

Uses: computed properties that look like data, validation on write, lazy computation, read-only properties (getter without setter).

```js
const user = {
  first: "Ada", last: "Lovelace",
  get fullName() { return `${this.first} ${this.last}`; },
};
user.fullName;            // "Ada Lovelace"
user.fullName = "x";      // silently ignored (no setter); TypeError in strict mode
```

Don't put slow or side-effecting code in getters. Readers expect property access to be cheap and safe.

---

## 11. Property descriptors

Every property has four attributes beyond its value:

| Attribute | Meaning | Default (literal) |
|-----------|---------|-------------------|
| `value` | the value | |
| `writable` | can be reassigned | `true` |
| `enumerable` | shows up in `for...in`, `Object.keys`, spread, JSON | `true` |
| `configurable` | can be deleted or have attributes changed | `true` |

Accessor properties have `get`/`set` instead of `value`/`writable`.

```js
const o = { a: 1 };
Object.getOwnPropertyDescriptor(o, "a");
// { value: 1, writable: true, enumerable: true, configurable: true }

Object.defineProperty(o, "hidden", {
  value: "secret",
  enumerable: false,     // won't show in keys/JSON/spread
  writable: false,       // can't change
  configurable: false,   // can't delete or redefine
});
o.hidden;                // "secret"
Object.keys(o);          // ["a"]
o.hidden = "x";          // ignored (TypeError in strict mode)
delete o.hidden;         // false (TypeError in strict mode)

Object.defineProperties(o, { b: { value: 2, enumerable: true }, c: { value: 3 } });
Object.getOwnPropertyNames(o);   // all own keys including non-enumerable
```

You'll rarely write descriptors by hand. You'll meet them when reading library code, and `Object.freeze` is built on them.

---

## 12. Immutability

```js
const o = { a: 1, nested: { b: 2 } };

Object.freeze(o);
o.a = 99;                 // ignored (TypeError in strict mode)
o.c = 3;                  // ignored (TypeError in strict mode)
delete o.a;               // ignored (TypeError in strict mode)
o.nested.b = 99;          // WORKS — freeze is shallow
Object.isFrozen(o);       // true

Object.seal(o);           // can't add/delete, CAN modify existing
Object.preventExtensions(o);   // can't add, CAN modify/delete
```

Deep freeze:

```js
function deepFreeze(obj) {
  for (const value of Object.values(obj)) {
    if (typeof value === "object" && value !== null) deepFreeze(value);
  }
  return Object.freeze(obj);
}
```

Freeze is useful for constants and config objects, and for catching accidental mutation during development. In strict mode (which you're using), mutations throw, which is what you want.

---

## 13. JSON

**JSON** (JavaScript Object Notation) is a text format for data exchange. It looks like object literals but is stricter: keys must be double-quoted strings, no trailing commas, no comments, no functions, no `undefined`.

```json
{ "name": "Ada", "age": 36, "tags": ["a", "b"], "active": true, "manager": null }
```

### `JSON.stringify(value, replacer, indent)`

Object → string.

```js
JSON.stringify({ a: 1, b: [2, 3] });              // '{"a":1,"b":[2,3]}'
JSON.stringify({ a: 1, b: 2 }, null, 2);          // pretty-printed with 2-space indent
JSON.stringify({ a: 1, b: 2 }, ["a"]);            // '{"a":1}'   — replacer array picks keys
JSON.stringify(obj, (key, val) => typeof val === "number" ? val * 2 : val);   // replacer function
```

What gets dropped or converted:

| Value | Result |
|-------|--------|
| `undefined`, function, symbol as a property value | property omitted |
| `undefined`, function, symbol in an array | `null` |
| `NaN`, `Infinity` | `null` |
| `Date` | ISO string (via `toJSON`) |
| `Map`, `Set` | `{}` (useless; convert to array first) |
| `BigInt` | TypeError |
| circular reference | TypeError |
| non-enumerable properties | omitted |
| nested object with `toJSON()` method | whatever `toJSON` returns |

```js
const o = {
  secret: "x",
  toJSON() { return { public: "only this" }; },
};
JSON.stringify(o);   // '{"public":"only this"}'
```

### `JSON.parse(text, reviver)`

String → object. Throws `SyntaxError` on invalid JSON. Always wrap in try/catch when parsing external input.

```js
JSON.parse('{"a":1}');              // { a: 1 }
JSON.parse('{a:1}');                // SyntaxError (keys must be quoted)
JSON.parse("'a'");                  // SyntaxError (single quotes)

// Reviver: transform values while parsing (e.g. restore Dates)
JSON.parse('{"when":"2024-01-01T00:00:00.000Z"}', (key, val) =>
  key === "when" ? new Date(val) : val
);
```

### Round-trip caveats

`JSON.parse(JSON.stringify(x))` is **not** a faithful copy: Dates become strings, `undefined` disappears, `Map`/`Set` become `{}`, class instances lose their prototype. Use `structuredClone` for copying; use JSON only for transport/storage.

---

## 14. Comparing objects

```js
{ a: 1 } === { a: 1 };    // false — different references
```

Shallow equality (same own keys, `===` values):

```js
function shallowEqual(a, b) {
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every(k => Object.hasOwn(b, k) && a[k] === b[k]);
}
```

Deep equality (recursive):

```js
function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every(k => Object.hasOwn(b, k) && deepEqual(a[k], b[k]));
}
```

`JSON.stringify(a) === JSON.stringify(b)` works for simple data but is key-order-sensitive and has all the JSON caveats.

---

## 15. Objects as dictionaries, and why `Map` often wins

Using a plain object as a lookup table is common:

```js
const counts = {};
for (const word of words) counts[word] = (counts[word] ?? 0) + 1;
```

Problems:

1. **Inherited keys.** `counts["toString"]` is a function (inherited from `Object.prototype`), so `"toString" in counts` is true even though you never set it. `counts["constructor"]` too.
2. **`__proto__`.** Setting `obj["__proto__"] = x` changes the prototype instead of creating a key. With user-controlled keys this is a security issue (prototype pollution).
3. **Keys are stringified.** Can't use objects or numbers-as-numbers as keys.
4. **No size.** `Object.keys(o).length` is O(n).

Fixes: use `Object.create(null)` for a prototype-less dictionary, or (better) use `Map` (topic 16) whenever keys are dynamic or user-supplied.

| | Object | Map |
|---|---|---|
| Key types | string, symbol | anything |
| Inherited keys | yes (unless `Object.create(null)`) | no |
| Order | integer keys first, then insertion | insertion |
| Size | `Object.keys(o).length` | `map.size` |
| Iteration | `Object.entries` | directly iterable |
| JSON | native | needs conversion |
| Literal syntax | yes | no |
| Best for | fixed-shape records, config, JSON data | dynamic lookup tables, object keys |

---

## 16. `toString`, `valueOf`, `Symbol.toPrimitive`

Objects can control how they convert to primitives (topic 05 §9.4).

```js
const money = {
  amount: 42,
  currency: "USD",
  toString() { return `${this.amount} ${this.currency}`; },
  valueOf() { return this.amount; },
};
`${money}`;        // "42 USD"   (string hint → toString)
money + 1;         // 43         (default hint → valueOf)
money > 40;        // true       (number hint → valueOf)
```

Default `toString` gives `"[object Object]"`. Define your own for debugging-friendly objects. `Symbol.toPrimitive` overrides both (topic 15).

---

## 17. Common mistakes

- Expecting `const obj` to be immutable. Use `Object.freeze`.
- Dot notation with a variable: `obj.key` looks for a property literally named "key". Use `obj[key]`.
- `obj[someObject]` stringifies the key to `"[object Object]"`.
- Shallow copy when nested data needs deep copy.
- Spread order wrong when merging defaults (defaults must come first).
- Destructuring a nested property of something that might be undefined without a default.
- Arrow function as a method that uses `this`.
- `for...in` picking up inherited properties.
- `JSON.stringify` silently dropping `undefined`, functions, and turning Dates into strings.
- Not try/catching `JSON.parse` on external input.
- Checking `obj.prop !== undefined` when the property might legitimately be undefined. Use `in` or `hasOwn`.
- Using objects as dictionaries with user-supplied keys (`__proto__`).
- Comparing objects with `===` expecting content equality.
- `delete arr[i]` on arrays (leaves a hole). Use `splice`.

---

## 18. Cheat sheet

```
Create:     { k: v, [expr]: v, shorthand, method() {} }   Object.create(null)   Object.fromEntries(pairs)
Read:       o.k   o[expr]   o?.k   o.k ?? default
Exists:     "k" in o   Object.hasOwn(o, "k")
Write:      o.k = v   delete o.k
Keys:       always strings (or symbols); integer keys sort first
Iterate:    Object.keys(o)  Object.values(o)  Object.entries(o)   for (const [k, v] of Object.entries(o))
Transform:  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]))
Copy:       { ...o }  (shallow)   structuredClone(o)  (deep)
Merge:      { ...defaults, ...overrides }   (later wins, shallow)
Destructure: const { a, b: renamed, c = 1, d: { e }, ...rest } = o;   function f({ a = 1 } = {}) {}
Getters:    get x() {}   set x(v) {}
Descriptors: Object.defineProperty(o, k, { value, writable, enumerable, configurable })
Freeze:     Object.freeze(o)  (shallow)   Object.seal   Object.preventExtensions
JSON:       JSON.stringify(o, replacer, indent)   JSON.parse(s, reviver)   toJSON()
Compare:    === is reference; write shallowEqual / deepEqual
Dictionary: prefer Map for dynamic keys
```

---

## 19. Exercises

### Beginner

1. **Build and read.** Create a `book` object with title, author, year, and a `genres` array. Print each field with dot notation, then with bracket notation using a variable for the key.
2. **Modify.** Add a `rating` property, update `year`, delete `genres`. Print the object after each step. Use `in` to check for `genres` before and after.
3. **Shorthand and computed.** Given variables `id`, `name`, and `field = "status"`, build `{ id, name, [field]: "active", [field + "Changed"]: Date.now() }`.
4. **Iterate.** For the `inventory` object in the file, print `"item: count"` for each entry using `Object.entries`. Then compute the total count with `Object.values` and `reduce`.
5. **Destructure.** From the `user` object, extract `name`, rename `email` to `contact`, default `phone` to `"n/a"`, and pull `city` out of the nested `address`.
6. **Methods and this.** Write a `wallet` object with `balance`, `deposit(n)`, and `withdraw(n)` methods that return `this` so you can chain. Chain three calls and print the balance.
7. **JSON round-trip.** Stringify an object containing a Date, an `undefined` property, a function, and a nested array. Parse it back and print what survived.

### Intermediate

8. **Transform.** Given `prices` (name → price), produce (a) a new object with 20% added, (b) only items under 10, (c) an inverted object (price → name), (d) an array of `{ name, price }` objects. Use `entries`/`fromEntries`/`map`/`filter`.
9. **Merge with defaults.** Write `applySettings(userSettings)` that merges with a defaults object, where nested `display` and `audio` objects must deep-merge (user's partial `display` must not wipe the default `display` fields).
10. **Shallow vs deep.** Create a nested object, copy it with spread and with `structuredClone`, mutate both copies' nested values, and print the original to show the difference.
11. **Getters/setters.** Build a `rectangle` object with `width`, `height`, a getter `area`, a getter/setter `perimeter` (setting perimeter scales width and height proportionally), and a read-only getter `isSquare`. Try to assign to `isSquare` and note what happens.
12. **Descriptors.** Create an object with a visible `id`, a hidden (non-enumerable) `createdAt`, and a read-only `type`. Prove with `Object.keys`, JSON, assignment attempts, and `delete` that each behaves as specified.
13. **Deep freeze.** Implement `deepFreeze(obj)`. Freeze a nested config and demonstrate (with try/catch in strict mode) that nested mutations throw.
14. **Group and index.** Given the `people` array, build (a) an object grouping people by `city`, (b) an object indexing people by `id`, (c) an object of `city → average age`.
15. **Safe JSON.** Write `safeParse(text, fallback)` that returns the parsed value or `fallback` without throwing. Test with valid JSON, invalid JSON, and an empty string.

### Advanced

16. **deepEqual.** Implement `deepEqual(a, b)` handling nested objects, arrays, `NaN`, `null` vs `undefined`, different key order, and Dates (compare by time). Write at least 10 test cases including ones that should be `false`.
17. **deepMerge.** Implement `deepMerge(target, ...sources)` that recursively merges plain objects (arrays replaced, not merged) and returns a new object without mutating inputs.
18. **Dot-path access.** Implement `get(obj, "a.b.c", default)` and `set(obj, "a.b.c", value)` (creating intermediate objects as needed). Support array indexes like `"items.0.name"`.
19. **Prototype pollution demo.** Show that `JSON.parse('{"__proto__": {"polluted": true}}')` does *not* pollute (JSON.parse treats it as a normal key) but a naive recursive merge of that object into `{}` *does* pollute `Object.prototype`. Then fix your `deepMerge` to skip `__proto__`, `constructor`, and `prototype` keys. Clean up afterwards with `delete Object.prototype.polluted`.
20. **Observable object.** Write `observe(obj, callback)` that returns a copy of `obj` where every property is a getter/setter pair; the setter calls `callback(key, oldValue, newValue)` then stores. (This is how early frameworks did reactivity; `Proxy` in topic 15 is the modern way.)
21. **Flatten and unflatten.** `flatten({ a: { b: 1, c: { d: 2 } }, e: [3, 4] })` → `{ "a.b": 1, "a.c.d": 2, "e.0": 3, "e.1": 4 }`, and `unflatten` back. Arrays must round-trip as arrays.
22. **Object vs Map benchmark.** Insert 1,000,000 random string keys into a plain object and into a `Map`, then look up 1,000,000 keys. Time both with `console.time`. Then repeat with keys that look like integers (`"0"`, `"1"`, …) and explain any difference.
23. **Custom toJSON and reviver.** Define a `Money` object with `toJSON` producing `{ "$money": "42.00 USD" }` and a reviver that reconstructs it on parse. Round-trip an order containing several Money values.

---

# Expert layer

Every output below comes from the "DEEP DIVE" block at the end of `index.js` (Node 24.21).

## 20. The object model: internal methods and `Reflect`

The specification defines every object by a set of **internal methods**: `[[GetPrototypeOf]]`, `[[SetPrototypeOf]]`, `[[IsExtensible]]`, `[[PreventExtensions]]`, `[[GetOwnProperty]]`, `[[DefineOwnProperty]]`, `[[HasProperty]]`, `[[Get]]`, `[[Set]]`, `[[Delete]]`, `[[OwnPropertyKeys]]`, plus `[[Call]]` and `[[Construct]]` for functions. **Ordinary objects** use the default algorithms; **exotic objects** override some of them: arrays (`length`), strings (index properties), `arguments`, module namespaces, typed arrays, bound functions and proxies.

`Reflect` exposes exactly one function per internal method, with two differences from the older `Object.*` equivalents:

- It **returns booleans instead of throwing**: `Object.defineProperty(frozen, "y", …)` throws `TypeError: Cannot define property y, object is not extensible`, while `Reflect.defineProperty` returns `false`; `Reflect.set` and `Reflect.deleteProperty` return `false` on frozen objects even in sloppy mode.
- `Reflect.get`/`Reflect.set` accept a **receiver**, the `this` used for getters and setters: `Reflect.get(withGetter, "v", { _v: "receiver" })` runs the getter with the receiver and returns `"receiver"`. This is what makes `Proxy` traps that forward correctly possible (topic 15).

`Reflect.ownKeys` is the only API that lists all own keys, strings and symbols, enumerable or not (§24).

---

## 21. Assignment walks the prototype chain

`obj.key = value` runs `[[Set]]`, which looks up `key` along the prototype chain **before** writing:

1. If an **own** data property exists and is writable, overwrite it.
2. If the nearest property found (own or inherited) is an **accessor**, call its **setter** with `this` = `obj`. No own property is created. (✔ `child.name = "Ada"` called the inherited setter; `Object.keys(child)` stayed `[]`.)
3. If the nearest property is an **inherited read-only data property**, the assignment **fails**: silently in sloppy mode (`o.color` stays `'red'`), with `TypeError: Cannot assign to read only property 'color'` in strict mode. This is called the **override mistake**: freezing a prototype (for example with `Object.freeze(Object.prototype)` as a security hardening) makes ordinary assignments like `obj.toString = …` fail on every object that inherits from it.
4. Otherwise, create an own writable, enumerable, configurable data property on `obj`.

`Object.defineProperty` does not run this algorithm; it defines an own property directly, which is how to get past the override mistake (✔ `blue`, prototype still `red`). And `shadowed.count++` on an inherited `count` reads the inherited value and writes an **own** copy (`2`), leaving the prototype's `1` untouched: inherited data is shared for reading, never for writing.

---

## 22. Property attributes in full

- **Defaults depend on how the property is created**: assignment and object literals give `{ writable: true, enumerable: true, configurable: true }`; `Object.defineProperty` without those keys gives **all `false`** (✔ both descriptors printed). Forgetting this makes "defined" properties invisible to `Object.keys` and impossible to change.
- **Data vs accessor**: a descriptor has either `value`/`writable` or `get`/`set`, never both (`TypeError: Invalid property descriptor. Cannot both specify accessors and a value or writable attribute`). An accessor defined with only `get` has `set: undefined`: assignments are silently ignored (sloppy) or throw (strict).
- **`configurable: false` is (almost) permanent**: you cannot delete the property, change it between data and accessor, or change `enumerable`. One change remains allowed, and only in one direction: `writable: true → false` (✔ making it read-only succeeded, making it writable again failed, changing `enumerable` failed). A property that is read-only but still configurable can be redefined at will (✔ value changed to `2`), so read-only alone is not protection.
- **Copying with attributes**: spread and `Object.assign` copy values; `Object.defineProperties({}, Object.getOwnPropertyDescriptors(src))` copies descriptors, keeping getters as getters (✔ `function`). Use it when cloning objects that have accessors.

---

## 23. Prototypes, `__proto__`, and prototype pollution

### 23.1 `__proto__` means three different things

- In an **object literal**, `__proto__: value` (not computed, not shorthand) **sets the prototype**: `{ __proto__: null, a: 1 }` has a `null` prototype.
- A **computed** key `["__proto__"]` creates an ordinary own property.
- As an **accessor** on `Object.prototype`, `obj.__proto__ = x` reads and sets the prototype (Annex B, legacy).
- `JSON.parse('{"__proto__": …}')` creates an **own** data property named `__proto__`, which is harmless by itself (✔ `({}).polluted` still `undefined`).

### 23.2 Prototype pollution

The danger appears when such data is **merged** into another object with ordinary assignment. A naive recursive merge executes `target["__proto__"]`, which follows the accessor to `Object.prototype`, and then assigns `polluted` onto it:

```js
naiveMerge({}, JSON.parse('{ "__proto__": { "polluted": "yes" } }'));
({}).polluted;        // 'yes'   ← every object in the process now has it
[].polluted;          // 'yes'
new Date().polluted;  // 'yes'
```

This is a real vulnerability class (several CVEs in lodash `merge`/`set`/`defaultsDeep`, jQuery `extend`, minimist, and many config loaders). Polluted properties can flip security checks (`if (user.isAdmin)`), inject options into templating engines, or crash servers. Defences, all shown in `index.js`:

- **Merge own keys only** (`Object.keys`) and **skip** `__proto__`, `constructor` and `prototype` (the `safeMerge` version left `({}).polluted` undefined).
- Use **null-prototype objects** for dictionaries built from external keys: `Object.create(null)` stores `toString` and `__proto__` as ordinary data, has no `hasOwnProperty`, and `dict.constructor` is `undefined`. Or use a `Map`.
- **Validate input** with a schema (topic 28) before merging.
- **Freeze the intrinsics**: `node --frozen-intrinsics` (experimental) freezes all built-ins at startup; the pollution attempt was silently ignored (✔ `undefined`). Libraries such as SES (Hardened JavaScript) do the same in browsers.

A plain `{}` used as a lookup table also finds inherited keys (`"constructor" in {}` is `true`), the read-side version of the same problem; use `Object.hasOwn` or a `Map`.

---

## 24. Which API sees which keys

For an object with an own enumerable string key, an own **non-enumerable** key, an own **symbol** key, and an **inherited** enumerable key:

| API | Sees |
|-----|------|
| `Object.keys` / `values` / `entries` | `own` |
| `Object.getOwnPropertyNames` | `own, hidden` |
| `Object.getOwnPropertySymbols` | `Symbol(sym)` |
| `Reflect.ownKeys` | `own, hidden, Symbol(sym)` |
| `for...in` | `own, inherited` |
| `JSON.stringify` | `{"own":1}` |
| `Object.assign` / spread copy | `own, Symbol(sym)` |
| `structuredClone` | `own` (no symbols, no non-enumerables, no prototype) |

So symbols survive copying but not serialisation; non-enumerable properties survive neither; inherited properties are visible only to `for...in` and the `in` operator. Choose the API by what you mean: "data fields" (`Object.keys`), "everything that exists here" (`Reflect.ownKeys`), "everything reachable" (`in`).

---

## 25. `Object.assign` versus spread

They look interchangeable and are not:

- **`Object.assign(target, src)` assigns**, so it **invokes setters** on the target (✔ `setter received active`) and fails on read-only target properties. **Spread `{ ...a, ...b }` defines** properties on a brand-new object: no setters run, nothing inherited interferes.
- **Getters on the source** are called once and their *current value* is copied; the copy has a plain data property (✔ getter read once, the copy has no `get`).
- Both copy **own enumerable** properties, including symbols, shallowly.
- Spread ignores `null` and `undefined` (`{ ...null }` is `{}`), and spreads strings and arrays into index-keyed objects (`{ ..."hi" }` is `{ '0': 'h', '1': 'i' }`).
- `Object.assign` mutates and returns its first argument (use `Object.assign({}, …)` for a copy); spread always creates a new object.

Use spread for creating new objects (immutable updates, defaults: `{ ...defaults, ...options }`), and `Object.assign` when you deliberately want to update an existing object through its setters.

---

## 26. JSON in depth

### 26.1 `stringify`

- **`toJSON(key)`** controls the output and receives the key it is stored under (✔ `{"exported":true,"key":"nested"}`); `Date.prototype.toJSON` is why dates become ISO strings.
- **Replacer array**: a whitelist that also fixes key **order** (`["c", "a"]` → `{"c":3,"a":1}`), applied at every nesting level.
- **Replacer function**: called **top-down**, first with key `""` and a wrapper holder `{ '': value }` as `this`, then for each property with its parent as `this`. Return `undefined` to drop a property.
- **`indent`**: a number is capped at **10** spaces; a string (also capped at 10 characters) is used verbatim (`"--"`).
- **Values that do not exist in JSON**: `undefined`, functions and symbols are dropped from objects, become `null` in arrays, and at the top level make `stringify` return **`undefined`, not a string** (`JSON.stringify(undefined)`). `NaN` and `Infinity` become `null`, `-0` becomes `0`.
- **Objects without data**: `Map`, `Set`, `Error` serialise as `{}` (their data is not in own enumerable properties); a `Uint8Array` serialises as `{"0":1,"1":2}`. Convert explicitly (`Object.fromEntries(map)`, `[...set]`, `{ message, stack }`).
- **Cycles** throw a precise error: `TypeError: Converting circular structure to JSON --> starting at object with constructor 'Object' --- property 'self' closes the circle`. A replacer with a `WeakSet` of visited objects writes `"[Circular]"` instead.
- **BigInt** throws (topic 03 §21.1 shows `JSON.rawJSON` and the reviver `context.source`).

### 26.2 `parse`

- **Strict grammar**: no trailing commas (`SyntaxError: Unexpected token ']', "[1,]" is not valid JSON`), no single quotes, no comments, no `undefined`/`NaN`. Duplicate keys are accepted and **the last one wins** (`{"a":1,"a":2}` → `{ a: 2 }`), which has been used to smuggle values past validators that read the first.
- **Reviver** runs **bottom-up**, children before parents, the root last with key `""` (✔ `b → a → 0 → c → (root)`). Use it to revive dates (✔ `instanceof Date` only with a reviver) or big integers.
- `JSON.parse` never creates prototypes, getters or class instances; deserialised data is always plain.

---

## 27. Shapes and the cost of `delete`

Objects with the same properties added in the same order share a hidden class (topic 01 §11.3). `delete` breaks that: V8 usually moves the object to **dictionary mode**. Summing a field over 200,000 objects (median of seven runs):

| How `temp` was removed | Time |
|------------------------|------|
| `delete o.temp` | **13.1 ms** |
| `o.temp = undefined` | 1.7 ms |
| rebuilt without it (`({ temp, ...rest }) => rest`) | 1.7 ms |

About **7.7× slower** after `delete`, and the slowness persists for every later access to those objects. In hot data, set to `undefined` or build a new object without the key; reserve `delete` for dictionaries (which should be `Map`s anyway) and for genuinely removing an own property where semantics require it.

Related shape rules: initialise all fields in the constructor or literal in a consistent order; avoid adding properties to objects after they are created in hot code; objects with very many properties or computed keys added dynamically also become dictionaries.

---

## 28. Deep equality

There is no built-in deep equality operator. Comparing `JSON.stringify` output is popular and wrong in many ways; Node's `util.isDeepStrictEqual` (the algorithm behind `assert.deepStrictEqual` and close to Jest's `toStrictEqual`) is a better reference:

| Comparison | `isDeepStrictEqual` | `JSON.stringify` compare |
|------------|---------------------|---------------------------|
| `{a:1}` vs `{a:1}` | true | true |
| `{a:1,b:2}` vs `{b:2,a:1}` | true | **false** (key order) |
| `NaN` vs `NaN` | true | true |
| `0` vs `-0` | **false** | true |
| `{a: undefined}` vs `{}` | **false** | true |
| `new P(1)` vs `{x:1}` | **false** (prototypes differ) | true |
| `Map{a:1}` vs `Map{a:1}` | true | true, **but also for `Map{a:2}`** (both are `{}`) |
| `Date(0)` vs `Date(1)` | false | false |

A complete deep-equality function must decide, explicitly: prototype/class equality, own enumerable vs all keys, symbols, `NaN` and `-0`, `Date`/`RegExp`/`Map`/`Set`/typed arrays by content, functions by identity, and cycles (track pairs already being compared). Decide those rules once and test them (expert exercise 24).

---

## 29. Expert cheat sheet

```
model        internal methods [[Get]] [[Set]] [[DefineOwnProperty]] [[OwnPropertyKeys]]… · exotic: arrays, strings, proxies, namespaces
Reflect      one function per internal method · returns booleans instead of throwing · receiver argument for getters/setters
[[Set]]      walks the chain: inherited setter → called, no own prop · inherited read-only → fails (override mistake)
             defineProperty bypasses · count++ on inherited data creates an own copy
attributes   assignment: all true · defineProperty: all false · value/writable XOR get/set
             non-configurable: no delete, no kind change, only writable true→false · read-only+configurable is redefinable
             clone with descriptors: defineProperties({}, getOwnPropertyDescriptors(src))
__proto__    literal key sets the prototype · computed key is data · JSON.parse makes an own property
pollution    naive merge of { "__proto__": … } writes Object.prototype → own keys only, skip __proto__/constructor/prototype,
             Object.create(null) or Map, schema validation, --frozen-intrinsics
keys         keys/values/entries: own enumerable strings · getOwnPropertyNames: + non-enumerable · Reflect.ownKeys: + symbols
             for...in: + inherited · JSON: own enumerable strings · assign/spread: + symbols · structuredClone: own enumerable strings
assign       Object.assign runs target setters · spread defines on a new object · getters copied as values · {...null} = {}
JSON         toJSON(key) · replacer array = whitelist + order · replacer top-down with holder this · reviver bottom-up
             indent ≤ 10 · undefined/function/symbol dropped (top level → undefined) · Map/Set/Error → {} · cycles throw
             parse: strict grammar, duplicate keys last-wins, revive dates explicitly
shapes       delete → dictionary mode (~7.7× slower field access) · set undefined or rebuild instead
equality     util.isDeepStrictEqual · JSON compare breaks on key order, -0, undefined, prototypes, Map/Set
```

---

## 30. Expert exercises

20. **Reflect-based logger.** Write `traced(obj)` that returns an object whose property reads, writes, deletes and `in` checks are logged, implemented with a `Proxy` whose traps forward through `Reflect` with the correct receiver. Show that getters on `obj` still see the right `this`.
21. **Override mistake.** Freeze `Object.prototype` in a child process (or with `--frozen-intrinsics`) and list which common patterns break (`obj.toString = …`, class fields named `constructor`, libraries that monkey-patch). Fix each using `Object.defineProperty`.
22. **Pollution test suite.** Write ten malicious JSON payloads (`__proto__`, `constructor.prototype`, nested in arrays, unicode-escaped keys) and run them against three merge functions: your naive one, your safe one, and `structuredClone` + spread. Assert `({}).polluted` stays `undefined` after each, and restore the prototype between tests.
23. **Descriptor-aware clone.** Write `cloneWithDescriptors(obj, { deep })` that preserves getters/setters, non-enumerable properties, symbols, the prototype, and frozen/sealed state, deeply when asked, with cycle handling. Compare against `structuredClone` and spread on the same inputs.
24. **Deep equal.** Implement `deepEqual(a, b, options)` with options `strictPrototypes`, `includeSymbols`, `nanEqual`, `zeroSign`, supporting `Date`, `RegExp`, `Map` (keys compared deeply), `Set`, typed arrays and cycles. Verify against `util.isDeepStrictEqual` on 50 cases and document every deliberate difference.
25. **JSON with types.** Write `serialize(value)` and `deserialize(text)` that round-trip `Date`, `Map`, `Set`, `BigInt`, `undefined` and `NaN` using tagged objects (`{"$type":"Map","entries":[…]}`) via replacer and reviver, without breaking plain data that happens to contain a `$type` key.
26. **Shape benchmark.** Repeat §27 with three access patterns (one property, all properties, `Object.keys` iteration) and with 10, 1,000 and 200,000 objects. Find the size at which the `delete` penalty becomes measurable for each pattern.
27. **Normalised state.** Convert a nested API response (orders containing customers containing addresses) into a normalised store `{ orders: { byId, allIds }, customers: { byId, allIds } }` and write immutable update functions that touch only the changed entities, proving structural sharing with `===`.

---

## Further reading

- ECMAScript ordinary object internal methods: https://tc39.es/ecma262/#sec-ordinary-object-internal-methods-and-internal-slots
- MDN `Reflect`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect
- Prototype pollution (Snyk): https://learn.snyk.io/lesson/prototype-pollution/ · OWASP: https://cheatsheetseries.owasp.org/cheatsheets/Prototype_Pollution_Prevention_Cheat_Sheet.html
- The "override mistake": https://github.com/tc39/ecma262/pull/1320
- V8 blog, "Fast properties in V8": https://v8.dev/blog/fast-properties
- Node `util.isDeepStrictEqual`: https://nodejs.org/api/util.html#utilisdeepstrictequalval1-val2

## Further reading (foundations)

- MDN Working with objects: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Working_with_objects
- MDN Object: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object
- MDN JSON: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON
- MDN Property descriptors: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/defineProperty
- Prototype pollution explained: https://portswigger.net/web-security/prototype-pollution
