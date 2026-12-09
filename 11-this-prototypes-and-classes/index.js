"use strict";
// =====================================================================
// 11. THIS, PROTOTYPES, AND CLASSES — runnable examples
// Run:  node 11-this-prototypes-and-classes/index.js
// =====================================================================


// ---------------------------------------------------------------------
// §1 The four rules of this
// ---------------------------------------------------------------------
console.log("=== §1 this rules ===");

function whoAmI() { return this?.label ?? "no this"; }

// Rule 4: default binding (strict mode → undefined)
console.log("plain call:", whoAmI());                             // no this

// Rule 3: implicit binding
const obj = { label: "obj", whoAmI };
console.log("method call:", obj.whoAmI());                        // obj
const other = { label: "other", whoAmI: obj.whoAmI };
console.log("same fn, other object:", other.whoAmI());            // other
const nested = { inner: { label: "inner", whoAmI } };
console.log("nested:", nested.inner.whoAmI());                    // inner

// Rule 2: explicit binding
console.log("call:", whoAmI.call({ label: "called" }));           // called
console.log("apply:", whoAmI.apply({ label: "applied" }));        // applied
const bound = whoAmI.bind({ label: "bound" });
console.log("bind:", bound(), bound.call({ label: "rebound?" })); // bound bound

// Rule 1: new binding
function Labelled(label) { this.label = label; }
const made = new Labelled("constructed");
console.log("new:", made.label);                                  // constructed

// Arrow: lexical this
const arrowObj = {
  label: "arrowObj",
  regular() { return this.label; },
  arrow: () => this?.label,
  delayed() { return () => this.label; },
};
console.log("regular:", arrowObj.regular());                      // arrowObj
console.log("arrow property:", arrowObj.arrow());                 // undefined
console.log("arrow inside method:", arrowObj.delayed()());        // arrowObj
console.log("arrow ignores call:", arrowObj.delayed().call({ label: "x" }));   // arrowObj


// ---------------------------------------------------------------------
// §2 Losing this
// ---------------------------------------------------------------------
console.log("=== §2 lost this ===");

const counter = {
  count: 0,
  increment() { this.count++; return this.count; },
};
const extracted = counter.increment;
try {
  extracted();
} catch (err) {
  console.log("extracted:", err.message);
}

// Fixes
const wrapped = () => counter.increment();
const rebound = counter.increment.bind(counter);
console.log(wrapped(), rebound());                                // 1 2
[1, 2].forEach(function () { this.count++; }, counter);           // thisArg
console.log("after forEach with thisArg:", counter.count);        // 4


// ---------------------------------------------------------------------
// §3 call / apply / bind
// ---------------------------------------------------------------------
console.log("=== §3 call/apply/bind ===");

const arrayLike = { 0: "a", 1: "b", length: 2 };
console.log(Array.prototype.join.call(arrayLike, "-"));           // a-b
console.log(Array.prototype.map.call("abc", c => c.toUpperCase())); // [ 'A', 'B', 'C' ]
console.log(Math.max.apply(null, [1, 5, 3]));                     // 5

function multiply(a, b) { return a * b; }
const double = multiply.bind(null, 2);
console.log(double(5));                                           // 10

function Point(x) { this.x = x; }
const BoundPoint = Point.bind({ ignored: true }, 7);
console.log(new BoundPoint().x);                                  // 7  (new ignores bound this)


// ---------------------------------------------------------------------
// §4 Prototypes
// ---------------------------------------------------------------------
console.log("=== §4 prototypes ===");

const animal = { eats: true, walk() { return `${this.name ?? "it"} walks`; } };
const rabbit = Object.create(animal);
rabbit.jumps = true;
rabbit.name = "Rabbit";

console.log(rabbit.jumps, rabbit.eats, rabbit.walk(), rabbit.fly);   // true true Rabbit walks undefined
console.log(Object.getPrototypeOf(rabbit) === animal);               // true
console.log(Object.hasOwn(rabbit, "jumps"), Object.hasOwn(rabbit, "eats"), "eats" in rabbit);   // true false true
console.log(Object.keys(rabbit));                                    // [ 'jumps', 'name' ]
const forIn = [];
for (const k in rabbit) forIn.push(k);
console.log("for...in walks chain:", forIn);                         // [ 'jumps', 'name', 'eats', 'walk' ]

// Writes shadow; don't touch the prototype
rabbit.eats = false;
console.log(animal.eats, rabbit.eats);                               // true false

// Shared mutable data on prototype = bug
const base = { items: [] };
const a1 = Object.create(base), a2 = Object.create(base);
a1.items.push("from a1");
console.log("shared array:", a2.items);                              // [ 'from a1' ]

