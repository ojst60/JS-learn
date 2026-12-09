# JsLearn Interactive (topics 01–04)

A website version of topics 01 to 04. Each topic's full `README.md` is included, unshortened. Activities are ordered by the **ICAP framework** (Chi & Wylie, 2014): learning improves as engagement moves from **P**assive to **A**ctive to **C**onstructive to **I**nteractive.

| Mode | What you do |
|------|-------------|
| **P**assive | Read each section; mark it read. |
| **A**ctive | <ul><li>Run, edit and break every example, in a CodeMirror editor with output that matches Node.</li><li>Step through memory diagrams of variables, objects and references. Every step is verified against a real run.</li><li>Use H5P quick checks, ordering, matching, mark-the-words and spaced-repetition flashcards.</li><li>Start each section with a warm-up that recalls earlier examples.</li><li>Do terminal tasks for Node-only features.</li></ul> |
| **C**onstructive | <ul><li>**Predict, then run**: give your output and your reasons, then see a line-by-line diff with the first wrong character marked.</li><li>**Explain the error**: read a real error message, then explain its cause and fix.</li><li>**H5P essays**: write an explanation in your own words.</li><li>**Code challenges and find-the-bug tasks**: checked by tests; no solutions are shipped.</li></ul> |
| **I**nteractive | A dialogue per section. As a Claude artifact, it runs in the page and builds on your own answers. Locally, the page builds a prompt quoting your answers, for you to paste into Claude. |

**Learning loop**

- **Review queue:** every miss (a wrong prediction, a quiz below full marks, a challenge that needed several tries) enters a Leitner review queue. It comes back after 1 day, then 3, 7, 21 and 60, and a miss sends it back to 1 day.
- **Review page:** you answer the queued items again from memory. With the tutor available, Claude can write a fresh variant of a snippet; the runner executes it, so the expected output never depends on Claude.
- **Home dashboard:** shows progress per section and ICAP mode, first-try accuracy and weak spots.

## Two ways to run it

```
cd site
npm install          # once: marked, highlight.js, h5p-standalone, CodeMirror, esbuild
node build.mjs       # builds site/public (downloads the H5P content types from the H5P Hub the first time)
node serve.mjs       # local site: http://localhost:4180
```

The same page is also published as a private Claude artifact, from `public/artifact.html` and its supporting files. It declares two capabilities: `sample` (Claude, for the in-page tutor) and `downloads` (exporting your answers). Without Claude the site still works fully, and every tutor feature falls back to the copy-prompt flow. The site is one page with hash routes (`#home`, `#t01`, `#t02-s4`, `#review`) that load fragments from `views/`. That's because only the published page itself gets the artifact runtime.

## Files

- `topics.mjs`: the list of topics. It is the only place to add one (plus `activities/<slug>.mjs`); the build, the checks and the page all read it.
- `build.mjs`: renders the READMEs, writes the activity cards, H5P content, `assets/catalog.js`, the views and the two shells (`index.html`, `artifact.html`). It also bundles `lib/editor-entry.mjs` into `assets/editor.js` with esbuild.
- `activities/<topic>.mjs`: the activities per README section. Kinds are `h5p`, `predict`, `explainerror`, `challenge`, `memory`, `terminal`, `exercise` and `discuss`.
- `lib/h5p.mjs`: builds each H5P activity's `content.json` from the content type's own sample. The `h5p.json` manifest is written once per content type (`h5p/types/<Type>/`) and shared, so each activity adds one file to the site, not two (a published artifact version holds at most 511 files).
- `assets/`: the browser code.
  - `runner.js`: a Worker sandbox that prints what Node prints. It ports Node's `util.format` and `util.inspect` (quotes, line breaks at 80 columns, grouped number arrays, `console.table`), waits for timers as Node does, and reports unhandled rejections. It cannot show a promise's state or Node's stack traces.
  - `store.js`: progress, the Leitner queue and statistics.
  - `diff.js`: the line-by-line comparison.
  - `tutor.js`: Claude via `claude.use("sample")`. Replies are escaped before rendering.
  - `memory.js`: the diagrams.
  - `app.js`: routing and components.
- `verify.mjs`: checks the build in Chromium, from topic 25's Playwright:
  - Predict snippets and error messages match both Node and the runner.
  - Every memory-diagram step matches a real run.
  - Challenge starters fail their tests, and reference solutions pass them (with `REFERENCES=…`; the solutions are kept outside the repo).
  - All H5P activities render, and every README line appears in full on its page.
  - Every snippet in `runner-corpus.mjs` prints exactly what Node prints, stdout and stderr compared separately.
  - The review loop, editor, dashboard and tutor wiring work. The tutor is tested with a stand-in `claude.use`.
  - H5P answers are saved for every activity on a page, and H5P review items are graded.
  - Challenge statistics survive a reload, memory-diagram predictions stay visible, and a failed tutor turn is taken back.
  - Route changes are announced without a page-wide live region, and the dev server survives a malformed URL.
  - axe reports no WCAG 2 A/AA violations in light or dark mode, on every topic page.

The H5P content types come from h5p.org and are MIT-licensed. CodeMirror 6 is also MIT. The ICAP source is Chi, M. T. H., & Wylie, R. (2014), *Educational Psychologist*, 49(4), 219–243.
