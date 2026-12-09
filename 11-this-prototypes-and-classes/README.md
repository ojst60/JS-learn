# 11. `this`, Prototypes, and Classes

**What you will learn:** the four rules that decide what `this` is, how to fix "lost `this`", `call`/`apply`/`bind`, how JavaScript's prototype chain actually works (the real inheritance mechanism), constructor functions and `new`, the `class` syntax including fields, private members, static members, getters/setters, `extends`/`super`, and when to prefer composition over inheritance.

**Prerequisites:** topics 01–10.

**How this topic is organised:** §1–§13 are the foundations, with their own cheat sheet and exercises. §14–§23 are the expert layer: what `class` changes compared with constructor functions, construction order and the base-calls-override trap, fields defined rather than assigned, static inheritance, private names in depth (brands, proxies, stamping), `super` binding through `[[HomeObject]]`, `this` in timers and emitters, the measured memory cost of arrow-function fields, mixins and decorators.

---

## 1. `this`

`this` is a special value available inside every function. In most languages it means "the current object." In JavaScript it means **"whatever the call site decided."** For a regular function, `this` is determined by **how the function is called**, not where it's defined.

There are four rules, checked in this order of priority.

### Rule 1: `new` binding

If the function is called with `new`, `this` is the newly created object.

```js
function Person(name) {
  this.name = name;       // this = the new object
}
const p = new Person("Ada");
p.name;                   // "Ada"
```

### Rule 2: explicit binding (`call`, `apply`, `bind`)

If the function is called via `call` or `apply`, `this` is the first argument. If it was created with `bind`, `this` is permanently the bound value.

```js
function show() { return this.label; }
show.call({ label: "A" });     // "A"
show.apply({ label: "B" });    // "B"
const bound = show.bind({ label: "C" });
bound();                       // "C"
bound.call({ label: "D" });    // "C"  — bind wins, can't be re-bound
```

### Rule 3: implicit binding (method call)

If the function is called as a property of an object, `this` is that object. Look at what's **left of the dot** at the call site.

```js
const obj = {
  label: "obj",
  show() { return this.label; },
};
obj.show();            // "obj"   — this = obj

const other = { label: "other", show: obj.show };
other.show();          // "other" — same function, different call site, different this
```

Only the **last** object in a chain matters: `a.b.c.show()` gives `this = a.b.c`.

### Rule 4: default binding

If none of the above apply (a plain function call `fn()`), `this` is `undefined` in strict mode, or the global object (`globalThis`) in sloppy mode.

```js
"use strict";
function plain() { return this; }
plain();               // undefined

// sloppy mode: plain() would return globalThis
```

### Arrow functions: no rules, lexical `this`

Arrow functions **do not have their own `this`**. They use the `this` of the enclosing scope at the place they're defined, like any other variable. None of the four rules apply. `call`/`apply`/`bind` can't change it.

```js
const obj = {
  label: "obj",
  regular() { return this.label; },
  arrow: () => this?.label,          // `this` here is the module/global this, not obj
  delayed() {
    return () => this.label;          // arrow inside a method: inherits this = obj
  },
};
obj.regular();        // "obj"
obj.arrow();          // undefined
obj.delayed()();      // "obj"
```

### Summary table

| Call site | `this` |
|-----------|--------|
| `new Fn()` | the new object |
| `fn.call(x)`, `fn.apply(x)`, `fn.bind(x)()` | `x` |
| `obj.fn()` | `obj` |
| `fn()` | `undefined` (strict) / `globalThis` (sloppy) |
| arrow function | `this` of the enclosing scope (lexical) |
| event handler `el.addEventListener("click", fn)` | `el` (the browser calls `fn` with `this = el`) |
| `setTimeout(fn)` | `undefined`/`globalThis` (Node: a Timeout object) |

---

## 2. Losing `this`

The most common `this` bug: a method is **extracted** from its object or passed as a callback, so it's later called as a plain function and `this` is no longer the object.

```js
const counter = {
  count: 0,
  increment() { this.count++; },
};

const inc = counter.increment;   // extracted
inc();                            // TypeError: Cannot read properties of undefined (reading 'count')

setTimeout(counter.increment, 0); // same problem: setTimeout calls it as a plain function

[1, 2, 3].forEach(counter.increment);   // same
```

### Fixes

```js
// 1. Wrap in an arrow (most common)
setTimeout(() => counter.increment(), 0);

// 2. bind
setTimeout(counter.increment.bind(counter), 0);
const inc = counter.increment.bind(counter);

// 3. Arrow function as a class field (classes, §7.6)
class Counter {
  count = 0;
  increment = () => { this.count++; };   // this is captured per instance
}

// 4. Some APIs accept a thisArg
[1, 2, 3].forEach(function () { this.count++; }, counter);
```

---

## 3. `call`, `apply`, `bind`

All three are methods on every function.

```js
fn.call(thisArg, arg1, arg2, ...)     // call now, arguments listed
fn.apply(thisArg, [arg1, arg2, ...])  // call now, arguments as an array
fn.bind(thisArg, arg1, ...)           // return a NEW function with this (and optionally leading args) fixed
```

### Uses

**Borrowing methods**:

```js
const arrayLike = { 0: "a", 1: "b", length: 2 };
Array.prototype.join.call(arrayLike, "-");    // "a-b"
Array.prototype.map.call("abc", c => c.toUpperCase());   // ["A", "B", "C"]
```

**`apply` to spread an array** (older code; today use `...`):

