// =====================================================================
// 21. TYPESCRIPT — runnable examples
// Run directly:   node 21-typescript/index.ts        (Node 24 strips the types, no build step)
// Type-check:     npm run check                      (inside this folder, after npm install)
// Everything:     node 21-typescript/index.js
//
// This file uses only "erasable" TypeScript syntax, which Node can strip.
// Enums, namespaces, parameter properties and decorators are NOT erasable;
// see enum-demo.ts and README §2.
// =====================================================================

import { area, type Shape } from "./lib/shapes.ts";      // `type` marks a type-only import: removed at runtime
import pkg from "./package.json" with { type: "json" };  // JSON module (resolveJsonModule + import attribute)

const section = (title: string): void => console.log(`\n=== ${title} ===`);


// ---------------------------------------------------------------------
// §4 Annotations, inference, primitives, arrays, tuples, objects
// ---------------------------------------------------------------------
section("§4 basic types");

let count: number = 1;              // explicit annotation (redundant: it would be inferred)
let name = "Ada";                   // inferred as string
const PI = 3.14159;                 // inferred as the LITERAL type 3.14159, because const never changes
count += 1;
name = name.toUpperCase();
console.log(count, name, PI, pkg.name);

const scores: number[] = [90, 85];
const tags: Array<string> = ["a", "b"];
const pair: [string, number] = ["age", 36];                   // tuple: fixed length, a type per position
const named: [x: number, y: number, z?: number] = [1, 2];      // named and optional tuple members
console.log(scores, tags, pair[0].toUpperCase(), named.length);

const user: { name: string; age?: number; readonly id: string } = { name: "Ada", id: "u1" };
console.log(user.age ?? "no age", user.id);
// user.id = "u2";               // error TS2540: Cannot assign to 'id' because it is a read-only property

console.log(typeof user, "← types are erased; interfaces do not exist at runtime");

// Index signatures and Record
const counts: Record<string, number> = {};
const legacy: { [key: string]: number } = {};
counts.apples = 1;
legacy["pears"] = 2;
console.log(counts, legacy);

// any vs unknown
const anything: any = JSON.parse('{"a":1}');     // any: switches checking OFF (the escape hatch)
console.log(anything.a.b?.c);                    // compiles; could explode at runtime
const mystery: unknown = JSON.parse('{"a":1}');  // unknown: must narrow before use
if (typeof mystery === "object" && mystery !== null && "a" in mystery) {
  console.log("narrowed unknown:", (mystery as { a: number }).a);
}

// Literal and union types
type Direction = "north" | "south" | "east" | "west";
type Status = 200 | 404 | 500;
const go = (d: Direction): string => `going ${d}`;
console.log(go("north"), 404 satisfies Status);

// `as const`: freeze values into literal types (the modern replacement for enums)
const Color = { Red: "red", Green: "green" } as const;
type ColorValue = (typeof Color)[keyof typeof Color];   // "red" | "green"
const paint = (c: ColorValue): string => `painting ${c}`;
console.log(paint(Color.Red));

// Type alias vs interface
interface Animal { name: string }
interface Dog extends Animal { bark(): string }
type Cat = Animal & { meow(): string };
const rex: Dog = { name: "Rex", bark: () => "woof" };
const tom: Cat = { name: "Tom", meow: () => "meow" };
console.log(rex.bark(), tom.meow());


// ---------------------------------------------------------------------
// §4 Functions
// ---------------------------------------------------------------------
section("§4 functions");

function add(a: number, b: number): number { return a + b; }
const greet = (who: string, greeting = "Hello", ...rest: string[]): string => `${greeting}, ${who}${rest.join("")}`;
type BinaryOp = (a: number, b: number) => number;                     // a function type
const ops: Record<string, BinaryOp> = { add, mul: (a, b) => a * b };  // a, b inferred from BinaryOp (contextual typing)
console.log(add(1, 2), greet("Ada"), greet("Ada", "Hi", "!", "!"), ops.mul?.(3, 4));

// Overloads: several signatures, one implementation
function parse(input: string): number;
function parse(input: number): string;
function parse(input: string | number): number | string {
  return typeof input === "string" ? Number(input) : String(input);
}
console.log(parse("42") + 1, parse(42) + "!");   // 43 "42!"

