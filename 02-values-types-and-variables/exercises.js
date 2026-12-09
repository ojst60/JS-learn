"use strict";
// =====================================================================
// 02. VALUES, TYPES, AND VARIABLES — exercises
// Run:  node 02-values-types-and-variables/exercises.js
// Full descriptions in README.md §10.
// =====================================================================


// ===================== BEGINNER =====================

// 1. Eight types. Declare one variable per type, print typeof for each.
//    Note the two surprising results in comments.
// TODO
const myStr = "This is a string";
console.log(typeof myStr);
const myNumber = 45;
console.log(typeof myNumber);
const isBoolean = true;
console.log(typeof isBoolean)
const isUndefined = undefined;
console.log(typeof isUndefined)
const isNull = null;
console.log(typeof isNull)
const isSymbol = Symbol("hello")
console.log(typeof isSymbol);
const isBigInt = 5n
console.log(typeof isBigInt)
const myObj = {name: "Julius" }
console.log(typeof myObj)
// The two surprising results are typeof null is object, null is not an object

// // 2. let vs const.
// //    a) declare a let and reassign it
// //    b) declare a const and try to reassign (leave commented, note the error)
// //    c) declare a const holding an array and push into it
// // TODO


// // 3. undefined sources. Produce undefined four different ways and print each.
// // TODO


// // 4. Naming. For each name below, write valid/invalid, and if valid whether
// //    it follows convention for a regular variable.
// //    userName        ->
// //    2ndPlace        ->
// //    _private        ->
// //    $element        ->
// //    my-variable     ->
// //    let             ->
// //    MAX_SIZE        ->
// //    UserAccount     ->
// //    isReady         ->
// //    user name       ->


// // ===================== INTERMEDIATE =====================

// // 5. Copy semantics. Predict the output of each console.log BEFORE running.
// let n1 = 5;
// let n2 = n1;
// n2 = n2 * 2;
// // console.log(n1, n2);          // guess:

// const o1 = { value: 5 };
// const o2 = o1;
// o2.value = o2.value * 2;
// // console.log(o1.value, o2.value);  // guess:

// // Explain in a comment why they differ:
// // TODO


// // 6. Real copy. Make an independent copy of `source` two different ways.
// //    Modify each copy and prove `source` is unchanged.
// const source = [10, 20, 30];
// // TODO


// // 7. Conversions. For each value, predict Number(v), String(v), Boolean(v).
// //    Write your guesses in the comments, then print and compare.
// const values = ["", "0", " 7 ", "abc", 0, -1, null, undefined, [], [5], [1, 2], {}, true];
// // guesses:
// // TODO: print results


// // 8. Null checking. Write isObject(v): true for objects and arrays, false for
// //    null and every primitive. Test against all eight types.
// // TODO


// // ===================== ADVANCED =====================

// // 9. Shared reference bug. Callers of getDefaultSettings() end up corrupting
// //    each other. Run it, find why, explain in a comment, fix it.
// const DEFAULTS = { theme: "light", fontSize: 14 };
// function getDefaultSettings() {
//   return DEFAULTS;
// }
// const userA = getDefaultSettings();
// userA.theme = "dark";
// const userB = getDefaultSettings();
// // console.log(userB.theme);   // expected "light", but prints?
// // Explanation:
// // Fix:
// // TODO


// // 10. Immutability demo. Try to change the first character of a string with
// //     index assignment inside try/catch. Then produce the correct string.
// // TODO


// // 11. typeof edge cases. Predict, then verify.
// //     NaN ->           Infinity ->       [] ->          null ->
// //     undefined ->     class {} ->       Symbol() ->    10n ->
// //     new Number(5) -> Math ->
// // TODO: print them
// // Explain the new Number(5) result:


// // 12. Memory model drawing. After each line executes, draw boxes and arrows
// //     in a comment showing what each variable holds.
// const p = { x: 1 };
// const q = p;
// const r = { x: 1 };
// q.x = 2;
// // Drawing:
// // TODO