```js
Math.max.apply(null, [1, 5, 3]);   // 5  — same as Math.max(...[1, 5, 3])
```

**`bind` for partial application**:

```js
function multiply(a, b) { return a * b; }
const double = multiply.bind(null, 2);    // this doesn't matter, so pass null
double(5);   // 10
```

**`bind` for callbacks** (§2).

A bound function cannot be re-bound and ignores `call`/`apply`'s `this`. It *can* be called with `new` (then `this` is the new object and the bound `this` is ignored).

---

## 4. Prototypes

This is how inheritance really works in JavaScript. Classes (§7) are syntax on top of this.

### 4.1 Every object has a prototype

Every object has a hidden internal link, written `[[Prototype]]`, to another object (or `null`). When you read a property that the object doesn't have, the engine looks in its prototype, then the prototype's prototype, and so on until it finds the property or reaches `null`. This chain is the **prototype chain**.

```js
const animal = { eats: true, walk() { return "walking"; } };
const rabbit = Object.create(animal);   // rabbit's [[Prototype]] is animal
rabbit.jumps = true;

rabbit.jumps;     // true     — own property
rabbit.eats;      // true     — found on animal via the chain
rabbit.walk();    // "walking"
rabbit.fly;       // undefined — not found anywhere

Object.getPrototypeOf(rabbit) === animal;   // true
```

### 4.2 Reading and setting the prototype

```js
Object.getPrototypeOf(obj);            // read
Object.setPrototypeOf(obj, proto);     // set (slow, avoid in hot code)
Object.create(proto);                  // create with given prototype
Object.create(null);                   // no prototype at all
obj.__proto__;                         // legacy getter/setter, avoid (but you'll see it)
```

### 4.3 The chain ends at `Object.prototype`

Object literals have `Object.prototype` as their prototype. That's where `toString`, `hasOwnProperty`, `valueOf` come from. `Object.prototype`'s prototype is `null`.

```js
const o = {};
Object.getPrototypeOf(o) === Object.prototype;       // true
Object.getPrototypeOf(Object.prototype);             // null
o.toString();                                        // works: found on Object.prototype
```

Arrays: `[]` → `Array.prototype` → `Object.prototype` → `null`. That's why arrays have both `map` (from Array.prototype) and `toString` (from Object.prototype... actually Array.prototype overrides it).

Functions: `fn` → `Function.prototype` → `Object.prototype` → `null`. That's where `call`, `apply`, `bind` live.

### 4.4 Reads walk the chain; writes don't

Assigning a property always creates/updates it on the **object itself**, never on the prototype. This **shadows** the inherited property.

```js
rabbit.eats = false;    // creates rabbit.eats; animal.eats is still true
animal.eats;            // true
rabbit.eats;            // false (own property now shadows the inherited one)
```

Exception: if the prototype has a **setter** for that property, the setter runs instead.

**Gotcha with mutable inherited values:** `rabbit.items.push(x)` where `items` is an inherited array mutates the *shared* array on the prototype. That's why you put data on instances and only methods on prototypes.

### 4.5 Own vs inherited

```js
Object.hasOwn(rabbit, "jumps");    // true
Object.hasOwn(rabbit, "eats");     // false
"eats" in rabbit;                  // true  (in walks the chain)
Object.keys(rabbit);               // ["jumps"]  (own enumerable only)
for (const k in rabbit) ...        // "jumps", "eats", "walk"  (walks the chain!)
```

### 4.6 `this` in inherited methods

`this` is still the object before the dot at the call site, **not** the prototype where the method lives. So inherited methods operate on the calling object's data.

```js
const base = { greet() { return `Hi, ${this.name}`; } };
const ada = Object.create(base);
ada.name = "Ada";
ada.greet();      // "Hi, Ada"  — this = ada, even though greet lives on base
```

---

## 5. Constructor functions and `new`

Before `class`, this was how you created many objects sharing methods.

```js
function Person(name, age) {
  this.name = name;
  this.age = age;
}
Person.prototype.greet = function () {
  return `Hi, I'm ${this.name}`;
};

const ada = new Person("Ada", 36);
ada.greet();      // "Hi, I'm Ada"
```

### What `new` does

`new Person("Ada", 36)` performs four steps:

1. Create a new empty object.
2. Set its `[[Prototype]]` to `Person.prototype`.
3. Call `Person` with `this` = that new object and the given arguments.
4. Return the object (unless the function explicitly returns a different object).

So `ada` has own properties `name` and `age`, and inherits `greet` from `Person.prototype`. All `Person` instances share one `greet` function.

### The `prototype` property

Every regular function automatically has a `.prototype` property: an object with one property, `constructor`, pointing back to the function. This object becomes the `[[Prototype]]` of instances created with `new`.

```js
Person.prototype.constructor === Person;            // true
Object.getPrototypeOf(ada) === Person.prototype;    // true
ada.constructor === Person;                         // true (inherited)
ada instanceof Person;                              // true
```

Two different things with similar names:
- `Person.prototype`: a property of the function; the object instances will inherit from.
- `[[Prototype]]` of `ada` (what `Object.getPrototypeOf(ada)` returns): the hidden link. It *equals* `Person.prototype`.

### `instanceof`

`a instanceof B` checks whether `B.prototype` appears anywhere in `a`'s prototype chain.

```js
ada instanceof Person;    // true
ada instanceof Object;    // true (Object.prototype is further up the chain)
[] instanceof Array;      // true
[] instanceof Object;     // true
```

### Forgetting `new`

```js
const broken = Person("Bob", 40);   // no new: this is undefined in strict mode → TypeError
                                    // in sloppy mode: this = globalThis, pollutes globals, returns undefined
