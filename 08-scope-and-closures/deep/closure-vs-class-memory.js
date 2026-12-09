// Run by index.js with: node --expose-gc closure-vs-class-memory.js
// 100,000 counters built three ways. Closure factories allocate new function objects per instance;
// class methods live once on the prototype.
const N = 100_000;
const heap = () => { global.gc(); global.gc(); return process.memoryUsage().heapUsed; };

function makeCounterClosure() {
  let count = 0;
  return { increment: () => ++count, decrement: () => --count, value: () => count };
}
class CounterClass {
  #count = 0;
  increment() { return ++this.#count; }
  decrement() { return --this.#count; }
  value() { return this.#count; }
}
const counterProto = { increment() { return ++this.count; }, decrement() { return --this.count; }, value() { return this.count; } };
const makeCounterProto = () => { const o = Object.create(counterProto); o.count = 0; return o; };

const measure = (factory) => { const before = heap(); const items = Array.from({ length: N }, factory); const used = heap() - before; items[0].increment(); return Math.round(used / N); };
console.log(JSON.stringify({
  closureFactoryBytesEach: measure(makeCounterClosure),
  classWithPrivateFieldBytesEach: measure(() => new CounterClass()),
  objectCreateWithProtoBytesEach: measure(makeCounterProto),
}));
