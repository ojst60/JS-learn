# 15. Iterators, Generators, and Symbols

**What you will learn:** the `symbol` type and what it's for, the iteration protocols that make `for...of` and spread work on any object, how to build your own iterables, generators (`function*`/`yield`) for lazy and infinite sequences, async iteration (`for await`), and two meta-programming tools, `Proxy` and `Reflect`. These are the mechanisms underneath features you already use.

**Prerequisites:** topics 01–14.

**How this topic is organised:** §1–§8 are the foundations, with their own cheat sheet and exercises. §9–§15 are the expert layer: generator states and edge cases, `yield*` delegation rules, iterator-helper laziness and measured cost, every well-known symbol (including custom string matchers), the symbol registry across realms, Proxy invariants, revocation, internal slots and overhead, and async-generator queues, streams and event iterators.

---

## 1. Symbols

A **symbol** is a primitive value that is guaranteed unique. Its main job: being a property key that can't collide with any other key.

### 1.1 Creating

```js
const id = Symbol();                 // unique, no description
const id2 = Symbol("id");            // with a description (for debugging only)
typeof id;                           // "symbol"
Symbol("id") === Symbol("id");       // false — every call makes a NEW symbol
id2.description;                     // "id"
id2.toString();                      // "Symbol(id)"
`${id2}`;                            // TypeError: can't implicitly convert a symbol to string
String(id2);                         // "Symbol(id)" (explicit conversion works)
```

No `new Symbol()`: it throws.

### 1.2 As property keys

```js
const secret = Symbol("secret");
const user = {
  name: "Ada",
  [secret]: "hidden value",          // computed key with a symbol
};
user[secret];                        // "hidden value"
user.secret;                         // undefined (the string "secret" is a different key)

Object.keys(user);                   // ["name"]           — symbols are skipped
JSON.stringify(user);                // '{"name":"Ada"}'   — skipped
for (const k in user) ...            // only "name"        — skipped
Object.getOwnPropertySymbols(user);  // [Symbol(secret)]   — the way to find them
Reflect.ownKeys(user);               // ["name", Symbol(secret)] — everything
```

Symbol keys are not private (anyone with `getOwnPropertySymbols` can find them), but they're **collision-proof** and **invisible to ordinary enumeration**. Libraries use them to attach metadata to objects they don't own without risk of clashing.

### 1.3 Global registry: `Symbol.for`

`Symbol()` makes a new symbol every time. `Symbol.for(key)` returns the **same** symbol for the same key across the whole program (and across realms like iframes).

```js
Symbol.for("app.id") === Symbol.for("app.id");   // true
Symbol.keyFor(Symbol.for("app.id"));             // "app.id"
Symbol.keyFor(Symbol("x"));                      // undefined (not in the registry)
```

### 1.4 Well-known symbols

The language defines symbols that objects use to hook into built-in behaviour. They're static properties of `Symbol`.

| Symbol | Used by | Purpose |
|--------|---------|---------|
| `Symbol.iterator` | `for...of`, spread, destructuring | makes an object iterable (§2) |
| `Symbol.asyncIterator` | `for await` | async iteration (§4) |
| `Symbol.toPrimitive` | `+`, `==`, template literals | custom conversion to primitive (topic 05) |
| `Symbol.toStringTag` | `Object.prototype.toString` | the `[object Xyz]` tag |
| `Symbol.hasInstance` | `instanceof` | custom `instanceof` (topic 11) |
| `Symbol.species` | `Array.prototype.map` etc. on subclasses | which constructor to use for derived objects |
| `Symbol.isConcatSpreadable` | `Array.prototype.concat` | whether to flatten |
| `Symbol.match`, `.replace`, `.split`, `.search` | string methods | custom regex-like objects |

```js
const temp = {
  celsius: 25,
  [Symbol.toPrimitive](hint) {
    if (hint === "number") return this.celsius;
    if (hint === "string") return `${this.celsius}°C`;
    return this.celsius;            // "default"
  },
  get [Symbol.toStringTag]() { return "Temperature"; },
};
+temp;                                      // 25
`${temp}`;                                  // "25°C"
temp + 1;                                   // 26
Object.prototype.toString.call(temp);       // "[object Temperature]"
```

### 1.5 Enum-like constants

```js
const Color = Object.freeze({
  RED: Symbol("red"),
  GREEN: Symbol("green"),
});
function paint(c) {
  if (c === Color.RED) ...   // can't be faked with the string "red"
}
```

### 1.6 Symbols as test sentinels

A very common use in test suites: when a test only needs to prove that a value was *passed through* unchanged, a symbol is the perfect stand-in. It is unique, so `toBe`/`===` proves identity, and it carries no accidental meaning.

```js
const mockRouter = Symbol("test-router");
Router.mockReturnValue(mockRouter);
expect(routerFactory(opts)).toBe(mockRouter);   // same reference, nothing else could match
```

The description (`"test-router"`) only shows up in failure messages, which is exactly where you want it.

---

## 2. The iteration protocols

`for...of`, spread `...`, array destructuring, `Array.from`, `Promise.all`, `new Map()`, `new Set()`, and `yield*` all work on **iterables**. An iterable is any object that follows a simple protocol. Once you implement it, your object works everywhere.

