// Run by index.js: node deep/timers.mjs
// Timer limits: overflow, minimum delay, drift of setInterval, unref, timers/promises.
import { setTimeout as sleep, setInterval as every } from "node:timers/promises";

const out = {};
const warnings = [];
process.on("warning", (w) => warnings.push(`${w.name}: ${w.message.split(".")[0]}`));

// 1. Delays above 2**31 - 1 ms overflow and become 1 ms
const t0 = performance.now();
await new Promise((r) => setTimeout(r, 2 ** 31));
out["setTimeout(fn, 2**31) fired after ms"] = Math.round(performance.now() - t0);
await sleep(1);
out.warning = warnings[0];

// 2. setTimeout(fn, 0) is really at least 1 ms in Node
const zero = [];
for (let i = 0; i < 20; i++) { const s = performance.now(); await new Promise((r) => setTimeout(r, 0)); zero.push(performance.now() - s); }
out["setTimeout 0, median actual ms"] = +zero.sort((a, b) => a - b)[10].toFixed(2);

// 3. setInterval drift: each tick is scheduled relative to when the previous one ran
const ticks = [];
const s = performance.now();
for await (const _ of every(20)) { ticks.push(performance.now() - s); if (ticks.length === 10) break; }
out["setInterval(20): actual tick times"] = ticks.map((t) => Math.round(t)).join(",");

// 4. unref: a timer that does not keep the process alive
const child = await import("node:child_process").then(({ spawnSync }) => spawnSync(process.execPath, ["-e", "setTimeout(() => console.log('ref timer fired'), 50); setTimeout(() => console.log('unref timer fired'), 100).unref();"], { encoding: "utf8" }));
out["ref 50 ms + unref 100 ms timers print"] = child.stdout.trim().split("\n");

// 5. timers/promises with an AbortSignal
const ac = new AbortController();
const pending = sleep(1000, "never", { signal: ac.signal }).catch((e) => e.name);
ac.abort();
out["timers/promises setTimeout aborted →"] = await pending;
console.log(JSON.stringify(out));
