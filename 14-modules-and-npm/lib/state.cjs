"use strict";
// CJS equivalent of state.mjs. The exported `count` is a COPY at require time.

let count = 0;

function increment() {
  count++;
}

module.exports = { count, increment, getCount: () => count };