// void callbacks may return anything; the result is ignored
const forEachItem = (items: number[], cb: (n: number) => void): void => { items.forEach(cb); };
forEachItem([1, 2], n => n * 2);


// ---------------------------------------------------------------------
// §5 Null safety
// ---------------------------------------------------------------------
section("§5 null safety");

function firstWord(text?: string): string {
  return text?.split(" ")[0] ?? "(none)";     // text is string | undefined here
}
console.log(firstWord("hello world"), firstWord());

const list = ["a", "b"];
const maybe = list[5];                        // noUncheckedIndexedAccess: string | undefined, not string
console.log(maybe?.toUpperCase() ?? "index 5 is undefined");

const el: { value: string } | null = Math.random() > 2 ? null : { value: "x" };
console.log(el!.value);                       // `!` = "trust me, it's not null". OK here, dangerous as a habit.


// ---------------------------------------------------------------------
// §6 Narrowing
// ---------------------------------------------------------------------
section("§6 narrowing");

function describe(value: string | number | string[] | Date | null): string {
  if (value === null) return "null";
  if (typeof value === "string") return `string(${value.length})`;
  if (typeof value === "number") return `number(${value.toFixed(1)})`;
  if (Array.isArray(value)) return `array(${value.join(",")})`;
  if (value instanceof Date) return `date(${value.getUTCFullYear()})`;
  return value;                               // `value` is `never` here: every case was handled
}
console.log(describe("hi"), describe(2), describe(["a"]), describe(new Date(0)), describe(null));

// Discriminated unions + exhaustiveness (lib/shapes.ts)
const shapes: Shape[] = [
  { kind: "circle", radius: 1 },
  { kind: "rect", width: 2, height: 3 },
  { kind: "triangle", base: 4, height: 5 },
];
console.log(shapes.map(s => `${s.kind}=${area(s).toFixed(2)}`).join(" "));

// Type predicates
interface ApiUser { id: number; email: string }
function isApiUser(x: unknown): x is ApiUser {
  return typeof x === "object" && x !== null && "id" in x && "email" in x;
}
const raw: unknown[] = [{ id: 1, email: "a@x.com" }, "junk", { id: 2 }];
const users = raw.filter(isApiUser);          // ApiUser[]: the predicate narrows through filter
console.log(users.map(u => u.email));

// Assertion functions
function assertDefined<T>(value: T, label: string): asserts value is NonNullable<T> {
  if (value === null || value === undefined) throw new Error(`${label} is missing`);
}
const config: { port?: number } = { port: 3000 };
assertDefined(config.port, "port");
console.log(config.port.toFixed(0));          // number now, no `?` needed

// satisfies: check against a type but keep the precise inferred type
const settings = { theme: "dark", retries: 3 } satisfies Record<string, string | number>;
console.log(settings.theme.toUpperCase(), settings.retries.toFixed(0));


// ---------------------------------------------------------------------
// §7 Classes
// ---------------------------------------------------------------------
section("§7 classes");

abstract class Account {
  protected balance = 0;                      // TS-only visibility, erased at runtime
  readonly #id: string;                       // real runtime privacy (JavaScript #)
  static count = 0;

  constructor(id: string) {
    this.#id = id;
    Account.count++;
  }

  get id(): string { return this.#id; }

  deposit(amount: number): this {             // `this` return type keeps chaining typed in subclasses
    if (amount <= 0) throw new RangeError("amount must be positive");
    this.balance += amount;
    return this;
  }

  abstract describe(): string;
}

interface Auditable { history(): string[] }

class Savings extends Account implements Auditable {
  private readonly log: string[] = [];
  private rate: number;

  constructor(id: string, rate = 0.02) {      // (a "parameter property" `private rate: number` here would NOT be erasable)
    super(id);
    this.rate = rate;
  }

  override deposit(amount: number): this {    // `override` is checked with noImplicitOverride
    this.log.push(`deposit ${amount}`);
    return super.deposit(amount);
  }

