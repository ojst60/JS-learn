// Verifies the built site (run `node build.mjs` first). Uses Chromium from topic 25's Playwright install.
//   node verify.mjs                      all checks
//   REFERENCES=/path/refs.mjs node verify.mjs   also prove each challenge is solvable (reference solutions are kept
//                                        OUTSIDE the repository: exercises never ship answer keys)
// Checks:
//   1. every "predict" snippet prints exactly its expected output in Node (unless node: false) and in the page's runner
//   2. every code challenge's starter fails at least one test (and passes all with a reference solution, if given)
//   3. every H5P activity renders in Chromium without errors
//   4. every paragraph, list item and table row of each README appears on its page (nothing was shortened)
//   5. the interactive pieces work: an example runs, a predict card compares, a discuss prompt quotes the learner's answers
//   6. the runner prints what Node prints for every snippet in runner-corpus.mjs (formatting, timers, errors)
//   7. learning-loop flows: H5P answers are saved for every activity (not only the first), H5P review items grade,
//      challenge statistics survive a reload, memory predictions stay visible, a failed tutor turn is taken back,
//      routing is announced without a page-wide live region, the dev server survives a malformed URL
//   8. the audio reader: every reading in reader-corpus.mjs, a script for every page (no blank or broken utterances,
//      every code block read), and in the page (with a stand-in speech voice): play, pause, resume, next, paragraph
//      jumps, Esc, sentence and word highlights, section and code Listen buttons, reading a selection (whole words,
//      nothing outside it), the menu, the fallback when the natural voice cannot load, stopping on navigation.
//      TTS_E2E=1 also runs the real natural voice (Kokoro) in Google Chrome: download, GPU or CPU, audio, highlights.
//   9. axe: no WCAG 2 A/AA violations on any page, light and dark, with the audio reader and its settings open
// ONLY=topics,flows,runner,reader,axe runs just those parts (the topic pages take most of the time).
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { start } from "./serve.mjs";
import TOPICS from "./topics.mjs";
import CORPUS from "./runner-corpus.mjs";
import READINGS from "./reader-corpus.mjs";

const SITE = new URL(".", import.meta.url).pathname;
const ROOT = join(SITE, "..");
const { chromium } = createRequire(join(ROOT, "25-e2e-playwright/package.json"))("@playwright/test");
const refs = process.env.REFERENCES ? (await import(process.env.REFERENCES)).default : null;
const only = process.env.ONLY ? new Set(process.env.ONLY.split(",")) : null;
const part = (name) => !only || only.has(name);
let failures = 0;
const fail = (msg) => { failures++; console.log(`  ✗ ${msg}`); };
const ok = (msg) => console.log(`  ✓ ${msg}`);