// Chain ends
console.log(Object.getPrototypeOf({}) === Object.prototype);         // true
console.log(Object.getPrototypeOf(Object.prototype));                // null
console.log(Object.getPrototypeOf([]) === Array.prototype);          // true
console.log(Object.getPrototypeOf(Array.prototype) === Object.prototype);   // true
console.log(Object.getPrototypeOf(function () {}) === Function.prototype);  // true

const bare = Object.create(null);
console.log(Object.getPrototypeOf(bare), typeof bare.toString);      // null undefined

function chainOf(o) {
  const names = [];
  let p = Object.getPrototypeOf(o);
  while (p) {
    names.push(p.constructor?.name ?? "(null-proto)");
    p = Object.getPrototypeOf(p);
  }
  return names;
}
console.log(chainOf([]), chainOf(rabbit));                           // [ 'Array', 'Object' ] [ 'Object', 'Object' ]


// ---------------------------------------------------------------------
// §5 Constructor functions and new
// ---------------------------------------------------------------------
console.log("=== §5 constructors ===");

function Person(name, age) {
  this.name = name;
  this.age = age;
}
Person.prototype.greet = function () { return `Hi, I'm ${this.name}`; };

const ada = new Person("Ada", 36);
const bob = new Person("Bob", 40);
console.log(ada.greet(), ada.greet === bob.greet);                   // Hi, I'm Ada true
console.log(Person.prototype.constructor === Person);                // true
console.log(Object.getPrototypeOf(ada) === Person.prototype);        // true
console.log(ada.constructor === Person, ada instanceof Person, ada instanceof Object);   // true true true
console.log(Object.keys(ada));                                       // [ 'name', 'age' ]

try {
  Person("NoNew", 1);
} catch (err) {
  console.log("forgot new:", err.message);
}

// Constructor returning an object overrides `new`'s object
function Weird() { this.a = 1; return { b: 2 }; }
console.log(new Weird());                                            // { b: 2 }

// Manual implementation of new
function myNew(Ctor, ...args) {
  const instance = Object.create(Ctor.prototype);
  const result = Ctor.apply(instance, args);
  return typeof result === "object" && result !== null ? result : instance;
}
console.log(myNew(Person, "Manual", 1).greet());                     // Hi, I'm Manual


// ---------------------------------------------------------------------
// §6 Built-in prototypes
// ---------------------------------------------------------------------
console.log("=== §6 built-ins ===");

console.log("abc".toUpperCase === String.prototype.toUpperCase);     // true  (autoboxing)
console.log(typeof "abc", typeof new String("abc"));                 // string object
console.log([].map === Array.prototype.map);                         // true


// ---------------------------------------------------------------------
// §7 Classes
// ---------------------------------------------------------------------
console.log("=== §7 classes ===");

class Temperature {
  static ABSOLUTE_ZERO = -273.15;
  static #created = 0;
  #celsius;                                   // private field
  label = "temp";                             // public field

  constructor(celsius) {
    this.#celsius = celsius;
    Temperature.#created++;
  }

