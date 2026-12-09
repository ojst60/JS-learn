"use strict";
// =====================================================================
// 10. OBJECTS — exercises
// Run:  node 10-objects/exercises.js
// Full descriptions in README.md §19.
// =====================================================================

const inventory = { apples: 10, pears: 0, plums: 25, kiwis: 7 };
const user = {
  name: "Ada",
  email: "ada@x.com",
  address: { city: "London", zip: "N1" },
};
const prices = { apple: 1.5, pear: 2, melon: 12, grape: 8 };
const people = [
  { id: 1, name: "Ada", city: "London", age: 36 },
  { id: 2, name: "Linus", city: "Helsinki", age: 28 },
  { id: 3, name: "Grace", city: "London", age: 45 },
  { id: 4, name: "Tim", city: "Helsinki", age: 17 },
];


// ===================== BEGINNER =====================

// 1. book object; print fields with dot and bracket (variable key).
// TODO


// 2. Add rating, update year, delete genres. Check with `in` before/after.
// TODO


// 3. Shorthand + computed keys.
const id = 7, name = "Widget", field = "status";
// TODO


// 4. Print "item: count" from inventory; total with Object.values + reduce.
// TODO


// 5. Destructure user: name, email->contact, phone default "n/a", nested city.
// TODO


// 6. wallet with chainable deposit/withdraw.
// TODO


// 7. JSON round-trip with Date, undefined, function, nested array. Print survivors.
// TODO


// ===================== INTERMEDIATE =====================

// 8. Transform prices: +20%, under 10, inverted, array of { name, price }.
// TODO


// 9. applySettings(userSettings) with deep-merged display and audio.
const defaultSettings = {
  theme: "light",
  display: { width: 1920, height: 1080, fullscreen: false },
  audio: { volume: 80, muted: false },
};
// applySettings({ display: { fullscreen: true } }) must keep width/height.
// TODO


// 10. Shallow vs deep copy of nested object. Demonstrate.
// TODO


// 11. rectangle with area getter, perimeter getter/setter, read-only isSquare.
// TODO


// 12. Descriptors: visible id, hidden createdAt, read-only type. Prove each.
// TODO


// 13. deepFreeze(obj). Show nested mutation throws.
// TODO


// 14. Group people by city; index by id; city -> average age.
// TODO


// 15. safeParse(text, fallback).
// TODO


// ===================== ADVANCED =====================

// 16. deepEqual with 10+ test cases (nested, NaN, null/undefined, key order, Dates).
// TODO


// 17. deepMerge(target, ...sources): recursive for plain objects, arrays replaced, no mutation.
// TODO


// 18. get(obj, "a.b.c", default) and set(obj, "a.b.c", value) with array indexes.
// TODO


// 19. Prototype pollution: show JSON.parse is safe, naive merge is not, fix deepMerge.
//     Clean up: delete Object.prototype.polluted
// TODO


// 20. observe(obj, callback): getter/setter copy that reports changes.
// TODO


// 21. flatten / unflatten with dot paths; arrays round-trip.
// TODO


// 22. Object vs Map benchmark: 1M string keys, then integer-like keys.
// TODO


// 23. Money with toJSON { "$money": "42.00 USD" } and a reviver. Round-trip an order.
// TODO
