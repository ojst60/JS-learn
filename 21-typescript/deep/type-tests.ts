// Compile-time tests: if `tsc` reports no errors for this file, every assertion below holds.
// Expect<Equal<A, B>> only type-checks when A and B are identical types.
export type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
export type Expect<T extends true> = T;

// ---------------------------------------------------------------------
// §18 Type-level programming
// ---------------------------------------------------------------------
// Recursive transforms
type DeepReadonly<T> = T extends (...args: never[]) => unknown ? T : T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;
type DeepPartial<T> = T extends object ? { [K in keyof T]?: DeepPartial<T[K]> } : T;

interface Order { id: string; customer: { name: string; address: { city: string; postcode: string } }; lines: { sku: string; qty: number }[] }

type _deepReadonly = Expect<Equal<DeepReadonly<{ a: { b: number[] } }>, { readonly a: { readonly b: readonly number[] } }>>;
type _deepPartial = Expect<Equal<DeepPartial<{ a: { b: number } }>, { a?: { b?: number } }>>;

// All dot-paths of an object type, and the type at a path
type Paths<T> = T extends object ? { [K in keyof T & string]: T[K] extends readonly unknown[] ? K : T[K] extends object ? K | `${K}.${Paths<T[K]>}` : K }[keyof T & string] : never;
type PathValue<T, P extends string> = P extends `${infer Head}.${infer Rest}` ? (Head extends keyof T ? PathValue<T[Head], Rest> : never) : P extends keyof T ? T[P] : never;

type _paths = Expect<Equal<Paths<Order>, "id" | "customer" | "customer.name" | "customer.address" | "customer.address.city" | "customer.address.postcode" | "lines">>;
type _pathValue = Expect<Equal<PathValue<Order, "customer.address.city">, string>>;

function get<T, P extends Paths<T>>(obj: T, path: P): PathValue<T, P> {
  return path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], obj) as PathValue<T, P>;
}
declare const order: Order;
const city = get(order, "customer.address.city");
type _getReturn = Expect<Equal<typeof city, string>>;

// Parse route parameters out of a string literal type
type RouteParams<S extends string> = S extends `${string}:${infer Param}/${infer Rest}` ? { [K in Param | keyof RouteParams<`/${Rest}`>]: string } : S extends `${string}:${infer Param}` ? { [K in Param]: string } : {};
type _route = Expect<Equal<RouteParams<"/users/:userId/orders/:orderId">, { userId: string; orderId: string }>>;
type _noParams = Expect<Equal<RouteParams<"/health">, {}>>;

// Variadic tuples
type Head<T extends readonly unknown[]> = T extends readonly [infer H, ...unknown[]] ? H : never;
type Tail<T extends readonly unknown[]> = T extends readonly [unknown, ...infer R] ? R : [];
type Reverse<T extends readonly unknown[]> = T extends readonly [infer H, ...infer R] ? [...Reverse<R>, H] : [];
type _head = Expect<Equal<Head<[1, 2, 3]>, 1>>;
type _tail = Expect<Equal<Tail<[1, 2, 3]>, [2, 3]>>;
type _reverse = Expect<Equal<Reverse<[1, "a", true]>, [true, "a", 1]>>;
type _length = Expect<Equal<[1, 2, 3]["length"], 3>>;

// Arithmetic by counting tuple lengths
type BuildTuple<N extends number, Acc extends unknown[] = []> = Acc["length"] extends N ? Acc : BuildTuple<N, [...Acc, unknown]>;
type Add<A extends number, B extends number> = [...BuildTuple<A>, ...BuildTuple<B>]["length"];
type _add = Expect<Equal<Add<20, 22>, 42>>;

// Distribution over unions, and how to stop it
type ToArray<T> = T extends unknown ? T[] : never;
type ToArrayNonDistributive<T> = [T] extends [unknown] ? T[] : never;
type _dist = Expect<Equal<ToArray<string | number>, string[] | number[]>>;
type _nodist = Expect<Equal<ToArrayNonDistributive<string | number>, (string | number)[]>>;

// ---------------------------------------------------------------------
// §21 Inference controls
// ---------------------------------------------------------------------
function roles<const T extends readonly string[]>(list: T): T { return list; }
const r = roles(["admin", "editor"]);
type _constParam = Expect<Equal<typeof r, readonly ["admin", "editor"]>>;

function plainRoles<T extends readonly string[]>(list: T): T { return list; }
const pr = plainRoles(["admin", "editor"]);
type _withoutConst = Expect<Equal<typeof pr, string[]>>;

function pick<T extends string>(options: T[], fallback: NoInfer<T>): T { return options[0] ?? fallback; }
const chosen = pick(["sm", "md", "lg"], "md");
type _noInfer = Expect<Equal<typeof chosen, "sm" | "md" | "lg">>;

const palette = { primary: "#0055ff", danger: "#d00" } satisfies Record<string, `#${string}`>;
type _satisfiesKeepsLiteralKeys = Expect<Equal<keyof typeof palette, "primary" | "danger">>;
const annotated: Record<string, `#${string}`> = { primary: "#0055ff" };
type _annotationWidens = Expect<Equal<keyof typeof annotated, string>>;

export {};
