// Run by index.js with: node --expose-gc arrow-fields-memory.js
// Arrow-function class fields create a new function per instance; prototype methods are shared.
const N = 100_000;
const heap = () => { global.gc(); global.gc(); return process.memoryUsage().heapUsed; };

class WithPrototypeMethods {
  count = 0;
  onClick() { this.count++; }
  onHover() { this.count++; }
  onFocus() { this.count++; }
}
class WithArrowFields {
  count = 0;
  onClick = () => { this.count++; };
  onHover = () => { this.count++; };
  onFocus = () => { this.count++; };
}
class WithBoundInConstructor {
  constructor() { this.count = 0; this.onClick = this.onClick.bind(this); this.onHover = this.onHover.bind(this); this.onFocus = this.onFocus.bind(this); }
  onClick() { this.count++; }
  onHover() { this.count++; }
  onFocus() { this.count++; }
}
const measure = (C) => { const keep = []; const before = heap(); for (let i = 0; i < N; i++) keep.push(new C()); const used = heap() - before; keep[0].onClick(); return Math.round(used / N); };
console.log(JSON.stringify({
  prototypeMethodsBytesEach: measure(WithPrototypeMethods),
  arrowFieldsBytesEach: measure(WithArrowFields),
  bindInConstructorBytesEach: measure(WithBoundInConstructor),
}));
