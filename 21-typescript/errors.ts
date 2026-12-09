// =====================================================================
// Every line marked ERROR below is a deliberate type error. This file is
// NOT included in tsconfig.json; check it on purpose with:
//   npm run check:errors
// Read each message, match it to the comment, and learn to decode them.
// (Node would happily RUN this file: `node errors.ts` works, because types
//  are erased. That is the whole point: tsc catches what the runtime won't.)
// =====================================================================

export {};   // makes this a module so names don't leak

// 1. TS2322 Type 'string' is not assignable to type 'number'
const n: number = "five";                                   // ERROR

// 2. TS2353 Object literal may only specify known properties ("excess property check")
const u: { name: string } = { name: "Ada", age: 36 };       // ERROR

// 3. TS2345 Argument of type 'string' is not assignable to parameter of type 'number'
function double(x: number): number { return x * 2; }
double("2");                                                // ERROR

// 4. TS18048 'maybe' is possibly 'undefined'
const maybe: string | undefined = Math.random() > 2 ? "x" : undefined;
maybe.length;                                               // ERROR

// 5. TS2339 Property 'x' does not exist on type '{}'
const empty = {};
empty.x;                                                    // ERROR

// 6. TS2304 Cannot find name 'undeclaredName'
console.log(undeclaredName);                                // ERROR

// 7. TS7053 Element implicitly has an 'any' type because expression of type 'string' can't be used to index type
const config = { a: 1 };
const key = "b" as string;
config[key];                                                // ERROR

// 8. TS7006 Parameter 'x' implicitly has an 'any' type (strict / noImplicitAny)
function implicit(x) { return x; }                          // ERROR

// 9. TS2564 Property 'size' has no initializer and is not definitely assigned in the constructor
class Box { size: number; }                                 // ERROR

// 10. TS2339 on a union: Property 'length' does not exist on type 'number' (narrow first!)
function len(v: string | number) { return v.length; }      // ERROR

// 11. TS2345 '"square"' not assignable to never: a non-exhaustive switch caught by assertNever
type Shape = { kind: "circle" } | { kind: "square" };
function assertNever(x: never): never { throw new Error(String(x)); }
function area(s: Shape) {
  switch (s.kind) {
    case "circle": return 1;
    default: return assertNever(s);                        // ERROR: "square" was not handled
  }
}

// 12. TS2322 return type mismatch in an async function
async function fetchCount(): Promise<number> { return "3"; }   // ERROR

// 13. TS2322 strictFunctionTypes: a (string) => void is not assignable where (number) => void is expected
const onNumber: (x: number) => void = (x: string) => {};  // ERROR

// 14. TS2339 Property 'push' does not exist on type 'readonly number[]'
const ro: readonly number[] = [1];
ro.push(2);                                                 // ERROR

// 15. TS2578 Unused '@ts-expect-error' directive (the line below is actually fine)
// @ts-expect-error
const fine: number = 1;                                     // ERROR (the directive itself is the error)

// 16. TS2741 Property 'email' is missing in type '{ id: number; }' but required in type 'User'
interface User { id: number; email: string }
const partial: User = { id: 1 };                            // ERROR

void [n, u, maybe, config, implicit, Box, len, area, fetchCount, onNumber, fine, partial];
