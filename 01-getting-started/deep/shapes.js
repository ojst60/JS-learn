// Run by index.js with: node --allow-natives-syntax shapes.js
// %Name(...) calls are V8 internals, enabled ONLY by that flag. Never use them in real code.
function Point(x, y) {
  this.x = x;
  this.y = y;
}
const a = new Point(1, 2);
const b = new Point(3, 4);
const c = { y: 2, x: 1 };
console.log("same constructor → same hidden class:", %HaveSameMap(a, b));
console.log("same keys, different insertion order → same hidden class:", %HaveSameMap(a, c));
const d = new Point(1, 2);
delete d.x;
console.log("after delete → same hidden class:", %HaveSameMap(a, d), "| fell back to dictionary mode:", !%HasFastProperties(d));
console.log("Smi range in Node (no pointer compression): 2**31-1 →", %IsSmi(2 ** 31 - 1), "| 2**31 →", %IsSmi(2 ** 31), "| -0 →", %IsSmi(-0), "| 1.5 →", %IsSmi(1.5));