### 2.1 Iterator protocol

An **iterator** is an object with a `next()` method that returns `{ value, done }`:

- `done: false` with a `value` → here's the next item.
- `done: true` → finished (`value` is usually `undefined`, or a final return value).

```js
const iterator = {
  i: 0,
  next() {
    return this.i < 3 ? { value: this.i++, done: false } : { value: undefined, done: true };
  },
};
iterator.next();   // { value: 0, done: false }
iterator.next();   // { value: 1, done: false }
iterator.next();   // { value: 2, done: false }
iterator.next();   // { value: undefined, done: true }
```

### 2.2 Iterable protocol

An **iterable** is an object with a `[Symbol.iterator]()` method that returns an iterator.

```js
const range = {
  from: 1,
  to: 3,
  [Symbol.iterator]() {
    let current = this.from;
    const last = this.to;
    return {
      next: () => current <= last
        ? { value: current++, done: false }
        : { value: undefined, done: true },
    };
  },
};

for (const n of range) console.log(n);   // 1 2 3
[...range];                              // [1, 2, 3]
const [a, b] = range;                    // a=1, b=2
Array.from(range, x => x * 10);          // [10, 20, 30]
Math.max(...range);                      // 3
new Set(range);                          // Set {1, 2, 3}
```

Each call to `[Symbol.iterator]()` returns a **fresh** iterator, so the object can be iterated multiple times.

### 2.3 Built-in iterables

Array, String, Map, Set, TypedArrays, `arguments`, NodeList, and the results of `Map.prototype.keys/values/entries`, `Array.prototype.entries`, etc. Plain objects are **not** iterable (use `Object.entries(obj)`).

```js
for (const ch of "héllo") ...          // code points, not code units (topic 04)
for (const [k, v] of new Map([["a", 1]])) ...
for (const [i, v] of ["x", "y"].entries()) ...
```

### 2.4 Manual iteration

```js
const it = [10, 20][Symbol.iterator]();
it.next();   // { value: 10, done: false }
it.next();   // { value: 20, done: false }
it.next();   // { value: undefined, done: true }
```

Useful for pulling one item at a time, peeking, or sharing an iterator between consumers.

### 2.5 Iterators that are also iterable

Built-in iterators return themselves from `[Symbol.iterator]()`, so you can `for...of` an iterator directly. Do the same in yours:

```js
[Symbol.iterator]() { return this; }
```

### 2.6 Early exit and `return()`

