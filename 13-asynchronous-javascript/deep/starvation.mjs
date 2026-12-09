// Run by index.js: node deep/starvation.mjs
// Microtasks run to exhaustion before the loop moves on. An endless microtask chain starves timers and I/O;
// an endless setImmediate chain does not.
const start = performance.now();
let timerFiredAt = null;
setTimeout(() => { timerFiredAt = performance.now() - start; }, 0);

let microtasks = 0;
await new Promise((resolve) => {
  const spin = () => {
    microtasks++;
    if (performance.now() - start < 100) Promise.resolve().then(spin);
    else resolve();
  };
  Promise.resolve().then(spin);
});
await new Promise((r) => setTimeout(r, 5));
const microResult = { microtasksRun: microtasks, "setTimeout(0) fired after ms": +timerFiredAt.toFixed(1) };

const start2 = performance.now();
let timer2 = null, immediates = 0;
setTimeout(() => { timer2 = performance.now() - start2; }, 0);
await new Promise((resolve) => {
  const spin = () => {
    immediates++;
    if (performance.now() - start2 < 100) setImmediate(spin);
    else resolve();
  };
  setImmediate(spin);
});
console.log(JSON.stringify({ promiseChain: microResult, setImmediateChain: { immediatesRun: immediates, "setTimeout(0) fired after ms": +timer2.toFixed(1) } }));