  static fromFahrenheit(f) { return new this((f - 32) * 5 / 9); }
  static get created() { return Temperature.#created; }

  get celsius() { return this.#celsius; }
  set celsius(c) {
    if (c < Temperature.ABSOLUTE_ZERO) throw new RangeError("below absolute zero");
    this.#celsius = c;
  }
  get fahrenheit() { return this.#celsius * 9 / 5 + 32; }

  #round(n) { return Math.round(n * 10) / 10; }        // private method
  toString() { return `${this.#round(this.#celsius)}°C`; }
  hasPrivate(o) { return #celsius in o; }               // brand check
}

const t = Temperature.fromFahrenheit(212);
console.log(String(t), t.fahrenheit, t.label);                       // 100°C 212 temp
console.log(typeof Temperature, Object.getPrototypeOf(t) === Temperature.prototype);   // function true
console.log(Object.hasOwn(t, "label"), Object.hasOwn(t, "toString"));   // true false
console.log(Object.keys(t));                                          // [ 'label' ]  (methods non-enumerable)
console.log(Object.getOwnPropertyNames(Temperature.prototype));       // [ 'constructor', 'celsius', 'fahrenheit', 'toString', 'hasPrivate' ]
console.log(Temperature.created, t.fromFahrenheit);                   // 1 undefined
console.log(t["#celsius"], "#celsius" in t, t.hasPrivate(t), t.hasPrivate({}));   // undefined false true false
try {
  t.celsius = -300;
} catch (err) {
  console.log("setter:", err.message);
}
try {
  Temperature(5);
} catch (err) {
  console.log("class without new:", err.message);
}

// Arrow field for callbacks
class Button {
  label = "Click";
  handleClick = () => this.label;
  handleClickMethod() { return this.label; }
}
const btn = new Button();
const h1 = btn.handleClick, h2 = btn.handleClickMethod;
console.log(h1());                                                    // Click
try {
  h2();
} catch (err) {
  console.log("extracted method:", err.message);
}
console.log(Object.hasOwn(btn, "handleClick"), Object.hasOwn(btn, "handleClickMethod"));   // true false

// Class expression, toStringTag
const Money = class {
  constructor(amount) { this.amount = amount; }
  toString() { return `$${this.amount}`; }
  get [Symbol.toStringTag]() { return "Money"; }
};
console.log(`${new Money(5)}`, Object.prototype.toString.call(new Money(5)));   // $5 [object Money]


// ---------------------------------------------------------------------
// §8 Inheritance
// ---------------------------------------------------------------------
console.log("=== §8 inheritance ===");

class Animal {
  constructor(name) { this.name = name; }
  speak() { return `${this.name} makes a sound`; }
  get description() { return `Animal: ${this.name}`; }
  static create(name) { return new this(name); }
}
class Dog extends Animal {
  constructor(name, breed) {
    super(name);
    this.breed = breed;
  }
  speak() { return `${super.speak()} — specifically, a bark`; }
  get description() { return `${super.description} (${this.breed})`; }
  fetch() { return `${this.name} fetches`; }
}

const d = new Dog("Rex", "Lab");
console.log(d.speak());                                               // Rex makes a sound — specifically, a bark
console.log(d.fetch(), d.description);                                // Rex fetches Animal: Rex (Lab)
console.log(d instanceof Dog, d instanceof Animal);                   // true true
console.log(Dog.create("Fido") instanceof Dog);                       // true
console.log(Object.getPrototypeOf(Dog.prototype) === Animal.prototype);   // true
console.log(Object.getPrototypeOf(Dog) === Animal);                   // true
console.log(chainOf(d));                                              // [ 'Dog', 'Animal', 'Object' ]

class Broken extends Animal {
  constructor() {
    try {
      this.x = 1;
    } catch (err) {
      console.log("this before super:", err.message);
    }
    super("broken");
  }
}
new Broken();

class Shape {
  constructor() {
    if (new.target === Shape) throw new TypeError("Shape is abstract");
  }
  area() { throw new Error("area() not implemented"); }
  describe() { return `${this.constructor.name} with area ${this.area().toFixed(2)}`; }
}
class Circle extends Shape {
  constructor(r) { super(); this.r = r; }
  area() { return Math.PI * this.r ** 2; }
}
try {
  new Shape();
} catch (err) {
  console.log("abstract:", err.message);
}
console.log(new Circle(1).describe());                                // Circle with area 3.14

class ValidationError extends Error {
  constructor(message, field) {
    super(message);
    this.name = "ValidationError";
    this.field = field;
  }
}
try {
  throw new ValidationError("bad email", "email");
} catch (err) {
  console.log(err.name, err.message, err.field, err instanceof ValidationError, err instanceof Error);
  // ValidationError bad email email true true
}

class Stack extends Array {
  peek() { return this[this.length - 1]; }
}
const st = new Stack();
st.push(1, 2, 3);
console.log(st.peek(), st.map(x => x * 2) instanceof Stack);          // 3 true

class Even { static [Symbol.hasInstance](n) { return n % 2 === 0; } }
console.log(4 instanceof Even, 5 instanceof Even);                    // true false


// ---------------------------------------------------------------------
// §9 Composition and mixins
// ---------------------------------------------------------------------
console.log("=== §9 composition ===");

const canWalk = state => ({ walk: () => `${state.name} walks` });
const canSwim = state => ({ swim: () => `${state.name} swims` });
function createDuck(name) {
  const state = { name };
  return { ...state, ...canWalk(state), ...canSwim(state) };
}
const duck = createDuck("Donald");
console.log(duck.walk(), duck.swim());                                // Donald walks Donald swims

const Serializable = { serialize() { return JSON.stringify(this); } };
class User { constructor(n) { this.name = n; } }
Object.assign(User.prototype, Serializable);
console.log(new User("Ada").serialize());                             // {"name":"Ada"}

// Factory with closure privacy
function createCounter() {
  let count = 0;
  return { inc: () => ++count, get: () => count };
}
const fc = createCounter();
fc.inc(); fc.inc();
console.log(fc.get(), fc.count);                                      // 2 undefined


// =====================================================================
// DEEP DIVE (expert level). README §14–§21. Block-scoped: names here cannot collide with the code above.
// =====================================================================
{
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const attempt = (fn) => { try { return fn(); } catch (e) { return `${e.constructor.name}: ${e.message}`; } };
const sloppy = (body) => attempt(() => new Function(body)());

// ---------------------------------------------------------------------
// §14 What `class` changes compared with constructor functions
// ---------------------------------------------------------------------
console.log("=== §14 class vs function ===");
function OldStyle() {}
OldStyle.prototype.method = function () {};
class NewStyle { method() {} }
console.log("prototype methods enumerable? function:", Object.keys(OldStyle.prototype), "| class:", Object.keys(NewStyle.prototype));
console.log("calling without new: function:", typeof OldStyle(), "| class:", attempt(() => NewStyle()));
console.log("class body is strict:", sloppy("class C { m() { undeclaredName = 1; } } new C().m(); return 'no error'"));
console.log("the class name is const INSIDE the class:", sloppy("class C { static rename() { C = null; } } C.rename()"), "| but the outer binding is let-like:", sloppy("class C {} C = 1; return C"));
console.log("class declarations are in the TDZ:", sloppy("new C(); class C {}"));

// ---------------------------------------------------------------------
// §15 Construction order: fields, constructors, and the base-calls-override trap
// ---------------------------------------------------------------------
console.log("=== §15 construction order ===");
const steps = [];
class Base {
  baseField = (steps.push("Base field initialiser"), "base");
  constructor() { steps.push("Base constructor body"); this.describe(); }
  describe() { steps.push("Base.describe"); }
}
class Derived extends Base {
  derivedField = (steps.push("Derived field initialiser"), "derived");
  constructor() { steps.push("Derived constructor, before super()"); super(); steps.push("Derived constructor, after super()"); }
  describe() { steps.push(`Derived.describe sees derivedField = ${this.derivedField}`); }
}
new Derived();
console.log(steps.map((s, i) => `${i + 1}. ${s}`).join("\n"));
console.log("this before super():", attempt(() => new (class extends Base { constructor() { this.x = 1; super(); } })()));
console.log("forgetting super():", attempt(() => new (class extends Base { constructor() {} })()));

const setterCalls = [];
class WithSetter { set name(v) { setterCalls.push(v); } get name() { return "from accessor"; } }
class FieldShadows extends WithSetter { name = "field value"; }
const fs = new FieldShadows();
console.log("a class FIELD is defined, not assigned: base setter called", setterCalls.length, "times | own property:", Object.getOwnPropertyDescriptor(fs, "name").value);
class AssignsInstead extends WithSetter { constructor() { super(); this.name = "assigned"; } }
new AssignsInstead();
console.log("assignment in the constructor DOES call the setter:", setterCalls);

// ---------------------------------------------------------------------
// §16 Statics, static blocks, and inheritance of statics
// ---------------------------------------------------------------------
console.log("=== §16 statics ===");
class Registry {
  static #instances = 0;
  static items = [];
  static { this.createdAt = "static block ran once at class definition"; }
  static create() { Registry.#instances++; return new this(); }
  static get count() { return Registry.#instances; }
}
class SpecialRegistry extends Registry {}
const made = SpecialRegistry.create();
console.log("static methods are inherited (constructor chain):", Object.getPrototypeOf(SpecialRegistry) === Registry, "| `this` in a static method is the class it was called on:", made.constructor.name, "| count:", Registry.count);
console.log("static fields are NOT copied, they are shared through the chain:", SpecialRegistry.items === Registry.items, "| own?", Object.hasOwn(SpecialRegistry, "items"), "| static block:", Registry.createdAt);

// ---------------------------------------------------------------------
// §17 Private names: brands, inheritance, proxies, serialisation
// ---------------------------------------------------------------------
console.log("=== §17 private names ===");
class Account {
  #balance = 0;
  #audit() { return "private method"; }
  deposit(n) { this.#balance += n; return this.#balance; }
  static isAccount(o) { return #balance in o; }
  callAudit() { return this.#audit(); }
}
const acct = new Account();
acct.deposit(10);
console.log("#balance invisible to keys/JSON/structuredClone:", Object.keys(acct), JSON.stringify(acct), Object.keys(structuredClone(acct)));
console.log("brand check #balance in obj:", Account.isAccount(acct), Account.isAccount({ balance: 10 }));
console.log("a subclass cannot name its parent's #balance:", sloppy("class A { #x = 1 } class B extends A { read() { return this.#x } }"));
console.log("calling a method that uses #private on ANOTHER object:", attempt(() => Account.prototype.deposit.call({}, 1)));
const proxied = new Proxy(acct, {});
console.log("through a Proxy:", attempt(() => proxied.deposit(1)), "(the proxy is not the object that has the private field)");
console.log("private methods cannot be reassigned:", sloppy("class A { #m() {} change() { this.#m = 1; } } new A().change()"));
class Stamper { constructor(o) { return o; } }
class AddsPrivate extends Stamper { #tag = "stamped"; static read(o) { return o.#tag; } }
const plain = { ordinary: true };
new AddsPrivate(plain);
console.log("the return-override trick attaches a private field to an arbitrary object:", AddsPrivate.read(plain), "| keys unchanged:", Object.keys(plain));

// ---------------------------------------------------------------------
// §18 super and [[HomeObject]]
// ---------------------------------------------------------------------
console.log("=== §18 super ===");
const animal = { speak() { return "generic sound"; } };
const dog = { __proto__: animal, speak() { return `woof (super says: ${super.speak()})`; } };
const cat = { __proto__: { speak() { return "purr"; } }, speak: dog.speak };
console.log("dog.speak():", dog.speak(), "| the SAME function copied onto cat:", cat.speak(), "(super is bound to the object the method was defined in, not to this)");
console.log("super outside a method definition:", sloppy("const o = { f: function () { return super.x } }"));

// ---------------------------------------------------------------------
// §19 `this` in practice: timers, listeners, thisArg, precedence
// ---------------------------------------------------------------------
console.log("=== §19 this in practice ===");
setTimeout(function () { console.log("[async] `this` inside a Node setTimeout callback is a", this?.constructor?.name, "object (window in browsers, undefined in strict browser code)"); }, 0);
const { EventEmitter } = require("node:events");
const emitter = new EventEmitter();
emitter.on("ping", function () { console.log("EventEmitter listener `this` is the emitter:", this === emitter); });
emitter.emit("ping");
const ctx = { factor: 3 };
console.log("thisArg of map:", [1, 2].map(function (n) { return n * this.factor; }, ctx), "| ignored by arrows:", [1, 2].map((n) => n * (this?.factor ?? 1), ctx));
function who() { return this?.label; }
const bound = who.bind({ label: "bound" });
console.log("precedence: bound beats call:", bound.call({ label: "call" }), "| new beats bind:", typeof new bound(), "| implicit:", ({ label: "implicit", who }).who());

// ---------------------------------------------------------------------
// §20 Costs: arrow-field handlers, setPrototypeOf
// ---------------------------------------------------------------------
console.log("=== §20 costs ===");
console.log("bytes per instance (100,000 instances, 3 handlers each):", JSON.parse(spawnSync(process.execPath, ["--expose-gc", path.join(__dirname, "deep", "arrow-fields-memory.js")], { encoding: "utf8" }).stdout));
const protoA = { value() { return 1; } };
const viaCreate = Array.from({ length: 100_000 }, () => Object.create(protoA));
const viaSetProto = Array.from({ length: 100_000 }, () => Object.setPrototypeOf({}, protoA));
const callAll = (arr) => { let s = 0; for (const o of arr) s += o.value(); return s; };
const median = (fn) => { for (let w = 0; w < 5; w++) fn(); const r = []; for (let k = 0; k < 7; k++) { const t0 = performance.now(); fn(); r.push(performance.now() - t0); } return r.sort((a, b) => a - b)[3].toFixed(2); };
console.log("calling an inherited method on 100k objects: created with Object.create", median(() => callAll(viaCreate)), "ms | prototype changed with setPrototypeOf", median(() => callAll(viaSetProto)), "ms");

// ---------------------------------------------------------------------
// §21 Mixins and decorators
// ---------------------------------------------------------------------
console.log("=== §21 mixins and decorators ===");
const Serializable = (Sup) => class extends Sup { toJSON() { return { type: this.constructor.name, ...this }; } };
const Timestamped = (Sup) => class extends Sup { createdAt = "2026-01-01"; };
class Entity { id = 1; }
class Order extends Serializable(Timestamped(Entity)) { total = 100; }
console.log("mixin chain:", JSON.stringify(new Order()), "| prototype chain:", (() => { const names = []; let p = Object.getPrototypeOf(new Order()); while (p && p !== Object.prototype) { names.push(p.constructor.name || "(anonymous mixin)"); p = Object.getPrototypeOf(p); } return names.join(" → "); })());
console.log("decorator syntax in Node 24:", sloppy("function dec(c) { return c } @dec class A {} return 'parsed'"), "(stage 3: TypeScript and Babel compile it today)");
}

console.log("=== done (async lines may follow) ===");