If a consumer stops early (`break`, `return`, `throw` inside `for...of`, or destructuring that doesn't consume everything), it calls the iterator's optional `return()` method. Implement it to release resources (close files, clear timers).

```js
const resource = {
  [Symbol.iterator]() {
    console.log("open");
    let i = 0;
    return {
      next: () => ({ value: i++, done: i > 100 }),
      return() { console.log("close"); return { done: true }; },
    };
  },
};
for (const x of resource) { if (x === 2) break; }   // open, close
```

### 2.7 Lazy and infinite iterables

Iterators produce values on demand, so an iterable can be infinite. Consumers just stop when they've had enough.

```js
const naturals = {
  [Symbol.iterator]() {
    let n = 0;
    return { next: () => ({ value: n++, done: false }) };
  },
};
for (const n of naturals) { if (n > 3) break; console.log(n); }   // 0 1 2 3
[...naturals];   // never finishes — don't spread an infinite iterable
```

### 2.8 Iterator helpers (ES2025)

Iterators now have `map`, `filter`, `take`, `drop`, `flatMap`, `reduce`, `forEach`, `some`, `every`, `find`, and `toArray`, applied **lazily**. Available in Node 22+ and modern browsers.

```js
naturals[Symbol.iterator]()
  .filter(n => n % 2 === 0)
  .map(n => n * n)
  .take(4)
  .toArray();                     // [0, 4, 16, 36] — only computed what was needed

Iterator.from(someIterable);      // wrap any iterable to get the helpers
```

---

## 3. Generators

Writing iterators by hand is verbose. A **generator function** (`function*`) produces an iterator automatically. Inside, `yield` pauses the function and hands out a value; the next `next()` call resumes from where it paused.

### 3.1 Basics

```js
function* count() {
  console.log("start");
  yield 1;
  console.log("between");
  yield 2;
  console.log("end");
  return "done";                // sets the final value with done: true
}

const gen = count();            // calling a generator function does NOT run it; it returns a generator object
gen.next();   // logs "start",   → { value: 1, done: false }
gen.next();   // logs "between", → { value: 2, done: false }
gen.next();   // logs "end",     → { value: "done", done: true }
gen.next();   // → { value: undefined, done: true }
```

A generator object is both an **iterator** (has `next`) and an **iterable** (has `[Symbol.iterator]` returning itself). So:

```js
for (const n of count()) console.log(n);   // 1, 2 (the return value is NOT yielded by for...of)
[...count()];                              // [1, 2]
```

### 3.2 Rewriting the range iterable

```js
const range = {
  from: 1, to: 3,
  *[Symbol.iterator]() {        // generator method: note the *
    for (let n = this.from; n <= this.to; n++) yield n;
  },
};
[...range];   // [1, 2, 3]
```

Three lines instead of ten. This is the main use of generators: implementing `[Symbol.iterator]`.

### 3.3 Infinite and lazy

```js
function* naturals() {
  let n = 0;
  while (true) yield n++;
}

function* take(iterable, n) {
  let i = 0;
  for (const x of iterable) {
    if (i++ >= n) return;
    yield x;
  }
}
[...take(naturals(), 5)];   // [0, 1, 2, 3, 4]

function* fibonacci() {
  let [a, b] = [0, 1];
  while (true) { yield a; [a, b] = [b, a + b]; }
}
[...take(fibonacci(), 10)];   // [0, 1, 1, 2, 3, 5, 8, 13, 21, 34]
```

Nothing is computed until requested. A pipeline of generators processes one item at a time through every stage, using constant memory, regardless of input size.

### 3.4 Generator pipelines

```js
function* map(iterable, fn) { for (const x of iterable) yield fn(x); }
function* filter(iterable, pred) { for (const x of iterable) if (pred(x)) yield x; }
function* chunk(iterable, size) {
  let buf = [];
  for (const x of iterable) {
    buf.push(x);
    if (buf.length === size) { yield buf; buf = []; }
  }
  if (buf.length) yield buf;
}
function* zip(...iterables) {
  const its = iterables.map(i => i[Symbol.iterator]());
  while (true) {
    const results = its.map(it => it.next());
    if (results.some(r => r.done)) return;
    yield results.map(r => r.value);
  }
}

const evenSquares = take(map(filter(naturals(), n => n % 2 === 0), n => n * n), 5);
[...evenSquares];   // [0, 4, 16, 36, 64]
```

### 3.5 `yield*` delegation

Yield every value from another iterable, as if its values were yielded here.

```js
function* inner() { yield "a"; yield "b"; }
function* outer() {
  yield 1;
  yield* inner();          // a, b
  yield* [2, 3];           // any iterable works
  yield 4;
}
[...outer()];   // [1, "a", "b", 2, 3, 4]

// Recursive tree traversal
function* walk(node) {
  yield node.value;
  for (const child of node.children ?? []) yield* walk(child);
}
```

`yield*` evaluates to the delegated generator's **return** value, which lets you compose results.

### 3.6 Two-way communication

`next(arg)` sends a value **into** the generator: it becomes the result of the `yield` expression that was paused.

```js
function* conversation() {
  const name = yield "What's your name?";
  const age = yield `Hi ${name}, how old are you?`;
  return `${name} is ${age}`;
}
const c = conversation();
c.next();          // { value: "What's your name?", done: false }   (first next() arg is ignored)
c.next("Ada");     // { value: "Hi Ada, how old are you?", done: false }
c.next(36);        // { value: "Ada is 36", done: true }
```

This is how `async`/`await` was emulated before it existed (libraries like `co`), and how some state machines and coroutines are built.

### 3.7 `return()` and `throw()`

```js
const g = naturals();
g.next();            // { value: 0, done: false }
g.return("bye");     // { value: "bye", done: true } — finishes the generator early; runs any finally blocks
g.next();            // { value: undefined, done: true }

function* guarded() {
  try {
    yield 1;
  } catch (err) {
    console.log("caught inside generator:", err.message);
    yield "recovered";
  }
}
const h = guarded();
h.next();                        // { value: 1, done: false }
h.throw(new Error("injected"));  // logs, → { value: "recovered", done: false }
```

`for...of` calls `return()` automatically on `break`, so `try`/`finally` inside a generator is a reliable cleanup point.

### 3.8 Generators vs arrays

| | Array | Generator |
|---|---|---|
| Memory | all values at once | one at a time |
| Infinite | no | yes |
| Reusable | yes | no (exhausted after one pass; call the function again) |
| Random access | `arr[i]` | no |
| Methods | `map`, `filter`, … eager | iterator helpers (lazy) or your own |

Use generators for large or infinite sequences, streaming data, lazy pipelines, and implementing iterables. Use arrays for everything you need to index, sort, or iterate repeatedly.

### 3.9 Limits

- No arrow generators (`*() =>` doesn't exist).
- `yield` only directly inside the generator body, not inside nested regular functions or callbacks (`arr.forEach(x => yield x)` is a SyntaxError). Use `for...of` with `yield`, or `yield*`.
- Generator objects can't be reused once done.

---

## 4. Async iteration

For sequences where each item arrives asynchronously (network pages, file streams, events).

### 4.1 Protocol

An **async iterable** has `[Symbol.asyncIterator]()` returning an **async iterator** whose `next()` returns a **promise** of `{ value, done }`.

### 4.2 `for await...of`

```js
for await (const item of asyncIterable) { ... }
```

Awaits each `next()`. Also accepts an array of promises (awaits each). Only inside `async` functions or ESM top level.

### 4.3 Async generators

```js
async function* fetchPages(baseUrl) {
  let page = 1;
  while (page) {
    const res = await fetch(`${baseUrl}?page=${page}`);
    const data = await res.json();
    yield* data.items;             // yield each item
    page = data.nextPage;          // null when done
  }
}

for await (const item of fetchPages(url)) {
  console.log(item);               // items arrive page by page, lazily
}
```

`await` and `yield` both work inside. The consumer sees a flat stream of items and never deals with pagination.

### 4.4 Built-in async iterables

- Node readable streams: `for await (const chunk of fs.createReadStream(file))`.
- `readline`: `for await (const line of rl)`.
- `events.on(emitter, "event")` returns an async iterable of event payloads.
- `ReadableStream` (web): `for await (const chunk of response.body)`.

### 4.5 Async pipelines

```js
async function* mapAsync(iterable, fn) { for await (const x of iterable) yield await fn(x); }
async function* filterAsync(iterable, pred) { for await (const x of iterable) if (await pred(x)) yield x; }
```

Processing is sequential (one item at a time). For parallelism, batch with `chunk` and `Promise.all` inside.

---

## 5. Proxy and Reflect

Meta-programming: intercepting fundamental operations on objects.

### 5.1 Proxy

A `Proxy` wraps a target object. A **handler** object defines **traps**: functions that run instead of the default behaviour.

```js
const target = { name: "Ada" };
const proxy = new Proxy(target, {
  get(obj, prop, receiver) {
    console.log(`reading ${String(prop)}`);
    return Reflect.get(obj, prop, receiver);     // default behaviour
  },
  set(obj, prop, value, receiver) {
    if (prop === "age" && typeof value !== "number") throw new TypeError("age must be a number");
    return Reflect.set(obj, prop, value, receiver);   // must return true on success
  },
  has(obj, prop) { return prop.startsWith("_") ? false : prop in obj; },      // hide _private from `in`
  deleteProperty(obj, prop) { if (prop.startsWith("_")) return false; return delete obj[prop]; },
  ownKeys(obj) { return Reflect.ownKeys(obj).filter(k => !String(k).startsWith("_")); },
});

proxy.name;          // logs "reading name" → "Ada"
proxy.age = "x";     // TypeError
proxy.age = 36;      // ok
```

Common traps: `get`, `set`, `has`, `deleteProperty`, `ownKeys`, `getOwnPropertyDescriptor`, `defineProperty`, `apply` (for function targets), `construct` (for `new`), `getPrototypeOf`.

**Gotcha:** `set`, `deleteProperty`, and `defineProperty` traps must return `true` on success. Returning a falsy value means "refused", which **throws a `TypeError` in strict mode** (and silently fails in sloppy mode), exactly like writing to a read-only property.

Use cases:

- **Validation** on assignment.
- **Default values** / "method missing" behaviour.
- **Logging / tracing** property access.
- **Negative array indexes**: `arr[-1]`.
- **Reactivity**: frameworks (Vue 3) track reads and writes through proxies.
- **Read-only views**: a `set` trap that throws.
- **Mocking** in tests.

```js
// Negative indexes
const negArr = arr => new Proxy(arr, {
  get(t, p, r) {
    const i = Number(p);
    return Number.isInteger(i) && i < 0 ? t[t.length + i] : Reflect.get(t, p, r);
  },
});
negArr([1, 2, 3])[-1];   // 3

// Default values
const withDefault = (obj, def) => new Proxy(obj, {
  get: (t, p, r) => (p in t ? Reflect.get(t, p, r) : def),
});
withDefault({ a: 1 }, 0).zzz;   // 0

// Revocable
const { proxy: p2, revoke } = Proxy.revocable({}, {});
revoke();
p2.x;   // TypeError: Cannot perform 'get' on a proxy that has been revoked
```

Proxies have overhead; don't put them in hot loops. `proxy !== target`, and some built-ins (Map, Date, private fields) need the trap to forward with the correct `this` (`Reflect.get(obj, prop)` without the receiver, or bind methods).

### 5.2 Reflect

A namespace of functions that mirror the fundamental operations, one per proxy trap, with consistent return values. Use them inside traps to perform the default action, and generally as a cleaner API than the older scattered functions.

| Reflect method | Equivalent |
|----------------|------------|
| `Reflect.get(obj, key, receiver)` | `obj[key]` (with correct `this` for getters) |
| `Reflect.set(obj, key, value, receiver)` | `obj[key] = value`, returns boolean |
| `Reflect.has(obj, key)` | `key in obj` |
| `Reflect.deleteProperty(obj, key)` | `delete obj[key]`, returns boolean |
| `Reflect.ownKeys(obj)` | all own keys including symbols and non-enumerable |
| `Reflect.getPrototypeOf` / `setPrototypeOf` | `Object.getPrototypeOf` / `setPrototypeOf` |
| `Reflect.defineProperty` | `Object.defineProperty`, returns boolean instead of throwing |
| `Reflect.apply(fn, thisArg, args)` | `fn.apply(thisArg, args)` |
| `Reflect.construct(Ctor, args)` | `new Ctor(...args)` |

---

## 6. Common mistakes

- Expecting symbols to be private. They're hidden from enumeration, not inaccessible.
- `Symbol("x") === Symbol("x")` is false. Use `Symbol.for` if you need a shared one.
- Implementing `[Symbol.iterator]` that returns the same iterator object every time (object can only be iterated once).
- Spreading or `Array.from`-ing an infinite iterable.
- Reusing an exhausted generator.
- `yield` inside a callback (SyntaxError). Use `for...of`.
- Forgetting the `*` on generator methods: `[Symbol.iterator]() { yield 1; }` is a SyntaxError.
- Forgetting that `for...of` ignores a generator's `return` value.
- `for await` on a sync iterable of promises works, but `for...of` doesn't await them.
- Proxy `set` trap not returning `true` (TypeError in strict mode).
- Using a proxy with a `Map`/`Set`/`Date` target without forwarding `this` properly.
- Mutating a Proxy's target directly and expecting traps to fire (they don't; traps only fire through the proxy).

---

## 7. Cheat sheet

```
Symbol:   const s = Symbol("desc");  obj[s] = v;  Object.getOwnPropertySymbols(obj);  Reflect.ownKeys(obj)
          Symbol.for("key") shared;  Symbol.keyFor(s)
          Well-known: Symbol.iterator asyncIterator toPrimitive toStringTag hasInstance species

Iterator: { next() → { value, done } }   optional return(), throw()
Iterable: { [Symbol.iterator]() → iterator }   consumers: for...of, ..., destructuring, Array.from, Map/Set, Promise.all
          Iterator helpers: .map .filter .take .drop .flatMap .reduce .toArray  (lazy, ES2025)

Generator: function* g() { yield 1; yield* other; return x; }   g() → generator object (iterator + iterable)
           gen.next(sent)  gen.return(v)  gen.throw(e)
           *[Symbol.iterator]() { ... } to make a class iterable in one line
           lazy, infinite OK, single-use

Async:    async function* ag() { yield await x; }   for await (const v of ag()) {}   [Symbol.asyncIterator]
          Node streams, readline, events.on are async iterable

Proxy:    new Proxy(target, { get, set, has, deleteProperty, ownKeys, apply, construct })   Proxy.revocable
Reflect:  Reflect.get/set/has/deleteProperty/ownKeys/apply/construct  — defaults for traps
```

---

## 8. Exercises

### Beginner

1. **Symbols.** Create two symbols with the same description, prove they're different, attach one as a key on an object, and show it's absent from `Object.keys`, `JSON.stringify`, and `for...in` but present in `Object.getOwnPropertySymbols`.
2. **Symbol.for.** Show `Symbol.for("x") === Symbol.for("x")` and that `Symbol.keyFor` works for registered symbols only.
3. **Manual iteration.** Get an iterator from an array with `[Symbol.iterator]()` and call `next()` until `done`. Print each result object.
4. **Range iterable (by hand).** Implement a `range(from, to)` object with a hand-written `[Symbol.iterator]` (no generators). Use it with `for...of`, spread, destructuring, and `Array.from`.
5. **Range generator.** Reimplement `range` with a generator method. Add an optional `step`.
6. **First generator.** Write `function* colors()` yielding `"red"`, `"green"`, `"blue"`. Call `next()` four times and print each result. Then spread it.
7. **toPrimitive.** Create a `Money` object with `[Symbol.toPrimitive]` so that `+money` gives the amount, `` `${money}` `` gives `"$42.00"`, and `money + 1` gives 43.

### Intermediate

8. **Infinite + take.** Write `naturals()`, `fibonacci()`, and `take(iterable, n)` as generators. Print the first 10 Fibonacci numbers and the first 5 squares of odd naturals (compose with `filter` and `map` generators you write).
9. **Pipeline.** Write generators `map`, `filter`, `chunk`, `zip`, `enumerate` (yields `[index, value]`), and `flatten` (one level). Chain them to turn `naturals()` into chunks of 3 of the even squares, and take the first 4 chunks.
10. **Tree walk.** Given a tree `{ value, children }`, write `function* walk(node)` using `yield*` for depth-first traversal and `function* walkBreadth(node)` with a queue. Compare outputs.
11. **Two-way.** Write a generator `accumulator()` that yields the running total of every number sent in via `next(n)`. Drive it from a loop.
12. **Cleanup with return().** Write an iterable that logs `"open"` when iteration starts and `"close"` in `return()`. Show `close` fires on `break`, on destructuring `const [a] = iterable`, and on an exception inside the loop. Then do the same with a generator and `try`/`finally`.
13. **Iterator helpers.** Using `Iterator.prototype` helpers (`map`, `filter`, `take`, `toArray`), compute the first 5 numbers divisible by both 3 and 7 from `naturals()`. Confirm with a counter that the generator produced only as many values as needed.
14. **Async generator.** Write `async function* ticker(intervalMs, count)` yielding an incrementing number every interval. Consume with `for await` and print timestamps.
15. **Paginated.** Reuse the local server pattern from topic 13 (`/items?page=N`). Write `async function* allItems(base)` that yields every item across pages. Collect with `for await` and count them.

### Advanced

16. **Lazy `Iterable` class.** Implement `class Lazy` wrapping any iterable with chainable `map`, `filter`, `take`, `takeWhile`, `skip`, `zip`, and terminal `toArray`, `first`, `reduce`, `forEach`. Every intermediate method must be lazy (prove with a counter). Make the class itself iterable.
17. **Generator-based async runner.** Implement `run(genFn)` that drives a generator which `yield`s promises, resuming it with each resolved value (and throwing in rejections), returning a promise of the generator's return value. This is how `async`/`await` was done pre-2017. Test with a sequence of three `sleep`-based promises and a rejection.
18. **State machine.** Model a traffic light as a generator that yields the current state and accepts commands via `next("tick" | "emergency" | "reset")`. Drive it through a scripted sequence and assert the states.
19. **Observable with Symbol.asyncIterator.** Write `class EventStream` wrapping an `EventEmitter` and an event name, implementing `[Symbol.asyncIterator]` so `for await (const payload of stream)` receives events as they're emitted, with a buffer for events that arrive while the consumer is busy, and cleanup (`off`) when the consumer breaks.
20. **Validated model with Proxy.** Write `createModel(schema, initial)` returning a proxy where `schema` is `{ name: "string", age: "number", email: /regex/ }`. Setting a wrong type throws a `TypeError`; setting an unknown key throws; reading an unknown key returns `undefined` but logs a warning; `Object.keys` lists only schema keys; `JSON.stringify` works.
21. **Observable object with Proxy.** Write `observe(obj, onChange)` that deep-wraps nested objects and arrays so that any mutation anywhere (`obj.a.b.c = 1`, `obj.list.push(2)`, `delete obj.x`) calls `onChange(path, oldValue, newValue)` with a dotted path. Watch out for wrapping the same object twice.
22. **Reflect-based decorator.** Write `traced(fn)` using a `Proxy` with an `apply` trap that logs arguments, return value, and duration, and `construct` trap for classes. Apply it to a function and a class; verify `instanceof` still works for the traced class.
23. **Species.** Create `class MyArray extends Array` and show that `map` returns a `MyArray`. Then override `static get [Symbol.species]() { return Array; }` and show `map` now returns a plain `Array` while `MyArray` instances still work.

---

# Expert layer

Every output below comes from `deepDive()` at the end of `index.js` (Node 24.21), which runs after the foundation demos.

## 9. Generator objects, edge by edge

A generator object is a state machine with four states: **suspended-start** (created, body not entered), **suspended-yield** (paused at a `yield`), **executing**, and **completed**. Each method behaves differently per state:

| Situation | Observed |
|-----------|----------|
| calling `next()` from inside the running generator | `TypeError: Generator is already running` |
| `return("early")` before the first `next()` | `{ value: 'early', done: true }`; the body never ran, so its `finally` never ran either |
| `return("early")` after the first `yield` | the pending `finally` runs, then `{ value: 'early', done: true }` |
| `return("bye")` when the `finally` block itself `yield`s | `{ value: 'cleanup step', done: false }`, then `next()` gives `{ value: 'bye', done: true }`: cleanup can be asynchronous-looking and multi-step |
| `next("IGNORED")` as the very first call | the argument is discarded (there is no paused `yield` to receive it); later arguments become the value of the paused `yield` |
| `throw(err)` before the first `next()` | throws straight out to the caller, and the generator is now completed |

Practical consequences: put cleanup in `finally` (it runs on `break`, `return()` and exceptions, topic 06 §15.2), but remember it does **not** run for a generator that was never started. Never `yield` inside `finally` unless you intend a multi-step shutdown protocol.

### 9.1 `yield*` delegation

`yield* inner` forwards everything: values sent with `next(x)` go to the inner iterator (`it received X`), and the `yield*` **expression evaluates to the inner iterator's return value** (`inner returned …`), which is how generators compose results. If the outer generator receives `throw()` while delegating to an iterator that has **no `throw` method**, the delegation first calls the inner `return()` (cleanup), then throws `TypeError: The iterator does not provide a 'throw' method.`

---

## 10. Iterator helpers, laziness and cost

- **Nothing runs until consumed**: building `arr.values().map(...).filter(...)` called no callbacks (`0 calls so far`).
- **Per-element interleaving**: pulling the first value ran `map 1, filter 10, map 2, filter 20`, one element through the whole pipeline before the next, unlike arrays, where `map` finishes before `filter` starts. That is what makes pipelines over infinite or huge sources possible.
- **Cleanup**: `Iterator.from(infinite).take(3)` returned `[0, 1, 2]` and **called the source's `return()`**, so a source backed by a file or socket gets closed.
- **One-shot**: an iterator is consumed once; the second `toArray()` on the same iterator returned `[]`. Iterables (arrays, sets, objects with `[Symbol.iterator]`) can produce fresh iterators; iterators cannot be rewound.
- **Available**: `map`, `filter`, `take`, `drop`, `flatMap`, `reduce`, `toArray`, `forEach`, `some`, `every`, `find`, and `Iterator.from` (ES2025). **Async iterator helpers are not in Node 24** (`AsyncIterator` is `undefined`); use async generators or a library.

**Cost**, summing one million numbers (median of five, after warm-up):

| Iteration | Time |
|-----------|------|
| indexed `for` over the array | 0.9 ms |
| hand-written iterator object in `for...of` | 5.1 ms |
| `for...of` over the array | 6.8 ms |
| iterator helper `reduce` | 13.1 ms |
| `for...of` over a **generator** | 17.8 ms |

Generators are the clearest way to write custom iteration and lazy pipelines and are fast enough for almost everything; in a hot numeric inner loop over millions of items, an indexed loop over an array is roughly 20× faster here.

---

## 11. Well-known symbols, completely

Well-known symbols are the language's extension points: built-in operations look them up on your objects.

| Symbol | Used by | Shown in |
|--------|---------|----------|
| `Symbol.iterator`, `Symbol.asyncIterator` | `for...of`, spread, destructuring, `for await` | §2, §4 |
| `Symbol.toPrimitive` | every conversion to primitive | topic 05 §14 |
| `Symbol.toStringTag` | `Object.prototype.toString` | topic 02 §11 |
| `Symbol.hasInstance` | `instanceof` | topic 05 §20 |
| `Symbol.species` | derived-object creation in `map`, `then`… | topic 09 §23 |
| `Symbol.isConcatSpreadable` | `Array.prototype.concat` | below |
| `Symbol.match`, `matchAll`, `replace`, `search`, `split` | the string methods of the same names | below |
| `Symbol.unscopables` | the `with` statement | below |
| `Symbol.dispose`, `Symbol.asyncDispose` | `using`, `await using` | topic 12 §17 |

- **`isConcatSpreadable`**: `[1].concat({ length: 2, 0: "x", 1: "y", [Symbol.isConcatSpreadable]: true })` spreads the array-like (`[ 1, 'x', 'y' ]`); setting it to `false` on an array makes `concat` add the array as a single element.
- **Custom matchers**: `str.replace(x, …)`, `split(x)`, `search(x)`, `match(x)` call `x[Symbol.replace]` etc. if present, so any object can act like a regular expression. A `sku` matcher turned `"buy SKU-12 and SKU-7".replace(sku, "item")` into `buy item#12 and item#7`, split on commas or semicolons, and searched for a prefix.
- **`Symbol.match = false`** marks a RegExp as "not a regex" for `startsWith`/`endsWith`/`includes`, which otherwise throw for regex arguments.
- **`Symbol.unscopables`** on `Array.prototype` lists methods added after ES5 (`at`, `copyWithin`, `entries`, `fill`, `find`, `findIndex`, …) so that old `with (array) { … }` code that used those names as variables did not break. It is a fossil of web compatibility.

### 11.1 The registry and realms

- `Symbol.for("app.id")` returns the **same** symbol in every realm (a `vm` context, an iframe, a worker after transfer): `true` across realms, as is `Symbol.iterator`. `Symbol("x")` is unique everywhere. Use registered symbols for protocols shared between independently loaded copies of a library; use plain symbols for keys you own.
- `Symbol.keyFor(sym)` returns the registry key or `undefined`; `sym.description` returns the label.
- **Symbols as `WeakMap` keys** (ES2023): non-registered symbols are allowed; **registered** symbols throw `TypeError: Invalid value used as weak map key`, because they can never be garbage-collected.
- Symbol-keyed properties are **not private**: `Object.getOwnPropertySymbols` and `Reflect.ownKeys` list them. They prevent collisions, not access. Use `#private` (topic 11 §17) for privacy.

---

## 12. Proxy in depth

### 12.1 Invariants

A proxy can intercept every internal method, but it cannot **lie about facts the target has committed to**. The engine checks each trap result against the target:

- A `get` trap returning `0` for a non-configurable, read-only property whose value is `42` throws: `TypeError: 'get' on proxy: property 'id' is a read-only and non-configurable data property on the proxy target but the proxy did not return its actual value (expected '42' but got '0')`.
- An `ownKeys` trap that omits a key of a **non-extensible** target throws: `'ownKeys' on proxy: trap result did not include 'a'`.

The invariants exist so that frozen objects stay frozen and security code can rely on them even when it receives a proxy.

### 12.2 Revocation, identity and internal slots

- `Proxy.revocable(target, handler)` returns `{ proxy, revoke }`; after `revoke()`, every operation throws `TypeError: Cannot perform 'get' on a proxy that has been revoked`. Hand revocable proxies to untrusted code to cut off access later (membranes).
- A proxy is **a different object** from its target (`proxy === target` is `false`): `WeakMap`s keyed by the target, `Set` membership and `===` checks all miss it.
- **Built-ins with internal slots break**: `new Proxy(new Map(), {}).get("k")` throws `TypeError: Method Map.prototype.get called on incompatible receiver`, because `this` is the proxy, which has no `[[MapData]]` slot. The same happens with `Set`, `Date`, `Promise`, typed arrays and class instances with `#private` fields (topic 11 §17). The fix is a `get` trap that **binds methods to the target** (✔ `v`), which is what reactive libraries do internally.
- Proxies wrap functions too: an `apply` trap counted calls (`2`), a `construct` trap intercepts `new`. `Array.isArray(new Proxy([], …))` stays `true`, so a negative-index proxy (`neg([1, 2, 3])[-1]` → `3`) is still an array.

### 12.3 Cost

Two million property reads:

| Object | Time |
|--------|------|
| plain object | 1.1 ms |
| `Proxy` with no traps | 19.2 ms |
| `Proxy` with a `get` trap forwarding through `Reflect` | 47.3 ms |

Every access through a proxy leaves the fast inline-cache path (17–43× slower here). That is acceptable for reactive state in UIs (Vue 3, MobX, Immer drafts), API mocks, validation layers and debugging tools, and not for data structures in hot loops.

---

## 13. Async iteration in depth

- **Async generators queue requests**: calling `next()` four times without awaiting returned four promises that resolved **in order** (`1,2,3,done`). The generator processes one request at a time, so concurrent consumers cannot interleave its internal state.
- **Streams are async iterables, and async iterables become streams**: `Readable.from(asyncGenerator)` produces a Node stream with real backpressure (it pulls the next value only when the consumer wants more), and `for await (const chunk of readable)` consumes any readable stream. This is the bridge between generator pipelines and files, HTTP bodies and compression (topic 26).
- **Events as iterators**: `events.on(emitter, "tick", { signal })` returns an async iterator of event argument arrays; aborting the signal ends the loop with an `AbortError` (✔ `[ 1, 2, 'AbortError' ]`). `events.once` is the single-event version.
- `break` in `for await` calls the async iterator's `return()` and **awaits** it, so async cleanup (closing a cursor) completes before the loop exits.
- Reminder from topic 13 §19: `for await` over an **array of already-running promises** can crash the process on an early rejection. Prefer `Promise.all` for that shape.

---

## 14. Expert cheat sheet

```
generator     states: suspended-start / suspended-yield / executing / completed
              re-entrant next() → TypeError · return() before start skips the body and finally · finally may yield again
              first next(arg) ignored · throw() before start throws out · yield* returns the inner return value
              throw() into yield* over an iterator without throw() → inner return() then TypeError
helpers       lazy, per-element interleaving · take() closes the source · iterators are one-shot · no async helpers in Node 24
cost          1M sum: indexed for 0.9 ms · hand iterator 5.1 · for-of array 6.8 · helper reduce 13.1 · generator 17.8
symbols       iterator asyncIterator toPrimitive toStringTag hasInstance species isConcatSpreadable match/replace/search/split
              unscopables dispose asyncDispose · custom matcher objects drive string methods · Symbol.match = false
registry      Symbol.for shared across realms · keyFor · registered symbols can't be WeakMap keys · symbols are not private
proxy         invariants enforced (non-configurable / non-extensible facts) · revocable · proxy !== target
              Map/Set/Date/#private methods fail via proxy → bind methods to target in get · plain 1.1 ms vs proxy 19–47 ms
async iter    async generators queue next() calls · Readable.from(gen) / for await over streams · events.on with a signal
              break awaits return() · never for-await an array of running promises
```

---

## 15. Expert exercises

16. **Generator state machine.** Write `inspectGenerator(gen)` that reports the state (suspended-start, suspended-yield, completed) of a generator *without* advancing it, using only a wrapper you control (hint: wrap the generator in an object that records calls). Use it to test every row of §9's table.
17. **Resource-safe generator.** Write `readLinesLazy(path)` with `fs.openSync`/`readSync` that yields lines one at a time and closes the file descriptor in `finally`. Prove the descriptor closes on `break`, on a thrown error in the consumer, on `take(2).toArray()`, and show the case where it leaks (a generator created but never started).
18. **Pipeline library.** Implement lazy `map`, `filter`, `take`, `chunk(n)`, `window(n)` and `zip(...iterables)` as generator functions and as `Iterator.prototype` helpers where they exist. Show they work on an infinite Fibonacci generator and that each closes upstream iterators correctly.
19. **Async helpers.** Implement `mapAsync(asyncIterable, fn, { concurrency })` that processes up to `concurrency` items in parallel while yielding results in input order, plus `takeAsync` and `filterAsync`. Test with an async generator that produces values at random delays.
20. **Custom matcher.** Write a `Glob` class (supporting `*`, `?` and `[abc]`) that implements `Symbol.match`, `Symbol.replace`, `Symbol.search` and `Symbol.split` so it works with every string method. Test against equivalent regular expressions.
21. **Reactive store with Proxy.** Build `reactive(obj, onChange)` that reports deep property changes (including in nested objects and arrays) with the path changed. Make it work with `Map` and `Set` values (bind methods, intercept `set`/`add`/`delete`), and document what breaks with `#private` fields.
22. **Membrane.** Implement a revocable membrane: `const { proxy, revoke } = membrane(obj)` where every object reachable through `proxy` (return values, nested properties) is also wrapped, and `revoke()` cuts off access to all of them at once. Test that an untrusted function holding a nested reference loses access after revocation.
23. **Proxy invariants.** For each of the 13 proxy traps, write a test that makes the trap violate an invariant and records the exact `TypeError` message. Summarise which facts about a target a proxy can never hide.

---

## Further reading

- ECMAScript generator objects: https://tc39.es/ecma262/#sec-generator-objects
- Iterator helpers proposal (ES2025): https://github.com/tc39/proposal-iterator-helpers
- MDN well-known symbols: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol#well-known_symbols
- MDN Proxy invariants: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy/Proxy
- Node.js streams and async iteration: https://nodejs.org/api/stream.html#streams-compatibility-with-async-generators-and-async-iterators
- Tom Van Cutsem, "Membranes in JavaScript": https://tvcutsem.github.io/membranes

## Further reading (foundations)

- MDN Symbol: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Symbol
- MDN Iteration protocols: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols
- MDN Generators: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Iterators_and_generators
- MDN Iterator helpers: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Iterator
- MDN for await...of: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for-await...of
- MDN Proxy: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy
- MDN Reflect: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Reflect
