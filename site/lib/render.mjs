// Turns a topic README into page sections without dropping a word: the text is split at its "## n." headings and
// every part is rendered in full. Code blocks become interactive components: JavaScript examples get an editor and a
// Run button when they can run in a browser; terminal blocks get a copy button and a "try it in your terminal" note.
import { Marked } from "marked";
import hljs from "highlight.js/lib/core";
import javascript from "highlight.js/lib/languages/javascript";

hljs.registerLanguage("javascript", javascript);

export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Code that needs Node (modules, process, vm, util, files) cannot run in the browser runner.
const NODE_ONLY = /\b(require\s*\(|process\.|module\.exports|__dirname|vm\.|util\.|Buffer\.|node:)|^\s*(import|export)\s/m;
const SHELL = /^(node|echo|npm|\.\/|NODE_|cd |kill |\$ )/;

function codeBlock(text, lang) {
  const isJs = /^(js|javascript)$/.test(lang ?? "");
  if (isJs) {
    const runnable = !NODE_ONLY.test(text);
    const highlighted = hljs.highlight(text, { language: "javascript" }).value;
    return `<div class="example${runnable ? "" : " node-only"}" data-code="${esc(text)}">
<div class="example-bar"><span class="mode-chip a" title="Active: run it, change it, break it">A</span><span class="example-label">${runnable ? "Example: run it, then change it" : "Node-only example: run it in your terminal"}</span>
${runnable ? '<button type="button" class="run">Run</button><button type="button" class="edit">Edit</button><button type="button" class="reset" hidden>Reset</button>' : '<button type="button" class="copy">Copy</button>'}</div>
<pre tabindex="0"><code class="hljs language-javascript">${highlighted}</code></pre><div class="output" hidden></div></div>`;
  }
  const firstLine = text.split("\n").find((l) => l.trim()) ?? "";
  const shell = SHELL.test(firstLine.trim()) || /^>\s/.test(firstLine);
  if (shell) {
    return `<div class="terminal" data-code="${esc(text)}"><div class="example-bar"><span class="mode-chip a" title="Active">A</span><span class="example-label">Try it in your terminal</span><button type="button" class="copy">Copy</button></div><pre tabindex="0"><code>${esc(text)}</code></pre></div>`;
  }
  return `<pre class="plain" tabindex="0"><code>${esc(text)}</code></pre>`;
}

const marked = new Marked({
  gfm: true,
  renderer: {
    code({ text, lang }) { return codeBlock(text, lang); },
    heading({ tokens, depth, text }) {
      const inner = this.parser.parseInline(tokens);
      const m = text.match(/^(\d+(?:\.\d+)*)\.?\s/);
      const id = m ? `s${m[1].replace(/\./g, "-")}` : `h-${text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
      return `<h${depth} id="${id}">${inner}</h${depth}>\n`;
    },
    link({ href, tokens }) {
      const inner = this.parser.parseInline(tokens);
      return `<a href="${esc(href)}"${/^https?:/.test(href) ? ' target="_blank" rel="noopener"' : ""}>${inner}</a>`;
    },
  },
});

// Bare URLs in "Further reading" lists become links.
const autolink = (html) => html.replace(/(^|[\s(·])(https:\/\/[^\s<)·,]+)/g, (m, pre, url) => `${pre}<a href="${url}" target="_blank" rel="noopener">${url}</a>`);

export function renderMarkdown(md) {
  return autolink(marked.parse(md));
}

// Split a README into: title, intro (before the first "## "), and sections keyed by number ("1".."21", or a slug).
export function splitReadme(md) {
  const lines = md.split("\n");
  const title = lines[0].replace(/^#\s+/, "");
  const sections = [];
  let current = { key: "intro", heading: null, lines: [], part: "foundations" };
  let part = "foundations";
  for (const line of lines.slice(1)) {
    if (/^# Expert layer/.test(line)) {
      sections.push(current);
      part = "expert";
      current = { key: "expert-intro", heading: null, lines: [], part };
      continue;
    }
    const h = line.match(/^## (.*)$/);
    if (h) {
      sections.push(current);
      const num = h[1].match(/^(\d+)\./);
      const key = num ? num[1] : h[1].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      current = { key, heading: h[1], lines: [], part: /^further reading/i.test(h[1]) ? "reference" : part };
      continue;
    }
    current.lines.push(line);
  }
  sections.push(current);
  return { title, sections: sections.filter((s) => s.heading || s.lines.some((l) => l.trim() && l.trim() !== "---")) };
}
