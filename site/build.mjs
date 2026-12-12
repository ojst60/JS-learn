// Builds the JsLearn website into site/public.
//   node build.mjs      (then: node serve.mjs → http://localhost:4180)
// Each topic page contains the topic's README.md in full, split at its "## n." sections. Every section opens with a
// short recall warm-up from earlier sections and ends with activities ordered by ICAP mode:
// Passive (read) → Active → Constructive → Interactive. review.html runs the spaced-review queue; the home page
// shows a learning dashboard.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build as esbuild } from "esbuild";
import { TYPES as H5P_TYPES, ensureHubPackages, installLibraries, writeContent, writeTypeManifest, html as inlineHtml } from "./lib/h5p.mjs";
import { esc, renderMarkdown, splitReadme } from "./lib/render.mjs";
import { vendorFile } from "./lib/vendor.mjs";
import TOPIC_LIST from "./topics.mjs";

const SITE = new URL(".", import.meta.url).pathname;
const ROOT = join(SITE, "..");
const OUT = join(SITE, "public");
const TOPICS = TOPIC_LIST.map((t) => ({ ...t }));
const MODES = {
  P: { name: "Passive", verb: "Read", why: "Receiving: reading the notes. Necessary, but on its own the weakest way to learn." },
  A: { name: "Active", verb: "Do", why: "Manipulating the material: running and changing examples, stepping through diagrams, sorting, matching, recalling." },
  C: { name: "Constructive", verb: "Generate", why: "Producing something new: a prediction with your reasons, an explanation in your own words, working code, a bug fix." },
  I: { name: "Interactive", verb: "Discuss", why: "Building understanding with a partner who responds to what you said, and you to them." },
};
const KIND_LABEL = { h5p: "", predict: "predict, then run", challenge: "write code", terminal: "terminal", exercise: "exercise", discuss: "dialogue with Claude", memory: "step through memory", explainerror: "explain the error" };
const H5P_LABEL = { MultiChoice: "quick check", TrueFalse: "true or false", Blanks: "fill the gaps", DragText: "drag the words", MarkTheWords: "mark the words", Dialogcards: "flashcards", Essay: "explain in writing", SortParagraphs: "put in order" };
const SCRIPTS = ["h5p/player/main.bundle.js", "assets/runner.js", "assets/store.js", "assets/diff.js", "assets/tutor.js", "assets/editor.js", "assets/memory.js", "assets/catalog.js", "assets/app.js", "assets/speech-text.js", "assets/reader.js"];

// ------------------------------------------------------------------ assets
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, "assets"), { recursive: true });
for (const f of ["app.js", "app.css", "runner.js", "store.js", "diff.js", "tutor.js", "memory.js", "speech-text.js", "reader.js", "reader.css", "tts-worker.js"]) cpSync(join(SITE, "assets", f), join(OUT, "assets", f));
// The audio reader's natural voice: kokoro-js's self-contained browser build (it fetches the ONNX runtime from
// jsDelivr and the Kokoro model from the Hugging Face hub on first use). tts-worker.js imports it. lib/vendor.mjs
// downloads the pinned package and checks its integrity hash.
cpSync(await vendorFile("kokoro-js", "package/dist/kokoro.web.js"), join(OUT, "assets/vendor/kokoro.web.js"));
cpSync(join(SITE, "assets/hljs.css"), join(OUT, "assets/hljs.css"));   // our own palette: every colour ≥ 4.5:1 on the code background
await esbuild({ entryPoints: [join(SITE, "lib/editor-entry.mjs")], bundle: true, format: "iife", minify: true, outfile: join(OUT, "assets/editor.js"), logLevel: "warning", legalComments: "none" });
cpSync(join(SITE, "node_modules/h5p-standalone/dist"), join(OUT, "h5p/player"), { recursive: true });
// The Claude artifact publisher rejects a literal U+FFFD; frame.bundle.js has one inside a string literal (CSS.escape).
// Replace it with the equivalent escape sequence, which is identical at run time.
{
  const f = join(OUT, "h5p/player/frame.bundle.js");
  const replacement = String.fromCharCode(92) + "u" + "FFFD";
  writeFileSync(f, readFileSync(f, "utf8").split(String.fromCharCode(0xfffd)).join(replacement));
}
await ensureHubPackages();
const libraries = installLibraries(join(OUT, "h5p/libraries"));
for (const type of H5P_TYPES) writeTypeManifest(join(OUT, "h5p/types", type), type);

