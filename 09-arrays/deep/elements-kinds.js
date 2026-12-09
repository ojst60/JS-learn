// Run by index.js with: node --allow-natives-syntax elements-kinds.js
// Prints V8's "elements kind" (how the array's storage is laid out) after each operation.
// %DebugPrint is a V8 internal, enabled only by the flag. index.js extracts the "elements kind" lines.
function kind(label, arr) {
  console.log("LABEL " + label);
  %DebugPrint(arr);
}
const a = [1, 2, 3];
kind("[1, 2, 3]", a);
a.push(4.5);
kind("after push(4.5)", a);
a.push("x");
kind("after push('x')", a);
a.pop();
a.pop();
kind("after popping both back off (transitions never reverse)", a);
kind("new Array(3)", new Array(3));
kind("new Array(3).fill(0)", new Array(3).fill(0));
kind("Array.from({ length: 3 }, (_, i) => i)", Array.from({ length: 3 }, (_, i) => i));
const holey = [1, 2, 3];
holey[10] = 4;
kind("[1, 2, 3] then arr[10] = 4", holey);
const deleted = [1, 2, 3];
delete deleted[1];
kind("[1, 2, 3] then delete arr[1]", deleted);
kind("[1, -0, 3] (-0 is not a Smi)", [1, -0, 3]);
kind("[1, NaN, 3]", [1, NaN, 3]);
kind("[1, 2 ** 31, 3] (outside the Smi range)", [1, 2 ** 31, 3]);
kind("Float64Array.from([1, 2, 3])", Float64Array.from([1, 2, 3]));
