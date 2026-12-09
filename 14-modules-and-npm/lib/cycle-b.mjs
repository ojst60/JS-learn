import { fromA, readB } from "./cycle-a.mjs";
export const fromB = "B value";
export function readA() { return fromA; }
console.log("  cycle-b.mjs: typeof readB =", typeof readB, "(function declarations exist before evaluation)");
try {
  console.log("  cycle-b.mjs: fromA =", fromA);
} catch (err) {
  console.log("  cycle-b.mjs: reading fromA →", err.constructor.name, "(temporal dead zone: cycle-a.mjs has not evaluated yet)");
}
