"use strict";
// =====================================================================
// 19. TESTING, DEBUGGING, AND TOOLING — exercises
// Run:  node 19-testing-debugging-and-tooling/exercises.js
// Tests go in NEW *.test.js files in this folder:
//       node --test "19-testing-debugging-and-tooling/*.test.js"
// Full descriptions in README.md §16.
// =====================================================================


// ===================== BEGINNER =====================

// 1. Extend calculator.test.js: subtract, multiply, divide (zero → RangeError /zero/).
// (in calculator.test.js)

// 2. Break add, run tests, read output, fix.
// (in calculator.js)

// 3. stack.js + stack.test.js with describe/beforeEach, 6+ tests.
// (new files)

// 4. slugify.js + slugify.test.js with edge cases.
// (new files)

// 5. delayedDouble / fetchOrThrow async tests; see what a missing await does.
// (new files)

// 6. Console debugging. This function returns the wrong total. Find the bug with
//    console.log({...}) / console.table only, fix it, explain in a comment.
function invoiceTotal(lines, taxRate) {
  let subtotal = 0;
  for (const line of lines) {
    subtotal += line.price * line.qty;
  }
  const discounted = lines.filter(l => l.discount).reduce((s, l) => s + l.price * l.discount, 0);
  const taxed = (subtotal - discounted) * taxRate;
  return subtotal - discounted + taxed;
}
const lines = [
  { item: "Widget", price: 10, qty: 3, discount: 0.1 },
  { item: "Gadget", price: 25, qty: 1 },
  { item: "Gizmo", price: 4, qty: 5, discount: 0.5 },
];
console.log("invoiceTotal:", invoiceTotal(lines, 0.2));   // prints 86.4 — but by hand it should be 74.40:
//   subtotal 30 + 25 + 20 = 75; a discount is a fraction of the whole LINE (30×0.1 = 3, 20×0.5 = 10) = 13;
//   taxable 62; with 20% tax → 74.40.
// Find why the code gets 86.4 using console.log({ ... }) and console.table inside the function.
// Explanation:
// TODO


// ===================== INTERMEDIATE =====================

// 7. notifyAll spy test with mock.fn: call count, args, inactive skipped.
// (new test file)

// 8. greeting with injected now; generateId with injected random.
// TODO (implement here, test in a new file)


// 9. debounce / throttle with t.mock.timers.
// TODO


// 10. Cache.get(key, loader) with t.mock.method proving loader runs once.
// TODO


// 11. TDD parseDuration("1h 30m 15s") → 5415. Tests first.
// TODO


// 12. Debugger session: put `debugger;` in this loop, run `node inspect`, step with n, inspect in repl.
let acc = 0;
for (let i = 1; i <= 5; i++) {
  // debugger;
  acc += i * i;
}
console.log("acc:", acc);
// Three useful things I saw:
// TODO


// 13. Lint + format in a scratch folder. Notes:
// TODO


// 14. wc.js with parseArgs (-l -w -c --json). Test the counting functions.
// (new files)


// ===================== ADVANCED =====================

// 15. HTTP server module + tests with fetch on port 0.
// (new files)

// 16. assertMatchesSnapshot(t, value) with __snapshots__ and UPDATE_SNAPSHOTS=1.
// (new files)

// 17. Property-based tests for your own sort(arr).
// (new files)

// 18. Coverage: find and cover an uncovered branch.
// (notes)

// 19. bench(name, fn, { iterations, warmup }) → min/median/mean. Compare includes vs Set.has, loops.
// TODO


// 20. // @ts-check + JSDoc on calculator.js; confirm a type error is flagged.
// (in calculator.js)

// 21. Flaky test: write, observe over 20 runs, fix with injection/fake timers.
// (new files)

// 22. Manual mutation testing on parseDuration.
// (notes)
