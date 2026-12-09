// Bundled by build.mjs (esbuild) into public/assets/editor.js. Exposes window.JsEditor.create(textarea):
// replaces a <textarea class="code-editor"> with a CodeMirror 6 editor (syntax colours, line numbers, bracket matching,
// auto-indent, Tab to indent; Escape then Tab leaves the editor, so keyboard users are never trapped).
// The textarea stays in the DOM, hidden and kept in sync, so anything that reads it still works.
import { EditorView, basicSetup } from "codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { syntaxHighlighting } from "@codemirror/language";
import { classHighlighter } from "@lezer/highlight";

const theme = EditorView.theme({
  "&": { backgroundColor: "var(--code-bg)", color: "var(--ink)", borderRadius: "8px", fontSize: "0.86em" },
  ".cm-content": { fontFamily: '"SF Mono", ui-monospace, Menlo, Consolas, monospace', caretColor: "var(--ink)" },
  ".cm-gutters": { backgroundColor: "var(--code-bg)", color: "var(--muted)", border: "none" },
  ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "color-mix(in srgb, var(--accent) 8%, transparent)" },
  "&.cm-focused": { outline: "2px solid var(--accent)" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": { backgroundColor: "color-mix(in srgb, var(--accent) 25%, transparent) !important" },
});

function create(textarea) {
  const view = new EditorView({
    doc: textarea.value,
    extensions: [
      basicSetup,
      javascript(),
      syntaxHighlighting(classHighlighter),
      keymap.of([indentWithTab]),
      theme,
      EditorView.updateListener.of((u) => { if (u.docChanged) textarea.value = u.state.doc.toString(); }),
      // tabindex makes the (already focusable) contenteditable an explicit tab stop, so a horizontally scrolling
      // editor is recognised as keyboard-reachable (axe: scrollable-region-focusable).
      EditorView.contentAttributes.of({ "aria-label": textarea.getAttribute("aria-label") ?? "Code editor", tabindex: "0" }),
    ],
  });
  textarea.hidden = true;
  textarea.after(view.dom);
  return {
    value: () => view.state.doc.toString(),
    set: (v) => view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: v } }),
    focus: () => view.focus(),
    view,
  };
}
window.JsEditor = { create };