const server = await start(0);
const base = `http://localhost:${server.address().port}`;
const browser = await chromium.launch();
try {
  for (const topic of part("topics") ? TOPICS : []) {
    console.log(`\n=== topic ${topic.slug}`);
    const activities = (await import(join(SITE, "activities", `${topic.slug}.mjs`))).default;
    const all = Object.entries(activities).flatMap(([section, list]) => list.map((a) => ({ ...a, section })));
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(`${base}/index.html#t${topic.slug}`);
    await page.locator(".topic-section").first().waitFor();

    const t0 = Date.now();
    // 1. predictions
    const predicts = all.filter((a) => a.kind === "predict");
    let good = 0;
    for (const a of predicts) {
      const browserOut = await page.evaluate(async (code) => JsRunner.transcript(await JsRunner.run(code)), a.code);
      if (browserOut.trim() !== a.expect) { fail(`§${a.section} ${a.id}: browser printed ${JSON.stringify(browserOut)}, expected ${JSON.stringify(a.expect)}`); continue; }
      if (a.node !== false) {
        const r = spawnSync(process.execPath, ["-e", a.code], { encoding: "utf8" });
        const nodeOut = (r.stdout + r.stderr).trim();
        if (nodeOut !== a.expect) { fail(`§${a.section} ${a.id}: node printed ${JSON.stringify(nodeOut)}, expected ${JSON.stringify(a.expect)}`); continue; }
      }
      good++;
    }
    ok(`${good}/${predicts.length} predict snippets print exactly their expected output (Node and browser runner)`);

    // 1b. explain-the-error: the stated error is what really happens (browser runner and Node)
    const errs = all.filter((a) => a.kind === "explainerror");
    let goodErr = 0;
    for (const a of errs) {
      const b = await page.evaluate(async (code) => JsRunner.transcript(await JsRunner.run(code)), a.code);
      const n = spawnSync(process.execPath, ["-e", a.code], { encoding: "utf8" });
      if (b.trim() !== a.expect) fail(`§${a.section} ${a.id}: browser printed ${JSON.stringify(b)}`);
      else if (!(n.stderr + n.stdout).includes(a.expect.replace(/^Uncaught /, ""))) fail(`§${a.section} ${a.id}: Node's error differs: ${JSON.stringify(n.stderr.split("\n").find((l) => /Error/.test(l)))}`);
      else goodErr++;
    }
    ok(`${goodErr}/${errs.length} explain-the-error tasks show the real error (Node and browser runner)`);

    // 1c. memory diagrams: every drawn step matches a real run (values, which variables share an object, labels)
    const mems = all.filter((a) => a.kind === "memory");
    let memSteps = 0;
    for (const a of mems) {
      for (const [k, st] of a.steps.entries()) {
        const names = Object.keys(st.vars);
        const probe = `
const __ids = new Map(); const __letters = [];
const __id = (o) => { if (!__ids.has(o)) __ids.set(o, __ids.size); return __ids.get(o); };
const __fmt = (v, top) => {
  if (v === null || typeof v !== "object") return typeof v === "string" ? (top ? v : "'" + v + "'") : String(v);
  if (!top) return "→ #" + __id(v);
  if (Array.isArray(v)) return v.length ? "[ " + v.map((x) => __fmt(x)).join(", ") + " ]" : "[]";
  const ks = Object.keys(v); return ks.length ? "{ " + ks.map((key) => key + ": " + __fmt(v[key])).join(", ") + " }" : "{}";
};
const __vars = {}; const __heap = {};
for (const [name, value] of [${names.map((n) => `[${JSON.stringify(n)}, ${n}]`).join(", ")}]) {
  if (value !== null && typeof value === "object") __vars[name] = { ref: __id(value) }; else __vars[name] = String(value);
}
let __changed = true;
while (__changed) { __changed = false; for (const [o, i] of __ids) if (!(i in __heap)) { __heap[i] = __fmt(o, true); __changed = true; } }
console.log(JSON.stringify({ vars: __vars, heap: __heap }));`;
        const code = a.lines.slice(0, st.line + 1).join("\n") + "\n" + probe;
        const r = spawnSync(process.execPath, ["-e", code], { encoding: "utf8" });
        let real;
        try { real = JSON.parse(r.stdout.trim()); } catch { fail(`memory ${a.id} step ${k + 1}: probe failed ${r.stderr.split("\n")[0]}`); continue; }
        // map model letters → real ids through the variables, then compare labels with "→ X" rewritten to ids
        const map = {};
        let okStep = true;
        for (const n of names) {
          const m = st.vars[n], rv = real.vars[n];
          if (typeof m === "object") { if (typeof rv !== "object") okStep = false; else if (map[m.ref] === undefined) map[m.ref] = rv.ref; else if (map[m.ref] !== rv.ref) okStep = false; }
          else if (m !== rv) okStep = false;
        }
        for (const [letter, v] of Object.entries(st.heap)) {
          if (st.garbage?.includes(letter)) continue;
          for (const t of (typeof v === "object" ? v.to : []) ?? []) if (map[t] === undefined) map[t] = Object.keys(real.heap).find((i) => !Object.values(map).includes(Number(i))) * 1;
          const label = (typeof v === "string" ? v : v.label).replace(/→ ([A-Z])/g, (_, L) => `→ #${map[L]}`);
          if (map[letter] === undefined || real.heap[map[letter]] !== label) { okStep = false; fail(`memory ${a.id} step ${k + 1}: object ${letter} drawn as ${JSON.stringify(label)}, real ${JSON.stringify(real.heap[map[letter]])}`); }
        }
        if (!okStep) fail(`memory ${a.id} step ${k + 1}: variables differ from a real run: ${JSON.stringify(real.vars)}`);
        else memSteps++;
      }
    }
    ok(`${memSteps}/${mems.reduce((n, a) => n + a.steps.length, 0)} memory-diagram steps match a real run`);

    // 2. challenges
    const challenges = all.filter((a) => a.kind === "challenge");
    const runTests = (code, tests) => page.evaluate(async ({ code, tests }) => {
      const harness = `globalThis.__source = ${JSON.stringify(code)};\n${code}\n;globalThis.__results = [];\n${tests.map((t, i) => `try { globalThis.__results.push([${i}, !!(${t.check})]); } catch (e) { globalThis.__results.push([${i}, false]); }`).join("\n")}\nJSON.stringify(globalThis.__results);`;
      const r = await JsRunner.run(harness);
      return r.raw ? JSON.parse(r.raw).filter(([, okk]) => okk).length : 0;
    }, { code, tests });
    for (const a of challenges) {
      const starterPass = await runTests(a.starter, a.tests);
      if (starterPass === a.tests.length) fail(`§${a.section} ${a.id}: the starter already passes every test`);
      const ref = refs?.[`${topic.slug}:${a.section}:${a.id}`];
      if (ref) {
        const refPass = await runTests(ref, a.tests);
        if (refPass !== a.tests.length) fail(`§${a.section} ${a.id}: the reference solution passes only ${refPass}/${a.tests.length}`);
      }
    }
    ok(`${challenges.length} challenges: starters fail${refs ? ", reference solutions pass" : " (no REFERENCES given)"}`);

    // 3. H5P
    const cards = await page.locator(".activity[data-kind=h5p]").all();
    let rendered = 0;
    for (const card of cards) {
      const id = await card.getAttribute("data-id");
      await card.locator("button.start-h5p").click();
      try {
        const iframe = card.locator("iframe");
        await iframe.waitFor({ timeout: 8000 });
        const frame = await (await iframe.elementHandle()).contentFrame();
        await frame.waitForFunction(() => document.body && document.body.innerText.trim().length > 10, null, { timeout: 8000 });
        rendered++;
      } catch (e) {
        fail(`H5P ${id} did not render: ${e.message.split("\n")[0]}`);
      }
    }
    ok(`${rendered}/${cards.length} H5P activities rendered (${Math.round((Date.now() - t0) / 1000)} s so far)`);

    // 4. nothing shortened
    const squash = (t) => t.replace(/[*`|\\\s]/g, "");   // markdown markers and whitespace removed on both sides
    const pageText = squash(await page.locator("main").innerText());
    const md = readFileSync(join(ROOT, topic.dir, "README.md"), "utf8");
    let inFence = false;
    const missing = [];
    let checked = 0;
    for (const raw of md.split("\n")) {
      if (raw.startsWith("```")) { inFence = !inFence; continue; }
      if (inFence || !raw.trim() || /^(---|\|[-| ]+\|)$/.test(raw.trim()) || /^#/.test(raw)) continue;
      const plain = raw.replace(/^\s*([-*]|\d+\.)\s+/, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\\\|/g, "|").replace(/[*`]/g, "").replace(/\|/g, " ").replace(/\s+/g, " ").trim();
      const probe = squash(plain);   // the whole line, so a line cut short anywhere is caught
      if (probe.length < 8) continue;
      checked++;
      if (!pageText.includes(probe)) missing.push(probe);
    }
    if (missing.length) fail(`${missing.length} README lines not found on the page, e.g. ${JSON.stringify(missing.slice(0, 3))}`);
    else ok(`all ${checked} README text lines appear on the page`);

    // 5. interactions
    const example = page.locator(".example:not(.node-only)").first();
    await example.locator("button.run").click();
    await example.locator(".output pre").waitFor();
    ok(`a notes example ran: ${JSON.stringify((await example.locator(".output").innerText()).slice(0, 60))}`);
    const pc = page.locator(".activity[data-kind=predict]").first();
    await pc.locator("textarea.guess").fill("my guess");
    await pc.locator("textarea.why").fill("because I reasoned about it");
    await pc.locator("button.run-predict").click();
    await pc.locator(".predict-result table.diff").waitFor();
    ok(`a predict card compared: ${JSON.stringify(await pc.locator(".verdict").innerText())}`);
    const dc = pc.locator("xpath=ancestor::section").locator(".activity[data-kind=discuss]").first();
    if (await dc.count()) {
      await dc.locator("details.prompt-fallback summary").click();
      await dc.locator("button.build-prompt").click();
      const prompt = await dc.locator("textarea.prompt-text").inputValue();
      if (prompt.includes("my guess") && prompt.includes("because I reasoned")) ok("the discussion prompt quotes the learner's own prediction and reasoning");
      else fail("the discussion prompt does not include the learner's answers");
    }
    if (errors.length) fail(`page errors: ${[...new Set(errors)].slice(0, 5).join(" | ")}`);
    else ok("no page errors");
    await page.close();
  }
  // ---------------------------------------------------------------- learning-loop flows
  if (part("flows")) {
  console.log("\n=== learning loop, editor, dashboard, tutor wiring, accessibility");
    const ctx = await browser.newContext();
    // A stand-in for the artifact runtime's sample capability, to test the tutor wiring (not Claude itself).
    await ctx.addInitScript(() => {
      window.__sampleCalls = [];
      const fake = async (input, opts = {}) => {
        window.__sampleCalls.push(input);
        if (window.__failNext) { window.__failNext = false; throw Object.assign(new Error("busy"), { code: "rate_limited" }); }
        const text = "FAKE-TUTOR reply to: " + (typeof input === "string" ? input.slice(0, 30) : input.at(-1).content.slice(0, 30));
        opts.onText?.({ text });
        return { text, truncated: false };
      };
      fake.json = async () => ({ code: 'const n = [1, 2];\nconsole.log(n.length);', idea: "length" });
      window.claude = { use: async (name) => (name === "sample" ? fake : null) };
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${base}/index.html#t02`);
    await page.locator(".topic-section").first().waitFor();
    await page.waitForFunction(() => document.body.classList.contains("has-tutor"));
    ok("the page detected the (stand-in) tutor and lit up its features");
    (await page.locator(".due-count").isVisible()) ? fail("the review badge shows although nothing is due") : ok("the review badge is hidden while nothing is due");
    // a wrong prediction → diff + review queue
    const pc = page.locator('.activity[data-id="02:4:copy"]');
    await pc.locator("textarea.guess").fill("10 10");
    await pc.locator("textarea.why").fill("b is a copy so both stay at ten");
    await pc.locator("button.run-predict").click();
    await pc.locator("table.diff").waitFor();
    const bad = await pc.locator("table.diff tr.bad").count();
    bad === 1 ? ok("the diff marks exactly the one wrong line") : fail(`diff marked ${bad} lines`);
    await pc.locator("button.ask-claude").click();
    await pc.locator(".claude-explain").getByText("FAKE-TUTOR").waitFor();
    ok("'Ask Claude where my reasoning went wrong' streams an answer into the card");
    const queued = await page.evaluate(() => JsStore.reviewItem("02:4:copy"));
    queued?.box === 1 ? ok("the miss entered the review queue in box 1 (due in 1 day)") : fail(`review item ${JSON.stringify(queued)}`);
    // a warm-up recall
    const w = page.locator("details.warmup").first();
    await w.locator("summary").click();
    await w.locator("textarea.guess").first().fill("nonsense");
    await w.locator("button.run-predict").first().click();
    await w.locator("table.diff").first().waitFor();
    ok("a warm-up recall runs and compares");
    // the code editor in a challenge, solved by typing
    const ch = page.locator('.activity[data-id="02:14:bug-nan"]');
    await ch.locator(".cm-content").click();
    await page.keyboard.press(process.platform === "darwin" ? "Meta+A" : "Control+A");
    await page.keyboard.insertText("function hasNaN(list) { return list.includes(NaN); }");
    await ch.locator("button.run-tests").click();
    await ch.locator(".test-results p").waitFor();
    const res = await ch.locator(".test-results p").first().innerText();
    res.startsWith("3 of 3") ? ok("a challenge solved in the CodeMirror editor passes its tests") : fail(`challenge: ${res}`);
    // memory diagram
    const mem = page.locator('.activity[data-id="02:4:mem-copy"]');
    for (let i = 0; i < 6; i++) await mem.locator("button.mem-next").click();
    const arrows = await mem.locator("path.mem-arrow").count();
    arrows === 2 ? ok("the memory diagram's last step draws two arrows to one object") : fail(`memory arrows: ${arrows}`);
    // dialogue
    const dc = page.locator('.activity[data-id="02:4:discuss"]');
    await dc.locator("button.chat-start").click();
    await dc.locator(".msg.assistant").getByText("FAKE-TUTOR").waitFor();
    await dc.locator("textarea.chat-input").fill("A variable holding an object holds a reference.");
    await dc.locator("button.chat-send").click();
    await page.waitForFunction(() => document.querySelectorAll('.activity[data-id="02:4:discuss"] .msg.assistant').length === 2);
    ok("the in-page dialogue takes turns and keeps the history");
    // a failed tutor turn: the unanswered message is taken back (no two learner turns in a row) and returned to the input
    await page.evaluate(() => { window.__failNext = true; });
    await dc.locator("textarea.chat-input").fill("A turn that gets no reply.");
    await dc.locator("button.chat-send").click();
    await dc.locator(".msg.assistant").getByText("Claude is busy").waitFor();
    const afterFail = await page.evaluate(() => ({ saved: JsStore.get("02:4:discuss").chat.length, input: document.querySelector('.activity[data-id="02:4:discuss"] textarea.chat-input').value }));
    await dc.locator("button.chat-send").click();
    await page.waitForFunction(() => JsStore.get("02:4:discuss").chat.length === 6);
    const roles = await page.evaluate(() => window.__sampleCalls.at(-1).map((m) => m.role).join(","));
    afterFail.saved === 4 && afterFail.input === "A turn that gets no reply." && roles === "user,assistant,user,assistant,user"
      ? ok("a failed tutor turn is taken back and its text returned; the resend alternates roles")
      : fail(`failed tutor turn: ${JSON.stringify(afterFail)}, roles sent on resend: ${roles}`);
    // memory diagram: a prediction stays visible next to the step it was about
    const mem2 = page.locator('.activity[data-id="02:4:mem-arrays"]');
    await mem2.locator("textarea.mem-predict").fill("list1 points at a new array");
    await mem2.locator("button.mem-next").click();
    const shown = await mem2.locator(".mem-your-guess").innerText();
    const cleared = await mem2.locator("textarea.mem-predict").inputValue();
    shown.includes("list1 points at a new array") && cleared === ""
      ? ok("a memory-diagram prediction stays visible next to its step")
      : fail(`memory prediction: shown ${JSON.stringify(shown)}, textarea ${JSON.stringify(cleared)}`);
    // H5P: every activity's answer is saved, not only the first one opened (each player replaces window.H5P)
    const answerTF = async (id, label) => {
      const c = page.locator(`.activity[data-id="${id}"]`);
      await c.locator("button.start-h5p").click();
      const f = c.frameLocator("iframe");
      await f.getByRole("radio", { name: label }).click();
      await f.getByRole("button", { name: /check/i }).click();
      await page.waitForFunction((i) => JsStore.get(i).done, id, { timeout: 5000 }).catch(() => {});
      return page.evaluate((i) => JsStore.get(i), id);
    };
    const h1 = await answerTF("02:5:types-live", "False");
    const h2 = await answerTF("02:7:gc", "False");
    const h3 = await answerTF("02:2:bigint-mix", "True");   // wrong on purpose: it must enter the review queue
    const es = page.locator('.activity[data-id="02:1:why-null"]');
    await es.locator("button.start-h5p").click();
    await es.frameLocator("iframe").locator("textarea").fill("typeof null is object, so null passes the check and reading a property throws. Check value !== null too.");
    await es.frameLocator("iframe").getByRole("button", { name: /check/i }).click();
    await page.waitForFunction(() => JsStore.get("02:1:why-null").response, null, { timeout: 5000 }).catch(() => {});
    const essay = await page.evaluate(() => JsStore.get("02:1:why-null"));
    const queuedH5P = await page.evaluate(() => JsStore.reviewItem("02:2:bigint-mix"));
    h1.score === 1 && h2.score === 1 && h3.score === 0 && essay.response && queuedH5P?.box === 1
      ? ok("four H5P activities in a row all saved their answers; the wrong one entered the review queue")
      : fail(`H5P saving: ${JSON.stringify({ h1, h2, h3, essay, queuedH5P })}`);
    // challenge statistics survive a reload: fail, reload, pass → a first-try miss, queued for a later rewrite
    const tn = () => page.locator('.activity[data-id="02:6:to-number"]');
    await tn().locator("button.run-tests").click();
    await tn().locator(".test-results p").waitFor();
    await page.reload();
    await page.locator(".topic-section").first().waitFor();
    await tn().locator(".cm-content").click();
    await page.keyboard.press(process.platform === "darwin" ? "Meta+A" : "Control+A");
    await page.keyboard.insertText("function toNumberOrNull(text) { return text.trim() === \"\" || Number.isNaN(Number(text)) ? null : Number(text); }");
    await tn().locator("button.run-tests").click();
    await page.waitForFunction(() => JsStore.get("02:6:to-number").done);
    const tnState = await page.evaluate(() => ({ attempts: JsStore.attempts("02:6:to-number").map((a) => a.ok), review: JsStore.reviewItem("02:6:to-number")?.box }));
    JSON.stringify(tnState.attempts) === "[false,true]" && tnState.review === 2
      ? ok("challenge attempts survive a reload: counted as a first-try miss and queued (box 2)")
      : fail(`challenge statistics: ${JSON.stringify(tnState)}`);
    // review page: make the queue due, answer correctly, watch the box move
    await page.evaluate(() => JsStore.makeAllDue());
    await page.goto(`${base}/index.html#review`);
    const rc = page.locator(".review-card").first();
    await rc.waitFor();
    await rc.locator("button.variant").click();
    await page.waitForFunction(() => document.querySelector(".review-card pre.snippet code").textContent.includes("n.length"));
    ok("a review card swapped in a fresh variant (and the runner checked it ran)");
    await rc.locator("textarea.guess").fill("2");
    await rc.locator("textarea.why").fill("the array has two items in it");
    await rc.locator("button.run-predict").click();
    await rc.locator(".review-outcome").waitFor({ state: "visible" });
    const after = await page.evaluate(() => JsStore.reviewItem("02:4:copy"));
    after.box === 2 ? ok(`a correct review moved the item to box 2: "${await rc.locator(".review-outcome").innerText()}"`) : fail(`after review: ${JSON.stringify(after)}`);
    // an H5P review item grades too (its player is not the first on the page)
    const hr = page.locator('.review-card[data-id="02:2:bigint-mix"]');
    await hr.frameLocator("iframe").getByRole("radio", { name: "False" }).click();
    await hr.frameLocator("iframe").getByRole("button", { name: /check/i }).click();
    await hr.locator(".review-outcome").waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
    const hAfter = await page.evaluate(() => JsStore.reviewItem("02:2:bigint-mix"));
    hAfter.box === 2 ? ok("an H5P review item graded and moved to box 2") : fail(`H5P review item: ${JSON.stringify(hAfter)}`);
    // navigation is announced briefly; the view itself is not a live region
    const live = await page.evaluate(() => ({ viewLive: document.querySelector("#view").getAttribute("aria-live"), status: document.querySelector("#route-status").textContent }));
    !live.viewLive && live.status === "Review page loaded"
      ? ok("route changes are announced by #route-status, not by reading out the whole view")
      : fail(`route announcement: ${JSON.stringify(live)}`);
    // dashboard
    await page.goto(`${base}/index.html#home`);
    await page.locator("#dashboard table.dash").first().waitFor();
    const weakText = await page.locator(".weak").innerText();
    ok(`the dashboard renders (weak spots: ${JSON.stringify(weakText.split("\n")[1]?.slice(0, 70))})`);
    errors.length ? fail(`flow page errors: ${errors.slice(0, 3).join(" | ")}`) : ok("no page errors in the flows");
    await ctx.close();
  }
  {
    // the dev server answers a malformed URL with 400 and keeps running
    const bad = await fetch(`${base}/%E0%A4%A`).then((r) => r.status, (e) => e.message);
    const after = await fetch(`${base}/index.html`).then((r) => r.status, (e) => e.message);
    bad === 400 && after === 200 ? ok("the dev server answers a malformed URL with 400 and stays up") : fail(`dev server: malformed URL → ${bad}, then → ${after}`);
  }
  if (part("runner")) {
    // the runner prints what Node prints: each stream compared separately (a pipe does not interleave them); for an
    // uncaught error, the same output first and the same error (Node adds its stack trace)
    console.log("\n=== runner fidelity (runner-corpus.mjs)");
    const page = await browser.newPage();
    await page.goto(`${base}/index.html#home`);
    await page.waitForFunction(() => window.JsRunner);
    let same = 0;
    for (const code of CORPUS) {
      const r = await page.evaluate(async (c) => {
        const r = await JsRunner.run(c);
        const of = (s) => r.lines.filter((l) => l.stream === s).map((l) => l.text).join("\n");
        return { out: of("out"), err: of("err"), error: r.error, timedOut: r.timedOut };
      }, code);
      const n = spawnSync(process.execPath, ["-e", code], { encoding: "utf8" });
      let good = !r.timedOut && r.out.trim() === n.stdout.trim();
      if (n.status === 0) good &&= !r.error && r.err.trim() === n.stderr.trim();
      else good &&= !!r.error && (n.stderr.includes(r.error) || n.stderr.includes(r.error.replace(/^'(.*)'$/, "$1")));
      if (good) same++;
      else fail(`runner differs from Node for ${JSON.stringify(code.slice(0, 70))}\n      runner: ${JSON.stringify(r)}\n      node:   ${JSON.stringify({ out: n.stdout, err: n.stderr.split("\n").slice(0, 6).join("\n") })}`);
    }
    ok(`${same}/${CORPUS.length} corpus snippets print exactly what Node prints`);
    await page.close();
  }
  if (part("reader")) {
    console.log("\n=== audio reader");
    await import("./assets/speech-text.js");
    const T = globalThis.JsSpeechText;
    let same = 0;
    for (const r of READINGS) {
      let got;
      if (r.code) { const st = T.newState(); got = r.code.map((l) => T.join(T.codeLine(l, st, r.mode ?? "natural")).text); }
      else if (r.shell) got = T.join(T.shellLine(r.shell)).text;
      else got = T.join(T.prose(r.prose, r.inline ?? [])).text;
      if (JSON.stringify(got) === JSON.stringify(r.say)) same++;
      else fail(`reading of ${JSON.stringify(r.code ?? r.shell ?? r.prose)}\n      got:      ${JSON.stringify(got)}\n      expected: ${JSON.stringify(r.say)}`);
    }
    ok(`${same}/${READINGS.length} readings in reader-corpus.mjs say exactly what they should`);

    // A stand-in for speechSynthesis: speaks instantly, word by word, and records what it was asked to say.
    const fakeVoice = () => {
      window.__spoken = [];
      window.__words = 0;
      class U { constructor(text) { this.text = text; } }
      let cur = null; let timers = []; let paused = false;
      const fake = {
        speaking: false,
        getVoices: () => [{ name: "Test Voice", lang: "en-US", voiceURI: "test", localService: true }],
        addEventListener() {},
        speak(u) {
          cur = u; this.speaking = true; window.__spoken.push(u.text);
          const words = [...u.text.matchAll(/\S+/g)];
          const step = (k) => {
            if (cur !== u) return;
            if (paused) { timers.push(setTimeout(() => step(k), 10)); return; }
            if (k < words.length) { window.__words++; u.onboundary?.({ name: "word", charIndex: words[k].index }); timers.push(setTimeout(() => step(k + 1), 4)); }
            else { this.speaking = false; cur = null; u.onend?.({}); }
          };
          timers.push(setTimeout(() => step(0), 2));
        },
        cancel() { const u = cur; cur = null; this.speaking = false; timers.forEach(clearTimeout); timers = []; u?.onerror?.({ error: "interrupted" }); },
        pause() { paused = true; }, resume() { paused = false; },
      };
      Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true });
      window.SpeechSynthesisUtterance = U;
    };
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript(fakeVoice);
    await ctx.addInitScript(() => { if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1"); localStorage.setItem("jslearn:tts", JSON.stringify({ engine: "device" })); } });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const spoken = () => page.evaluate(() => window.__spoken);
    const reset = () => page.evaluate(() => { window.__spoken = []; window.__words = 0; });
    const player = () => page.evaluate(() => ({ state: JsReader.Player.state, i: JsReader.Player.i, n: JsReader.Player.segs.length }));
    for (const topic of TOPICS) {
      await page.goto(`${base}/index.html#t${topic.slug}`);
      await page.locator("#view .view .tts-listen").first().waitFor();
      const info = await page.evaluate(() => {
        const script = JsReader.script();
        const examples = [...document.querySelectorAll("#view main .example pre, #view main .terminal pre")].filter((p) => !p.closest(".activities, details.warmup")).length;
        return { n: script.length, bad: script.filter((s) => !s.text.trim() || /\bNaN\b|\s[,.;:]|[,.;:]{2}|\[\.\.\.|\bU\+/.test(s.text)).slice(0, 5), code: script.filter((s) => s.kind === "intro" && /^(Code|In the terminal)/.test(s.text)).length, examples };
      });
      if (info.bad.length) fail(`topic ${topic.slug}: utterances that would sound broken: ${JSON.stringify(info.bad)}`);
      else if (info.code !== info.examples) fail(`topic ${topic.slug}: ${info.examples} code blocks, but the reader introduces ${info.code}`);
      else ok(`topic ${topic.slug}: the reader's script has ${info.n} utterances, none blank or broken, and reads all ${info.examples} code blocks`);
    }
    await page.goto(`${base}/index.html#t02`);
    await page.locator("#view .tts-listen").first().waitFor();
    await page.click(".tts-toggle");
    await page.click(".tts-play");
    await page.waitForFunction(() => window.__words > 8);
    const hl = await page.evaluate(() => CSS.highlights.has("tts-sentence"));
    await page.click(".tts-play");
    const paused = await player();
    await page.waitForTimeout(150);
    const words = await page.evaluate(() => window.__words);
    await page.waitForTimeout(150);
    const still = words === (await page.evaluate(() => window.__words));
    await page.click(".tts-play");
    await page.waitForFunction((w) => window.__words > w, words);
    (hl && paused.state === "paused" && still ? ok : fail)(`play highlights the sentence and each word; pause holds (${paused.state}, no words while paused: ${still}); resume continues`);
    const before = (await player()).i;
    await page.click(".tts-next");
    const afterNext = (await player()).i;
    await page.keyboard.press("Alt+Shift+ArrowDown");
    const blocks = await page.evaluate((b) => JsReader.Player.segs[JsReader.Player.i].block !== JsReader.Player.segs[b].block, afterNext);
    await page.keyboard.press("Escape");
    const stopped = await page.evaluate(() => JsReader.Player.state === "stopped" && !CSS.highlights.has("tts-sentence"));
    (afterNext > before && blocks && stopped ? ok : fail)(`next sentence, next paragraph (Alt+Shift+↓) and Esc (stops, clears the highlight) work`);
    await reset();
    await page.locator("#sec-4 .tts-listen").click();
    await page.waitForFunction(() => window.__spoken.length > 1);
    const sec = await page.evaluate(() => ({ first: window.__spoken[0], inside: JsReader.Player.segs.every((s) => document.getElementById("sec-4").contains(s.el)) }));
    (sec.first.startsWith("Section 4.") && sec.inside ? ok : fail)(`a section's Listen button reads that section only, starting "${sec.first.slice(0, 40)}…"`);
    await page.keyboard.press("Escape");
    await reset();
    await page.locator("#sec-4 .example .tts-code").first().click();
    await page.waitForFunction(() => window.__spoken.length > 2);
    const kinds = await page.evaluate(() => [...new Set(JsReader.Player.segs.map((s) => s.kind))].join(","));
    const codeSaid = await spoken();
    (kinds === "intro,code" && /^Code, \d+ lines\.$/.test(codeSaid[0]) ? ok : fail)(`a code block's Listen button reads only the code (${JSON.stringify(codeSaid.slice(0, 2))})`);
    await page.keyboard.press("Escape");
    // Select from the middle of one word to the middle of another: the reader reads whole words, and nothing else.
    await reset();
    const target = page.locator("#sec-2 > p").first();
    const want = await target.evaluate((el) => {
      const t = [...el.childNodes].find((n) => n.nodeType === 3 && n.data.trim().split(/\s+/).length > 6);
      const r = document.createRange();
      r.setStart(t, t.data.indexOf(" ") + 3);
      const words = t.data.split(" ");
      r.setEnd(t, words.slice(0, 5).join(" ").length - 2);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      return words.slice(1, 5).join(" ");
    });
    const box = await target.boundingBox();
    await page.mouse.move(box.x + 4, box.y + 4);
    await page.mouse.up();
    await page.locator(".tts-float").waitFor();
    await page.click(".tts-float");
    await page.waitForFunction(() => window.__spoken.length > 0 && JsReader.Player.state === "stopped");
    const sel = await spoken();
    (sel.length === 1 && sel[0].replace(/[.,]/g, "") === want.replace(/[.,]/g, "") ? ok : fail)(`reading a selection says the selected words, completed to whole words, and nothing else (${JSON.stringify(sel)} for ${JSON.stringify(want)})`);
    await reset();
    await page.selectOption(".tts-scope", "menu");
    await page.waitForFunction(() => window.__spoken.length > 4);
    await page.keyboard.press("Escape");
    const menu = await spoken();
    (menu[0] === "Site menu." && menu.some((m) => /Getting Started/.test(m)) ? ok : fail)(`the menu is read link by link (${JSON.stringify(menu.slice(0, 4))})`);
    await page.click(".tts-play");
    await page.click('header.site nav a[data-view="t03"]');
    await page.locator('#view .view[data-topic="03"] .tts-listen').first().waitFor();
    const nav = await player();
    (nav.state === "stopped" && nav.n === 0 ? ok : fail)(`navigating to another page stops the reading (${nav.state})`);
    (errors.length ? fail : ok)(`no page errors while reading${errors.length ? `: ${errors.join("; ")}` : ""}`);
    await ctx.close();

    // Phones: no page scrolls sideways (with the reader open), the header is one row, its links are tall enough to
    // tap, and a long-press selection (no mouseup on touch screens) still offers "Read selection".
    for (const width of [320, 375]) {
      const phone = await browser.newContext({ viewport: { width, height: 740 }, isMobile: true, hasTouch: true });
      await phone.addInitScript(fakeVoice);
      const pp = await phone.newPage();
      const wide = [];
      for (const v of ["home", ...TOPICS.map((t) => `t${t.slug}`), "review"]) {
        await pp.goto(`${base}/index.html#${v}`);
        await pp.locator("#view .view").waitFor();
        if (await pp.locator("#tts-bar").isHidden()) await pp.click(".tts-toggle");
        const m = await pp.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, navHidden: (() => { const n = document.querySelector("header.site nav"); return n.scrollWidth - n.clientWidth; })(), header: document.querySelector("header.site").getBoundingClientRect().height, link: Math.min(...[...document.querySelectorAll("header.site nav a")].map((a) => a.getBoundingClientRect().height)) }));
        if (m.over > 0 || m.navHidden > 0 || m.header > 60 || m.link < 32) wide.push(`${v}: ${JSON.stringify(m)}`);
      }
      const p0 = pp.locator("#view main p").first();
      await p0.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); getSelection().removeAllRanges(); getSelection().addRange(r); });
      const float = await pp.locator(".tts-float").waitFor({ timeout: 3000 }).then(() => true, () => false);
      (wide.length || !float ? fail : ok)(`at ${width} px: no page scrolls sideways, one-row header with every link visible, links at least 32 px tall, and selecting text offers "Read selection"${wide.length ? `: ${wide.join("; ")}` : ""}${float ? "" : " (no Read selection button)"}`);
      await phone.close();
    }

    // A slow natural voice (the CPU path): a sentence not ready in 1.5 s is read by the device voice; no dead air.
    {
      const slow = await browser.newContext();
      await slow.addInitScript(fakeVoice);
      const ps = await slow.newPage();
      await ps.goto(`${base}/index.html#t01`);
      await ps.locator("#view .tts-listen").first().waitFor();
      await ps.evaluate(() => {
        const K = JsReader.Kokoro;
        K.state = "ready";
        K.load = () => {};
        K.clip = () => new Promise(() => {});   // never ready
        K.keepOnly = () => {};
        JsReader.settings.engine = "natural";
      });
      await ps.click(".tts-toggle");
      await ps.locator("#sec-1 .tts-listen").click();
      const t0 = Date.now();
      await ps.waitForFunction(() => window.__spoken.length >= 2, null, { timeout: 15000 }).catch(() => {});
      const r = await ps.evaluate(() => ({ n: window.__spoken.length, engine: JsReader.Player.engineNow }));
      (r.n >= 2 && r.engine === "device" ? ok : fail)(`a natural-voice sentence that is not ready in 1.5 s is read by the device voice instead (${r.n} sentences in ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
      await slow.close();
    }

    // The natural voice cannot load (offline, blocked): the device voice reads, and the settings say why.
    const off = await browser.newContext();
    await off.addInitScript(fakeVoice);
    await off.route(/huggingface\.co|hf\.co|jsdelivr\.net/, (r) => r.abort());
    const p2 = await off.newPage();
    await p2.goto(`${base}/index.html#t01`);
    await p2.locator("#view .tts-listen").first().waitFor();
    await p2.click(".tts-toggle");
    await p2.click(".tts-play");
    await p2.waitForFunction(() => JsReader.Kokoro.state === "failed", null, { timeout: 60000 }).catch(() => {});
    await p2.waitForFunction(() => window.__spoken.length > 3);
    await p2.click(".tts-gear");
    const fb = await p2.evaluate(() => ({ k: JsReader.Kokoro.state, said: window.__spoken.length, model: document.querySelector(".tts-model").textContent }));
    (fb.k === "failed" && fb.said > 3 && /not available here/.test(fb.model) ? ok : fail)(`when the natural voice cannot load, the device voice keeps reading and the settings explain it (${fb.k}, ${fb.said} utterances)`);
    await off.close();

    if (process.env.TTS_E2E) {
      // The real thing: Kokoro in Google Chrome (WebGPU where available). Downloads the model (about 90-165 MB).
      const chrome = await chromium.launch({ channel: "chrome", args: ["--autoplay-policy=no-user-gesture-required"] });
      const p3 = await chrome.newPage();
      await p3.addInitScript(() => localStorage.setItem("jslearn:tts", JSON.stringify({ engine: "natural", fillIn: false })));
      await p3.goto(`${base}/index.html#t02-s4`);
      await p3.locator("#sec-4 .tts-listen").waitFor();
      await p3.locator("#sec-4 .tts-listen").click();
      const t0 = Date.now();
      const words = new Set();
      let played = 0;
      while (Date.now() - t0 < 180000 && played < 3) {
        const st = await p3.evaluate(() => {
          let w = null;
          for (const r of CSS.highlights.get("tts-word") ?? []) w = r.startContainer.data?.slice(r.startOffset, r.endOffset);
          return { engine: JsReader.Player.engineNow, i: JsReader.Player.i, w };
        });
        if (st.w) words.add(st.w);
        if (st.engine === "kokoro") played = Math.max(played, st.i + 1);
        await p3.waitForTimeout(200);
      }
      const k = await p3.evaluate(() => ({ state: JsReader.Kokoro.state, device: JsReader.Kokoro.device, dtype: JsReader.Kokoro.dtype }));
      (k.state === "ready" && played >= 3 && words.size >= 5 ? ok : fail)(`natural voice: Kokoro ${k.state} on ${k.device} (${k.dtype}), ${played} utterances played in ${Math.round((Date.now() - t0) / 1000)} s, ${words.size} words highlighted`);
      await chrome.close();
    }
  }
  if (part("axe")) {
    const { default: AxeBuilder } = await import(createRequire(join(ROOT, "25-e2e-playwright/package.json")).resolve("@axe-core/playwright"));
    for (const [p, colorScheme] of ["index.html#home", ...TOPICS.map((t) => `index.html#t${t.slug}`), "index.html#review"].flatMap((x) => [[x, "light"], [x, "dark"]])) {
      const axeCtx = await browser.newContext({ colorScheme });
      const page = await axeCtx.newPage();
      await page.goto(`${base}/${p}`);
      await page.locator("#view .view").waitFor();
      // The audio reader's bar and settings panel are checked open (the Listen buttons are on every topic page).
      await page.click(".tts-toggle");
      await page.click(".tts-gear");
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).exclude("iframe").analyze();
      if (r.violations.length) fail(`axe ${p} (${colorScheme}): ${r.violations.map((v) => `${v.id} (${v.nodes.length})`).join(", ")}`);
      else ok(`axe ${p} (${colorScheme}): no WCAG 2 A/AA violations`);
      if (r.violations.length) for (const v of r.violations) console.log(`      ${v.id}: ${v.help} e.g. ${v.nodes[0].target.join(" ")} ${v.nodes[0].failureSummary?.split("\n")[1] ?? ""}`);
      await axeCtx.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
console.log(failures ? `\n${failures} problem(s)` : "\nall checks passed");
process.exitCode = failures ? 1 : 0;