```

Convention: capitalize constructors so the missing `new` stands out. Classes (§7) throw a clear error if you forget.

### Why methods go on the prototype

```js
function Bad(name) {
  this.name = name;
  this.greet = function () { return this.name; };   // a new function per instance
}
```

A thousand `Bad` instances means a thousand copies of `greet`. On the prototype there's one. Put methods on the prototype, data on the instance.

---

## 6. Built-in prototypes and primitives

`"abc".toUpperCase()` works even though `"abc"` is a primitive, not an object. The engine temporarily wraps the primitive in a `String` object (**autoboxing**), calls the method from `String.prototype`, then discards the wrapper. Same for numbers (`Number.prototype`) and booleans. `null` and `undefined` have no wrappers, which is why `null.x` throws.

You *can* add methods to built-in prototypes:

```js
String.prototype.shout = function () { return this.toUpperCase() + "!"; };
"hi".shout();   // "HI!"
```

**Don't.** It's called monkey-patching. It can collide with future language additions and other libraries, and it confuses everyone reading your code. Polyfills (adding a *standard* method to old environments) are the only accepted use.

---

## 7. Classes

`class` is syntax sugar over constructor functions and prototypes. Everything above still happens underneath; the syntax is just cleaner and adds a few features.

### 7.1 Basic class

```js
class Person {
  constructor(name, age) {     // runs on `new`
    this.name = name;
    this.age = age;
  }

  greet() {                    // goes on Person.prototype, shared by all instances
    return `Hi, I'm ${this.name}`;
  }

  birthday() {
    this.age++;
    return this;               // return this for chaining
  }
}

const ada = new Person("Ada", 36);
ada.greet();                                   // "Hi, I'm Ada"
typeof Person;                                 // "function"  — it IS a function underneath
Object.getPrototypeOf(ada) === Person.prototype;   // true
Object.hasOwn(ada, "greet");                   // false (it's on the prototype)
```

Differences from constructor functions:

- Calling without `new` throws a TypeError.
- Class bodies are always strict mode.
- Methods are non-enumerable (don't show up in `for...in` or `Object.keys`).
- Classes are not hoisted usably (TDZ, like `let`).
- Methods are not constructable (`new ada.greet()` fails).

### 7.2 Class fields

Declare instance properties directly in the body (ES2022). They're assigned to each instance before the constructor body runs.

```js
class Counter {
  count = 0;                   // instance field with initializer
  label;                       // field, starts undefined
  static instances = 0;        // static field (on the class, not instances)

  constructor(label) {
    this.label = label;
    Counter.instances++;
  }
}
```

### 7.3 Static members

Belong to the class itself, not to instances. Use for factory functions, utilities, and constants related to the class.

```js
class Temperature {
  static ABSOLUTE_ZERO = -273.15;

  static fromFahrenheit(f) {
    return new Temperature((f - 32) * 5 / 9);
  }

  constructor(celsius) { this.celsius = celsius; }
}

Temperature.ABSOLUTE_ZERO;             // -273.15
const t = Temperature.fromFahrenheit(212);
t.celsius;                             // 100
t.fromFahrenheit;                      // undefined — not on instances
```

Inside a static method, `this` is the class.

### 7.4 Private members `#`

Fields and methods prefixed with `#` are truly private: inaccessible from outside the class body. Not even subclasses can see them.

```js
class BankAccount {
  #balance = 0;                       // private field
  static #count = 0;                  // private static

  constructor(initial) {
    this.#balance = initial;
    BankAccount.#count++;
  }

  deposit(amount) {
    this.#validate(amount);
    this.#balance += amount;
  }

  #validate(amount) {                 // private method
    if (amount <= 0) throw new Error("Invalid amount");
  }

  get balance() { return this.#balance; }

  static get count() { return BankAccount.#count; }
}

const acct = new BankAccount(100);
acct.deposit(50);
acct.balance;         // 150
acct.#balance;        // SyntaxError — can't even write this outside the class
acct["#balance"];     // undefined — it's not a string key
"#balance" in acct;   // false
#balance in acct;     // (only valid INSIDE the class) checks if acct has the private field
```

`#name` and `name` are different; you can have both. Private members must be declared in the class body before use.

The old convention `_balance` (underscore) is just a naming hint; it's fully accessible. Use `#` for real privacy.

### 7.5 Getters and setters

```js
class Circle {
  #radius;
  constructor(r) { this.#radius = r; }

  get radius() { return this.#radius; }
  set radius(r) {
    if (r <= 0) throw new RangeError("radius must be positive");
    this.#radius = r;
  }
  get area() { return Math.PI * this.#radius ** 2; }   // read-only computed
}
const c = new Circle(2);
c.area;          // 12.566...
c.radius = 3;    // runs setter
c.radius = -1;   // RangeError
```

### 7.6 Arrow function fields for callbacks

A class field holding an arrow function captures `this` per instance. Use for methods that will be passed as callbacks (event handlers).

```js
class Button {
  label = "Click";
  handleClick = () => {                // arrow: this is permanently this instance
    console.log(this.label);
  };
  handleClickMethod() {                // regular method: this depends on call site
    console.log(this.label);
  }
}
const b = new Button();
setTimeout(b.handleClick, 0);          // "Click" ✓
setTimeout(b.handleClickMethod, 0);    // TypeError ✗
setTimeout(() => b.handleClickMethod(), 0);   // ✓ wrapped
```

