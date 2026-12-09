"use strict";
// =====================================================================
// 16. MAP, SET, WEAKMAP, DATE, JSON, BINARY — exercises
// Run:  node 16-maps-sets-dates-and-json/exercises.js
// Full descriptions in README.md §11.
// =====================================================================

const products = [
  { id: 1, name: "Laptop", category: "tech", price: 1200 },
  { id: 2, name: "Phone", category: "tech", price: 800 },
  { id: 3, name: "Desk", category: "furniture", price: 300 },
  { id: 4, name: "Chair", category: "furniture", price: 150 },
  { id: 5, name: "Lamp", category: "furniture", price: 40 },
  { id: 6, name: "Novel", category: "books", price: 15 },
];


// ===================== BEGINNER =====================

// 1. Map of countries → capitals: add, update, delete, has, size, iterate.
// TODO


// 2. Two identical objects as Map keys (distinct) vs as object keys (stringified).
// TODO


// 3. Word frequency with a Map; top 3.
// TODO


// 4. Set dedupe: numbers; strings case-insensitive; one-line duplicate check.
// TODO


// 5. Set operations built-in and manual for {1,2,3,4} and {3,4,5}.
// TODO


// 6. 25 Dec 2024 18:00 local, three ways. Print getMonth/getDate/getDay + weekday name.
// TODO


// 7. Format today four ways with Intl/toLocale* + local YYYY-MM-DD helper.
// TODO


// 8. JSON round-trip with nested array, Date, undefined, NaN. Note the changes.
// TODO


// ===================== INTERMEDIATE =====================

// 9. Map.groupBy products by category; index by id; category with most products.
// TODO


// 10. class LRU(capacity) with get/set using Map ordering. Test capacity 2.
// TODO


// 11. memoizeByObject(fn) with WeakMap vs Map. Explain the difference.
// TODO


// 12. addDays, addMonths (clamped), daysBetween, startOfWeek (Mon), endOfMonth, isSameDay.
// TODO


// 13. age(birthDate) and daysUntil(monthDayString).
// TODO


// 14. Same instant in UTC, local, Asia/Tokyo, America/New_York. Explain getTimezoneOffset sign.
// TODO


// 15. parseDateSafe(input): ISO or DD/MM/YYYY → Date or null. "31/02/2024" → null.
// TODO


// 16. serialize/deserialize for Map, Set, Date, BigInt, undefined marker. Verify with deepEqual.
// TODO


// 17. Reviver order demo; reviver that deletes keys starting with "_".
// TODO


// ===================== ADVANCED =====================

// 18. class BiMap: one-to-one, getByKey/getByValue, deletes, iterable.
// TODO


// 19. class TupleMap: array keys compared by content.
// TODO


// 20. monthGrid(year, month0) → weeks of Mon–Sun with null padding. Print Nov 2024.
// TODO


// 21. occurrences(rule, from, to) for weekly/monthly rules.
// TODO


// 22. NDJSON parser collecting errors with line numbers; then as a generator.
const ndjson = `{"id":1,"ok":true}
{"id":2,"ok":false}

{"id":3 "broken":true}
{"id":4}`;
// TODO


// 23. Binary: UTF-8 bytes, hex, checksum, base64 round-trip; DataView pack/unpack 9 bytes.
// TODO


// 24. Benchmark Array.includes vs Set.has at sizes 10 / 1000 / 100000.
// TODO
