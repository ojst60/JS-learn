"use strict";
// =====================================================================
// 08. SCOPE AND CLOSURES — exercises
// Run:  node 08-scope-and-closures/exercises.js
// Full descriptions in README.md §14.
// =====================================================================


// ===================== BEGINNER =====================

// 1. Predict scope. Write what each console.log prints (or which error) BEFORE running.
const a = "A-global";
function one() {
  const b = "B-one";
  function two() {
    const c = "C-two";
    console.log(a, b, c);        // guess:
  }
  two();
  // console.log(c);             // guess:
}
one();
// console.log(b);               // guess:


// 2. Block scope: let, const, var inside a block; show visibility after.
// TODO


// 3. Hoisting: use a function, a var, and a let before their declaration lines.
//    Record the result of each in a comment.
// TODO


// 4. TDZ proof: inner console.log throws instead of finding outer variable. Explain.
// TODO


// 5. Shadowing: outer variable shadowed inside a function; print both.
// TODO


// 6. makeCounter(): two independent counters.
// TODO


// ===================== INTERMEDIATE =====================

// 7. Loop problem: var + setTimeout prints 3 3 3. Fix with let, IIFE, and
//    setTimeout's extra argument: setTimeout(fn, 0, i).
// TODO


// 8. makeAccount(initial): deposit, withdraw, getBalance, history(). All private.
// TODO


// 9. once(fn). Call a wrapped "initialized" logger five times.
// TODO


// 10. memoize(fn) exposing .hits and .misses on the returned function.
// TODO


// 11. debounce(fn, ms) and throttle(fn, ms). Test as described in README.
// TODO


// 12. nextId() via IIFE: "id-1", "id-2", ...
// TODO


// 13. Show closure seeing a later value; then capture a snapshot instead.
// TODO


// ===================== ADVANCED =====================

// 14. todoList module via IIFE: add, complete, remove, list (returns copies), stats.
//     Prove the internal array can't be modified from outside.
// TODO


// 15. makeIterator(arr): next() -> { value, done }, reset(). No generators.
// TODO


// 16. rateLimit(fn, maxCalls, windowMs): rolling window; extra calls return null.
// TODO


// 17. Scope chain diagram for the innermost function below (in a comment).
function alpha() {
  const p = 1;
  function beta() {
    const q = 2;
    const p = 10;
    function gamma() {
      const r = 3;
      return p + q + r;     // which p?
    }
    return gamma();
  }
  return beta();
}
console.log("alpha():", alpha());   // 15
// Diagram:
// TODO


// 18. Memory leak demo with process.memoryUsage(). Run: node --expose-gc <file>.
// TODO


// 19. Stack with private storage: closure factory vs class with #items. Compare memory.
// TODO


// 20. A snippet that prints differently under dynamic vs lexical scoping. Annotate both.
// TODO
