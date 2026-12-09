"use strict";
// =====================================================================
// 07. FUNCTIONS — exercises
// Run:  node 07-functions/exercises.js
// Full descriptions in README.md §15.
// =====================================================================


// ===================== BEGINNER =====================

// 1. square(x) as declaration, expression, and arrow. Call each.
// TODO


// 2. greet(name = "World", punctuation = "!"). Call with 0, 1, 2 args, and undefined first.
// TODO


// 3. average(...nums) -> mean, 0 for no args.
// TODO


// 4. doubleReturn(x) vs doublePrint(x). Assign results, print, explain.
// TODO


// 5. stats(arr) -> { min, max, sum }. Destructure the result.
// TODO


// 6. Pass by value: function that changes a number and an array; show what caller sees.
// TODO


// 7. applyTwice(f, x) -> f(f(x)). Test with x => x + 3 and x => x * x.
// TODO


// ===================== INTERMEDIATE =====================

// 8. makeCounter(): returns a function giving 1, 2, 3... Two independent counters.
// TODO


// 9. createUser({ name, age = 18, role = "user", active = true } = {}).
// TODO


// 10. myFilter(arr, pred), myMap(arr, fn), myReduce(arr, fn, initial) without built-ins.
// TODO


// 11. compose(...fns), pipe(...fns). Build slugify from trim, toLowerCase, replaceSpaces.
// TODO


// 12. Recursive factorial, sumArray, reverseString, countdown. Comment the base cases.
// TODO


// 13. fib(n) naive, memoized, iterative. Time each for n = 35.
// TODO


// 14. Rewrite addToCart as pure. Explain a bug the impure version could cause.
function addToCartImpure(cart, item) {
  cart.push(item);
  return cart;
}
// TODO


// 15. Three arrow mistakes with comments: object literal without parens,
//     using arguments, using new.
// TODO


// ===================== ADVANCED =====================

// 16. memoize(fn) for multiple primitive args. Prove the second call is fast.
// TODO


// 17. once(fn) and debounce(fn, ms). Test debounce with setTimeout.
// TODO


// 18. curry(fn) using fn.length: curry(f)(1)(2)(3) === curry(f)(1, 2)(3) === 6.
// TODO


// 19. flatten(arr) recursive for any depth; deepCount(obj) counts all primitives.
// TODO


// 20. Tree: sumTree, maxDepth, find(tree, predicate), toList(tree).
const tree = {
  value: 1,
  children: [
    { value: 2, children: [{ value: 4, children: [] }, { value: 5, children: [] }] },
    { value: 3, children: [{ value: 6, children: [] }] },
  ],
};
// TODO


// 21. Iterative flatten with explicit stack. Build 100000-deep nesting, show
//     recursive version crashes and yours works.
// TODO


// 22. partial(fn, ...args) with a placeholder `_`: partial(divide, _, 2)(10) -> 5.
const _ = Symbol("placeholder");
// TODO


// 23. describe(fn) -> { name, paramCount, isArrow, source }.
// TODO
