"use strict";
// =====================================================================
// 01. GETTING STARTED — exercises
// Run:  node 01-getting-started/exercises.js
// Write your answers under each TODO. Full descriptions are in README.md §10.
// =====================================================================


// ===================== BEGINNER =====================

// 1. Hello. Print your name, age, and whether you've programmed before,
//    each on its own line.
// TODO


// 2. Multi-arg. Print all three values in one console.log call.
// TODO


// 3. Predict. Write your guess in each comment BEFORE running. Then uncomment.
// console.log(10 / 4);        // guess:
// console.log("10" + 4);      // guess:
// console.log(typeof "10");   // guess:
// console.log(typeof 10);     // guess:


// 4. Table. Fill in three objects and print with console.table.
//    Pattern:  { name: "Ada", score: 95 }
const people = [
  // TODO
];
// console.table(people);


// ===================== INTERMEDIATE =====================

// 5. Deliberate errors. Write one commented-out line for each error type,
//    with a comment explaining why it errors. Uncomment one at a time to confirm.
// SyntaxError:
// ReferenceError:
// TypeError:
// RangeError:


// 6. Timing. Measure how long this loop takes with console.time / timeEnd.
//    Then change the limit to 100 million and measure again.
// TODO: add console.time("...") before and console.timeEnd("...") after
let sum = 0;
for (let i = 0; i < 10_000_000; i++) {
  sum += i;
}


// 7. Group. Print a "Fruits" group with three fruits and a "Vegetables"
//    group with three vegetables using console.group / groupEnd.
// TODO


// 8. Strict mode. Write a line that works in sloppy mode but throws in strict
//    mode (this file IS strict, so leave it commented). Explain in a comment.
// TODO


// ===================== ADVANCED =====================

// 9. ASI trap. Write a short program without semicolons that breaks because of
//    automatic semicolon insertion. Comment how the engine misread it. Then
//    write the fixed version. (Keep the broken version commented out.)
// TODO


// 10. Stack trace reading. Run this, read the trace, then write a comment
//     listing the call chain outermost -> innermost using only the trace.
function loadConfig() {
  parseConfig();
}
function parseConfig() {
  validateConfig();
}
function validateConfig() {
  throw new Error("config is invalid");
}
try {
  loadConfig();
} catch (err) {
  console.log(err.stack);
}
// Call chain from the trace:
// TODO


// 11. REPL vs file. Explain in a comment why `5 + 5` shows 10 in the REPL but
//     `5 + 5;` in a file prints nothing. Use the words expression, statement,
//     and side effect.
// TODO


// 12. Research. Summarise in a comment how Node's console.log handles deeply
//     nested objects and show the fix in code.
// TODO
