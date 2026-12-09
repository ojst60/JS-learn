// Run by index.js with: node --expose-gc shared-context-leak.js
// All closures created in one scope share ONE context object. If any of them captures a big value,
// keeping ANY of them alive keeps the big value alive.
const MB = 1024 * 1024;
const heap = () => { global.gc(); global.gc(); return process.memoryUsage().heapUsed; };

function makeLeaky() {
  const big = new Array(2_000_000).fill(1.5);       // ~16 MB of doubles
  const usesBig = () => big.length;                 // captures big → big goes into the shared context
  void usesBig;                                     // ...and this closure is then thrown away
  return () => "small";                             // this closure never mentions big, but shares the context
}
function makeClean() {
  const big = new Array(2_000_000).fill(1.5);
  const length = big.length;                        // copy what you need...
  return () => `small ${length > 0}`;               // ...and capture only that
}

const base = heap();
const keptLeaky = Array.from({ length: 5 }, makeLeaky);
const afterLeaky = heap();
keptLeaky.length = 0;
const afterRelease = heap();
const keptClean = Array.from({ length: 5 }, makeClean);
const afterClean = heap();
void keptClean;
console.log(JSON.stringify({
  leakyRetainedMB: +((afterLeaky - base) / MB).toFixed(1),
  afterDroppingThemMB: +((afterRelease - base) / MB).toFixed(1),
  cleanRetainedMB: +((afterClean - afterRelease) / MB).toFixed(1),
}));
