// §19 Every block below type-checks under `strict` (tsc reports nothing) and is still wrong at runtime.
// index.js type-checks this file, then runs it with Node's type stripping to show what actually happens.
type Animal = { name: string };
type Dog = Animal & { bark(): string };
type Cat = Animal & { meow(): string };
const results: Record<string, string> = {};
const attempt = (label: string, fn: () => unknown) => { try { results[label] = String(fn()); } catch (e) { results[label] = `${(e as Error).constructor.name}: ${(e as Error).message}`; } };

// 1. Arrays are covariant, so writing through a wider view is allowed
const dogs: Dog[] = [{ name: "Rex", bark: () => "woof" }];
const animals: Animal[] = dogs;
animals.push({ name: "Tom", meow: () => "meow" } as Cat);
attempt("1. array covariance: dogs[1].bark()", () => dogs[1]!.bark());

// 2. Method-syntax parameters are checked bivariantly
interface Handler { handle(animal: Animal): void }
const dogHandler: Handler = { handle(dog: Dog) { dog.bark(); } };
attempt("2. method bivariance: handler for Dog given a Cat", () => dogHandler.handle({ name: "Tom" }));

// 3. Type assertions are trusted, not checked
const fromApi = JSON.parse('{"id": 42}') as { id: string };
attempt("3. assertion: id.toUpperCase()", () => fromApi.id.toUpperCase());

// 4. Excess-property checks only apply to fresh object literals
type Point = { x: number; y: number };
const withExtra = { x: 1, y: 2, z: 3 };
const p: Point = withExtra;
attempt("4. no excess check through a variable: keys", () => Object.keys(p).join(","));

// 5. readonly is shallow and only on that reference
const config: { readonly retries: number } = { retries: 3 };
const writable: { retries: number } = config;
writable.retries = 999;
attempt("5. readonly bypassed through an alias", () => config.retries);

// 6. Optional parameters in callbacks: the caller may pass something else entirely
const parseInts = ["1", "2", "3"].map((s) => parseInt(s));
const parseIntsBroken = ["1", "2", "3"].map(parseInt);
attempt("6. map(parseInt) type is number[] either way", () => `${parseInts.join(",")} vs ${parseIntsBroken.join(",")}`);

// 7. Object.keys returns string[] because objects may have more keys than their type lists
function sumValues(o: Point): number { let s = 0; for (const k of Object.keys(o) as (keyof Point)[]) s += o[k]; return s; }
attempt("7. Object.keys cast: sum of a Point that has extra data", () => sumValues({ x: 1, y: 2, label: "oops" } as unknown as Point));

// 8. any spreads silently
const untyped: any = { amount: "10" };
const total: number = untyped.amount + 5;
attempt("8. any: total + 5", () => `${total} (typeof ${typeof total})`);

console.log(JSON.stringify(results, null, 1));
