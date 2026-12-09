# 21. TypeScript

**What you will learn:** what TypeScript adds to JavaScript and what it does not, how to run and type-check it, the complete type system you'll meet in real code (primitives through generics, mapped and conditional types), narrowing and discriminated unions, classes with TypeScript features, declarations and `.d.ts` files, how to work alongside JavaScript, and the escape hatches and how to avoid needing them. Real production repos have 5,000 TypeScript files; this is the single biggest gap between Part 1 and your job.

**Prerequisites:** topics 01–20. Everything here assumes you know the JavaScript underneath.

**Files:** `index.ts` (runnable examples), `errors.ts` (16 deliberate type errors to decode), `enum-demo.ts` (non-erasable syntax), `exercises.ts`, `lib/shapes.ts`, `index.js` (runs all of it), `package.json`, `tsconfig.json`. The expert layer adds `deep/`: `type-tests.ts` (20 compile-time assertions), `type-errors.ts` (expected errors), `unsound.ts` (accepted by `tsc`, wrong at runtime), `augment.ts`, `erasable.ts`.

**How this topic is organised:** §1–§17 are the foundations, with their own cheat sheet and exercises. §18–§26 are the expert layer: type-level programming verified by compile-time tests, where TypeScript is deliberately unsound (proved at runtime), branded types, inference controls (`const` type parameters, `NoInfer`, `satisfies`), declaration merging and augmentation, variance annotations, checker performance, and the erasable-syntax rules behind Node's type stripping.

**Setup, once:**

```
cd 21-typescript
npm install          # installs the TypeScript compiler locally
node index.js        # runs everything and explains each step
```

---

## 1. What TypeScript is

TypeScript is JavaScript plus a **static type system** and a **compiler** (`tsc`) that checks your code against those types before it runs. Three facts define everything else:

1. **Types are erased.** After compiling (or stripping), the output is plain JavaScript with no trace of the types. There is no runtime type checking. `const n: number = JSON.parse("\"five\"")` compiles and runs, and `n` is a string at runtime. Types describe what you *believe*; they only hold if the beliefs at the boundaries (parsing, network, user input) are verified by real code (§12).
2. **Typing is structural.** Two types are compatible if their shapes match, regardless of names. `{ name: string }` accepts any object with a string `name`, whatever class or interface it came from. (Java/C# are nominal: the name matters.)
3. **It is gradual.** You can type nothing (`any` everywhere) or everything, file by file. Real codebases sit in between, which is why you'll see `strict: false`, `as`, and `@ts-ignore` in the wild. Your job is to move toward strict.

What you get: errors caught before running (the whole class of "undefined is not a function", wrong argument order, missing properties, unhandled union cases), **documentation that cannot go stale**, editor autocomplete and refactoring that understand your code, and a design tool: writing the types first often reveals the design.

What it costs: a build or strip step, a learning curve, slower iteration while you learn, and time arguing with the compiler when the types are harder than the code.

---

## 2. Running TypeScript

TypeScript source (`.ts`, `.tsx`) must become JavaScript before an engine runs it. Four ways:

| Tool | What it does | Type-checks? |
|------|--------------|--------------|
| `tsc` | the official compiler: checks and emits `.js` (+ `.d.ts`) | yes |
| `tsc --noEmit` | checks only; the usual CI gate | yes |
| **Node 22.6+/24** | strips types and runs `.ts` directly (`node file.ts`) | **no** |
| `tsx`, `ts-node`, bundlers (esbuild, Vite, Webpack with babel-loader/ts-loader) | strip or transpile fast for dev and builds | no (esbuild/babel) unless configured |
| Your editor (VS Code) | runs the TypeScript language service live | yes, as you type |

The standard setup: **the editor shows errors as you type, a fast tool runs the code, and `tsc --noEmit` in CI is the gate.** Nothing ships with type errors, yet development stays quick.

### Node's type stripping

Node 24 runs TypeScript files directly by **erasing** the type syntax. It only handles **erasable** syntax: anything that can be deleted without changing runtime behaviour. Annotations, interfaces, type aliases, generics, `as`, `satisfies`, `import type`, `declare`, abstract classes, access modifiers on fields, `override`, overload signatures.

**Not erasable** (they generate code): `enum`, `namespace` with values, **parameter properties** (`constructor(private x: number)`), legacy decorators, `import x = require()`. Node refuses them unless you pass `--experimental-transform-types`. See `enum-demo.ts`. Also, relative imports must include the `.ts` extension (`import { a } from "./lib/a.ts"`), which needs `allowImportingTsExtensions` in tsconfig.

Projects that build with Babel/esbuild/Webpack handle all syntax, so you'll rarely notice. But it's a good reason to prefer `as const` objects over enums and explicit field assignments over parameter properties in new code.

---

## 3. Configuration: `tsconfig.json`

`tsc` reads `tsconfig.json` from the project root. The options you'll actually set:

| Option | Meaning | Recommendation |
|--------|---------|----------------|
| `target` | JS version to emit (`es2022`) | match your runtime; irrelevant with `noEmit` except for which syntax is allowed |
| `lib` | built-in type declarations (`["es2023", "dom"]`) | `dom` only for browser code |
| `module` / `moduleResolution` | how imports are understood | `nodenext` for Node ESM, `bundler` for Vite/Webpack apps, `esnext` + `bundler` is common |
| `strict` | enables all strict checks (below) | **always `true`** for new code |
| `noEmit` | check only | `true` when another tool builds |
| `allowJs` / `checkJs` | include `.js` files / type-check them | for migration |
| `isolatedModules` | each file must be transpilable alone (required by Babel/esbuild) | `true` |
| `verbatimModuleSyntax` | you must write `import type` for type-only imports; nothing is guessed | `true` (needed for stripping) |
| `esModuleInterop` | `import x from "cjs"` works | `true` |
| `resolveJsonModule` | `import data from "./x.json"` | `true` |
| `jsx` | `preserve` (bundler handles it), `react-jsx` (emit `_jsx` calls) | depends on the pipeline |
| `baseUrl` + `paths` | import aliases (`@components/*`) | keep in sync with Babel/Webpack/Jest (topic 14 §6.10) |
| `skipLibCheck` | don't check `.d.ts` in `node_modules` | `true` (speed; third-party types often conflict) |
| `noUncheckedIndexedAccess` | `arr[i]` is `T \| undefined` | `true`; catches real bugs |
| `noImplicitOverride` | subclasses must write `override` | `true` |
| `exactOptionalPropertyTypes` | `a?: string` does not accept explicit `undefined` | `true` on greenfield |
| `noUnusedLocals` / `noUnusedParameters` | dead code errors | usually left to ESLint |
| `declaration` / `outDir` / `rootDir` | emit `.d.ts` and where | libraries |
| `incremental` | cache between runs | `true` for big repos |
| `types` | which `@types` to include globally | `["node"]`, `["jest"]`, etc. |
| `include` / `exclude` | which files | `["src"]` |

### What `strict` turns on

`strictNullChecks` (null/undefined are not in every type), `noImplicitAny` (parameters must be typed or inferable), `strictFunctionTypes` (parameter types checked contravariantly), `strictPropertyInitialization` (class fields must be set), `strictBindCallApply`, `noImplicitThis`, `useUnknownInCatchVariables` (`catch (e)` is `unknown`), `alwaysStrict`.

**A codebase with `strict: false`** still gets autocomplete and basic checks, but `null` can flow anywhere and untyped parameters are silently `any`. Treat it as debt: enable `strictNullChecks` first (it catches the most), then `noImplicitAny`, fixing file by file.

---

## 4. The type system

### 4.1 Annotations and inference

```ts
let n: number = 1;        // annotation
let s = "hi";             // inferred: string
const k = "hi";           // inferred: the literal type "hi" (const can't change)
let arr = [1, 2];         // number[]
let mixed = [1, "a"];     // (string | number)[]
let nothing = [];         // any[] (evolves as you push; annotate it)
```

**Annotate function parameters and public APIs; let TypeScript infer locals and return types** unless the return type is part of a contract or helps catch mistakes inside the function.

### 4.2 Primitives and special types

`string number boolean bigint symbol null undefined` as in JS, plus:

| Type | Meaning | Use |
|------|---------|-----|
| `any` | opt out of checking; anything goes in and out | avoid; `JSON.parse` returns it |
| `unknown` | anything goes in, nothing can be done until you narrow | the safe `any`: inputs, catch variables |
| `never` | no value is possible | return type of functions that always throw; the type of an exhausted union |
| `void` | function returns nothing useful | callbacks; `() => void` accepts any return |
| `object` | any non-primitive | rarely; prefer a shape |
| `{}` | any non-null value | almost never what you mean |

### 4.3 Arrays, tuples, objects

```ts
let a: number[] = [];              // or Array<number>
let ro: readonly string[] = [];    // no push/pop; ReadonlyArray<string>
let t: [string, number] = ["age", 36];               // tuple
let named: [x: number, y: number, z?: number];      // labels and optional slots
let rest: [string, ...number[]];                     // variadic

interface User {
  id: number;
  name: string;
  age?: number;                    // optional: number | undefined
  readonly createdAt: Date;        // cannot be reassigned
  tags: string[];
  address: { city: string; zip: string };   // nested inline
  [extra: string]: unknown;        // index signature: any other string key allowed
}
```

**Excess property checks:** assigning an object *literal* with unknown keys to a typed variable is an error (`{ name: "A", age: 3 }` into `{ name: string }`). The same object via a variable is allowed (structural typing). This catches typos in literals.

### 4.4 Literal, union, and intersection types

```ts
type Direction = "north" | "south";          // only these two strings
type Status = 200 | 404;
type Id = string | number;                   // union: one OR the other
type Named = { name: string };
type Aged = { age: number };
type Person = Named & Aged;                  // intersection: both
```

Unions are the most important modelling tool in TypeScript. "A value that is one of several shapes" is a union; see §6 for how to work with them.

### 4.5 `type` vs `interface`

Both describe object shapes. Differences:

- `interface` can be **extended** (`interface B extends A`) and **merges** if declared twice (used for augmenting globals and libraries).
- `type` can alias **anything**: unions, tuples, primitives, mapped/conditional types.
- Error messages for interfaces are sometimes clearer; interfaces are marginally faster to check.

Convention in most teams: `interface` for object shapes that might be extended or implemented, `type` for unions, aliases, and computed types. Don't agonize; be consistent.

### 4.6 Enums vs `as const`

```ts
enum Direction { Up = "UP", Down = "DOWN" }                  // generates a runtime object; not erasable
const Direction = { Up: "UP", Down: "DOWN" } as const;        // plain object, erasable
type Direction = (typeof Direction)[keyof typeof Direction];  // "UP" | "DOWN"
```

Prefer the `as const` form in new code: no runtime surprises, works with type stripping, and string unions compose better. Enums are rare in modern codebases; you'll read them more than write them. Numeric enums also create a reverse mapping (`Enum[0] === "Name"`); `const enum` is inlined and should be avoided with `isolatedModules`.

### 4.7 Functions

```ts
function add(a: number, b: number): number { return a + b; }
const mul = (a: number, b: number): number => a * b;
function log(msg: string, level: "info" | "warn" = "info", ...tags: string[]): void {}
type Handler = (event: string, payload?: unknown) => void;          // function type
interface Comparator<T> { (a: T, b: T): number; description?: string }  // callable interface with props

// Optional vs undefined
function f(a?: string) {}            // f() and f(undefined) OK
function g(a: string | undefined) {} // g() NOT OK: the argument must be passed

// Overloads: multiple call signatures, one implementation (which must be compatible with all)
function parse(x: string): number;
function parse(x: number): string;
function parse(x: string | number) { return typeof x === "string" ? Number(x) : String(x); }

// `this` parameter (fake parameter, erased)
function handler(this: HTMLElement, ev: Event) {}
```

A function returning `void` may be assigned a function returning anything: `forEach(x => arr.push(x))` is fine even though `push` returns a number.

### 4.8 `keyof`, `typeof`, indexed access

```ts
interface User { id: number; email: string }
type Keys = keyof User;            // "id" | "email"
type Email = User["email"];        // string
type Values = User[keyof User];    // number | string
const config = { port: 3000, host: "x" };
type Config = typeof config;       // { port: number; host: string }  (typeof in a TYPE position)
```

---

## 5. Null safety

With `strictNullChecks`, `null` and `undefined` are their own types and are not assignable to anything else. A value that might be missing must say so: `string | undefined`, `User | null`. Then TypeScript forces you to handle it:

```ts
function first(users: User[]): User | undefined { return users[0]; }
const u = first([]);
u.email;              // error: 'u' is possibly 'undefined'
u?.email;             // fine: string | undefined
u!.email;             // "I know better" (non-null assertion). Crashes at runtime if you were wrong.
if (u) u.email;       // narrowed
```

`noUncheckedIndexedAccess` makes `arr[i]` and `obj[key]` return `T | undefined`, which is the truth. It's noisy at first and prevents a whole family of bugs.

In a large codebase the non-null assertion `!` typically appears in dozens of files and `as` in hundreds. Each one is a place where the human overrode the checker. Sometimes right, often a smell. Prefer narrowing (§6).

---

## 6. Narrowing

TypeScript tracks the type of a variable **through control flow**. Every check you write refines it.

| Check | Narrows by |
|-------|-----------|
| `typeof x === "string"` | primitive type |
| `x instanceof Date` | class |
| `Array.isArray(x)` | array |
| `"key" in x` | property presence |
| `x === null`, `x == null`, `x === "literal"` | equality |
| `if (x)` | truthiness (removes `null`, `undefined`, `""`, `0`, `false`) |
| `x.kind === "circle"` | **discriminant** of a tagged union |
| `isUser(x)` where `isUser` returns `x is User` | user-defined type predicate |
| `assertIsUser(x)` where it returns `asserts x is User` | assertion function (throws otherwise) |
| early `return`/`throw` | the rest of the function sees the narrowed type |

### Discriminated unions: the pattern to master

Give every variant a literal `kind`/`type`/`status` field, then `switch` on it. This is how Redux actions, API results, and UI states are modelled.

```ts
type Loading = { status: "loading" };
type Success = { status: "success"; data: User[] };
type Failure = { status: "error"; error: string };
type State = Loading | Success | Failure;

function render(state: State): string {
  switch (state.status) {
    case "loading": return "…";
    case "success": return state.data.map(u => u.email).join(", ");   // data exists only here
    case "error":   return state.error;
    default:        return assertNever(state);   // compile error if a variant is unhandled
  }
}
function assertNever(x: never): never { throw new Error(`unexpected: ${JSON.stringify(x)}`); }
```

Add a fourth variant and `assertNever` lights up every switch that forgot it. That is exhaustiveness checking, and it's worth more than most tests.

### Type predicates and assertion functions

```ts
function isString(x: unknown): x is string { return typeof x === "string"; }
const strings = mixed.filter(isString);              // string[]

function assertDefined<T>(x: T, msg: string): asserts x is NonNullable<T> {
  if (x == null) throw new Error(msg);
}
```

Predicates lie as easily as `as`: the body must actually check what the signature claims.

### `satisfies` (TS 4.9)

```ts
const routes = { home: "/", user: "/u/:id" } satisfies Record<string, string>;
routes.home.toUpperCase();   // still knows home is the literal "/", not just string
```

Use it to validate a literal against a type **without widening** it. `const x: T = …` widens to `T`; `… as T` lies; `… satisfies T` checks and keeps the precise type.

---

## 7. Classes

Everything from topic 11 plus:

```ts
abstract class Repo<T extends { id: number }> {
  protected items = new Map<number, T>();          // protected: this class and subclasses (compile-time only)
  private cache?: T[];                             // private: this class (compile-time only; use # for runtime privacy)
  readonly name: string;
  static instances = 0;

  constructor(name: string) { this.name = name; Repo.instances++; }

  add(item: T): this { this.items.set(item.id, item); return this; }   // `this` type for fluent APIs
  abstract validate(item: T): boolean;             // subclasses must implement
}

interface Serializable { toJSON(): unknown }

class UserRepo extends Repo<User> implements Serializable {
  override validate(u: User): boolean { return u.email.includes("@"); }   // override: checked
  toJSON() { return [...this.items.values()]; }
}
```

- `public` (default), `private`, `protected` are TypeScript checks; they vanish at runtime. `#field` is JavaScript privacy and also typed.
- **Parameter properties** `constructor(private rate: number)` declare and assign in one go. Convenient, but not erasable by Node; many style guides avoid them.
- `strictPropertyInitialization` requires every field to be assigned in the constructor or declared optional (`x?: T`) or with a definite assignment assertion (`x!: T`, when a framework sets it).
- Generic classes (`Stack<T>`) and generic methods work as for functions.
- `implements` checks shape only; it does not inherit anything.

---

## 8. Generics

A generic is a type with parameters: it lets a function or type work on many types while keeping the relationship between input and output.

```ts
function identity<T>(x: T): T { return x; }
identity(5);          // T inferred as number
identity<string>("x");// explicit

function first<T>(xs: readonly T[]): T | undefined { return xs[0]; }
function prop<T, K extends keyof T>(o: T, k: K): T[K] { return o[k]; }   // constraint + indexed access
function longest<T extends { length: number }>(a: T, b: T): T { return a.length >= b.length ? a : b; }

interface ApiResponse<T> { data: T; status: number }
type Dict<V = unknown> = Record<string, V>;      // default type parameter
class Stack<T> { /* … */ }
```

Rules of thumb: a type parameter should appear **at least twice** (input and output, or two inputs); if it's used once, you probably wanted `unknown`. Constrain with `extends` so you can use members. Let inference do the work; explicit type arguments are for when inference can't.

### Conditional types

```ts
type IsString<T> = T extends string ? "yes" : "no";
type ElementOf<T> = T extends readonly (infer U)[] ? U : never;    // infer pulls a type out
type Unwrap<T> = T extends Promise<infer U> ? Unwrap<U> : T;        // recursive
```

Conditional types **distribute** over unions: `ElementOf<string[] | number[]>` is `string | number`. Wrap in `[T]` to prevent that.

### Mapped types

Transform every property of a type:

```ts
type Optional<T> = { [K in keyof T]?: T[K] };                // this IS Partial<T>
type Nullable<T> = { [K in keyof T]: T[K] | null };
type Mutable<T> = { -readonly [K in keyof T]: T[K] };        // remove a modifier with -
type Getters<T> = { [K in keyof T as `get${Capitalize<K & string>}`]: () => T[K] };   // key remapping with `as`
```

### Template literal types

```ts
type EventName = `on${Capitalize<"click" | "focus">}`;   // "onClick" | "onFocus"
type CssVar = `--${string}`;
type Route = `/users/${number}`;
```

### Built-in utility types

| Utility | Produces |
|---------|----------|
| `Partial<T>` / `Required<T>` | all optional / all required |
| `Readonly<T>` | all readonly |
| `Pick<T, K>` / `Omit<T, K>` | subset of keys / all but keys |
| `Record<K, V>` | object with keys K and values V |
| `Exclude<U, X>` / `Extract<U, X>` | remove / keep union members assignable to X |
| `NonNullable<T>` | remove null and undefined |
| `ReturnType<F>` / `Parameters<F>` | a function's return / parameter tuple |
| `Awaited<T>` | the resolved type of a promise (recursively) |
| `InstanceType<C>` / `ConstructorParameters<C>` | for classes |
| `Uppercase<S>` / `Lowercase` / `Capitalize` / `Uncapitalize` | string manipulation |

Real codebases use these heavily. Learn to **derive** types from a single source instead of writing near-duplicates: `type UserPatch = Partial<Omit<User, "id">>`.

### Variance, in one paragraph

Arrays and object properties are checked **covariantly** (a `Dog[]` is a `Animal[]`), which is unsound for writes but practical. Function **parameters** are checked **contravariantly** under `strictFunctionTypes` (a handler that accepts `Animal` can be used where one accepting `Dog` is expected, not the reverse). Method-style declarations (`handle(x: T): void`) are checked bivariantly for compatibility with DOM APIs. If a generic "should work" and doesn't, variance is usually why.

---

## 9. Modules, declarations, and `.d.ts`

### Type-only imports

```ts
import type { User } from "./types.ts";         // whole import is type-only, erased
import { createUser, type User } from "./users.ts";   // inline type modifier
export type { User };
```

With `verbatimModuleSyntax` these are required, so that single-file transpilers (Babel, esbuild, Node stripping) know what to drop.

### Declaring things that exist at runtime

```ts
declare const __BUILD_ID__: string;             // injected by Webpack DefinePlugin
declare function gtag(...args: unknown[]): void; // loaded by a script tag

declare global {                                 // augment the global scope from inside a module
  interface Window { dataLayer: unknown[] }
  var __APP_VERSION__: string | undefined;
}

declare module "*.svg" { const url: string; export default url; }   // asset imports under a bundler
declare module "some-untyped-lib" { export function go(): void; }   // quick types for an untyped package
declare module "express" { interface Request { user?: User } }      // module augmentation: add to a library's types
```

### `.d.ts` files

A **declaration file** contains only types, no implementation. Sources: `@types/<pkg>` from DefinitelyTyped (`npm i -D @types/node @types/react`), bundled with packages (`"types"` in their `package.json`), or written by you in a `types/` folder for untyped dependencies and globals. `tsc --declaration` generates them for your own libraries so consumers get types.

### JavaScript interop

`allowJs` lets TS import `.js`; `checkJs` type-checks it using JSDoc (`/** @param {number} x */`). Migration path: enable `allowJs`, rename files one at a time, start with `any` where needed, tighten. `// @ts-check` at the top of a `.js` file enables checking for just that file (topic 19 §10).

---

## 10. Escape hatches, and the discipline around them

| Hatch | What it does | When acceptable |
|-------|--------------|-----------------|
| `any` | disables checking for that value | temporary during migration; never in new code |
| `x as T` | tells the compiler to treat x as T (only between "related" types) | after a real check the compiler can't see; narrowing a `unknown` you just validated |
| `x as unknown as T` | force any type | almost never; it's a lie with extra steps |
| `x!` | remove null/undefined | when an invariant guarantees it and you can't restructure |
| `// @ts-expect-error` | suppress the next line's error, **and error if there is none** | tests of type errors; documented workarounds |
| `// @ts-ignore` | suppress silently | never; use `@ts-expect-error` |
| `satisfies` | not a hatch: checks without widening | freely |
| `unknown` + narrowing | not a hatch: the correct replacement for `any` | freely |

`catch (err)` is `unknown` under strict. Narrow with `instanceof Error` before reading `.message`; that's correct, because anything can be thrown.

---

## 11. TypeScript in the frameworks you use (preview)

- **React (topic 22):** props as an interface, `children: React.ReactNode`, event types `React.ChangeEvent<HTMLInputElement>`, `useState<User | null>(null)`, `useRef<HTMLDivElement>(null)`, generic components. PropTypes become unnecessary.
- **Redux (topic 23):** action unions, `RootState = ReturnType<typeof store.getState>`, typed `useSelector`/`useDispatch` hooks, RTK infers almost everything.
- **Express (topic 26):** `Request<Params, ResBody, ReqBody, Query>`, `RequestHandler`, augmenting `Request` with `user`.
- **Tests (topic 24):** `jest.Mocked<typeof module>`, `vi.fn<Args, Return>()`, typed fixtures in Playwright.

---

## 12. Runtime validation: closing the loop

Types vanish, so anything that crosses a boundary (HTTP responses, `JSON.parse`, form data, env vars, `localStorage`) is `unknown` until checked. Two approaches:

1. **Hand-written type predicates** (§6). Fine for small shapes.
2. **Schema libraries** that validate *and* produce the type from the schema, so you never write the shape twice: **TypeBox** (`Type.Object({...})` + `Static<typeof schema>`; it also emits JSON Schema, which is why your data-layer repo uses it to validate analytics events), **zod**, **valibot**, **ajv** with JSON Schema. `index.ts` §12 builds a 25-line version so you understand the mechanism: a schema is a value carrying a `parse` function, and `infer` extracts the parsed type.

Rule: **parse, don't cast.** `as User` on an API response is where production bugs come from.

---

## 13. Decoding error messages

The compiler's messages are precise once you know the vocabulary. The ones you'll see daily (all reproduced in `errors.ts`):

| Code | Message (abridged) | Usually means |
|------|--------------------|---------------|
| TS2322 | Type 'X' is not assignable to type 'Y' | wrong type of value; read the "Types of property 'z' are incompatible" detail below it |
| TS2345 | Argument of type 'X' is not assignable to parameter of type 'Y' | wrong argument |
| TS2339 | Property 'p' does not exist on type 'T' | typo, or `T` is a union and you must narrow first |
| TS18048 / TS2532 | 'x' is possibly 'undefined' / 'null' | handle the missing case (`?.`, `if`, `??`) |
| TS2353 | Object literal may only specify known properties | typo in a key, or the type lacks the property |
| TS2741 / TS2739 | Property 'p' is missing in type | forgot a required field |
| TS7006 | Parameter 'x' implicitly has an 'any' type | annotate it |
| TS7053 | Element implicitly has an 'any' type because expression of type 'string' can't be used to index | index with `keyof T`, or declare an index signature / `Record` |
| TS2304 | Cannot find name 'x' | not declared, not imported, or needs `@types`/`lib` |
| TS2564 | Property has no initializer and is not definitely assigned | assign in constructor, make optional, or `!` |
| TS2578 | Unused '@ts-expect-error' directive | the error you expected is gone; delete the directive |
| TS2307 | Cannot find module './x' or its type declarations | path/extension wrong, or an untyped package (add a `declare module`) |
| TS2589 | Type instantiation is excessively deep and possibly infinite | a recursive type with no base case |

Read errors **bottom-up**: the last indented lines name the exact property that mismatched.

---

## 14. Tooling

- `tsc --noEmit` in CI; `tsc --noEmit --watch` while refactoring.
- **typescript-eslint**: lint rules that use type information (`no-floating-promises`, `no-unsafe-*`, `consistent-type-imports`). Many projects enable it.
- **Project references** (`references` + `composite`) split huge repos into checkable units.
- `tsc --extendedDiagnostics` and `--generateTrace` find slow types.
- Keep `skipLibCheck: true`; third-party `.d.ts` conflicts are not your problem.
- Pin the TypeScript version in `devDependencies`; minor releases can introduce new errors in existing code (they get stricter).

---

## 15. Common mistakes

- Using `any` to make an error go away instead of fixing the type.
- `as` on data from outside (network, storage, JSON) instead of validating.
- Not narrowing a union before accessing a member.
- Forgetting `default: assertNever(x)` in switches over unions.
- Writing the same shape twice instead of deriving with utility types.
- `interface` merging accidentally when two files declare the same global interface.
- `enum` and parameter properties in a project that uses Node type stripping or `isolatedModules` tooling.
- Expecting `private` to hide a field at runtime.
- Over-engineering types: a 40-line conditional type that nobody can read is worse than a small `as`.
- Ignoring `noUncheckedIndexedAccess` warnings with `!` instead of handling the missing case.
- Type-only imports without `type` (breaks stripping/Babel, pulls in runtime modules you don't need).
- Treating TypeScript errors as the compiler being annoying. It is almost always right.

---

## 16. Cheat sheet

```
Run:      node file.ts (erasable only)   npx tsc --noEmit   npx tsc --watch   editor = live checking
Config:   strict, noEmit, module/moduleResolution nodenext|bundler, verbatimModuleSyntax, noUncheckedIndexedAccess, paths
Basics:   let x: T;  T[]  readonly T[]  [A, B]  { a: T; b?: U; readonly c: V }  Record<K, V>  { [k: string]: T }
Special:  any (off)  unknown (narrow first)  never (impossible)  void (ignore return)
Unions:   "a" | "b"   A | B   A & B   type vs interface (extends/merge)
Narrow:   typeof  instanceof  in  ===  truthiness  discriminant switch + assertNever  x is T  asserts x is T
Null:     T | undefined  ?.  ??  !  (prefer narrowing)
Funcs:    (a: T, b?: U, ...r: V[]) => R   overloads   this: T   void callbacks
Classes:  public/private/protected (compile-time)  #x (runtime)  readonly  abstract  implements  override  this return
Generics: <T>  <T extends C = D>  keyof T  T[K]  typeof v  T extends U ? X : Y  infer U  { [K in keyof T]: … }  `tpl${S}`
Utils:    Partial Required Readonly Pick Omit Record Exclude Extract NonNullable ReturnType Parameters Awaited
Decls:    import type  declare const/function  declare global {}  declare module "x" {}  .d.ts  @types/*
Hatches:  as (lie)  as unknown as (bigger lie)  ! (trust)  @ts-expect-error (documented)  satisfies (not a hatch)
Boundary: parse, don't cast — predicates or schemas (TypeBox/zod) at every input
```

---

## 17. Exercises

Write answers in `exercises.ts`. It is part of `npm run check`, so your answers must type-check. Run it with `node 21-typescript/exercises.ts`.

### Beginner

1. **Annotate.** Add explicit types to the `total(prices, taxRate)` function in the file, then remove every annotation TypeScript can infer and note which ones were necessary.
2. **Model a user.** Define `interface User` with `id`, `name`, `email`, optional `age`, and `readonly roles: readonly string[]`. Create two valid users; in comments, write three invalid ones and the error code each produces (use `npm run check` to confirm).
3. **Literal unions.** `type PaymentMethod = "card" | "paypal" | "applepay"` and `fee(method, amount)`. Show the error for a misspelled method.
4. **Optional vs undefined vs null.** Three greeting functions with the three different signatures; call each with every argument it allows and note what differs.
5. **Tuples.** `minMax(nums): [min: number, max: number]`; destructure the result.
6. **`as const`.** `HTTP_STATUS` object → `StatusCode` type → `isStatusCode` predicate.
7. **Arrays of objects.** `cheapest(products): Product | undefined`; explain the `| undefined`.

### Intermediate

8. **Result type.** `type Result<T> = { ok: true; value: T } | { ok: false; error: string }`; `safeDivide`; a consumer that narrows.
9. **Exhaustive reducer.** Three action types with `assertNever`; add a fourth and fix what breaks.
10. **Type predicate.** `isNonEmptyString` filtering `unknown[]` to `string[]`.
11. **Generics.** `pluck<T, K extends keyof T>` and `unique<T>`; hover to confirm inferred return types.
12. **Utility types.** Derive `PublicConfig`, `PartialConfig`, `ReadonlyConfig`, `ConfigKeys` from one `Config`.
13. **Typed event emitter.** `Emitter<Events extends Record<string, unknown[]>>` with fully typed `on`/`emit`.
14. **`unknown` in catch.** `loadJson` and a caller that narrows with `instanceof SyntaxError`.
15. **Global augmentation.** Declare `__APP_VERSION__` on `globalThis` and read it safely.

### Advanced

16. **DeepPartial.** Recursive mapped type that skips arrays and functions; prove with a nested config.
17. **Template literal types.** `CssVar` and `makeGetters<T>` producing `getX` methods with key remapping.
18. **`infer`.** `FirstArg<F>` and `PromiseValue<P>` with type-level assertions.
19. **Branded types.** `UserId = string & { readonly __brand: "UserId" }`; show a plain string is rejected.
20. **Overloads vs lookup types.** `createElement` both ways; compare readability and inference.
21. **Schema combinators.** Extend the §12 mini-validator with `arr` and `optional` so the inferred type gets `string[]` and `nickname?: string`.
22. **Migrate JS → TS.** Port `calculator.js` from topic 19 to strict TS, then write a `.d.ts` for the original.
23. **Type-level tests.** `Equal<A, B>` and `Expect<T extends true>`; five compile-time assertions for your advanced types.

---

# Expert layer

`node index.js` runs everything below after the foundation steps (TypeScript 5.9, Node 24.21).

## 18. Type-level programming, tested at compile time

### 18.1 Compile-time tests

Types can be tested like functions. The standard trick:

```ts
export type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
export type Expect<T extends true> = T;
type _paths = Expect<Equal<Paths<Order>, "id" | "customer" | "customer.name" | …>>;
```

`Expect<…>` only compiles when its argument is exactly `true`, and this `Equal` (unlike `A extends B ? …`) distinguishes `any`, `readonly`, and optional modifiers. `deep/type-tests.ts` holds 20 such assertions; `tsc` exiting 0 means all hold. Libraries ship these as `*.test-d.ts` files (`tsd`, `expect-type`, Vitest's `expectTypeOf`).

### 18.2 Recursive types that pay their way

All verified in `deep/type-tests.ts`:

- **Deep transforms**: `DeepReadonly<{ a: { b: number[] } }>` is `{ readonly a: { readonly b: readonly number[] } }` (functions are left alone so methods stay callable); `DeepPartial` for patch payloads.
- **Typed paths**: `Paths<Order>` produces every dot-path (`"customer.address.city"`, …) and `PathValue<Order, "customer.address.city">` is `string`, so `get(order, "customer.address.city")` returns `string` and a typo in the path is a compile error. Form libraries (React Hook Form) and i18n key typing work this way.
- **Parsing strings**: `RouteParams<"/users/:userId/orders/:orderId">` is `{ userId: string; orderId: string }`, using template literal types with `infer`. Typed routers (Express 5 typings, tRPC, TanStack Router) do this.
- **Variadic tuples**: `Head`, `Tail`, `Reverse<[1, "a", true]>` → `[true, "a", 1]`, and arithmetic by counting tuple lengths (`Add<20, 22>` is `42`).
- **Distribution**: `ToArray<string | number>` is `string[] | number[]`; wrapping in brackets (`[T] extends [unknown]`) gives `(string | number)[]`.

### 18.3 Limits

The checker gives up on runaway recursion: `Countdown<[unknown]>` (a recursion that never reaches its base case) fails with **TS2589 "Type instantiation is excessively deep and possibly infinite."** Conditional types whose recursive call is in **tail position** get a generous limit: a tuple-building type compiled at depth 999 and failed at 1,000 in this TypeScript version. Recursion in other positions (inside an object, a union, or another type's arguments) hits the limit much earlier, at a depth that depends on the type's shape, so make recursive types tail-recursive (accumulate into a type parameter) when they must go deep. Type-level code is code: it slows down every compile and every editor keystroke, it produces unreadable error messages, and nobody can debug it at 2 a.m. Use it at library boundaries where it removes whole classes of bugs (paths, routes, event names), not to show off.

---

## 19. Where TypeScript is deliberately unsound

TypeScript trades soundness for practicality in documented places. Every block in `deep/unsound.ts` passes `tsc --strict` with **no errors**, and running it gives:

| # | Pattern | What happened at runtime |
|---|---------|--------------------------|
| 1 | **Array covariance**: a `Dog[]` assigned to `Animal[]`, then a `Cat` pushed | `dogs[1].bark is not a function` |
| 2 | **Method-parameter bivariance**: a handler written for `Dog` used as one for any `Animal` | `dog.bark is not a function` |
| 3 | **Type assertions** (`JSON.parse(…) as { id: string }`) are trusted, not checked | `fromApi.id.toUpperCase is not a function` (it was a number) |
| 4 | **Excess-property checks** only apply to fresh object literals | a `Point` with keys `x,y,z` |
| 5 | **`readonly` is per reference**: assigned to a mutable alias | `config.retries` became `999` |
| 6 | **Callback parameter arity**: `map(parseInt)` type-checks as `number[]` | `1,NaN,NaN` |
| 7 | **`Object.keys` cast** to `(keyof T)[]` on an object with extra keys | `"3oops"` (string concatenation) |
| 8 | **`any`** flows anywhere | `105` of type `string`, declared `number` |

Why each exists: arrays and methods would be unusable (or the DOM types impossible to express) if checked strictly; assertions and `any` are explicit escape hatches; structural typing means objects may always have more keys than their type lists, which is also why `Object.keys` returns `string[]`. The defences are habits, not flags: **validate at boundaries** (topic 28's TypeBox, zod) instead of asserting; prefer `readonly` arrays in function parameters (`(xs: readonly Animal[])` cannot be pushed into); write callbacks as arrows; ban `any` with `@typescript-eslint/no-explicit-any` and use `unknown`; and keep `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` on.

---

## 20. Branded (nominal) types

TypeScript is structural: two `string`s are interchangeable even when they mean different things. A **brand** adds a phantom property that no real value has:

```ts
type Brand<T, B extends string> = T & { readonly __brand: B };
type UserId = Brand<string, "UserId">;
type OrderId = Brand<string, "OrderId">;
const orderId = (s: string): OrderId => s as OrderId;   // the ONLY place a cast is allowed: a validating "smart constructor"

cancelOrder(orderId("o-1"));    // ok
cancelOrder(userId("u-1"));     // TS2345: Argument of type 'UserId' is not assignable to parameter of type 'OrderId'.
cancelOrder("o-2");             // TS2345: Argument of type 'string' is not assignable to parameter of type 'OrderId'.
```

Brands cost nothing at runtime (the value is still a plain string) and are worth it for identifiers, money in minor units (`Cents`), validated strings (`Email`, `Sku`), and units (`Milliseconds` vs `Seconds`). Put the validation inside the smart constructor so a branded value is a *proof* that validation happened.

---

## 21. Inference controls

All verified as compile-time assertions:

- **`const` type parameters** (TS 5.0): `function roles<const T extends readonly string[]>(list: T)` infers `readonly ["admin", "editor"]` from a literal argument; without `const` the same call infers `string[]`. Use it for configuration-shaped APIs (routes, event maps, feature flags).
- **`NoInfer<T>`** (TS 5.4): `function pick<T extends string>(options: T[], fallback: NoInfer<T>)` makes `T` come only from `options`, so a typo in `fallback` is an error instead of silently widening `T`. The result of `pick(["sm", "md", "lg"], "md")` is `"sm" | "md" | "lg"`.
- **`satisfies` versus annotation**: `const palette = {…} satisfies Record<string, \`#${string}\`>` checks the values while keeping the literal keys (`keyof typeof palette` is `"primary" | "danger"`); annotating with `: Record<…>` widens the keys to `string` and loses autocomplete.

---

## 22. Declaration merging and augmentation

`deep/augment.ts` type-checks four patterns you will meet in real code:

- **Interface merging**: two `interface Product` declarations combine (`sku` + `price`). This is how libraries let you extend their types.
- **Global augmentation**: `declare global { interface Window { dataLayer: Array<Record<string, unknown>> } }` makes `window.dataLayer.push(...)` type-check: exactly what an analytics package (topic 28) needs in a typed front-end. The same block can add (typed) methods to built-ins, which is how polyfills are typed.
- **Module augmentation**: `declare module "node:http" { interface IncomingMessage { requestId?: string } }` adds a field to another package's types. Express apps augment `Request` this way for `req.user` and request ids (topic 26). The file must be a module (have an `import`/`export`) for `declare module` to augment rather than replace.
- **Function + namespace merging**: a function `currency(…)` with `declare namespace currency { const code: "USD" }` types a callable with static properties, the shape of many older libraries (`jQuery`, `express`).

---

## 23. Variance annotations

`in` and `out` on type parameters (TS 4.7) document and check variance:

```ts
interface Producer<out T> { get(): T }                 // covariant: Producer<Dog> is a Producer<Animal>
interface Consumer<in T> { accept(value: T): void }    // contravariant: Consumer<Animal> is a Consumer<Dog>
```

Assigning `Producer<Animal>` to `Producer<Dog>` and `Consumer<Dog>` to `Consumer<Animal>` both fail (TS2322). A **wrong** annotation is caught with function-property syntax: `interface WrongVariance<out T> { accept: (value: T) => void }` gives **TS2636** "…as implied by variance annotation". But with **method syntax**, `interface UncheckedVariance<out T> { accept(value: T): void }` produces **no error**, because method parameters are checked bivariantly (§19 row 2), so the incorrect annotation is accepted. Prefer function-property syntax in interfaces whose variance matters, and add annotations mainly to speed up checking of large generic types.

---

## 24. Checker performance

`tsc --noEmit -p . --extendedDiagnostics` on this folder:

```
Files:                         177
Lines of Library:            51807
Lines of TypeScript:           565
Types:                        1371
Instantiations:                895
Memory used:               123425K
Check time:                  0.07s
Total time:                  0.30s
```

Even a tiny project loads 177 files and 51,807 lines of library declarations (the `lib` and `@types/node` files). In large codebases, the levers are:

- **`skipLibCheck: true`** (skip re-checking `.d.ts` files: usually safe, large saving).
- **`incremental` + `tsBuildInfoFile`**: here the second build took 349 ms versus 410 ms for the first; on real projects the saving is much larger because only changed files and their dependents are re-checked.
- **Project references** (`composite: true`, `references`, `tsc --build`) to split a monorepo (topic 29) into separately cached units.
- **`--generateTrace dir`** and `@typescript/analyze-trace` to find the types that make checking slow (huge unions, deep conditional types, accidental `any` widening into big intersections).
- **Explicit return types on exported functions** so the checker does not re-infer them at every use, and **interfaces rather than intersections** for object types (interfaces are cached by name).

---

## 25. Erasable syntax and Node's type stripping

Node 24 runs `.ts` files by **erasing** type syntax: it replaces annotations with whitespace and never transforms code. Anything that generates JavaScript cannot be erased:

| Syntax | `--erasableSyntaxOnly` (TS 5.8) | Plain `node file.ts` |
|--------|---------------------------------|----------------------|
| `enum Status { … }` | TS1294 "This syntax is not allowed when 'erasableSyntaxOnly' is enabled." | `SyntaxError [ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX]: TypeScript enum is not supported in strip-only mode` |
| `namespace Legacy { export const x = 1 }` | TS1294 | needs `--experimental-transform-types` |
| `constructor(private readonly id: string)` (parameter properties) | TS1294 | needs `--experimental-transform-types` |

Turn on `erasableSyntaxOnly` in any project that runs `.ts` directly with Node (or with other strip-only tools such as Bun's fast path and `ts-blank-space`) so the compiler rejects what the runtime cannot handle. Replace enums with `as const` objects and union types (§4.6), namespaces with modules, and parameter properties with explicit fields. Other rules for strip-only execution: imports of types must use `import type` (enforced by `verbatimModuleSyntax`), relative imports must name the `.ts` file (`allowImportingTsExtensions`, or `rewriteRelativeImportExtensions` (TS 5.7) when you also emit `.js`), and `tsconfig` `paths` aliases do not exist at runtime (use `package.json` `imports`, topic 14 §2.3).

---

## 26. Expert cheat sheet

```
type tests    type Equal<A,B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
              type Expect<T extends true> = T · tsc exit 0 = all assertions hold · tsd / expect-type / expectTypeOf
type level    DeepReadonly/DeepPartial · Paths<T> + PathValue<T,P> → typed get(obj, "a.b") · RouteParams<"/u/:id">
              variadic tuples (Head, Tail, Reverse) · [T] extends [U] stops distribution · TS2589 = recursion too deep
unsound       array covariance · method bivariance · `as` · fresh-literal-only excess checks · readonly per reference
              callback arity (map(parseInt)) · Object.keys as keyof · any → validate at boundaries, readonly params, unknown
brands        T & { readonly __brand: "X" } · smart constructors are the only casts · UserId, Cents, Email, Milliseconds
inference     <const T> keeps literals · NoInfer<T> blocks an inference site · satisfies checks without widening
merging       interfaces merge · declare global { interface Window { dataLayer } } · declare module "pkg" { … } (file must be a module)
              function + namespace = callable with statics
variance      interface X<out T> / <in T> · wrong annotation → TS2636 with property syntax, NOT with method syntax
performance   --extendedDiagnostics · skipLibCheck · incremental + tsBuildInfoFile · project references · --generateTrace
              explicit return types on exports · interfaces over intersections
erasable      --erasableSyntaxOnly (TS1294) for Node type stripping · no enum / namespace / parameter properties
              import type (verbatimModuleSyntax) · .ts extensions in imports · no paths aliases at runtime
```

---

## 27. Expert exercises

18. **Typed event emitter.** Write `class TypedEmitter<Events extends Record<string, unknown[]>>` whose `on(name, listener)` and `emit(name, ...args)` are fully typed, so `emit("order:paid", 42)` errors when the event expects `(orderId: string, amount: number)`. Add compile-time tests with `Expect<Equal<…>>` and deliberate-error tests checked by `tsc`.
19. **Typed path utilities.** Extend `Paths<T>` to include array indices (`"lines.0.sku"`) and write `set(obj, path, value)` whose `value` parameter type is `PathValue<T, P>`. Find the depth at which TS2589 appears for a recursive type of your own and restructure it to be tail-recursive.
20. **Soundness audit.** Turn on `@typescript-eslint/no-explicit-any`, `no-unsafe-assignment`, `no-unsafe-member-access` and `consistent-type-assertions` for a small project, list every violation, and fix each with validation, a type guard, or a brand. Then write one test per §19 row showing your fix catches it.
21. **Brands with validation.** Implement `Email`, `Sku` (6–12 digits) and `Cents` (non-negative integer) brands with smart constructors that throw on invalid input, a `Result`-returning variant, and functions that only accept the branded types. Show that the brands disappear in the emitted JavaScript.
22. **Augment a library.** In topic 26's Express app (converted to TypeScript), augment `Request` with `requestId` and `user`, add a typed `res.locals`, and prove with deliberate-error tests that handlers cannot read `req.user` without narrowing.
23. **Strip-only migration.** Take `enum-demo.ts` and rewrite it to pass `--erasableSyntaxOnly`, then run it with plain `node`. Write down the runtime differences between a numeric `enum` and its `as const` replacement (reverse mappings, iteration).
24. **Checker profiling.** Write a deliberately slow type (a large union crossed with a template literal type, or a deep recursive conditional), measure it with `--extendedDiagnostics` and `--generateTrace`, and speed it up by at least 5×.

---

## Further reading

- TypeScript handbook, "Type Manipulation": https://www.typescriptlang.org/docs/handbook/2/types-from-types.html
- type-challenges (graded type-level exercises): https://github.com/type-challenges/type-challenges
- TypeScript wiki, "Performance": https://github.com/microsoft/TypeScript/wiki/Performance
- TS 5.8 `--erasableSyntaxOnly` and Node type stripping: https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-8.html · https://nodejs.org/api/typescript.html
- "Soundness" in the TypeScript FAQ: https://github.com/microsoft/TypeScript/wiki/FAQ

## Further reading (foundations)

- The TypeScript Handbook: https://www.typescriptlang.org/docs/handbook/intro.html
- TSConfig reference: https://www.typescriptlang.org/tsconfig
- Node.js: Running TypeScript natively: https://nodejs.org/en/learn/typescript/run-natively
- Total TypeScript (free articles and the "Type Transformations" exercises): https://www.totaltypescript.com/
- type-challenges (type-level puzzles): https://github.com/type-challenges/type-challenges
- TypeBox: https://github.com/sinclairzx81/typebox
- typescript-eslint: https://typescript-eslint.io/