for (const topic of TOPICS) topic.title = readFileSync(join(ROOT, topic.dir, "README.md"), "utf8").split("\n")[0].replace(/^#\s+\d+\.\s*/, "");
const catalog = { topics: [], items: {} };   // written to assets/catalog.js for the review page and the dashboard

// ------------------------------------------------------------------ activity cards
const predictBody = (code, rows, { why = true } = {}) => `<pre class="snippet" tabindex="0"><code>${esc(code)}</code></pre>
<label>Your prediction (the exact output)</label><textarea class="guess code-editor plain" rows="${rows}" spellcheck="false" aria-label="Your prediction"></textarea>
${why ? '<label>Why? (your reasoning, at least a sentence)</label><textarea class="why" rows="2" aria-label="Your reasoning"></textarea>' : ""}
<div class="row"><button type="button" class="run-predict primary" disabled>Run and compare</button></div>`;

function card(topic, sectionKey, sectionLabel, a) {
  const id = `${topic}:${sectionKey}:${a.id}`;
  const mode = MODES[a.mode];
  const kindLabel = a.kind === "h5p" ? H5P_LABEL[a.type] : KIND_LABEL[a.kind];
  const head = `<h4><span class="mode-chip ${a.mode.toLowerCase()}" aria-hidden="true">${a.mode}</span><span class="title">${inlineHtml(a.title)}</span><span class="kind">${mode.name} · ${kindLabel}</span></h4>`;
  const attrs = `class="activity" data-id="${esc(id)}" data-mode="${a.mode}" data-kind="${a.kind}"`;
  switch (a.kind) {
    case "h5p": {
      const folder = `${topic}-${sectionKey}-${a.id}`;
      writeContent(join(OUT, "h5p/content", folder), a.type, a);
      const essay = a.type === "Essay"
        ? `<div class="essay-feedback tutor-only" hidden><button type="button">Ask Claude for feedback on my explanation</button><div class="feedback claude" hidden></div></div>`
        : "";
      return `<div ${attrs} data-h5p="${folder}" data-type="${a.type}"${a.type === "Essay" ? ` data-task="${esc(a.task)}" data-model="${esc(a.sample)}"` : ""}>${head}<button type="button" class="start-h5p primary">Start</button><div class="h5p-holder"></div><p class="status" aria-live="polite"></p>${essay}</div>`;
    }
    case "predict":
      return `<div ${attrs} data-code="${esc(a.code)}">${head}
<p class="why-mode">Write what you think this prints and why, then run it. A wrong prediction is the most useful outcome: it shows exactly what to learn. Misses come back in your review queue.</p>
${predictBody(a.code, Math.min(6, a.expect.split("\n").length + 1))}
<div class="predict-result" hidden><div class="diff-holder"></div><p class="verdict" aria-live="polite"></p>
<div class="row"><button type="button" class="ask-claude" hidden>Ask Claude where my reasoning went wrong</button></div><div class="claude-explain claude" hidden></div>
<div class="self" hidden><label>Where was your reasoning wrong? (optional)</label><textarea class="reflect" rows="2" aria-label="Where your reasoning was wrong"></textarea>
<div class="row"><button type="button" data-v="mostly">I was mostly right</button><button type="button" data-v="partly">Partly</button><button type="button" data-v="wrong">I was wrong: show the explanation</button></div></div>
<div class="row"><button type="button" class="show-explain">Show the explanation</button></div>
<div class="explain" hidden>${inlineHtml(a.explain)}</div></div></div>`;
    case "explainerror":
      return `<div ${attrs} data-code="${esc(a.code)}" data-model="${esc(a.explain)}">${head}
<p class="why-mode">Run the code, read the real error message, then explain in your own words what it means and how you would fix it. Then compare with the model explanation.</p>
<pre class="snippet" tabindex="0"><code>${esc(a.code)}</code></pre><div class="row"><button type="button" class="run-error primary">Run it</button></div>
<pre class="error-output" hidden></pre>
<div class="explain-step" hidden><label>What does the message mean, and what is the fix?</label><textarea class="explanation" rows="3" aria-label="Your explanation of the error"></textarea>
<div class="row"><button type="button" class="check-explanation primary" disabled>Compare with the model explanation</button></div>
<div class="model explain" hidden>${inlineHtml(a.explain)}</div>
<div class="tutor-feedback" hidden><button type="button">Ask Claude for feedback on my explanation</button><div class="feedback claude" hidden></div></div></div></div>`;
    case "memory": {
      const model = { lines: a.lines, steps: a.steps };
      return `<div ${attrs} data-model="${esc(JSON.stringify(model))}">${head}
<p class="why-mode">Step through the code. Before each step, predict which boxes or arrows will change, then press Next and check.</p>
<div class="mem-grid"><ol class="mem-code">${a.lines.map((l) => `<li><code>${esc(l)}</code></li>`).join("")}</ol>
<div><svg class="mem-svg" id="mem-${esc(id.replace(/[^a-z0-9]/gi, "-"))}" role="img" aria-label="Memory diagram"></svg><p class="mem-step-note" aria-live="polite"></p></div></div>
<label>Your prediction for the next step (optional)</label><textarea class="mem-predict" rows="1" aria-label="Your prediction for the next step"></textarea>
<div class="row"><button type="button" class="mem-prev">Back</button><button type="button" class="mem-next primary">Next line</button><span class="mem-counter"></span></div></div>`;
    }
    case "challenge":
      return `<div ${attrs} data-tests="${esc(JSON.stringify(a.tests))}" data-starter="${esc(a.starter)}">${head}
<p>${inlineHtml(a.prompt)}</p>
<textarea class="code-editor" rows="${Math.max(6, a.starter.split("\n").length + 2)}" spellcheck="false" aria-label="Your code">${esc(a.starter)}</textarea>
<div class="row"><button type="button" class="run-tests primary">Run the tests</button><button type="button" class="reset-code">Reset the code</button></div>
<div class="test-results" hidden aria-live="polite"></div></div>`;
    case "terminal":
    case "exercise": {
      const cmds = (a.commands ?? []).map((c) => `<div class="terminal"><div class="example-bar"><span class="example-label">terminal</span><button type="button" class="copy" data-code="${esc(c)}">Copy</button></div><pre tabindex="0"><code>${esc(c)}</code></pre></div>`).join("");
      const body = a.kind === "terminal" ? `<p>${inlineHtml(a.prompt)}</p>${cmds}<p class="why-mode">${inlineHtml(a.observe)}</p>` : `<p>${inlineHtml(a.text)}</p>${cmds}`;
      return `<div ${attrs}>${head}${body}<label>Your notes (what you saw, what surprised you)</label><textarea class="notes" rows="2" aria-label="Your notes"></textarea>
<label class="checkline"><input type="checkbox" class="self-check"> ${a.kind === "terminal" ? "I ran these and compared the results with the notes" : "Done"}</label></div>`;
    }
    case "discuss":
      return `<div ${attrs} data-section="${esc(sectionLabel)}" data-prompt="${esc(a.prompt)}">${head}
<p>${inlineHtml(a.prompt)}</p>
<div class="chat tutor-only" hidden><div class="chat-log" aria-live="polite"></div>
<div class="row"><button type="button" class="chat-start primary">Start the dialogue</button></div>
<div class="chat-reply" hidden><textarea class="chat-input" rows="3" aria-label="Your reply" placeholder="Answer in your own words (Ctrl/⌘+Enter to send)"></textarea>
<div class="row"><button type="button" class="chat-send primary">Send</button><button type="button" class="chat-clear">Start over</button></div></div></div>
<details class="prompt-fallback"><summary>Or continue in Claude Code / claude.ai</summary>
<p class="why-mode">Builds a prompt that quotes your own answers from this section. Paste it into Claude and have the conversation: answer, get challenged, revise.</p>
<div class="row"><button type="button" class="build-prompt">Build my prompt</button><button type="button" class="copy-prompt" hidden>Copy</button></div>
<textarea class="prompt-text" hidden aria-label="Prompt for Claude"></textarea></details>
<label>What changed in your understanding?</label><textarea class="notes" rows="2" aria-label="What changed in your understanding"></textarea>
<label class="checkline"><input type="checkbox" class="self-check"> I had the conversation</label></div>`;
    default:
      throw new Error(`unknown activity kind ${a.kind}`);
  }
}

// Warm-up: recall up to two predictions from the most recent earlier sections (retrieval before new material).
function warmup(topic, earlier) {
  const picks = [];
  for (const sec of [...earlier].reverse()) {
    const p = sec.list.find((a) => a.kind === "predict");
    if (p) picks.push({ sec, p });
    if (picks.length === 2) break;
  }
  if (!picks.length) return "";
  return `<details class="warmup"><summary><span class="mode-chip a" aria-hidden="true">A</span> Warm-up: recall ${picks.length} earlier example${picks.length > 1 ? "s" : ""} before you read <span class="why-mode">(retrieval practice)</span></summary>
${picks.map(({ sec, p }) => `<div class="warmup-item" data-id="${esc(`${topic}:${sec.key}:${p.id}`)}" data-code="${esc(p.code)}"><p class="why-mode">From §${esc(sec.key)}: ${inlineHtml(p.title.replace(/^Predict:\s*/, ""))}</p>
${predictBody(p.code, Math.min(5, p.expect.split("\n").length + 1), { why: false })}
<div class="predict-result" hidden><div class="diff-holder"></div><p class="verdict"></p><div class="row"><button type="button" class="ask-claude" hidden>Ask Claude why</button></div><div class="claude-explain claude" hidden></div></div></div>`).join("")}
</details>`;
}

// ------------------------------------------------------------------ pages
// Topic links are "01. Getting Started"; on narrow screens only the number shows (the title stays in the link's
// accessible name and its tooltip), so the sticky header keeps to one line however many topics there are.
const NAV = [["home", "Home"], ...TOPICS.map((t) => [`t${t.slug}`, `${t.slug}.`, t.title]), ["review", "Review"]];
const headerHtml = `<button type="button" class="skip">Skip to content</button><header class="site"><a class="brand" href="#home">JsLearn</a><nav aria-label="Site">
${NAV.map(([hash, label, title]) => `<a href="#${hash}" data-view="${hash}"${title ? ` title="${esc(`${label} ${title}`)}"` : ""}>${esc(label)}${title ? `<span class="nav-title"> ${esc(title)}</span>` : ""}${hash === "review" ? ' <span class="due-count badge" hidden></span>' : ""}</a>`).join("")}</nav></header>`;
const headTags = `<title>JsLearn Interactive</title><link rel="stylesheet" href="assets/app.css"><link rel="stylesheet" href="assets/hljs.css"><link rel="stylesheet" href="assets/reader.css">
${SCRIPTS.map((x) => `<script defer src="${x}"></script>`).join("")}`;
// #view is deliberately not a live region: route changes are announced through the short #route-status instead.
const shellBody = `${headerHtml}<p id="route-status" class="sr-only" aria-live="polite"></p><div id="view"></div>`;
// One page with hash routes (#home, #t01, #t02-s4, #review); each view is a fragment fetched from views/.
// index.html is the local entry; artifact.html is the same page in the form the Claude artifact publisher wraps.
const writeShells = () => {
  writeFileSync(join(OUT, "index.html"), `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${headTags}</head><body>${shellBody}</body></html>\n`);
  writeFileSync(join(OUT, "artifact.html"), `${headTags}\n${shellBody}\n`);
};
const writeView = (name, attrs, body) => {
  mkdirSync(join(OUT, "views"), { recursive: true });
  writeFileSync(join(OUT, "views", `${name}.html`), `<div class="view" ${attrs}>${body}</div>\n`);
};

const icapGuide = `<div class="icap-guide">${Object.entries(MODES).map(([k, m]) => `<div class="${k.toLowerCase()}"><strong><span class="mode-chip ${k.toLowerCase()}" aria-hidden="true">${k}</span>${m.name}: ${m.verb}</strong>${m.why}</div>`).join("")}</div>`;
const modeBars = `<div class="mode-bars">${Object.entries(MODES).map(([k, m]) => `<div class="mode-progress" data-mode="${k}"><span>${m.name}</span><div class="track" role="presentation"><div class="fill"></div></div><span class="count"></span></div>`).join("")}</div>`;

const summary = [];
for (const topic of TOPICS) {
  const md = readFileSync(join(ROOT, topic.dir, "README.md"), "utf8");
  const { title, sections } = splitReadme(md);
  const activities = (await import(join(SITE, "activities", `${topic.slug}.mjs`))).default;
  const used = new Set();
  let html = "";
  let toc = "";
  let lastPart = null;
  const counts = { P: 0, A: 0, C: 0, I: 0 };
  const earlier = [];
  const catTopic = { slug: topic.slug, title: topic.title, sections: [] };
  catalog.topics.push(catTopic);
  for (const s of sections) {
    if (s.key === "intro") {
      html += `<h1>${esc(title)}</h1>${renderMarkdown(s.lines.join("\n"))}
<div class="part-banner"><h2 id="how-to-use">How to use this page</h2>
<p>Every section of the notes is here in full. Sections open with a short <strong>warm-up</strong> that asks you to recall earlier examples, and end with activities in the order of the <strong>ICAP</strong> framework (Chi &amp; Wylie, 2014): learning deepens as you move from <em>passive</em> to <em>active</em> to <em>constructive</em> to <em>interactive</em> engagement. Read (P), then do the green A activities, then the orange C ones, and finish with the purple I dialogue. Anything you get wrong goes into your <a href="#review">review queue</a> and comes back after 1, 3, 7, 21 and 60 days.</p>
${icapGuide}${modeBars}</div>`;
      continue;
    }
    if (s.part !== lastPart && s.part === "expert") {
      const ex = sections.filter((x) => x.part === "expert" && x.heading);
      // Text written directly under "# Expert layer" (before its first "## n.") belongs in the banner, word for word.
      const preface = s.key === "expert-intro" ? renderMarkdown(s.lines.join("\n")) : "";
      html += `<div class="part-banner"><h2 id="expert-layer">Expert layer</h2><p>Sections ${ex[0].key}–${ex.at(-1).key}: the same notes in depth, with harder activities. Do the foundations first.</p>${preface}</div>`;
      toc += `<li class="part">Expert layer</li>`;
      if (s.key === "expert-intro") { lastPart = s.part; continue; }
    } else if (lastPart === null && s.part === "foundations") {
      toc += `<li class="part">Foundations</li>`;
    }
    lastPart = s.part;
    const list = activities[s.key] ?? [];
    if (list.length) used.add(s.key);
    const order = { A: 0, C: 1, I: 2 };
    const sorted = [...list].sort((x, y) => order[x.mode] - order[y.mode]);
    for (const a of sorted) counts[a.mode]++;
    const label = `§${s.heading}`;
    const isReference = s.part === "reference";
    if (!isReference) counts.P++;
    const sectionTitle = s.heading.replace(/^\d+\.\s*/, "").replace(/`/g, "");
    catTopic.sections.push({ key: s.key, title: sectionTitle, items: sorted.map((a) => `${topic.slug}:${s.key}:${a.id}`) });
    for (const a of sorted) {
      catalog.items[`${topic.slug}:${s.key}:${a.id}`] = {
        topic: topic.slug, section: s.key, sectionTitle, kind: a.kind, type: a.type, mode: a.mode, title: a.title,
        ...(a.kind === "predict" ? { code: a.code, explain: a.explain } : {}),
        ...(a.kind === "h5p" ? { h5p: `${topic.slug}-${s.key}-${a.id}` } : {}),
        ...(a.kind === "challenge" ? { prompt: a.prompt, starter: a.starter, tests: a.tests } : {}),
      };
    }
    const [headingLine, ...rest] = renderMarkdown(`## ${s.heading}`).split("\n");
    html += `<section class="topic-section" id="sec-${s.key}" data-key="${s.key}">
${headingLine}${rest.join("\n")}
${isReference ? "" : warmup(topic.slug, earlier)}
${renderMarkdown(s.lines.join("\n"))}
${isReference ? "" : `<div class="read-row"><span class="mode-chip p" aria-hidden="true">P</span><span>Passive: you have read the section.</span><button type="button" class="mark-read" data-id="${topic.slug}:${s.key}:read">Mark as read</button></div>`}
${sorted.length ? `<div class="activities"><h3>Activities for §${esc(s.key)}</h3><p class="lead">${["A", "C", "I"].filter((m) => sorted.some((a) => a.mode === m)).map((m) => `${MODES[m].name} (${sorted.filter((a) => a.mode === m).length})`).join(" → ")}</p>
${sorted.map((a) => card(topic.slug, s.key, label, a)).join("\n")}</div>` : ""}
</section>`;
    if (!isReference) earlier.push({ key: s.key, list });
    const dots = isReference ? "" : `<span class="dots" aria-hidden="true"><span class="dot p"></span><span class="dot a"></span><span class="dot c"></span><span class="dot i"></span></span>`;
    toc += `<li><a href="#t${topic.slug}-s${s.key}" data-sec="${s.key}"><span class="t">${inlineHtml(s.heading)}</span>${dots}</a></li>`;
  }
  const missing = Object.keys(activities).filter((k) => !used.has(k));
  if (missing.length) throw new Error(`topic ${topic.slug}: activities for sections that do not exist: ${missing.join(", ")}`);
  writeView(`t${topic.slug}`, `data-topic="${topic.slug}" data-topic-title="${esc(`topic ${title}`)}" data-title="${esc(`${topic.slug}. ${topic.title}`)}"`,
    `<div class="layout"><aside class="toc" aria-label="Contents"><details class="toc-box"><summary>Contents and progress</summary><ol>${toc}</ol></details></aside><main id="main" tabindex="-1">${html}</main></div>`);
  summary.push({ ...topic, counts, sections: sections.length });
}
writeFileSync(join(OUT, "assets/catalog.js"), `window.JsCatalog = ${JSON.stringify(catalog).replace(/</g, "\\u003c")};\n`);

// ------------------------------------------------------------------ review page
writeView("review", 'data-title="Review"', `<main id="main" class="narrow" tabindex="-1"><h1>Review</h1>
<p>Items you got wrong come back here at growing intervals: 1 day, then 3, 7, 21 and 60 days (a Leitner system). Answer from memory first; a correct answer moves an item up a box, a miss sends it back to 1 day. This spaced retrieval is what makes knowledge last.</p>
<p id="review-summary" class="review-banner" aria-live="polite"></p><div id="review"></div></main>`);

// ------------------------------------------------------------------ home
const home = `<main id="main" class="narrow" tabindex="-1">
<h1>JsLearn: interactive edition</h1>
<p>These pages carry the full notes of each topic, unshortened, and add activities built around the <strong>ICAP framework</strong> of Michelene Chi and Ruth Wylie (2014). ICAP sorts what learners do into four modes of engagement and predicts that learning improves at each step up: <strong>Interactive &gt; Constructive &gt; Active &gt; Passive</strong>.</p>
${icapGuide}
<h2>Your learning</h2>
<div id="dashboard"></div>
<h2>How the site applies ICAP</h2>
<ul>
<li><strong>Passive</strong>: each section's notes, exactly as in the topic's README.md. Mark a section read when you have finished it.</li>
<li><strong>Active</strong>: every JavaScript example can be run, edited and broken in the page (a sandboxed runner that formats output the way Node does, with a real code editor). Memory diagrams you step through line by line. Terminal tasks for Node-only features. H5P quick checks, ordering, matching and flashcards. A warm-up at the start of each section asks you to recall earlier examples.</li>
<li><strong>Constructive</strong>: you generate before you get feedback. <em>Predict, then run</em> asks for your exact output and your reasons, then marks the differing lines. <em>Explain the error</em> asks you to interpret a real error message. H5P essays and code challenges (including find-the-bug), checked by tests with no solutions given.</li>
<li><strong>Interactive</strong>: each section ends with a dialogue. When the site runs as a Claude artifact, the dialogue happens in the page, and Claude also explains wrong predictions, gives feedback on your explanations and writes fresh review variants (the page runs them, so outputs are always real). Locally, the page builds a prompt quoting your own answers for you to paste into Claude.</li>
</ul>
<h2>Topics</h2>
<div class="cards">${summary.map((t) => `<div class="card" data-topic-progress="${t.slug}"><h3><a href="#t${t.slug}">${t.slug}. ${esc(t.title)}</a></h3>
<p>${t.sections - 1} sections · ${t.counts.A} active · ${t.counts.C} constructive · ${t.counts.I} interactive activities</p></div>`).join("")}</div>
<h2>Your data</h2>
<p>Progress, predictions, answers, dialogues and the review schedule are stored in this browser only (localStorage).</p><div class="data-actions"><button type="button" id="export">Download my answers</button> <button type="button" id="reset">Reset progress</button><span class="reset-confirm" hidden>Delete all saved progress, answers and review history in this browser? <button type="button" id="reset-yes" class="danger">Delete everything</button> <button type="button" id="reset-no">Keep it</button></span></div>
<p class="why-mode">Sources: Chi, M. T. H., &amp; Wylie, R. (2014). The ICAP framework: Linking cognitive engagement to active learning outcomes. <em>Educational Psychologist, 49</em>(4), 219–243. Activities use H5P (h5p.org) content types played by h5p-standalone, and CodeMirror 6.</p>
</main>`;
writeView("home", 'data-title="Home"', home);
writeShells();

console.log(`H5P libraries: ${libraries.length}`);
for (const t of summary) console.log(`${t.slug} ${t.title}: ${t.sections} sections; activities A ${t.counts.A}, C ${t.counts.C}, I ${t.counts.I}; reading sections ${t.counts.P}`);
console.log(`built ${OUT}`);
