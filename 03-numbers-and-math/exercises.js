"use strict";
// =====================================================================
// 03. NUMBERS AND MATH — exercises
// Run:  node 03-numbers-and-math/exercises.js
// Full descriptions in README.md §14.
// =====================================================================


// ===================== BEGINNER =====================

// 1. Arithmetic. Print: area of circle r=7, 2**16, 100 % 7, floor(17/5).
// TODO


// 2. Even or odd. For each number print "<n> is even" or "<n> is odd".
const numbers = [0, 1, 2, 15, 22, -7, 100];
// TODO


// 3. Conversions. Convert each with Number, parseInt(…,10), parseFloat.
//    Print a console.table with columns: input, Number, parseInt, parseFloat.
const inputs = ["42", "42.9px", "abc", ""];
// TODO


// 4. Minutes. Convert 500 minutes to "8 hours 20 minutes".
const totalMinutes = 500;
// TODO


// 5. Dice. Write rollDie() -> integer 1..6. Roll 10 times and print.
// TODO


// ===================== INTERMEDIATE =====================

// 6. Float trap. Show three calculations with surprising floating point
//    results, then show the correct way to compare each.
// TODO


// 7. Rounding function. roundTo(value, decimals) -> number.
//    Must give roundTo(1.005, 2) === 1.01 and roundTo(2.5, 0) === 3.
// TODO


// 8. Random in range. randomInt(min, max) inclusive, randomFloat(min, max).
//    Count the results of randomInt(1, 3) over 10000 calls and print the counts.
// TODO


// 9. Digit operations using only arithmetic (no strings):
//    digitCount(1234) -> 4, sumDigits(1234) -> 10, reverseNumber(1234) -> 4321
// TODO


// 10. NaN hunting. usableNumbers(arr) returns only finite numbers.
const mixed = [1, "2", NaN, null, 3.5, undefined, Infinity, "abc", -0, 7];
// expected: [1, 3.5, -0, 7]
// TODO


// 11. Formatting. Format 1234567.891 four ways (see README).
// TODO


// ===================== ADVANCED =====================

// 12. Safe integer boundary. Prove MAX_SAFE_INTEGER + 1 === MAX_SAFE_INTEGER + 2.
//     Explain why in a comment. Then do it correctly with BigInt.
// TODO


// 13. Money. Store cents as integers. Implement:
//     add(aCents, bCents), multiply(cents, rate), format(cents) -> "$12.34"
//     Show 0.1 + 0.2 dollars == exactly 0.3 dollars.
// TODO


// 14. True modulo. mod(a, n) mathematical modulo. Then wrapIndex(i, length).
//     Demonstrate cycling through ["a","b","c"] from index -5 to 5.
// TODO


// 15. Base conversion without toString(radix) or parseInt.
//     toBase(255, 16) -> "ff", fromBase("ff", 16) -> 255. Verify against built-ins.
// TODO


// 16. Statistics. mean, median, mode (array, may be several), variance, stddev.
//     Handle empty arrays.
const data = [2, 4, 4, 4, 5, 5, 7, 9];
// TODO


// 17. Floating point explorer. Print the exact expansion of 0.1, 0.2, 0.3.
//     Explain why 0.1 + 0.2 !== 0.3 but 0.5 + 0.25 === 0.75.
// TODO
