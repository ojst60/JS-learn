// JsLearn site: activity components ordered by the ICAP framework (Chi & Wylie, 2014):
//   P passive (read) → A active (run, manipulate, recall) → C constructive (predict, explain, write) → I interactive (discuss).
// Depends on store.js (progress + spaced review), runner.js, diff.js, tutor.js, editor.js and catalog.js.
(function () {
  const S = window.JsStore;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  // Activity text marks code with backticks (as the build does for the topic pages): escape, then format `code`.
  const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");
  const catalog = () => window.JsCatalog ?? { topics: [], items: {} };
  const topicOf = (id) => id.split(":")[0];
  let tutor = null;   // resolved JsTutor sample, or null when Claude is not reachable from this page
  const view = () => $("#view .view");   // the currently loaded view (home, a topic, review)

  // ---------------------------------------------------------------- editors
  // Every code textarea becomes a CodeMirror editor when editor.js loaded; `value()` reads whichever is live.
  function makeEditor(textarea) {
    const ed = window.JsEditor?.create(textarea);
    return {
      value: () => (ed ? ed.value() : textarea.value),
      set: (v) => (ed ? ed.set(v) : (textarea.value = v)),
      focus: () => (ed ? ed.focus() : textarea.focus()),
    };
  }

  // ---------------------------------------------------------------- progress
  const done = (id) => !!S.get(id).done;
  function refreshProgress() {
    for (const sec of $$("section.topic-section")) {
      const key = sec.dataset.key;
      for (const mode of ["P", "A", "C", "I"]) {
        const chip = $(`.toc a[data-sec="${key}"] .dot.${mode.toLowerCase()}`);
        const ids = mode === "P" ? [`${view()?.dataset.topic}:${key}:read`] : $$(`:scope > .activities .activity[data-mode="${mode}"]`, sec).map((a) => a.dataset.id);
        if (!chip) continue;
        if (!ids.length) { chip.classList.add("none"); continue; }
        const n = ids.filter(done).length;
        chip.classList.toggle("done", n === ids.length);
        chip.classList.toggle("some", n > 0 && n < ids.length);
        chip.title = `${{ P: "Read", A: "Active", C: "Constructive", I: "Interactive" }[mode]}: ${n} of ${ids.length}`;
      }
    }
    for (const bar of $$(".mode-progress")) {
      const mode = bar.dataset.mode;
      const ids = mode === "P" ? $$("button.mark-read").map((b) => b.dataset.id) : $$(`.activities .activity[data-mode="${mode}"]`).map((a) => a.dataset.id);
      const n = ids.filter(done).length;
      $(".count", bar).textContent = `${n} / ${ids.length}`;
      $(".fill", bar).style.width = ids.length ? `${(100 * n) / ids.length}%` : "0";
    }
    for (const card of $$(".activity")) card.classList.toggle("is-done", done(card.dataset.id));
    for (const b of $$("button.mark-read")) {
      b.textContent = done(b.dataset.id) ? "✓ Read" : "Mark as read";
      b.classList.toggle("done", done(b.dataset.id));
    }
    const due = S.dueItems().length;
    for (const el of $$(".due-count")) { el.textContent = due ? String(due) : ""; el.hidden = !due; }
    if ($("#dashboard")) renderDashboard();
  }

  // ---------------------------------------------------------------- examples in the notes (Active)
  function setupExamples() {
    for (const ex of $$(".example")) {
      const pre = $("pre", ex);
      const output = $(".output", ex);
      const original = ex.dataset.code;
      let editor = null;
      $(".copy", ex)?.addEventListener("click", () => copy(original, $(".copy", ex)));
      $(".edit", ex)?.addEventListener("click", () => {
        if (editor) return;
        const ta = Object.assign(document.createElement("textarea"), { className: "code-editor", spellcheck: false, value: original });
        ta.rows = Math.min(24, original.split("\n").length + 1);
        pre.replaceWith(ta);
        editor = makeEditor(ta);
        editor.holder = ex.querySelector(".cm-editor") ?? ta;
        $(".reset", ex).hidden = false;
        $(".edit", ex).hidden = true;
        editor.focus();
      });
      $(".reset", ex)?.addEventListener("click", () => {
        if (!editor) return;
        editor.holder.replaceWith(pre);
        ex.querySelector("textarea.code-editor")?.remove();
        editor = null;
        $(".reset", ex).hidden = true;
        $(".edit", ex).hidden = false;
        output.hidden = true;
      });
      $(".run", ex)?.addEventListener("click", async () => {
        output.hidden = false;
        output.textContent = "running…";
        showRun(output, await JsRunner.run(editor ? editor.value() : original));
      });
    }
    for (const t of $$(".terminal")) $(".copy", t)?.addEventListener("click", () => copy(t.dataset.code, $(".copy", t)));
  }
  function showRun(output, r) {
    output.innerHTML = "";
    const pre = document.createElement("pre");
    pre.textContent = JsRunner.transcript(r) || "(nothing was printed)";
    output.append(pre);
    if (r.hasValue && r.value !== "undefined") {
      const note = document.createElement("p");
      note.className = "repl-note";
      note.textContent = `The last expression's value is ${r.value}. A REPL would print it; a file only prints what you console.log (topic 01 §14).`;
      output.append(note);
    }
  }
  async function copy(text, button) {
    const label = button.textContent;
    try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; } catch { button.textContent = "Select and copy"; }
    setTimeout(() => (button.textContent = label), 1500);
  }

  // ---------------------------------------------------------------- H5P (Active / Constructive)
  const H5PPlayer = window.H5PStandalone?.H5P;   // replaced globally once a player loads: keep it now
  const h5pHandlers = new Map();                 // activity id → handler(score, max, response)
  // Every player that loads replaces window.H5P, and with it H5P.externalDispatcher, so a listener attached once
  // would only hear the first activity. Attach one to each dispatcher as it appears.
  const h5pDispatchers = new WeakSet();
  function listenToH5P() {
    const dispatcher = window.H5P?.externalDispatcher;
    if (!dispatcher || h5pDispatchers.has(dispatcher)) return;
    h5pDispatchers.add(dispatcher);
    dispatcher.on("xAPI", (event) => {
      if (event.getVerb() !== "answered") return;
      const m = (event.getVerifiedStatementValue(["object", "id"]) ?? "").match(/\/activity\/([^?]+)/);
      if (!m) return;
      const result = event.data.statement.result ?? {};
      h5pHandlers.get(decodeURIComponent(m[1]))?.(event.getScore(), event.getMaxScore(), result.response);
    });
  }
  function mountH5P(holder, id, folder, type, onResult) {
    if (holder.dataset.mounted || !H5PPlayer) return;
    holder.dataset.mounted = "1";
    h5pHandlers.set(id, onResult);
    new H5PPlayer(holder, {
      id: `${id}-${Math.random().toString(36).slice(2, 7)}`.replace(/[^a-z0-9-]/gi, "-"),
      h5pJsonPath: `h5p/types/${type}`,           // one shared h5p.json per content type
      contentJsonPath: `h5p/content/${folder}`,   // the activity's own content.json
      librariesPath: "h5p/libraries",
      frameJs: "h5p/player/frame.bundle.js",
      frameCss: "h5p/player/styles/h5p.css",
      xAPIObjectIRI: `${location.origin}/activity/${id}`,
    }).then(listenToH5P);
  }
  // What an H5P answer means for progress and review. Essays and flashcards are not scored for review.
  function h5pResult(id, type, status) {
    return (score, max, response) => {
      S.record(id, { done: true, score, max, response: response ?? S.get(id).response });
      if (status) status.textContent = `Saved: ${score ?? "-"} / ${max ?? "-"}`;
      if (type === "Essay" || type === "Dialogcards" || max == null) return;
      const ok = score === max;
      if (!S.attempts(id).length) S.schedule(id, ok, { kind: "h5p" });   // only the first answer; spacing is the review page's job
      S.attempt(id, ok, "h5p");
    };
  }
  function setupH5P(card) {
    const id = card.dataset.id;
    const btn = $("button.start-h5p", card);
    const status = $(".status", card);
    btn.addEventListener("click", () => { btn.remove(); mountH5P($(".h5p-holder", card), id, card.dataset.h5p, card.dataset.type, h5pResult(id, card.dataset.type, status)); });
    if (card.dataset.type === "Essay") setupEssayFeedback(card);
  }
  function setupEssayFeedback(card) {
    const box = $(".essay-feedback", card);
    if (!box) return;
    const button = $("button", box);
    button.addEventListener("click", async () => {
      const response = S.get(card.dataset.id).response;
      if (!response) { $(".feedback", box).textContent = "Write and check your answer above first; then ask for feedback."; return; }
      button.disabled = true;
      await stream($(".feedback", box), (onText) => JsTutor.essayFeedback({ task: card.dataset.task, model: card.dataset.model, response }, onText));
      button.disabled = false;
    });
  }

  // Stream a tutor answer into an element (escaped by JsTutor.format).
  async function stream(target, call) {
    target.hidden = false;
    target.innerHTML = "<p class='thinking'>Claude is thinking…</p>";
    try {
      const text = await call(({ text }) => { target.innerHTML = JsTutor.format(text); });
      if (text != null) target.innerHTML = JsTutor.format(text);
      return text;
    } catch (e) {
      target.textContent = e?.code === "rate_limited" ? "Claude is busy right now: try again in a minute." : `Claude could not answer (${e?.code ?? e?.message ?? "error"}).`;
      return null;
    }
  }

  // ---------------------------------------------------------------- predict, then run (Constructive)
  // Used for section activities, warm-ups and review items. `opts.code()` returns the snippet to run.
  function predictWidget(root, id, { code, onGraded } = {}) {
    const guess = $("textarea.guess", root);
    const why = $("textarea.why", root);
    const runBtn = $("button.run-predict", root);
    const result = $(".predict-result", root);
    const ready = () => (runBtn.disabled = !(guess.value.trim() && (!why || why.value.trim().length >= 10)));
    guess.addEventListener("input", ready);
    why?.addEventListener("input", ready);
    ready();
    runBtn.addEventListener("click", async () => {
      const snippet = code();
      const r = await JsRunner.run(snippet);
      const actual = JsRunner.transcript(r);
      const cmp = JsDiff.compare(guess.value, actual);
      result.hidden = false;
      $(".diff-holder", result).innerHTML = JsDiff.render(cmp);
      const verdict = $(".verdict", result);
      verdict.textContent = cmp.exact ? "Your prediction matches exactly." : "Look at the marked lines: where does your reasoning differ from what happened?";
      verdict.className = `verdict ${cmp.exact ? "good" : "check"}`;
      onGraded?.({ exact: cmp.exact, actual, guess: guess.value, why: why?.value ?? "", snippet });
      const self = $(".self", result);
      if (self) self.hidden = cmp.exact;
      const explainBtn = $("button.ask-claude", result);
      if (explainBtn) {
        explainBtn.hidden = cmp.exact || !tutor;
        explainBtn.onclick = () => stream($(".claude-explain", result), (onText) => JsTutor.explainMistake({ code: snippet, guess: guess.value, why: why?.value ?? "(none given)", actual }, onText));
      }
    });
    return { reset() { guess.value = ""; if (why) why.value = ""; result.hidden = true; ready(); } };
  }
  function setupPredict(card) {
    const id = card.dataset.id;
    const saved = S.get(id);
    if (saved.guess) $("textarea.guess", card).value = saved.guess;
    if (saved.why) $("textarea.why", card).value = saved.why;
    predictWidget(card, id, {
      code: () => card.dataset.code,
      onGraded({ exact, actual, guess, why }) {
        S.record(id, { guess, why, actual, ...(exact ? { done: true, matched: true } : {}) });
        if (!S.attempts(id).length) S.schedule(id, exact, { kind: "predict" });
        S.attempt(id, exact, "predict");
      },
    });
    for (const b of $$(".self button", card)) {
      b.addEventListener("click", () => {
        S.record(id, { done: true, matched: b.dataset.v, reflection: $("textarea.reflect", card).value });
        if (b.dataset.v === "mostly") S.markPartial(id);
        $(".explain", card).hidden = false;
      });
    }
    $("button.show-explain", card)?.addEventListener("click", () => ($(".explain", card).hidden = false));
  }

  // ---------------------------------------------------------------- warm-ups: recall from earlier sections (Active)
  function setupWarmups() {
    for (const w of $$(".warmup-item")) {
      const id = w.dataset.id;
      predictWidget(w, id, {
        code: () => w.dataset.code,
        onGraded({ exact }) {
          if (!exact) S.schedule(id, false, { kind: "predict" });   // a recall miss puts it (back) in the review queue
          S.attempt(id, exact, "recall");
        },
      });
    }
  }

  // ---------------------------------------------------------------- code challenges (Constructive)
  async function runTests(code, tests) {
    const harness = `globalThis.__source = ${JSON.stringify(code)};
${code}
;globalThis.__results = [];
${tests.map((t, i) => `try { const __ok = (function () { return (${t.check}); })(); globalThis.__results.push([${i}, !!__ok, null]); } catch (e) { globalThis.__results.push([${i}, false, e && e.name ? e.name + ": " + e.message : String(e)]); }`).join("\n")}
JSON.stringify(globalThis.__results);`;
    const r = await JsRunner.run(harness);
    if (r.error || r.timedOut || r.raw == null) return { ran: false, error: r.error ?? "timed out", passed: 0, rows: tests.map((t) => ({ name: t.name, ok: false })) };
    const rows = JSON.parse(r.raw).map(([i, ok, err]) => ({ name: tests[i].name, ok, err }));
    return { ran: true, passed: rows.filter((x) => x.ok).length, rows, printed: JsRunner.transcript({ ...r, error: null }) };
  }
  function renderTests(target, res, total) {
    const rows = res.rows.map((x) => `<li class="${x.ok ? "pass" : "fail"}">${x.ok ? "✓" : "✗"} ${esc(x.name)}${x.err ? ` <span class="err">(${esc(x.err)})</span>` : ""}</li>`).join("");
    target.hidden = false;
    target.innerHTML = res.ran
      ? `<p class="${res.passed === total ? "pass" : "fail"}">${res.passed} of ${total} tests pass</p><ul>${rows}</ul>${res.printed ? `<details><summary>What your code printed</summary><pre>${esc(res.printed)}</pre></details>` : ""}`
      : `<p class="fail">Your code did not run: ${esc(res.error)}</p><ul>${rows}</ul>`;
  }
  function setupChallenge(card) {
    const id = card.dataset.id;
    const ta = $("textarea.code-editor", card);
    if (S.get(id).code) ta.value = S.get(id).code;
    const editor = makeEditor(ta);
    const tests = JSON.parse(card.dataset.tests);
    $("button.run-tests", card).addEventListener("click", async () => {
      const code = editor.value();
      S.record(id, { code });
      const res = await runTests(code, tests);
      renderTests($(".test-results", card), res, tests.length);
      const passedAll = res.passed === tests.length;
      // Until it is solved, every run is a graded attempt (kept in the store, so a reload does not reset it):
      // the first run gives first-try accuracy, and a challenge that is never solved still counts as a miss.
      const first = !S.get(id).done;
      if (first) S.attempt(id, passedAll, "challenge");
      S.record(id, { passed: res.passed, total: tests.length, ...(passedAll ? { done: true } : {}) });
      if (first && passedAll && S.attempts(id).some((a) => !a.ok)) {
        S.schedule(id, false, { kind: "challenge", partial: true });   // needed several tries: rewrite it later from scratch
      }
    });
    $("button.reset-code", card).addEventListener("click", () => editor.set(card.dataset.starter));
  }

  // ---------------------------------------------------------------- explain the error (Constructive)
  function setupExplainError(card) {
    const id = card.dataset.id;
    const answer = $("textarea.explanation", card);
    const checkBtn = $("button.check-explanation", card);
    if (S.get(id).response) answer.value = S.get(id).response;
    $("button.run-error", card).addEventListener("click", async () => {
      const out = $(".error-output", card);
      out.hidden = false;
      out.textContent = JsRunner.transcript(await JsRunner.run(card.dataset.code));
      $(".explain-step", card).hidden = false;
    });
    const ready = () => (checkBtn.disabled = answer.value.trim().length < 20);
    answer.addEventListener("input", ready);
    ready();
    checkBtn.addEventListener("click", () => {
      S.record(id, { done: true, response: answer.value });
      $(".model", card).hidden = false;
      const fb = $(".tutor-feedback", card);
      if (fb && tutor) {
        fb.hidden = false;
        $("button", fb).onclick = () => stream($(".feedback", fb), (onText) => JsTutor.essayFeedback({ task: `Explain what this error means and how to fix it:\n${card.dataset.code}\n${$(".error-output", card).textContent}`, model: card.dataset.model, response: answer.value }, onText));
      }
    });
  }

  // ---------------------------------------------------------------- terminal tasks and exercises
  function setupCheck(card) {
    const id = card.dataset.id;
    const box = $("input.self-check", card);
    const notes = $("textarea.notes", card);
    if (done(id)) box.checked = true;
    if (notes && S.get(id).notes) notes.value = S.get(id).notes;
    box.addEventListener("change", () => S.record(id, { done: box.checked, notes: notes?.value }));
    notes?.addEventListener("change", () => S.record(id, { notes: notes.value }));
    for (const c of $$(".copy", card)) c.addEventListener("click", () => copy(c.dataset.code, c));
  }

  // ---------------------------------------------------------------- dialogue (Interactive)
  function answersFor(ids) {
    const parts = [];
    for (const id of ids) {
      const s = S.get(id);
      const label = catalog().items[id]?.title ?? $(`.activity[data-id="${CSS.escape(id)}"] h4 .title`)?.textContent ?? id;
      if (s.guess) parts.push(`- ${label}: I predicted «${s.guess.trim()}» because «${(s.why ?? "").trim()}». Actual output: «${(s.actual ?? "not run yet").trim()}».`);
      else if (s.response) parts.push(`- ${label}: my answer was «${String(s.response).trim()}» (score ${s.score ?? "-"}/${s.max ?? "-"}).`);
      else if (s.code) parts.push(`- ${label}: my code (${s.passed ?? 0}/${s.total ?? "?"} tests passing):\n\`\`\`js\n${s.code.trim()}\n\`\`\``);
      else if (s.notes) parts.push(`- ${label}: my notes «${s.notes.trim()}».`);
    }
    return parts;
  }
  function setupDiscuss(card) {
    const id = card.dataset.id;
    const sectionIds = () => $$(".activities .activity", card.closest("section.topic-section")).filter((a) => a.dataset.mode !== "I").map((a) => a.dataset.id);
    const context = () => {
      const mine = answersFor(sectionIds());
      return [`Course: JsLearn ${view()?.dataset.topicTitle}, ${card.dataset.section}.`, `Goal of this dialogue: ${card.dataset.prompt}`,
        mine.length ? `The learner's own work on this section:\n${mine.join("\n")}` : "The learner has not done the other activities in this section yet."].join("\n\n");
    };
    const prompt = () => [`I'm studying JsLearn ${view()?.dataset.topicTitle}, ${card.dataset.section}.`, "", card.dataset.prompt, "",
      answersFor(sectionIds()).length ? `My own work on this section so far:\n${answersFor(sectionIds()).join("\n")}` : "I haven't done the other activities in this section yet; start by asking me to explain the main idea in my own words.", "",
      "How to tutor me: don't hand me the answer. Ask one question at a time, build on what I say, give me a counter-example or a snippet to predict when my explanation is incomplete, and finish by asking me to restate the rule in one sentence."].join("\n");
    $("button.build-prompt", card).addEventListener("click", () => {
      const box = $("textarea.prompt-text", card);
      box.hidden = false;
      box.value = prompt();
      $("button.copy-prompt", card).hidden = false;
    });
    $("button.copy-prompt", card).addEventListener("click", (e) => copy($("textarea.prompt-text", card).value, e.target));
    const box = $("input.self-check", card);
    const notes = $("textarea.notes", card);
    if (done(id)) box.checked = true;
    if (S.get(id).notes) notes.value = S.get(id).notes;
    box.addEventListener("change", () => S.record(id, { done: box.checked, notes: notes.value }));
    notes.addEventListener("change", () => S.record(id, { notes: notes.value }));
    setupChat(card, id, context);
  }
  // The live dialogue, shown only when Claude is reachable from this page.
  function setupChat(card, id, context) {
    const chat = $(".chat", card);
    if (!chat) return;
    const log = $(".chat-log", chat);
    const input = $("textarea.chat-input", chat);
    const send = $("button.chat-send", chat);
    let history = S.get(id).chat ?? [];
    const draw = () => {
      log.innerHTML = history.map((m) => `<div class="msg ${m.role}"><span class="who">${m.role === "user" ? "You" : "Claude"}</span>${m.role === "user" ? `<p>${esc(m.content).replace(/\n/g, "<br>")}</p>` : JsTutor.format(m.content)}</div>`).join("");
      $("button.chat-start", chat).hidden = history.length > 0;
      $(".chat-reply", chat).hidden = history.length === 0;
    };
    draw();
    const turn = async (userText, typed) => {
      const before = history;
      history = [...history, { role: "user", content: userText }];
      draw();
      const bubble = document.createElement("div");
      bubble.className = "msg assistant";
      bubble.innerHTML = '<span class="who">Claude</span><div class="body"><p class="thinking">Claude is thinking…</p></div>';
      log.append(bubble);
      send.disabled = true;
      const text = await stream($(".body", bubble), (onText) => JsTutor.chat(context(), history, onText));
      send.disabled = false;
      if (text != null) {
        history = [...history, { role: "assistant", content: text }];
        S.record(id, { chat: history });
        draw();
      } else {
        // No reply: take the unanswered message back out, so the next send does not stack two of the learner's
        // turns in a row, and give the typed text back to edit or resend. The error stays visible below.
        history = before;
        draw();
        log.append(bubble);
        if (typed) input.value = userText;
      }
    };
    $("button.chat-start", chat).addEventListener("click", () => turn(`${card.dataset.prompt}\n\nPlease start.`, false));
    send.addEventListener("click", () => { const t = input.value.trim(); if (!t) return; input.value = ""; turn(t, true); });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send.click(); });
    $("button.chat-clear", chat).addEventListener("click", () => { history = []; S.record(id, { chat: [] }); draw(); });
  }

  // ---------------------------------------------------------------- dashboard (home)
  function renderDashboard() {
    const cat = catalog();
    const host = $("#dashboard");
    const due = S.dueItems();
    const queued = S.reviewItems().filter((r) => !r.retired);
    let html = `<div class="review-banner ${due.length ? "has-due" : ""}"><strong>${due.length}</strong> review item${due.length === 1 ? "" : "s"} due now · ${queued.length} in the queue · ${S.reviewItems().filter((r) => r.retired).length} mastered <a class="button primary" href="#review">Open review</a></div>`;
    const weak = [];
    for (const t of cat.topics) {
      const stats = S.sectionStats(t.slug);
      html += `<h3>${esc(t.slug)}. ${esc(t.title)}</h3><table class="dash"><thead><tr><th>Section</th><th>Read</th><th>A</th><th>C</th><th>I</th><th>First-try accuracy</th><th>Due</th></tr></thead><tbody>`;
      for (const s of t.sections) {
        const ids = (mode) => s.items.filter((i) => cat.items[i].mode === mode);
        const cell = (mode) => { const list = ids(mode); return list.length ? `${list.filter(done).length}/${list.length}` : "–"; };
        const st = stats[s.key];
        const acc = st ? Math.round((100 * st.firstTry) / st.tried) : null;
        if (st && st.tried >= 2 && acc < 60) weak.push({ t, s, acc });
        const dueHere = due.filter((d) => d.id.startsWith(`${t.slug}:${s.key}:`)).length;
        html += `<tr><td><a href="#t${t.slug}-s${s.key}">§${esc(s.key)} ${esc(s.title)}</a></td><td>${done(`${t.slug}:${s.key}:read`) ? "✓" : ""}</td><td>${cell("A")}</td><td>${cell("C")}</td><td>${cell("I")}</td>
<td>${acc == null ? "" : `<span class="acc" style="--acc:${acc}%">${acc}% <small>(${st.firstTry}/${st.tried})</small></span>`}</td><td>${dueHere || ""}</td></tr>`;
      }
      html += "</tbody></table>";
    }
    html = `<div class="weak"><h3>Weak spots</h3>${weak.length ? `<ul>${weak.sort((a, b) => a.acc - b.acc).map((w) => `<li><a href="#t${w.t.slug}-s${w.s.key}">${esc(w.t.slug)} §${esc(w.s.key)} ${esc(w.s.title)}</a>: ${w.acc}% right first time. Re-read it, redo its review items, and use its dialogue.</li>`).join("")}</ul>` : "<p>None yet: sections appear here when fewer than 60% of your first attempts there were right (after at least two attempts).</p>"}</div>` + html;
    host.innerHTML = html;
  }

  // ---------------------------------------------------------------- review page
  function renderReview() {
    const host = $("#review");
    if (!host) return;
    const cat = catalog();
    const due = S.dueItems().filter((r) => cat.items[r.id]);
    const upcoming = S.reviewItems().filter((r) => !r.retired && r.due > Date.now()).sort((a, b) => a.due - b.due);
    const fmt = (t) => new Date(t).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
    $("#review-summary").innerHTML = `<strong>${due.length}</strong> due now · ${upcoming.length} later${upcoming.length ? ` (next: ${fmt(upcoming[0].due)})` : ""} · ${S.reviewItems().filter((r) => r.retired).length} mastered`;
    host.innerHTML = due.length ? "" : `<p class="empty">Nothing is due. Items you get wrong in the topics come back here after 1 day, then 3, 7, 21 and 60 days. ${upcoming.length ? '<button type="button" id="study-ahead">Study ahead: review everything queued now</button>' : ""}</p>`;
    $("#study-ahead")?.addEventListener("click", () => { S.makeAllDue(); renderReview(); });
    for (const r of due) host.append(reviewCard(r, cat.items[r.id]));
  }
  function reviewCard(r, item) {
    const el = document.createElement("div");
    el.className = "activity review-card";
    el.dataset.mode = item.mode;
    el.dataset.id = r.id;
    const where = `<a href="#t${item.topic}-s${item.section}">${esc(item.topic)} §${esc(item.section)} ${esc(item.sectionTitle)}</a>`;
    const header = `<h4><span class="mode-chip ${item.mode.toLowerCase()}">${item.mode}</span><span class="title">${inline(item.title)}</span><span class="kind">box ${r.box} · missed ${r.lapses}×</span></h4><p class="why-mode">From ${where}.</p>`;
    const finish = (ok) => {
      S.schedule(r.id, ok, { kind: item.kind });
      S.attempt(r.id, ok, "review");
      const it = S.reviewItem(r.id);
      $(".review-outcome", el).hidden = false;
      $(".review-outcome", el).textContent = ok ? (it.retired ? "Mastered: it will not come back." : `Correct: next review in ${Math.round((it.due - Date.now()) / 86400000)} days.`) : "Not yet: it comes back tomorrow.";
      $(".review-outcome", el).className = `review-outcome ${ok ? "good" : "check"}`;
      $("#review-summary") && setTimeout(() => refreshProgress(), 0);
    };
    if (item.kind === "predict") {
      el.innerHTML = `${header}<pre class="snippet" tabindex="0"><code>${esc(item.code)}</code></pre>
<label>What does it print?</label><textarea class="guess code-editor" rows="3" spellcheck="false" aria-label="Your prediction"></textarea>
<label>Why?</label><textarea class="why" rows="2" aria-label="Your reasoning"></textarea>
<div class="row"><button type="button" class="run-predict primary" disabled>Run and compare</button>${tutor ? '<button type="button" class="variant">Give me a fresh variant (Claude writes it, the runner checks it)</button>' : ""}</div>
<div class="predict-result" hidden><div class="diff-holder"></div><p class="verdict"></p><div class="row"><button type="button" class="ask-claude" hidden>Ask Claude where my reasoning went wrong</button></div><div class="claude-explain" hidden></div><details><summary>Explanation</summary><p>${inline(item.explain)}</p></details></div>
<p class="review-outcome" hidden></p>`;
      let code = item.code;
      let graded = false;
      const widget = predictWidget(el, r.id, { code: () => code, onGraded: ({ exact }) => { if (!graded) { graded = true; finish(exact); } } });
      $("button.variant", el)?.addEventListener("click", async (e) => {
        e.target.disabled = true;
        e.target.textContent = "Claude is writing a variant…";
        const v = await JsTutor.variant({ code: item.code, topicLine: `${item.topic} §${item.section} ${item.sectionTitle}: ${item.title}` }).catch(() => null);
        e.target.disabled = false;
        e.target.textContent = "Another variant";
        if (!v) { e.target.textContent = "No variant this time: try again"; return; }
        const check = await JsRunner.run(v.code);
        if (check.timedOut || !JsRunner.transcript(check)) { e.target.textContent = "That variant did not run cleanly: try again"; return; }
        code = v.code;
        $("pre.snippet code", el).textContent = v.code;
        widget.reset();
        graded = false;
      });
    } else if (item.kind === "challenge") {
      el.innerHTML = `${header}<p>${inline(item.prompt)}</p><p class="why-mode">Write it again from the starting code, without looking at your earlier answer.</p>
<textarea class="code-editor" rows="${Math.max(6, item.starter.split("\n").length + 2)}" spellcheck="false" aria-label="Your code">${esc(item.starter)}</textarea>
<div class="row"><button type="button" class="run-tests primary">Run the tests</button></div><div class="test-results" hidden></div><p class="review-outcome" hidden></p>`;
      const editor = makeEditor($("textarea", el));
      let graded = false;
      $("button.run-tests", el).addEventListener("click", async () => {
        const res = await runTests(editor.value(), item.tests);
        renderTests($(".test-results", el), res, item.tests.length);
        if (res.passed === item.tests.length && !graded) { graded = true; finish(true); }
      });
    } else {
      el.innerHTML = `${header}<div class="h5p-holder"></div><p class="status"></p><p class="review-outcome" hidden></p>`;
      let graded = false;
      mountH5P($(".h5p-holder", el), r.id, item.h5p, item.type, (score, max) => { if (!graded && max != null) { graded = true; finish(score === max); } });
    }
    return el;
  }

  // ---------------------------------------------------------------- views and routing
  // One page; the hash picks the view: #home, #t01, #t02-s4 (topic 02, section 4), #review.
  // The topic views come from the catalog the build writes (from site/topics.mjs), so a new topic needs no change here.
  const VIEWS = { home: "views/home.html", review: "views/review.html" };
  for (const t of catalog().topics) VIEWS[`t${t.slug}`] = `views/t${t.slug}.html`;
  let current = null;
  async function route() {
    const hash = location.hash.slice(1) || "home";
    const m = hash.match(/^(t\d\d)(?:-s([\w-]+))?$/);
    const name = m && VIEWS[m[1]] ? m[1] : VIEWS[hash] ? hash : "home";
    const host = $("#view");
    if (current !== name) {
      const first = current === null;
      host.innerHTML = '<p class="loading">Loading…</p>';
      try {
        const res = await fetch(VIEWS[name]);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        host.innerHTML = await res.text();
      } catch (e) {
        host.innerHTML = `<p class="loading">This view could not be loaded (${esc(e.message)}).</p>`;
        return;
      }
      current = name;
      setupView(host);
      const title = view()?.dataset.title ?? "JsLearn";
      document.title = `${title} · JsLearn Interactive`;
      // The view is not a live region (a screen reader would read the whole page out): announce the change briefly,
      // and after a navigation move focus to the new content so reading starts there.
      $("#route-status").textContent = `${title} page loaded`;
      if (!first && !m?.[2]) $("#main")?.focus({ preventScroll: true });
      if (!m?.[2]) window.scrollTo(0, 0);
    }
    for (const a of $$("header.site nav a")) a.toggleAttribute("aria-current", a.dataset.view === name);
    if (m?.[2]) document.getElementById(`sec-${m[2]}`)?.scrollIntoView();
  }
  function setupView(root) {
    const tocBox = $("details.toc-box", root);
    if (tocBox && window.matchMedia("(min-width: 901px)").matches) tocBox.open = true;
    setupExamples();
    for (const card of $$(".activities .activity", root)) {
      const kind = card.dataset.kind;
      if (kind === "predict") setupPredict(card);
      else if (kind === "challenge") setupChallenge(card);
      else if (kind === "terminal" || kind === "exercise") setupCheck(card);
      else if (kind === "discuss") setupDiscuss(card);
      else if (kind === "h5p") setupH5P(card);
      else if (kind === "memory") window.JsMemory?.mount(card);
      else if (kind === "explainerror") setupExplainError(card);
    }
    setupWarmups();
    for (const b of $$("button.mark-read", root)) b.addEventListener("click", () => S.record(b.dataset.id, { done: !done(b.dataset.id) }));
    $("#export", root)?.addEventListener("click", exportAnswers);
    $("#reset", root)?.addEventListener("click", () => { $(".reset-confirm", root).hidden = false; $("#reset-yes", root).focus(); });
    $("#reset-no", root)?.addEventListener("click", () => { $(".reset-confirm", root).hidden = true; });
    $("#reset-yes", root)?.addEventListener("click", () => { S.reset(); current = null; route(); });
    if (tutor) for (const el of $$(".tutor-only", root)) el.hidden = false;
    refreshProgress();
    renderReview();
  }
  // In a Claude artifact, plain download links are blocked: use the `downloads` capability there.
  async function exportAnswers(e) {
    const data = JSON.stringify(S.all(), null, 2);
    const downloads = await (window.claude?.use?.("downloads") ?? null);
    if (downloads) {
      try { await downloads.save({ filename: "jslearn-progress.json", data }); } catch { e.target.textContent = "Download declined"; }
      return;
    }
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([data], { type: "application/json" })), download: "jslearn-progress.json" });
    a.click();
  }
  async function init() {
    $("button.skip")?.addEventListener("click", () => { const main = $("#main"); main?.focus(); main?.scrollIntoView(); });
    S.onChange(refreshProgress);
    window.addEventListener("hashchange", route);
    await route();
    // Light up the in-page tutor if Claude is reachable (only when the site runs as a Claude artifact).
    tutor = await JsTutor.ready();
    document.body.classList.toggle("has-tutor", !!tutor);
    if (tutor) { renderReview(); for (const el of $$(".tutor-only")) el.hidden = false; }
  }
  document.addEventListener("DOMContentLoaded", init);
})();
