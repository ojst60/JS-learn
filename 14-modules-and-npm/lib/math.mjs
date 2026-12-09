// ES module. Loaded with import. Always strict mode (no "use strict" needed).

// Named exports, inline
export function add(a, b) { return a + b; }
export const PI = 3.14159;

// Declare, then export a list (with a rename)
function multiply(a, b) { return a * b; }
function divide(a, b) { return a / b; }
export { multiply, divide as div };

// Default export: one per module
export default function subtract(a, b) { return a - b; }

// Private
function secret() { return "not exported"; }

console.log("  [math.mjs] module body executed");
