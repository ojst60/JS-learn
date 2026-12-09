// Run by index.js with: node --trace-opt --trace-deopt optimize.js
// A hot function with stable types gets optimised; a call with a new type invalidates the assumption.
function add(a, b) {
  return a + b;
}
let sum = 0;
for (let i = 0; i < 300000; i++) sum = add(sum, 1) % 1000; // always small integers
add("x", "y"); // strings: the optimised code's assumption ("a and b are small integers") is wrong → deoptimise
console.log("sum", sum);
