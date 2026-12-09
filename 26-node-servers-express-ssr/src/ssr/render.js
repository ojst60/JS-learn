import { createElement } from "react";
import { renderToString } from "react-dom/server";

// §9 Serialize state for an inline <script> SAFELY. JSON.stringify alone is an XSS hole: a string containing
// "</script><script>alert(1)</script>" would end the script tag. Writing every "<" as the six-character
// escape sequence < (which JSON.parse reads back as "<") closes it. The LINE SEPARATOR and
// PARAGRAPH SEPARATOR characters are escaped too: they are legal in JSON strings but were line
// terminators in JavaScript source before ES2019. Libraries: serialize-javascript, jsesc, devalue.
const LINE_SEPARATOR = String.fromCharCode(0x2028);
const PARAGRAPH_SEPARATOR = String.fromCharCode(0x2029);
const BACKSLASH_U = "\\" + "u";                 // the two characters  \u  , built this way so no tool turns them into a real character

export function serializeState(state) {
  return JSON.stringify(state)
    .replaceAll("<", `${BACKSLASH_U}003c`)
    .replaceAll(LINE_SEPARATOR, `${BACKSLASH_U}2028`)
    .replaceAll(PARAGRAPH_SEPARATOR, `${BACKSLASH_U}2029`);
}

const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function renderPage({ App, state, scriptSrc = "/client.js" }) {
  const markup = renderToString(createElement(App, { state }));     // synchronous HTML string; effects do not run
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(state.title)}</title>
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <div id="root">${markup}</div>
  <script>window.__STATE__ = ${serializeState(state)};</script>
  <script type="module" src="${scriptSrc}"></script>
</body>
</html>`;
}