Trade-off: arrow fields are created **per instance** (not shared on the prototype), so they cost more memory and can't be overridden via `super`. Use them only for callbacks.

### 7.7 Class expressions

```js
const Point = class { constructor(x, y) { this.x = x; this.y = y; } };
const Named = class NamedClass { };   // inner name only visible inside
```

### 7.8 `toString` and `Symbol.toStringTag`

```js
class Money {
  constructor(amount) { this.amount = amount; }
  toString() { return `$${this.amount}`; }
  get [Symbol.toStringTag]() { return "Money"; }
}
`${new Money(5)}`;                       // "$5"
Object.prototype.toString.call(new Money(5));   // "[object Money]"
```

---

## 8. Inheritance with `extends`

```js
class Animal {
  constructor(name) { this.name = name; }
  speak() { return `${this.name} makes a sound`; }
  get description() { return `Animal: ${this.name}`; }
  static create(name) { return new this(name); }   // `this` is whichever class called it
}

class Dog extends Animal {
  constructor(name, breed) {
    super(name);              // MUST call super() before using this
    this.breed = breed;
  }
  speak() {                   // override
    return `${super.speak()} — specifically, a bark`;   // super.method() calls the parent version
  }
  fetch() { return `${this.name} fetches`; }
}

const d = new Dog("Rex", "Lab");
d.speak();          // "Rex makes a sound — specifically, a bark"
d.fetch();          // "Rex fetches"
d.description;      // "Animal: Rex"   (inherited getter)
d instanceof Dog;   // true
d instanceof Animal;// true
Dog.create("Fido"); // a Dog (static inherited; `this` = Dog)
```

What `extends` sets up:

- `Dog.prototype`'s `[[Prototype]]` is `Animal.prototype` (instance methods inherit).
- `Dog`'s `[[Prototype]]` is `Animal` (static methods inherit).

### Rules for `super`

- In a subclass constructor, you **must** call `super(...)` before touching `this`. (The parent constructor creates the object.)
- If you don't write a constructor, a default `constructor(...args) { super(...args); }` is provided.
- `super.method()` calls the parent's version with the current `this`.
- `super` works in methods, getters, setters, and static methods (where it refers to the parent class).

### Private fields and inheritance

`#private` fields are not accessible in subclasses. If a subclass needs it, expose a protected-style getter or use `_convention`.

### Extending built-ins

```js
class Stack extends Array {
  peek() { return this[this.length - 1]; }
}
const s = new Stack();
s.push(1, 2);
s.peek();         // 2
s.map(x => x);    // returns a Stack (built-ins respect the subclass for most methods)

class ValidationError extends Error {
  constructor(message, field) {
    super(message);
    this.name = "ValidationError";
    this.field = field;
  }
}
```

Extending `Error` is common and useful (topic 12). Extending `Array` works but is rarely worth it.

### `instanceof` with `Symbol.hasInstance`

A class can customize `instanceof`:

```js
class Even {
  static [Symbol.hasInstance](n) { return n % 2 === 0; }
}
4 instanceof Even;   // true
```

Rare. Know it exists.

---

## 9. Composition vs inheritance

Inheritance ("is-a") creates tight coupling: changes to the parent ripple through every child, and deep hierarchies get hard to follow. Prefer **composition** ("has-a"): build objects out of smaller objects and functions.

```js
// Inheritance: Dog extends Animal extends LivingThing...
// Composition:
const canWalk = state => ({ walk: () => `${state.name} walks` });
const canSwim = state => ({ swim: () => `${state.name} swims` });

function createDuck(name) {
  const state = { name };
  return { ...state, ...canWalk(state), ...canSwim(state) };
}
const duck = createDuck("Donald");
duck.walk();   // "Donald walks"
duck.swim();   // "Donald swims"
```

**Mixins** copy methods into a class:

```js
const Serializable = {
  serialize() { return JSON.stringify(this); },
};
class User { constructor(n) { this.name = n; } }
Object.assign(User.prototype, Serializable);
new User("Ada").serialize();   // '{"name":"Ada"}'
```

Guideline: use `extends` for one level, when there's a genuine is-a relationship, and when you need `instanceof` or built-in subclassing (Errors). Otherwise compose.

### Factory functions vs classes

Topic 08's closures give privacy without `#`:

```js
function createCounter() {
  let count = 0;                             // private via closure
  return { inc: () => ++count, get: () => count };
}
```

| | Factory function | Class |
|---|---|---|
| Privacy | closure (free) | `#fields` |
| Memory | new functions per instance | methods shared on prototype |
| `this` problems | none (uses closure) | yes (lost this) |
| `instanceof` | no | yes |
| Inheritance | composition | `extends` |
| Familiar to other-language devs | less | more |

Both are fine. Many codebases use classes for domain models and factories for everything else.

---

## 10. Inspecting the chain

```js
Object.getPrototypeOf(obj)            // immediate prototype
Proto.isPrototypeOf(obj)              // is Proto anywhere in obj's chain
obj instanceof Ctor                   // is Ctor.prototype anywhere in obj's chain
obj.constructor                       // usually the class (inherited from prototype; can be wrong if overwritten)
Object.getOwnPropertyNames(Ctor.prototype)   // methods defined on the class

// Walk the whole chain
let p = obj;
while (p) { console.log(p); p = Object.getPrototypeOf(p); }
```

