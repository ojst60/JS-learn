"use strict";
// Demonstrates module caching: state lives in the module, shared by all importers.

let count = 0;

module.exports = {
  increment() { return ++count; },
  get value() { return count; },
};
