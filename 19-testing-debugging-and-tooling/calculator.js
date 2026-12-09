"use strict";
// Code under test for 19. See calculator.test.js.

function add(a, b) {
  return a + b;
}

function subtract(a, b) {
  return a - b;
}

function multiply(a, b) {
  return a * b;
}

function divide(a, b) {
  if (typeof a !== "number" || typeof b !== "number") throw new TypeError("arguments must be numbers");
  if (b === 0) throw new RangeError("Cannot divide by zero");
  return a / b;
}

// Something with a dependency, to show injection in tests
function greeting(name, { now = () => new Date() } = {}) {
  const hour = now().getHours();
  const period = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  return `Good ${period}, ${name}`;
}

// Something async
function delayedDouble(n, ms = 10) {
  return new Promise(resolve => setTimeout(() => resolve(n * 2), ms));
}

// Something that uses a callback
function notifyAll(users, send, message = "hi") {
  let sent = 0;
  for (const user of users) {
    if (!user.active) continue;
    send(user.email, message);
    sent++;
  }
  return sent;
}

module.exports = { add, subtract, multiply, divide, greeting, delayedDouble, notifyAll };
