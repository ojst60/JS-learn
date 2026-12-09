// §3.7 The same cycle in ESM. Bindings are live and function declarations are hoisted across the cycle,
// but `const`/`let` exports are in the temporal dead zone until their module has evaluated.
import { fromB, readA } from "./cycle-b.mjs";
export const fromA = "A value";
export function readB() { return fromB; }
console.log("  cycle-a.mjs: fromB =", fromB, "| readA() =", readA());
