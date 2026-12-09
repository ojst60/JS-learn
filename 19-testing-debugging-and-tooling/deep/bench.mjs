// A small but honest benchmark harness: warm-up, many samples, median/p95/min, coefficient of variation,
// a black-hole sink so the work cannot be optimised away. (Production: mitata, tinybench, benchmark.js.)
let sink = 0;
function bench(name, fn, { warmup = 200, samples = 200, inner = 200 } = {}) {
  for (let i = 0; i < warmup; i++) sink ^= fn() | 0;
  const times = [];
  for (let s = 0; s < samples; s++) {
    const t0 = process.hrtime.bigint();
    for (let i = 0; i < inner; i++) sink ^= fn() | 0;
    times.push(Number(process.hrtime.bigint() - t0) / inner);       // ns per call
  }
  times.sort((a, b) => a - b);
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  const sd = Math.sqrt(times.reduce((a, t) => a + (t - mean) ** 2, 0) / times.length);
  return { name, "median ns": +times[times.length >> 1].toFixed(1), "p95 ns": +times[Math.floor(times.length * 0.95)].toFixed(1), "min ns": +times[0].toFixed(1), "cv %": +((sd / mean) * 100).toFixed(1) };
}

const words = Array.from({ length: 1000 }, (_, i) => `word${i}`);
const wordSet = new Set(words);
const results = [
  bench("array.includes (last element)", () => (words.includes("word999") ? 1 : 0)),
  bench("set.has", () => (wordSet.has("word999") ? 1 : 0)),
  bench("template literal", () => `${words[1]}-${words[2]}`.length),
  bench("string concat", () => (words[1] + "-" + words[2]).length),
];
// A naive one-shot timing of the same thing, to show the noise
const naive = []; for (let r = 0; r < 5; r++) { const t0 = performance.now(); words.includes("word999"); naive.push(+((performance.now() - t0) * 1e6).toFixed(0)); }
console.log(JSON.stringify({ results, "naive single-call timings of includes (ns), five tries": naive, sink: typeof sink }));
