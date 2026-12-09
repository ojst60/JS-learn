"use strict";
// CommonJS module. Loaded with require().

function add(a, b) { return a + b; }
function multiply(a, b) { return a * b; }
const PI = 3.14159;

// A private helper: not exported, invisible to importers
function secret() { return "you can't see me"; }

console.log("  [math.cjs] module body executed");   // runs ONCE, on first require

module.exports = { add, multiply, PI };
