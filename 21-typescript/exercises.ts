// =====================================================================
// 21. TYPESCRIPT — exercises
// Run:          node 21-typescript/exercises.ts
// Type-check:   npm run check   (this file is included; keep it compiling)
// Full descriptions in README.md §17.
// =====================================================================

export {};


// ===================== BEGINNER =====================

// 1. Annotate. Add explicit types to these (parameters, return types, variables).
//    Then remove the ones TypeScript can infer and note which were necessary.
// TODO
// function total(prices, taxRate) { return prices.reduce((s, p) => s + p, 0) * (1 + taxRate); }


// 2. Model a user: interface User { id, name, email, age?, roles: readonly string[] }.
//    Create two valid users and show (in comments) three invalid ones with the TS error code each would produce.
// TODO


// 3. Union + literal types: type PaymentMethod = "card" | "paypal" | "applepay";
//    function fee(method: PaymentMethod, amount: number): number. Call it with a wrong string in a comment.
// TODO


// 4. Optional vs undefined vs null: write greet(name?: string), greet2(name: string | undefined),
//    greet3(name: string | null). Call each with every allowed argument and note the differences.
// TODO


// 5. Tuples: function minMax(nums: number[]): [min: number, max: number]. Destructure the result with types.
// TODO


// 6. `as const`: define HTTP_STATUS = { OK: 200, NOT_FOUND: 404 } as const and a type StatusCode from it.
//    Write isStatusCode(n: number): n is StatusCode.
// TODO


// 7. Arrays and objects: type Product { sku: string; price: number; tags: string[] };
//    write cheapest(products: Product[]): Product | undefined and explain why `| undefined`.
// TODO


// ===================== INTERMEDIATE =====================

// 8. Discriminated union for API results:
//    type Result<T> = { ok: true; value: T } | { ok: false; error: string }
//    Write safeDivide(a, b): Result<number> and a consumer that narrows with `if (r.ok)`.
// TODO


// 9. Exhaustive switch: type Action = { type: "add"; item: string } | { type: "remove"; id: number } | { type: "clear" }
//    reducer(state: string[], action: Action): string[] with assertNever in default.
//    Add a fourth action type and watch tsc point at the switch.
// TODO


// 10. Type predicate: isNonEmptyString(x: unknown): x is string. Use it to filter unknown[] to string[].
// TODO


// 11. Generics: implement pluck<T, K extends keyof T>(items: T[], key: K): T[K][]
//     and unique<T>(items: T[]): T[]. Verify the inferred return types in your editor.
// TODO


// 12. Utility types: from interface Config { host: string; port: number; debug: boolean; token: string }
//     derive PublicConfig (no token), PartialConfig, ReadonlyConfig, and ConfigKeys without rewriting fields.
// TODO


// 13. Typed event emitter: class Emitter<Events extends Record<string, unknown[]>> with
//     on<K extends keyof Events>(name: K, fn: (...args: Events[K]) => void) and emit<K>(name: K, ...args: Events[K]).
//     Use it with type UserEvents = { login: [userId: number]; logout: [] }.
// TODO


// 14. unknown in catch: write loadJson(text: string): unknown and a caller that narrows the caught
//     error with instanceof SyntaxError, logs e.message, and rethrows anything else.
// TODO


// 15. Declaration merging / global augmentation: declare global { interface Window { __APP_VERSION__?: string } }
//     (use `var` on globalThis in Node) and read it safely.
// TODO


// ===================== ADVANCED =====================

// 16. Mapped + conditional: type DeepPartial<T> that recurses into objects but leaves arrays and functions alone.
//     Prove it with a nested config object and a wrong assignment in a comment.
// TODO


// 17. Template literal types: type CssVar = `--${string}`; function setVar(name: CssVar, value: string).
//     Then type Getter<T> = { [K in keyof T as `get${Capitalize<K & string>}`]: () => T[K] } and implement
//     makeGetters<T extends object>(obj: T): Getter<T>.
// TODO


// 18. infer: write type FirstArg<F> = F extends (first: infer A, ...rest: any[]) => any ? A : never
//     and type PromiseValue<P> (without Awaited). Test both with type-level assertions:
//     const check1: FirstArg<(a: string, b: number) => void> = "ok";
// TODO


// 19. Branded types: type UserId = string & { readonly __brand: "UserId" }; function userId(s: string): UserId.
//     Show that a plain string is rejected where UserId is required, in a comment with the error code.
// TODO


// 20. Overloads vs union: write `createElement` with overloads for "a" → HTMLAnchorElement-like and
//     "div" → HTMLDivElement-like (use your own small interfaces). Then rewrite it with a generic + lookup type
//     (type TagMap = { a: ...; div: ... }; <K extends keyof TagMap>(tag: K) => TagMap[K]). Compare.
// TODO


// 21. Schema → type: extend the §12 mini-validator from index.ts with arr<T>(item: Schema<T>) and
//     optional<T>(item: Schema<T>) combinators, so that
//     obj({ id: num, tags: arr(str), nickname: optional(str) }) infers { id: number; tags: string[]; nickname?: string }.
// TODO


// 22. Migrate JS → TS: copy 19-testing-debugging-and-tooling/calculator.js here as calculator.ts,
//     add types with strict on, and make `greeting`'s injected `now` option fully typed. Then write
//     a .d.ts for the ORIGINAL calculator.js so it can be imported from TS without changing it.
// TODO


// 23. Type-level test: implement type Equal<A, B> and type Expect<T extends true> = T, and write
//     five compile-time assertions for your DeepPartial, FirstArg, and Getter types.
// TODO
