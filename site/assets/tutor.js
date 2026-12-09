// The in-page tutor. When the site runs as a Claude artifact, `claude.use("sample")` lets the page ask Claude directly:
// dialogues happen inside the page (ICAP's interactive mode), essays get feedback on their actual content, wrong
// predictions get an explanation aimed at the learner's own reasoning, and review items get fresh variants.
// Opened as a plain local site there is no Claude: every function resolves null and the page keeps its copy-prompt
// fallback. Claude's text is untrusted: it is only ever rendered through `format`, which escapes everything.
(function () {
  let samplePromise = null;
  function ready() {
    if (!samplePromise) {
      samplePromise = (async () => {
        try { return (await window.claude?.use?.("sample")) ?? null; } catch { return null; }
      })();
    }
    return samplePromise;
  }

  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  // A small, safe Markdown subset: fenced code, inline code, bold, paragraphs.
  function format(text) {
    return String(text).split(/```(?:\w+)?\n?/).map((part, i) => {
      if (i % 2 === 1) return `<pre><code>${esc(part.replace(/\n$/, ""))}</code></pre>`;
      return part.split(/\n{2,}/).filter((p) => p.trim()).map((p) => `<p>${esc(p).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>")}</p>`).join("");
    }).join("");
  }

  const TUTOR_RULES = `You are a patient JavaScript tutor for an adult learning from zero to expert with a course called JsLearn.
Rules: never hand over the answer outright. Ask one question at a time and build on the learner's own words.
When their explanation is incomplete, give a counter-example or a tiny snippet to predict. Keep replies short (under 120 words
unless showing code). Be precise: JavaScript facts must be correct for Node 24 / modern browsers; if unsure, say so.
When the learner can state the rule correctly, say so clearly and ask them to restate it in one sentence.`;

  async function ask(input, { onText, json = false, signal } = {}) {
    const sample = await ready();
    if (!sample) return null;
    if (json) return sample.json(input, { signal, cache: false });
    const r = await sample(input, { onText, signal, cache: false });
    return r.text;
  }

  // A dialogue turn. `history` is [{role, content}], ending with the learner's message.
  function chat(context, history, onText) {
    const first = { role: "user", content: `${TUTOR_RULES}\n\nContext for this conversation:\n${context}\n\n---\n${history[0].content}` };
    return ask([first, ...history.slice(1)], { onText });
  }

  function explainMistake({ code, guess, why, actual }, onText) {
    return ask(`${TUTOR_RULES}

The learner predicted the output of this JavaScript before running it.
Code:
\`\`\`js
${code}
\`\`\`
Their prediction:
\`\`\`
${guess}
\`\`\`
Their reasoning: ${why}
Actual output (from really running it):
\`\`\`
${actual}
\`\`\`
In at most 150 words: name the exact step where their reasoning went wrong (quote their words), explain the rule that
applies, and end with one short question that checks they now understand. Do not restate the whole output.`, { onText });
  }

  function essayFeedback({ task, model, response }, onText) {
    return ask(`${TUTOR_RULES}

The learner answered this explanation task in their own words.
Task: ${task}
A model answer (for you, not to be pasted back): ${model}
The learner's answer: ${response}

Give feedback in at most 150 words: first what is correct (be specific), then what is missing or wrong, and one question
that would lead them to the missing idea. Do not rewrite their answer for them and do not give a score.`, { onText });
  }

  // A fresh "predict the output" snippet that tests the same idea. The page runs it to get the true output, so
  // correctness never depends on Claude's claim about what it prints.
  async function variant({ code, topicLine }) {
    const r = await ask(`Write a NEW short JavaScript snippet that tests the same idea as this one, for a learner who must predict its exact output.
Idea / section: ${topicLine}
Original:
\`\`\`js
${code}
\`\`\`
Constraints: 3 to 10 lines; plain JavaScript that runs in a browser Web Worker (no require, import, process, DOM, timers,
randomness or dates); prints with console.log only; deterministic; does not throw uncaught errors (catch and print e.name);
different values and names from the original; same underlying rule.
Answer as JSON: {"code": "...", "idea": "one sentence naming the rule it tests"}`, { json: true });
    if (!r || typeof r.code !== "string") return null;
    if (/\b(require|import|process|document|window|setTimeout|setInterval|Math\.random|Date)\b/.test(r.code)) return null;
    return r;
  }

  window.JsTutor = { ready, chat, explainMistake, essayFeedback, variant, format };
})();
