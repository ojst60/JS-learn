// Line-by-line comparison of a prediction with the real output: each line is marked as matching or not, and within a
// mismatched line the first differing character is highlighted, so the learner sees exactly where reasoning went wrong.
(function () {
  const norm = (s) => s.replace(/\r/g, "").replace(/[ \t]+$/gm, "").replace(/[ \t]+/g, " ").trim();
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  // Mark the first position where two strings differ.
  function highlight(line, other) {
    let i = 0;
    while (i < line.length && i < other.length && line[i] === other[i]) i++;
    if (i >= line.length) return esc(line) + (other.length > line.length ? '<mark class="missing" title="something is missing here"> </mark>' : "");
    return `${esc(line.slice(0, i))}<mark>${esc(line.slice(i))}</mark>`;
  }

  function compare(guess, actual) {
    const g = norm(guess).split("\n");
    const a = norm(actual).split("\n");
    const rows = [];
    let same = 0;
    for (let i = 0; i < Math.max(g.length, a.length); i++) {
      const gl = g[i];
      const al = a[i];
      const ok = gl !== undefined && gl.trim() === (al ?? "").trim() && al !== undefined;
      if (ok) same++;
      rows.push({ n: i + 1, guess: gl, actual: al, ok });
    }
    return { exact: norm(guess) === norm(actual), rows, same, total: Math.max(g.length, a.length) };
  }

  function render(result) {
    const body = result.rows.map((r) => {
      const guessCell = r.guess === undefined ? '<em class="none">(no line)</em>' : r.ok ? esc(r.guess) : highlight(r.guess, r.actual ?? "");
      const actualCell = r.actual === undefined ? '<em class="none">(no line)</em>' : r.ok ? esc(r.actual) : highlight(r.actual, r.guess ?? "");
      return `<tr class="${r.ok ? "ok" : "bad"}"><td class="n">${r.n}</td><td class="mark">${r.ok ? "✓" : "✗"}</td><td><code>${guessCell}</code></td><td><code>${actualCell}</code></td></tr>`;
    }).join("");
    return `<table class="diff"><thead><tr><th>#</th><th></th><th>your prediction</th><th>actual output</th></tr></thead><tbody>${body}</tbody></table>
<p class="diff-summary">${result.same} of ${result.total} line${result.total === 1 ? "" : "s"} match.</p>`;
  }
  window.JsDiff = { compare, render, norm };
})();
