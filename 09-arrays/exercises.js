"use strict";
// =====================================================================
// 09. ARRAYS — exercises
// Run:  node 09-arrays/exercises.js
// Full descriptions in README.md §18.
// =====================================================================

const users = [
  { id: 1, name: "Ada", age: 36, role: "admin", email: "ada@x.com" },
  { id: 2, name: "Linus", age: 28, role: "user", email: "linus@x.com" },
  { id: 3, name: "Grace", age: 45, role: "user", email: "grace@x.com" },
  { id: 4, name: "Tim", age: 17, role: "guest" },
  { id: 5, name: "Bob", age: 28, role: "admin", email: "bob@x.com" },
];


// ===================== BEGINNER =====================

// 1. CRUD on ["a","b","c"]: push "d", unshift "z", pop, shift, splice "m" at 1.
//    Print array and return value after each step.
// TODO


// 2. Access: first, last (at), middle, out-of-range of [5, 10, 15, 20, 25].
// TODO


// 3. map/filter/reduce on [1..6]: squares, evens, sum; then sum of squares of evens.
// TODO


// 4. find Grace; findIndex of id 3; some under 18; every has email.
// TODO


// 5. Sort [100, 25, 3, 1000, 7] asc and desc. Show bare sort() first.
// TODO


// 6. Sort ["banana", "Apple", "cherry", "apple"] case-insensitive with localeCompare.
// TODO


// 7. Destructure [1,2,3,4,5]: first, skip, third, rest. Swap two variables.
// TODO


// 8. Shallow copy of [1, [2, 3]] shares inner; structuredClone doesn't. Demonstrate.
// TODO


// ===================== INTERMEDIATE =====================

// 9. myMap, myFilter, myReduce, myFind, mySome, myEvery with for loops. Test vs built-ins.
// TODO


// 10. reduce only: max of [3,9,2]; counts of ["a","b","a","c","b","a"];
//     group users by role; flatten [[1,2],[3],[4,5]].
// TODO


// 11. Sort users by age then name; then by role with "admin" first.
// TODO


// 12. Dedupe [1,2,2,3,1,4] two ways. Dedupe users-with-duplicates by id.
const dupes = [...users, { id: 2, name: "Linus", age: 28, role: "user" }];
// TODO


// 13. chunk(arr, size), zip(a, b).
// TODO


// 14. 4x4 grid of zeros, diagonal = 1, print rows. Show the fill shared-row bug.
// TODO


// 15. Fisher-Yates shuffle. Count position of 1 over 10000 shuffles. Compare with sort(random).
// TODO


// 16. Revenue from paid orders with filter/flatMap/reduce.
const orders = [
  { id: 1, customer: "Ada", status: "paid", items: [{ price: 10, qty: 2 }, { price: 5, qty: 1 }] },
  { id: 2, customer: "Bob", status: "pending", items: [{ price: 100, qty: 1 }] },
  { id: 3, customer: "Ada", status: "paid", items: [{ price: 3, qty: 10 }] },
];
// expected: 55
// TODO


// 17. transpose(grid), rotate90(grid), spiral(grid).
const grid = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
];
// spiral -> [1,2,3,6,9,8,7,4,5]
// TODO


// ===================== ADVANCED =====================

// 18. Stable sort proof with 20 { group, order } objects.
// TODO


// 19. lowerBound, upperBound; count occurrences in O(log n).
// TODO


// 20. twoSum(nums, target) O(n) with Map; threeSum(nums) unique triplets summing to 0.
// TODO


// 21. maxSubarraySum(arr, k) sliding window; longestUniqueSubstring(s).
// TODO


// 22. mergeIntervals([[1,3],[2,6],[8,10],[15,18]]) -> [[1,6],[8,10],[15,18]]
// TODO


// 23. Kadane: maxSubarray([-2,1,-3,4,-1,2,1,-5,4]) -> 6
// TODO


// 24. insertAt, removeAt, updateAt, move: all immutable.
// TODO


// 25. deepEqual(a, b) for nested arrays/objects. Handle NaN, key order, null vs undefined.
// TODO


// 26. Three differences between [1, , 3] and [1, undefined, 3].
// TODO
