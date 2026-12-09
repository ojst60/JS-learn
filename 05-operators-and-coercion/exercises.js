"use strict";
// =====================================================================
// 05. OPERATORS AND COERCION — exercises
// Run:  node 05-operators-and-coercion/exercises.js
// Full descriptions in README.md §13.
// =====================================================================


// ===================== BEGINNER =====================

// 1. Predict equality. Fill in guesses, then print to verify.
//    pair                ==      ===
//    5, "5"              ?       ?
//    0, ""               ?       ?
//    null, undefined     ?       ?
//    null, 0             ?       ?
//    "", "0"             ?       ?
//    NaN, NaN            ?       ?
//    [], []              ?       ?
//    true, 1             ?       ?
// TODO: print each


// 2. Predict logical. Guess, then print.
//    0 || "a"        ->
//    "" && "b"       ->
//    null ?? 0       ->
//    0 ?? 5          ->
//    "x" && "y"      ->
//    false || null   ->
//    1 && 2 && 3     ->
//    1 || 2 || 3     ->
// TODO


// 3. grade(score) with only ternaries: A 90+, B 80+, C 70+, else F.
// TODO


// 4. Defaults. Show || gives wrong defaults for opts.retries and opts.name,
//    and ?? gives the right ones.
const opts = { retries: 0, name: "" };
// TODO


// 5. Precedence. Rewrite each with explicit parentheses (same result).
//    a + b * c       ->
//    a || b && c     ->
//    !a === b        ->
//    a ** b ** c     ->
//    a - b - c       ->
//    typeof a + b    ->


// ===================== INTERMEDIATE =====================

// 6. Coercion tables. Print Boolean/Number/String for each value. Predict first.
const values = [0, 1, "", "0", "1", " ", null, undefined, NaN, [], [0], [1, 2], {}, true, false];
// TODO


// 7. plus(a, b): reproduce the + operator for primitives WITHOUT using + on
//    a and b directly. Decide concat vs add by the rules, then use
//    String(a).concat(String(b)) or Number(a) + Number(b).
//    Test against real + for 10 pairs.
// TODO


// 8. Safe access with ?. and ??.
const user = {
  profile: { address: { city: "Lagos" } },
  tags: [],
};
// a) city with default "N/A"
// b) call user.getName if it exists
// c) first tag safely, default "none"
// TODO


// 9. Logical assignment. Use ??=, ||=, &&= once each on config and explain
//    in a comment why each property gets that operator.
const config = { timeout: undefined, label: "", debug: true };
// TODO


// 10. Short-circuit side effects. Predict which calls print, then run.
function log(v) {
  console.log("  log(", v, ")");
  return v;
}
// log(0) && log(1);        prints:
// log(1) && log(2);        prints:
// log(0) || log(1);        prints:
// log(1) || log(2);        prints:
// log(null) ?? log(3);     prints:
// log(0) ?? log(4);        prints:
// TODO: uncomment and run


// ===================== ADVANCED =====================

// 11. Explain the weird ones step by step in comments, then verify.
//     [] + {}
//     [] == ![]
//     "b" + "a" + +"a" + "a"
//     [1,2] + [3,4]
//     null >= 0  vs  null == 0
//     [10, 9, 1].sort()
// TODO


// 12. looseEquals(a, b): reproduce == for primitives (ignore objects).
//     Test against real == on 20+ pairs.
// TODO


// 13. Evaluator for "2 + 3 * 4 - 1" respecting precedence, no eval.
//     Then extend to support parentheses: "(2 + 3) * 4".
// TODO


// 14. isTruthy(v) without !, Boolean, if, ternary, &&, ||, ??.
//     Two different implementations.
// TODO


// 15. ToPrimitive. Object with valueOf and toString; show which is called for
//     obj + 1, `${obj}`, obj * 2, obj == "x", String(obj), obj > 5.
//     Then add [Symbol.toPrimitive](hint) and show it overrides both.
// TODO
