"use strict";
// =====================================================================
// 15. ITERATORS, GENERATORS, AND SYMBOLS — exercises
// Run:  node 15-iterators-generators-and-symbols/exercises.js
// Full descriptions in README.md §8.
// =====================================================================

const { EventEmitter } = require("node:events");
const sleep = ms => new Promise(r => setTimeout(r, ms));


// ===================== BEGINNER =====================

// 1. Two symbols, same description, different. Symbol key hidden from keys/JSON/for-in.
// TODO


// 2. Symbol.for equality; Symbol.keyFor behaviour.
// TODO


// 3. Manual iteration of an array iterator with next().
// TODO


// 4. range(from, to) with hand-written [Symbol.iterator] (no generator).
// TODO


// 5. range with a generator method and optional step.
// TODO


// 6. function* colors(); call next() four times; then spread.
// TODO


// 7. Money with [Symbol.toPrimitive]: +money, `${money}` -> "$42.00", money + 1.
// TODO


// ===================== INTERMEDIATE =====================

// 8. naturals(), fibonacci(), take(); first 10 fib; first 5 squares of odd naturals.
// TODO


// 9. map, filter, chunk, zip, enumerate, flatten generators; chain them.
// TODO


// 10. walk(node) depth-first with yield*; walkBreadth(node) with a queue.
const tree = {
  value: 1,
  children: [
    { value: 2, children: [{ value: 4, children: [] }, { value: 5, children: [] }] },
    { value: 3, children: [{ value: 6, children: [] }] },
  ],
};
// TODO


// 11. accumulator() generator driven by next(n).
// TODO


// 12. Cleanup with return(): break, destructuring, exception. Then generator + try/finally.
// TODO


// 13. Iterator helpers: first 5 numbers divisible by 3 and 7; count how many were produced.
// TODO


// 14. async function* ticker(intervalMs, count); consume with for await; print timestamps.
// TODO


// 15. allItems(base) async generator over /items?page=N (start a local server like topic 13).
// TODO


// ===================== ADVANCED =====================

// 16. class Lazy: map, filter, take, takeWhile, skip, zip (lazy) + toArray, first, reduce, forEach.
// TODO


// 17. run(genFn): drive a generator that yields promises (async/await emulation).
// TODO


// 18. Traffic light generator accepting "tick" | "emergency" | "reset" via next().
// TODO


// 19. class EventStream with [Symbol.asyncIterator], buffering, and cleanup on break.
// TODO


// 20. createModel(schema, initial) Proxy with type validation and warnings.
// TODO


// 21. observe(obj, onChange) deep Proxy reporting dotted paths.
// TODO


// 22. traced(fn) Proxy with apply + construct traps; instanceof must still work.
// TODO


// 23. MyArray extends Array; Symbol.species override.
// TODO


(async () => {
  // put async exercise calls here
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