  applyInterest(): this { this.balance *= 1 + this.rate; return this; }
  describe(): string { return `Savings ${this.id}: ${this.balance.toFixed(2)}`; }
  history(): string[] { return [...this.log]; }
}

const s = new Savings("S1", 0.1).deposit(100).applyInterest();
console.log(s.describe(), s.history(), "accounts:", Account.count);
// console.log(s.balance);                    // error TS2445: 'balance' is protected
// new Account("x");                          // error TS2511: cannot create an instance of an abstract class

class Stack<T> {
  #items: T[] = [];
  push(item: T): this { this.#items.push(item); return this; }
  pop(): T | undefined { return this.#items.pop(); }
  peek(): T | undefined { return this.#items.at(-1); }
  get size(): number { return this.#items.length; }
}
const numbers = new Stack<number>().push(1).push(2);
console.log(numbers.pop(), numbers.size);     // 2 1
// numbers.push("x");                         // error TS2345: string is not assignable to number


// ---------------------------------------------------------------------
// §8 Generics
// ---------------------------------------------------------------------
section("§8 generics");

function identity<T>(value: T): T { return value; }
function first<T>(arr: readonly T[]): T | undefined { return arr[0]; }
function prop<T, K extends keyof T>(obj: T, key: K): T[K] { return obj[key]; }
function longest<T extends { length: number }>(a: T, b: T): T { return a.length >= b.length ? a : b; }
function groupBy<T, K extends PropertyKey>(items: T[], keyFn: (item: T) => K): Record<K, T[]> {
  const out = {} as Record<K, T[]>;
  for (const item of items) (out[keyFn(item)] ??= []).push(item);
  return out;
}

console.log(identity(5), identity("x"), first([true, false]), prop({ a: 1, b: "two" }, "b"));
console.log(longest("hello", "hi"), longest([1, 2, 3], [1]));
console.log(groupBy(shapes, sh => sh.kind).rect?.length);

interface ApiResponse<T> { data: T; status: number }
function ok<T>(data: T): ApiResponse<T> { return { data, status: 200 }; }
console.log(ok({ id: 1 }).data.id, ok("text").data.toUpperCase());

// keyof, indexed access, typeof
type UserKeys = keyof ApiUser;               // "id" | "email"
type EmailType = ApiUser["email"];           // string
type SettingsType = typeof settings;         // { theme: string; retries: number }
const k: UserKeys = "email";
const e: EmailType = "a@x.com";
console.log(k, e, ({} as SettingsType) === undefined ? "" : "typeof in type position copies a value's type");

// Conditional types and infer
type ElementOf<T> = T extends readonly (infer U)[] ? U : T;
type Unwrap<T> = T extends Promise<infer U> ? U : T;
type Num = ElementOf<number[]>;              // number
type Str = Unwrap<Promise<string>>;          // string
const n1: Num = 1;
const s1: Str = "s";
console.log(n1, s1);

// Mapped types
type Optional<T> = { [K in keyof T]?: T[K] };
type Immutable<T> = { readonly [K in keyof T]: T[K] extends object ? Immutable<T[K]> : T[K] };
type Getters<T> = { [K in keyof T as `get${Capitalize<string & K>}`]: () => T[K] };
const patch: Optional<ApiUser> = { email: "new@x.com" };
const frozenUser: Immutable<{ profile: { name: string } }> = { profile: { name: "Ada" } };
// frozenUser.profile.name = "x";            // error TS2540: read-only (recursively)
const getters: Getters<ApiUser> = { getId: () => 1, getEmail: () => "a@x.com" };
console.log(patch, frozenUser.profile.name, getters.getEmail());

// Template literal types
type EventName = `on${Capitalize<"click" | "focus">}`;   // "onClick" | "onFocus"
const evt: EventName = "onClick";
console.log(evt);

// Utility types
type UserPatch = Partial<ApiUser>;
type UserId = Pick<ApiUser, "id">;
type UserNoEmail = Omit<ApiUser, "email">;
type AreaReturn = ReturnType<typeof area>;   // number
type AreaParams = Parameters<typeof area>;   // [shape: Shape]
type Resolved = Awaited<Promise<number>>;    // number
const up: UserPatch = {}, uid: UserId = { id: 1 }, une: UserNoEmail = { id: 2 };
const ar: AreaReturn = 1, ap: AreaParams = [{ kind: "circle", radius: 1 }], rs: Resolved = 3;
console.log(up, uid, une, ar, ap[0].kind, rs);

// A recursive type: JSON
type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
const doc: Json = { a: [1, "two", { three: null }] };
console.log(JSON.stringify(doc));


// ---------------------------------------------------------------------
// §9 Modules and declarations
// ---------------------------------------------------------------------
section("§9 declarations");

// Augment the global scope: tell TS about a global the runtime provides (or will)
declare global {
  var dataLayer: Array<Record<string, unknown>> | undefined;   // `var` so it appears on globalThis
}
globalThis.dataLayer ??= [];
globalThis.dataLayer.push({ event: "typed-push" });
console.log("dataLayer length:", globalThis.dataLayer.length);

// Ambient declaration: "this exists at runtime, trust me" (e.g. injected by a bundler's DefinePlugin)
declare const __BUILD_ID__: string;
console.log(typeof __BUILD_ID__ === "undefined" ? "__BUILD_ID__ not injected (a bundler would define it)" : __BUILD_ID__);


// ---------------------------------------------------------------------
// §10 Escape hatches and runtime reality
// ---------------------------------------------------------------------
section("§10 escape hatches");

// catch variables are `unknown` under strict: narrow before use
try {
  JSON.parse("{bad");
} catch (err: unknown) {
  if (err instanceof SyntaxError) console.log("SyntaxError:", err.message.slice(0, 28) + "…");
  else throw err;
}

// `as` is a promise to the compiler, not a check
const trusted = JSON.parse('{"id":"not-a-number","email":5}') as ApiUser;
console.log("typeof trusted.id at runtime:", typeof trusted.id, "← the type said number; `as` checked nothing");

// Validate instead of assert
function parseUser(json: string): ApiUser {
  const value: unknown = JSON.parse(json);
  if (!isApiUser(value)) throw new TypeError("payload is not a user");
  return value;
}
console.log(parseUser('{"id":1,"email":"a@x.com"}').email);
try {
  parseUser('{"id":1}');
} catch (err) {
  console.log("validated:", (err as Error).message);
}

// The directive on the next line documents a deliberate type error and FAILS the build if the error ever goes away
// @ts-expect-error  "five" is not a number; we force it to show that types are erased
const wrong: number = "five";
console.log("typeof wrong at runtime:", typeof wrong);


// ---------------------------------------------------------------------
// §12 Runtime validation that produces types (the TypeBox / zod idea, in 25 lines)
// ---------------------------------------------------------------------
section("§12 schema → type");

interface Schema<T> { parse(input: unknown): T }
type Infer<S> = S extends Schema<infer T> ? T : never;

const str: Schema<string> = { parse: v => { if (typeof v !== "string") throw new TypeError("expected string"); return v; } };
const num: Schema<number> = { parse: v => { if (typeof v !== "number") throw new TypeError("expected number"); return v; } };
function obj<S extends Record<string, Schema<unknown>>>(shape: S): Schema<{ [K in keyof S]: Infer<S[K]> }> {
  return {
    parse(input) {
      if (typeof input !== "object" || input === null) throw new TypeError("expected object");
      const out = {} as { [K in keyof S]: Infer<S[K]> };
      for (const key of Object.keys(shape) as (keyof S)[]) {
        out[key] = shape[key]!.parse((input as Record<PropertyKey, unknown>)[key]) as Infer<S[typeof key]>;
      }
      return out;
    },
  };
}

const userSchema = obj({ id: num, email: str });
type UserFromSchema = Infer<typeof userSchema>;    // { id: number; email: string } — derived, never written by hand
const parsed: UserFromSchema = userSchema.parse(JSON.parse('{"id":1,"email":"a@x.com"}'));
console.log(parsed.email.toUpperCase());
try {
  userSchema.parse({ id: "1", email: "a@x.com" });
} catch (err) {
  console.log("schema rejected:", (err as Error).message);
}

console.log("\n=== done (now: npm run check, npm run check:errors, npm run enum-demo) ===");
