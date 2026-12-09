// Run by index.js to observe the exit code of an uncaught exception and the shape of a stack trace.
function third() {
  throw new Error("thrown in third");
}
function second() {
  third();
}
function first() {
  second();
}
first();