---

## 11. Common mistakes

- Extracting a method and calling it later without binding: lost `this`.
- Using an arrow function as a method that needs `this`.
- Using a regular function for a callback inside a method and expecting `this` to be the object.
- Forgetting `super()` in a subclass constructor (ReferenceError: Must call super constructor).
- Forgetting `new` with a constructor function.
- Putting data (arrays, objects) on the prototype where it gets shared by all instances.
- Overwriting `Ctor.prototype = {...}` without restoring `constructor`.
- Expecting `#private` fields to be reachable from subclasses or via bracket access.
- Assuming classes are hoisted like function declarations.
- Modifying built-in prototypes.
- Deep inheritance hierarchies where composition would be simpler.
- Confusing `Fn.prototype` (property on the function) with `[[Prototype]]` (the hidden link on instances).

---

## 12. Cheat sheet

```
this (regular fn):   new Fn() → new obj  |  fn.call(x) → x  |  obj.fn() → obj  |  fn() → undefined (strict)
this (arrow):        lexical, from enclosing scope; call/bind can't change it
Lost this fixes:     () => obj.m()   obj.m.bind(obj)   class field: m = () => {}

fn.call(thisArg, a, b)   fn.apply(thisArg, [a, b])   fn.bind(thisArg, a)

Prototype chain:     obj → Object.getPrototypeOf(obj) → … → Object.prototype → null
                     reads walk the chain; writes go on the object (shadowing)
Object.create(proto) Object.getPrototypeOf(o) Object.hasOwn(o, k) ("in" walks chain)

function Ctor() { this.x = 1; }  Ctor.prototype.method = function () {};  new Ctor()
new: 1) create {}  2) link to Ctor.prototype  3) call Ctor with this  4) return obj

class C extends P {
  static S = 1;  static m() {}          // on C
  f = 1;  #priv = 2;                    // on each instance
  constructor(...a) { super(...a); }    // super() before this
  m() { super.m(); }                    // on C.prototype
  get g() {}  set g(v) {}
  #pm() {}                              // private method
}
instanceof   checks Ctor.prototype in chain
Composition > inheritance for most things.  Mixins: Object.assign(C.prototype, mixin)
```

---

## 13. Exercises

### Beginner

1. **Four rules.** Write one function `whoAmI() { return this?.name ?? "no this"; }` and call it five ways: plain, as a method, with `call`, with `bind`, with `new` (give it a `this.name` assignment variant). Print the result of each and label which rule applied.
2. **Arrow vs regular.** Create an object with a `name`, a regular method returning `this.name`, and an arrow property returning `this?.name`. Call both. Then add a method that returns an arrow function, and show the arrow sees the object's `this`.
3. **Lost this.** Reproduce the lost-`this` bug with `setTimeout(obj.method, 0)`. Fix it three ways.
4. **Prototype chain.** Create `animal`, then `rabbit = Object.create(animal)`, then `babyRabbit = Object.create(rabbit)`. Add a property at each level. Print which properties are own vs inherited for `babyRabbit` using `Object.hasOwn` and `in`.
5. **Constructor function.** Write a `Book(title, author)` constructor with a `describe()` method on the prototype. Create two books and verify they share the same `describe` function (`===`).
6. **Basic class.** Rewrite `Book` as a class with a constructor, `describe()`, and a getter `summary`. Verify with `Object.getOwnPropertyNames(Book.prototype)`.
7. **Static.** Add `static fromString("Title by Author")` to `Book` and a `static count` that tracks how many books were created.

### Intermediate

8. **Private.** Write `class BankAccount` with `#balance`, `deposit`, `withdraw` (throws on insufficient funds), `get balance`, and a private `#log(msg)` method that pushes to a private `#history` array exposed via `get history()` (return a copy). Show that `#balance` is inaccessible from outside.
9. **Inheritance.** `class Shape` with `area()` throwing "not implemented" and `describe()` using `this.area()`. `Circle` and `Rectangle` extend it and implement `area()`. Call `describe()` on each and show polymorphism.
10. **super.** Create `Employee extends Person` where `greet()` calls `super.greet()` and appends the job title. Also override a getter and call the parent getter via `super`.
11. **Custom error.** `class ValidationError extends Error` with a `field` property and `name` set correctly. Throw it, catch it, and check `instanceof ValidationError`, `instanceof Error`, `err.name`, `err.message`, and `err.stack` exists.
12. **Chain inspection.** Write `chainOf(obj)` that returns an array of constructor names up the prototype chain (e.g. for `new Dog()` → `["Dog", "Animal", "Object"]`). Handle `Object.create(null)`.
13. **call/apply/bind.** (a) Borrow `Array.prototype.filter` to filter the characters of a string. (b) Use `apply` to find the max of an array without spread. (c) Use `bind` to create `greetAda` from a generic `greet(greeting)` method and an `ada` object.
14. **Mixins.** Create `Serializable` and `Comparable` mixin objects and apply both to a `Product` class. Prove `product.serialize()` and `product.compareTo(other)` work.
15. **Factory vs class.** Implement a `Stack` twice: as a closure-based factory and as a class with `#items`. Write the same five operations against both and note (in a comment) the differences in `instanceof`, memory, and `this` safety.

### Advanced

