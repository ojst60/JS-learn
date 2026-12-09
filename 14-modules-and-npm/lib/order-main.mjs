// §3.7 Evaluation order: dependencies evaluate first (depth-first, in import order), each module once.
import "./order-b.mjs";
import "./order-c.mjs";
import "./order-b.mjs"; // already evaluated: nothing happens
console.log("  order: main");
export const done = true;
