// Deliberate type errors for the expert layer. index.js type-checks this file and prints each error.
// Each line marked `// EXPECT TSxxxx` must produce that error code.

// §20 Branded types: structurally identical strings that must not be mixed
type Brand<T, B extends string> = T & { readonly __brand: B };
type UserId = Brand<string, "UserId">;
type OrderId = Brand<string, "OrderId">;
const userId = (s: string): UserId => s as UserId;            // the ONLY place a cast is allowed: a smart constructor
const orderId = (s: string): OrderId => s as OrderId;
function cancelOrder(id: OrderId): void { void id; }
cancelOrder(orderId("o-1"));
cancelOrder(userId("u-1"));                                   // EXPECT TS2345
cancelOrder("o-2");                                           // EXPECT TS2345

// §24 Variance annotations: `in`/`out` make the intended variance explicit and checked
interface Producer<out T> { get(): T }
interface Consumer<in T> { accept(value: T): void }
declare let animalProducer: Producer<{ name: string }>;
declare let dogProducer: Producer<{ name: string; bark(): void }>;
animalProducer = dogProducer;                                 // fine: producers are covariant
dogProducer = animalProducer;                                 // EXPECT TS2322
declare let animalConsumer: Consumer<{ name: string }>;
declare let dogConsumer: Consumer<{ name: string; bark(): void }>;
dogConsumer = animalConsumer;                                 // fine: consumers are contravariant
animalConsumer = dogConsumer;                                 // EXPECT TS2322
interface WrongVariance<out T> { accept: (value: T) => void } // EXPECT TS2636
interface UncheckedVariance<out T> { accept(value: T): void } // no error: METHOD syntax is bivariant, so the wrong `out` slips through

// Instantiation depth: the checker stops runaway recursion
type Countdown<N extends unknown[]> = N extends [] ? "done" : Countdown<[...N, unknown]>;
type Forever = Countdown<[unknown]>;                          // EXPECT TS2589

// exactOptionalPropertyTypes (enabled for this file by index.js): "optional" means "may be absent", not "may be undefined"
interface Settings { theme?: "light" | "dark" }
const explicitUndefined: Settings = { theme: undefined };     // EXPECT TS2375

export {};