16. **Implement `new`.** Write `myNew(Ctor, ...args)` that reproduces the four steps of `new` without using `new` (use `Object.create` and `apply`). Handle a constructor that returns an object. Test against a constructor function and a class (class will throw; explain why).
17. **Implement `bind`.** Write `Function.prototype.myBind` (polyfill style) that supports partial application and works with `new` (the bound `this` should be ignored when called with `new`). Test both behaviours.
18. **Implement `instanceof`.** Write `myInstanceOf(obj, Ctor)` that walks the prototype chain manually. Test on class instances, arrays, primitives, and `Object.create(null)`.
19. **Prototype-based inheritance by hand.** Without `class`, implement `Animal` and `Dog` constructor functions where `Dog` inherits from `Animal` using `Object.create(Animal.prototype)`, fixes `constructor`, and calls the parent constructor with `Animal.call(this, ...)`. Verify `instanceof`, method inheritance, and that `Dog.prototype.constructor === Dog`.
20. **Abstract class pattern.** Make `Shape` throw if instantiated directly (`new.target === Shape`) but allow subclasses. Also throw if a subclass hasn't implemented `area()`. Look up `new.target` on MDN.
21. **Observable via class.** `class EventEmitter` with `on(event, fn)`, `off(event, fn)`, `once(event, fn)`, `emit(event, ...args)`. Store listeners in a `Map` of arrays. Then `class Store extends EventEmitter` that emits `"change"` whenever `set(key, value)` is called. Make sure `off` works for handlers registered with `once`.
22. **Method chaining builder.** `class QueryBuilder` with `select(...cols)`, `from(table)`, `where(cond)`, `orderBy(col, dir)`, `limit(n)`, each returning `this`, and `build()` returning the SQL string. Make the builder immutable: each method returns a **new** builder (use a private constructor-style pattern with `Object.create` or spread of a `#state` object).
23. **Memory measurement.** Create 100,000 instances of a class with a regular method, and 100,000 instances of a class with an arrow-function field doing the same thing. Compare `process.memoryUsage().heapUsed` after each. Explain the difference in terms of prototypes.

---

# Expert layer

Every output below comes from the "DEEP DIVE" block at the end of `index.js` (Node 24.21).

## 14. What `class` changes

`class` is often called "syntactic sugar over constructor functions". It is mostly that, with differences you can observe:

| Behaviour | `function` + `prototype` | `class` |
|-----------|--------------------------|---------|
| Prototype methods enumerable? | **yes** (`Object.keys(OldStyle.prototype)` → `[ 'method' ]`) | no (`[]`) |
| Call without `new` | runs as a plain function (`undefined`) | `TypeError: Class constructor NewStyle cannot be invoked without 'new'` |
| Strict mode | only if declared | always (assigning an undeclared name throws `ReferenceError`) |
| Hoisting | function declarations fully hoisted | TDZ: `new C()` before `class C {}` throws |
| Name binding | ordinary | the name is **`const` inside the class body** (`C = null` in a static method → `TypeError: Assignment to constant variable.`) but `let`-like outside |
| Fields, `#private`, `static {}`, `super` | not available | available |

Enumerable prototype methods are why `for...in` over instances of old-style constructors lists methods; classes fixed that.

---

## 15. Construction order and its traps

### 15.1 The order

For `class Derived extends Base`, with fields in both, `new Derived()` runs (✔ printed in this order):

1. `Derived` constructor body **up to `super()`** (no `this` yet).
2. `Base` **field initialisers**.
3. `Base` **constructor body**.
4. Back in `Derived`: **`Derived` field initialisers** run immediately after `super()` returns.
5. The rest of the `Derived` constructor body.

Using `this` before `super()`, or never calling `super()` in a derived constructor that does not return an object, throws `ReferenceError: Must call super constructor in derived class before accessing 'this' or returning from derived constructor`.

### 15.2 The base-calls-override trap

If the **base constructor calls a method that the subclass overrides**, the override runs at step 3, **before** the subclass's fields exist:

```
3. Base constructor body
4. Derived.describe sees derivedField = undefined
5. Derived field initialiser
```

This is a classic source of `undefined` bugs (an overridden `render()` or `init()` called from a base constructor). Rules: do not call overridable methods from constructors; use a separate `init()` the caller invokes after construction, or a static factory (`static create()`).

### 15.3 Fields are defined, not assigned

A class field uses `[[DefineOwnProperty]]`, not `[[Set]]` (topic 10 §21): it creates an own data property and **does not call an inherited setter**. With a base class that has `set name(v)`, a subclass field `name = "field value"` called the setter **0** times and created an own property; assigning `this.name = "assigned"` in the constructor called it. This also means a field silently **shadows** a base accessor. TypeScript's `useDefineForClassFields` option (on by default for modern targets) switches TypeScript to these standard semantics; older TypeScript output used assignment, so upgrading compilers can change behaviour.

---

## 16. Static members

- **Statics are inherited through the constructor's own prototype chain**: `Object.getPrototypeOf(SpecialRegistry) === Registry` is `true`, so `SpecialRegistry.create()` works.
- **`this` in a static method is the class it was called on**: `new this()` inside `Registry.create()` built a `SpecialRegistry` when called as `SpecialRegistry.create()`. That makes static factories subclass-friendly; use the explicit class name where you want the base specifically (`Registry.#instances`).
- **Static fields are not copied** to subclasses; they are found through the chain, so a static array is **shared** (`SpecialRegistry.items === Registry.items`, not own). A subclass that does `this.items.push(...)` mutates the base's array; one that assigns `this.items = [...]` creates its own. Be deliberate.
- **`static { ... }` blocks** run once when the class is defined, with access to private statics: use them for complex static initialisation (✔ `createdAt` set).

