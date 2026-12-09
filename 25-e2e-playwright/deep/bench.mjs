// README §28: what Playwright time is made of. Run: node deep/bench.mjs (from the topic folder)
import { chromium } from "@playwright/test";
import { spawnSync } from "node:child_process";

const ms = async (fn) => { const t0 = performance.now(); const value = await fn(); return [performance.now() - t0, value]; };
const median = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const row = (label, value) => console.log(`  ${label.padEnd(60)} ${value}`);

console.log("Browser objects (median of 5):");
for (const [label, options] of [["chromium.launch() (headless shell, the default)", {}], ['chromium.launch({ channel: "chromium" }) (full browser, new headless)', { channel: "chromium" }]]) {
  const launches = [];
  for (let i = 0; i < 5; i++) { const [t, browser] = await ms(() => chromium.launch(options)); launches.push(t); await browser.close(); }
  row(label, `${median(launches).toFixed(0)} ms`);
}
const browser = await chromium.launch();
const contexts = [], pages = [], gotos = [];
for (let i = 0; i < 5; i++) {
  const [tc, context] = await ms(() => browser.newContext());
  const [tp, page] = await ms(() => context.newPage());
  const [tg] = await ms(() => page.setContent("<h1>hello</h1>"));
  contexts.push(tc); pages.push(tp); gotos.push(tg);
  await context.close();
}
row("browser.newContext() (what every test gets)", `${median(contexts).toFixed(1)} ms`);
row("context.newPage()", `${median(pages).toFixed(1)} ms`);
row("page.setContent(small HTML)", `${median(gotos).toFixed(1)} ms`);
await browser.close();

console.log("\nThe main suite (tests/), wall time of the whole process:");
const cli = "node_modules/playwright/cli.js";
for (const [label, args] of [["default workers (half the cores)", []], ["--workers=1", ["--workers=1"]]]) {
  const t0 = performance.now();
  const r = spawnSync(process.execPath, [cli, "test", "--reporter=dot", ...args], { encoding: "utf8", env: { ...process.env, FORCE_COLOR: "0" } });
  if (r.status !== 0) throw new Error(`${label} failed:\n${r.stdout}`);
  row(label, `${((performance.now() - t0) / 1000).toFixed(1)} s`);
}
