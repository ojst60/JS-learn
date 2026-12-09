// Demonstrates live bindings: importers see updates to exported `let` variables.

export let count = 0;

export function increment() {
  count++;
}