---

## 17. Private names in depth

`#name` is not a property: it is a **private name** scoped lexically to the class body, and each class evaluation creates distinct names. Consequences, all observed:

- **Invisible to reflection and serialisation**: `Object.keys(acct)` is `[]`, `JSON.stringify` is `{}`, `structuredClone` drops it. Logging and persistence must be explicit (`toJSON`).
- **Brand checks**: `#balance in obj` is `true` only for objects that were constructed through `Account` (or stamped, below), and never throws.
- **Not visible to subclasses**: referencing a parent's `#x` in a subclass is a **SyntaxError** at parse time ("must be declared in an enclosing class"). Expose protected behaviour through methods.
- **Methods that use privates only work on real instances**: `Account.prototype.deposit.call({}, 1)` throws `TypeError: Cannot read private member #balance from an object whose class did not declare it`.
- **Proxies break private access**: `new Proxy(acct, {}).deposit(1)` throws the same error, because `this` is the proxy, which has no private slots. Libraries that wrap state in proxies (MobX, Vue reactivity, some mocking tools) therefore conflict with `#private` fields; Vue documents this.
- **Private methods are read-only**: `this.#m = 1` throws `TypeError: Private method '#m' is not writable`.
- **The return-override trick**: a base constructor that returns an arbitrary object makes the subclass's field initialisers install private fields **on that object**. `new AddsPrivate(plain)` stamped `#tag` onto an ordinary object (`AddsPrivate.read(plain)` → `"stamped"`, `Object.keys` unchanged). It is how some libraries attach hidden metadata, and why "private" means "unforgeable", not "only on class instances".

Choosing private state: `#private` for class-based code (fast, brand-checkable), closures for factories (topic 08 §18), `WeakMap` keyed by instance for libraries that must support proxies or attach data to objects they did not create.

---

## 18. `super` is bound at definition

Methods defined with method syntax (in classes or object literals) have an internal **`[[HomeObject]]`**: the object they were defined in. `super.x` looks up `x` on `[[HomeObject]]`'s prototype, **not** on `this`'s prototype:

```js
const dog = { __proto__: animal, speak() { return `woof (super says: ${super.speak()})`; } };
const cat = { __proto__: { speak() { return "purr"; } }, speak: dog.speak };
cat.speak();   // "woof (super says: generic sound)"  ← still animal's speak, not purr
```

Copying a method that uses `super` to another object (mixins built by copying, `Object.assign` of methods) keeps calling the *original* parent. `super` is only allowed inside method definitions: inside an ordinary `function` expression it is `SyntaxError: 'super' keyword unexpected here`. Class-expression mixins (§21) avoid the copying problem because each mixin defines its methods in its own class.

---

## 19. `this` in practice

- **Precedence**: `new` > `bind` > `call`/`apply` > implicit (`obj.f()`) > default. A bound function ignores `call`'s `this` (`bound.call({label:"call"})` → `"bound"`), but `new bound()` still creates a fresh object.
- **Node timers**: inside a `setTimeout` callback written as a `function`, `this` is the **`Timeout` object** in Node (✔), `window` in browser sloppy code, `undefined` in browser strict code. Never rely on it; use arrows or closures.
- **Event emitters and DOM listeners** call `function` listeners with `this` set to the emitter (✔ `true`) or `event.currentTarget` in the DOM. Arrows ignore it, which is usually what you want inside class methods.
- **`thisArg`** parameters of `forEach`, `map`, `filter`, `some`, `every`, `find`, `Array.from`: honoured by `function` callbacks (`[3, 6]`), ignored by arrows (`[1, 2]`).
- **Class methods passed as callbacks lose `this`** (topic 11 §2): fix with an arrow at the call site (`onClick={() => this.save()}`), an arrow-function field, or `bind` in the constructor. They differ in cost (§20).

---

## 20. Costs, measured

### 20.1 Arrow-function fields versus prototype methods

A class with three handlers, 100,000 instances:

| Definition | Bytes per instance |
|-----------|---------------------|
| prototype methods (`onClick() {}`) | **41** |
| `bind` in the constructor | 209 |
| arrow-function fields (`onClick = () => {}`) | **273** |

Arrow fields and `bind` allocate a new function per instance per handler, about 6.7× the memory here, and they are not on the prototype, so they cannot be overridden with `super.onClick()` in a subclass or patched for all instances at once. They are the right choice for a few long-lived objects whose methods are passed around as callbacks (UI components); prototype methods are right for many instances.

### 20.2 `Object.setPrototypeOf`

MDN warns that changing an existing object's prototype is "a very slow operation" for engines. In this micro-benchmark, calling an inherited method on 100,000 objects created with `Object.setPrototypeOf({}, proto)` was **not slower** than on objects created with `Object.create(proto)` (0.11 ms vs 0.80 ms; the `Object.create` objects happened to be slower). The real cost is different from what the folklore suggests: changing the prototype of an object (or of a prototype) that hot code has *already* specialised for invalidates the inline caches and optimised code built on the old shape. Set prototypes at creation (`Object.create`, `class`, `{ __proto__: p }` in a literal) and do not change them afterwards; then the question does not arise.

---

## 21. Composition, mixins and decorators

### 21.1 Class-expression mixins

A **mixin** is a function from a class to a subclass:

