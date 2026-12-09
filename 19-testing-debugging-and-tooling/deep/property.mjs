// A 40-line property-based tester with shrinking, applied to pricing.mjs. (Production: fast-check.)
// Properties state what must be true for ALL inputs; the tester generates inputs and shrinks failures.
import { shippingFee, discount, orderTotal } from "./lib/pricing.mjs";

function mulberry32(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const intGen = (min, max) => (rand) => min + Math.floor(rand() * (max - min + 1));
// A quarter of the time produce "interesting" values: the bounds, and the 1-2-5 series of round numbers
// (1, 2, 5, 10, 20, 50, …) plus or minus one, because business thresholds are usually round numbers and a
// uniform generator almost never lands exactly on one. (fast-check biases its generators in a similar spirit.)
const biasedIntGen = (min, max) => {
  const series = [];
  for (let p = 1; p <= max; p *= 10) for (const m of [1, 2, 5]) if (m * p >= min && m * p <= max) series.push(m * p);
  const interesting = [min, max, ...series.flatMap((n) => [n - 1, n, n + 1])].filter((n) => n >= min && n <= max);
  return (rand) => (rand() < 0.25 ? interesting[Math.floor(rand() * interesting.length)] : intGen(min, max)(rand));
};
const shrinkInt = (n, min) => { const out = []; for (let d = Math.floor((n - min) / 2); d > 0; d = Math.floor(d / 2)) out.push(n - d); if (n > min) out.push(n - 1); return out; };

function check(name, gen, shrink, property, { runs = 1000, seed = 42 } = {}) {
  const rand = mulberry32(seed);
  for (let i = 0; i < runs; i++) {
    let value = gen(rand);
    if (property(value)) continue;
    let steps = 0;                                       // shrink: keep the smallest failing value we can find
    for (let improved = true; improved;) { improved = false; for (const candidate of shrink(value)) { if (!property(candidate)) { value = candidate; improved = true; steps++; break; } } }
    return { name, result: "FAILED", afterRuns: i + 1, counterexample: value, shrinkSteps: steps };
  }
  return { name, result: `passed ${runs} runs` };
}

const results = [
  check("paying more never increases shipping (shippingFee is non-increasing)", intGen(0, 20000), (n) => shrinkInt(n, 0), (n) => shippingFee(n + 1) <= shippingFee(n)),
  check("free shipping from exactly $50.00 — UNIFORM generator", intGen(0, 20000), (n) => shrinkInt(n, 0), (n) => shippingFee(n) === (n >= 5000 ? 0 : 399)),
  check("free shipping from exactly $50.00 — BIASED generator", biasedIntGen(0, 20000), (n) => shrinkInt(n, 0), (n) => shippingFee(n) === (n >= 5000 ? 0 : 399)),
  check("a discount never exceeds 10% of the subtotal", intGen(0, 1e7), (n) => shrinkInt(n, 0), (n) => discount(n) <= n * 0.1 + 0.5),
  check("adding an item never lowers the total by more than the discount jump", intGen(1, 30000), (n) => shrinkInt(n, 1), (n) => orderTotal([{ unitCents: n, quantity: 1 }]) <= orderTotal([{ unitCents: n + 1, quantity: 1 }]) + 1100),
];
console.log(JSON.stringify(results));