```js
const Serializable = (Sup) => class extends Sup { toJSON() { return { type: this.constructor.name, ...this }; } };
const Timestamped  = (Sup) => class extends Sup { createdAt = "2026-01-01"; };
class Order extends Serializable(Timestamped(Entity)) { total = 100; }
JSON.stringify(new Order());   // {"type":"Order","id":1,"createdAt":"2026-01-01","total":100}
```

The prototype chain is `Order → (anonymous mixin) → (anonymous mixin) → Entity`: each mixin is a real class in the chain, so `super` works and `instanceof Entity` holds. Name the inner classes (`class Serializable extends Sup`) for clearer stack traces. Prefer plain composition (an object *has* a serializer) when the behaviour does not need `this`.

### 21.2 Decorators

TC39 decorators (`@logged class A {}`, `@readonly method() {}`) are at stage 3 and **not yet supported natively in Node 24**: the parser rejects them (`SyntaxError: Invalid or unexpected token`). TypeScript (5.0+ implements the standard version; `experimentalDecorators` selects the older, incompatible one used by Angular and NestJS) and Babel compile them today. Know which of the two your codebase uses before copying examples.

---

## 22. Expert cheat sheet

```
class vs fn   class: non-enumerable methods · must use new · always strict · TDZ · name const inside the body
order         Derived ctor → super() → Base fields → Base ctor body → Derived fields → rest of Derived ctor
trap          base constructor calling an overridden method sees uninitialised subclass fields → no overridable calls in ctors
fields        defined ([[DefineOwnProperty]]), not assigned → base setters NOT called, accessors shadowed · TS useDefineForClassFields
statics       inherited via Object.getPrototypeOf(Sub) === Base · this = class called on · static fields shared, not copied · static {}
#private      lexical names, not properties · invisible to keys/JSON/clone · #x in obj brand check · not visible to subclasses
              methods using #x fail on other objects and on PROXIES · private methods not writable · return-override stamping
super         bound via [[HomeObject]] at definition · copied methods keep the original parent · only in method definitions
this          new > bind > call/apply > implicit > default · Node setTimeout this = Timeout · emitters: this = emitter · thisArg
cost          prototype methods 41 B/instance · bind in ctor 209 B · arrow fields 273 B (3 handlers, 100k instances)
              setPrototypeOf: no call penalty measured here; avoid changing prototypes of objects already in hot use
mixins        (Sup) => class extends Sup {…} · real classes in the chain, super works
decorators    stage 3, not native in Node 24 · TS 5 standard vs experimentalDecorators (legacy) differ
```

---

## 23. Expert exercises

20. **Construction order quiz.** Build a three-level hierarchy (A → B → C) where every level has a field initialiser, a constructor body before and after `super()`, a static block, and an overridden method called from A's constructor. Predict the full log order, then verify. Fix the overridden-method bug two ways.
21. **Define vs set.** Write a base class with a validating setter for `email` and a subclass that declares `email = ""` as a field. Show the validation is skipped, then restructure so validation always runs. Repeat the experiment compiled with TypeScript with `useDefineForClassFields` true and false and compare the emitted JavaScript.
22. **Private and proxies.** Write a `Counter` class with `#count` and a `reactive(obj)` function that wraps objects in a logging `Proxy`. Show the failure, then fix it two ways: replace `#count` with a `WeakMap` keyed by the target, or make the proxy's `get` trap bind methods to the target. Discuss what each fix gives up.
23. **Brand-safe equals.** Implement `Money` with `#amount` and `#currency` and a static `equals(a, b)` that returns `false` (not throws) for non-Money values, using `#amount in a`. Add `toJSON` and a static `fromJSON` that validates.
24. **super lookups.** Create an object-literal method that uses `super`, copy it to three other objects with different prototypes, and log what each call resolves to. Then rewrite with class-expression mixins and show the difference.
25. **Mixin library.** Write `Comparable`, `Serializable`, `Observable` (with `on`/`emit`) and `Validated` mixins, compose them onto a `Product` class, and write tests that each mixin works alone and in any order. Find an order that breaks and explain why.
26. **Memory budget.** Re-run §20.1 with 1, 3 and 10 handlers per instance and with 1,000 vs 100,000 instances. Produce a rule of thumb for when arrow-function fields are acceptable.
27. **Abstract base class.** Implement `Shape` that cannot be instantiated directly (`new.target === Shape` throws), requires subclasses to implement `area()` (checked at construction), and provides a template method `describe()` that calls `area()`. Make sure the construction-order trap of §15.2 cannot occur.

---

## Further reading

- ECMAScript class definitions: https://tc39.es/ecma262/#sec-class-definitions
- Class fields and `[[Define]]` semantics (TypeScript `useDefineForClassFields`): https://www.typescriptlang.org/tsconfig#useDefineForClassFields
- Private class features and proxies (Vue docs caveat): https://vuejs.org/guide/extras/reactivity-in-depth.html
- TC39 decorators proposal: https://github.com/tc39/proposal-decorators
- "Real mixins with JavaScript classes" (Justin Fagnani): https://justinfagnani.com/2015/12/21/real-mixins-with-javascript-classes/

## Further reading (foundations)

- MDN this: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/this
- MDN Inheritance and the prototype chain: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Inheritance_and_the_prototype_chain
- MDN Classes: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes
- MDN Private properties: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_properties
- You Don't Know JS: this & Object Prototypes: https://github.com/getify/You-Dont-Know-JS/tree/2nd-ed/objects-classes
