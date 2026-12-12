// Speech text for the audio reader: turns prose, JavaScript, shell commands and program output into the words a
// person would say, without losing track of where each word came from.
//
// Every function returns "pieces": { s, e, say } where s..e is the slice of the input the words were made from
// (s = null for words the reader adds, such as "end if" or "string"), and `say` is what to speak. The reader joins
// the pieces into one utterance and uses s..e to highlight the word being spoken on the page.
//
// Code is read the way a developer reads it aloud ("const total equals price times quantity", "if x greater than
// 3 ... end if"), or, in "symbols" mode, with every bracket and semicolon named. Pure functions: verify.mjs loads
// this file in Node (it sets globalThis.JsSpeechText) and checks the readings.
(function (root) {
  "use strict";

  // ------------------------------------------------------------------ shared tables
  // Words the phonemizer gets wrong or that read better expanded. Keys are matched case-sensitively first.
  const WORDS = {
    "e.g.": "for example", "i.e.": "that is", "etc.": "et cetera", "vs.": "versus", vs: "versus", "cf.": "compare",
    NaN: "nan", async: "a-sync", typeof: "type of", instanceof: "instance of", README: "read me", REPL: "repple",
    npm: "N P M", npx: "N P X", stdin: "standard in", stdout: "standard out", stderr: "standard error",
    TODO: "to do", ICAP: "I-CAP", ECMAScript: "ecma script", ECMA: "ecma", WebAssembly: "web assembly", BigInt: "big int", bigint: "big int",
    RegExp: "reg exp", eval: "e-val", isNaN: "is nan", TC39: "T C 39", V8: "V 8", "UTF-8": "U T F 8", "UTF-16": "U T F 16",
  };
  // Symbols in prose. Padded with spaces; the joiner collapses runs of spaces.
  const PROSE_SYMBOLS = {
    "→": " gives ", "⇒": " gives ", "←": " comes from ", "↔": " both ways ", "≤": " less than or equal to ", "≥": " greater than or equal to ",
    "≠": " not equal to ", "≈": " about ", "×": " times ", "÷": " divided by ", "±": " plus or minus ", "§": " section ", "&": " and ",
    "✓": " yes ", "✔": " yes ", "✗": " no ", "✘": " no ", "•": ",", "·": ",", "—": ", ", "|": ", ", "~": " about ", "#": " number ", "@": " at ",
    "+": " plus ", "=": " equals ", "<": " less than ", ">": " greater than ", "^": " to the power ", "*": " times ", "/": " slash ",
    "(": ",", ")": ",", "[": ",", "]": ",", "{": ",", "}": ",", "\"": "", "“": "", "”": "", "`": "", "_": " ", "'": "", "‘": "", "’": "", "\\": " backslash ",
  };
  // Names for symbols, used in "symbols" mode, in strings made only of symbols, and in shell commands.
  const SYMBOL_NAMES = {
    "(": "open paren", ")": "close paren", "{": "open brace", "}": "close brace", "[": "open bracket", "]": "close bracket",
    ";": "semicolon", ",": "comma", ".": "dot", ":": "colon", "?": "question mark", "!": "exclamation mark", "\"": "quote", "'": "single quote",
    "`": "backtick", "=": "equals", "+": "plus", "-": "dash", "*": "star", "/": "slash", "\\": "backslash", "%": "percent", "&": "ampersand",
    "|": "pipe", "^": "caret", "~": "tilde", "<": "less than", ">": "greater than", "#": "hash", "@": "at", "$": "dollar", "_": "underscore",
    " ": "space", "\t": "tab", "\n": "new line",
  };
  // Operators read as a developer says them. In "natural" mode these replace the symbol; "symbols" mode uses the same
  // words for multi-character operators (saying "equals equals equals" helps nobody) and SYMBOL_NAMES for the rest.
  const OPERATORS = {
    "=": "equals", "==": "double equals", "===": "triple equals", "!=": "not equals", "!==": "not triple equals",
    "+": "plus", "-": "minus", "*": "times", "/": "divided by", "%": "remainder", "**": "to the power of",
    "++": "plus plus", "--": "minus minus", "+=": "plus equals", "-=": "minus equals", "*=": "times equals", "/=": "divide equals",
    "%=": "remainder equals", "**=": "power equals", "&&": "and", "||": "or", "??": "nullish or", "!": "not",
    "&&=": "and equals", "||=": "or equals", "??=": "nullish equals", "<": "less than", ">": "greater than",
    "<=": "less than or equal to", ">=": "greater than or equal to", "=>": "arrow", "...": "spread", "?.": "optional dot", ".": "dot",
    "&": "bitwise and", "|": "bitwise or", "^": "x or", "~": "bitwise not", "<<": "shift left", ">>": "shift right", ">>>": "unsigned shift right",
    "<<=": "shift left equals", ">>=": "shift right equals", ">>>=": "unsigned shift right equals", "&=": "and equals", "|=": "or equals", "^=": "x or equals",
    "@": "at", "#": "hash",
  };
  const PUNCT = Object.keys(OPERATORS).concat(["(", ")", "{", "}", "[", "]", ";", ",", ":", "?"]).sort((a, b) => b.length - a.length);
  const KEYWORDS = new Set(("break case catch class const continue debugger default delete do else export extends finally for function if import in " +
    "instanceof let new return super switch this throw try typeof var void while with yield await async of static get set from as " +
    "null undefined true false NaN Infinity").split(" "));
  const CONTROL = new Set(["if", "while", "for", "switch", "catch", "with"]);
  // A "/" after one of these starts a regular expression, not a division.
  const REGEX_AFTER = new Set(["(", ",", "=", ":", "[", "!", "&", "|", "?", "{", "}", ";", "+", "-", "*", "%", "<", ">", "~", "^", "=>", "&&", "||", "??",
    "return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "yield", "await", "==", "===", "!=", "!==", "+=", "-="]);
  // Identifiers that read better spelled out or expanded inside code.
  const IDENTS = { NaN: "nan", isNaN: "is nan", JSON: "Jason", fn: "f n", idx: "index", msg: "message", btn: "button", src: "source", str: "string", num: "num", args: "args", argv: "arg v", Infinity: "infinity", typeof: "type of", instanceof: "instance of", async: "a-sync" };

  const isWordChar = (c) => /[\p{L}\p{N}_$]/u.test(c);
  const hasLetters = (s) => /[\p{L}\p{N}]/u.test(s);

  // ------------------------------------------------------------------ joining pieces into one utterance
  // Returns { text, spans } where spans[i] = [start, end] of piece i inside text (or null when it says nothing).
  // No space goes before closing punctuation, so the voice keeps the right rhythm.
  function join(pieces) {
    let text = "";
    const spans = [];
    const PUNCT_ONLY = /^[,.;:!?…]+$/;
    for (const p of pieces) {
      const say = String(p.say ?? "").replace(/\s+/g, " ");
      const word = say.trim();
      if (!word) { spans.push(null); continue; }
      text = text.replace(/ +$/, "");
      const lead = word.match(/^[,.;:!?…]+/)?.[0] ?? "";
      // Two marks in a row keep the stronger one: ", ." becomes ".", and ". ," stays ".". Nothing starts with a mark.
      let body = word;
      if (lead && (text === "" || /[,.;:!?…]$/.test(text))) {
        if (/,$/.test(text) && /^[.;:!?]/.test(lead)) text = text.slice(0, -1);   // the stronger mark wins
        else body = word.slice(lead.length).trimStart();                          // the earlier mark stands
      }
      if (!body) { spans.push(null); continue; }
      const glue = text === "" || /^[,.;:!?…)]/.test(body) ? "" : " ";
      text += glue;
      const start = text.length;
      text += body;
      spans.push(PUNCT_ONLY.test(body) ? null : [start, text.length]);
    }
    // A span can point past a comma that a later full stop replaced: clamp it.
    for (const sp of spans) if (sp && sp[1] > text.length) sp[1] = text.length;
    return { text, spans };
  }

  // ------------------------------------------------------------------ prose
  // `code` lists [start, end] ranges of the text that came from inline <code> elements: those are read as code.
  function prose(text, code = []) {
    const out = [];
    let at = 0;
    const ranges = [...code].sort((a, b) => a[0] - b[0]);
    for (const [cs, ce] of ranges) {
      if (cs > at) proseRun(text, at, cs, out);
      for (const p of inlineCode(text.slice(cs, ce))) out.push(shift(p, cs));
      at = Math.max(at, ce);
    }
    if (at < text.length) proseRun(text, at, text.length, out);
    return out;
  }
  const shift = (p, by) => ({ ...p, s: p.s == null ? null : p.s + by, e: p.e == null ? null : p.e + by });

  const PROSE_TOKEN = /\s+|U\+[0-9A-Fa-f]{4,6}\b|\[\]|\(\)|\{\}|(?:[A-Za-z]\.){2,}|[\p{L}\p{N}_$]+(?:[.'’\-][\p{L}\p{N}_$]+)*\+*|[^\s\p{L}\p{N}_$]/gu;
  function proseRun(text, from, to, out) {
    const slice = text.slice(from, to);
    for (const m of slice.matchAll(PROSE_TOKEN)) {
      const tok = m[0];
      const s = from + m.index;
      const e = s + tok.length;
      if (/^\s+$/.test(tok)) continue;
      if (isWordChar(tok[0]) || /^(?:[A-Za-z]\.){2,}$/.test(tok)) {
        // "e.g." arrives as "e.g" + "." from the tokenizer: claim the dot when the word wants it.
        const next = text[e];
        if (next === "." && WORDS[`${tok}.`]) { out.push({ s, e: e + 1, say: WORDS[`${tok}.`] }); skipDot(out, e); continue; }
        out.push({ s, e, say: proseWord(tok) });
      } else if (tok === "[]" || tok === "()" || tok === "{}") {
        out.push({ s, e, say: { "[]": " empty brackets ", "()": " parens ", "{}": " empty braces " }[tok] });
      } else if (tok === "." && out.skip === s) {
        out.skip = undefined;
      } else if (tok === "-" && /\d/.test(text[s - 1] ?? "") && /\d/.test(text[e] ?? "")) {
        out.push({ s, e, say: " to " });                            // 1-3 → "1 to 3"
      } else if (tok === "–") {
        out.push({ s, e, say: /\d/.test(text[s - 1] ?? "") ? " to " : ", " });
      } else if (tok === "%" && /\d/.test(text[s - 1] ?? "")) {
        out.push({ s, e, say: " percent" });
      } else if (tok in PROSE_SYMBOLS) {
        // "*" and "/" only mean times and slash with spaces around them; "a/b" reads "a slash b" either way.
        out.push({ s, e, say: PROSE_SYMBOLS[tok] });
      } else {
        out.push({ s, e, say: tok });                                // . , ; : ! ? ' and anything else keeps its rhythm
      }
    }
  }
  function skipDot(out, at) { out.skip = at; }

  function proseWord(w) {
    if (WORDS[w]) return WORDS[w];
    if (WORDS[w.toLowerCase()] && /\./.test(w)) return WORDS[w.toLowerCase()];
    let m;
    if ((m = w.match(/^(.+)\.js$/i))) return `${proseWord(m[1])} J S`;           // Node.js, Vue.js
    if ((m = w.match(/^ES(\d{1,4})$/))) return `E S ${m[1]}`;                     // ES2015
    if ((m = w.match(/^U\+([0-9A-Fa-f]{4,6})$/))) return `U plus ${m[1].toUpperCase().split("").join(" ")}`;   // U+00E9
    if (/^v?\d+(\.\d+){2,}$/.test(w)) return `version ${w.replace(/^v/, "").split(".").join(" dot ")}`;
    if (/^\d[\d_]*\d$/.test(w) && w.includes("_")) return w.replace(/_/g, "");
    if ((m = w.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/))) return `${m[1]} to ${m[2]}`;     // 1-3
    if (/\+\+$/.test(w)) return `${proseWord(w.replace(/\+\+$/, ""))} plus plus`;
    // console.log, Number.MAX_SAFE_INTEGER, arr.length: identifiers joined by dots are code.
    if (/^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)+$/.test(w) && !/^(?:[A-Za-z]\.)+[A-Za-z]?$/.test(w)) return w.split(".").map(ident).join(" dot ");
    if (BRANDS[w]) return BRANDS[w];
    if (/_/.test(w) || /[a-z][A-Z]/.test(w)) return ident(w);             // localStorage, toFixed, SyntaxError
    if (/^[A-Z]{2,}$/.test(w)) {
      if (SHOUTED.has(w) || (w.length >= 4 && /[AEIOU]/.test(w) && !ACRONYMS.has(w))) return w.toLowerCase();
    }
    return w;
  }
  // Product names whose capitals are not word breaks.
  const BRANDS = { JsLearn: "J S Learn", JavaScript: "JavaScript", TypeScript: "TypeScript", JavaScriptCore: "JavaScript Core", GitHub: "GitHub", YouTube: "YouTube", macOS: "mac O S", iOS: "i O S", iPhone: "iPhone" };
  // Capitals that are ordinary words written for emphasis ("does NOT change"), and acronyms that must stay spelled.
  const SHOUTED = new Set("IS NOT ARE THE AND OR IT A AN TO OF IN ON NO ALL ANY ONE TWO NEW OLD YOU CAN BUT HAS WAS DO DOES ONLY SAME COPY NEVER ALWAYS DON'T WILL MUST".split(" "));
  const ACRONYMS = new Set("ASCII JSON HTML HTTP HTTPS AJAX WASM UUID IEEE ECMA NULL".split(" "));

  // ------------------------------------------------------------------ identifiers, numbers, strings
  const LETTER = /^[A-Za-z]$/;
  function ident(name) {
    if (IDENTS[name]) return IDENTS[name];
    if (WORDS[name] && !/\s/.test(name)) return WORDS[name];
    let lead = "";
    let rest = name;
    while (/^[$_#]/.test(rest)) { lead += { $: "dollar ", _: "underscore ", "#": "private " }[rest[0]]; rest = rest.slice(1); }
    if (!rest) return lead.trim();
    const allCaps = /^[A-Z0-9_]+$/.test(rest) && /[A-Z]/.test(rest);
    const parts = rest
      .split("_").filter(Boolean)
      .flatMap((p) => (allCaps ? [p] : p.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").split(" ")))
      .flatMap((p) => p.replace(/([A-Za-z])(\d)/g, "$1 $2").replace(/(\d)([A-Za-z])/g, "$1 $2").split(" "))
      .map((p) => (IDENTS[p] ?? (allCaps && p.length > 1 && /[AEIOUY]/.test(p) ? p.toLowerCase() : p)));
    return (lead + parts.join(" ")).trim();
  }
  function number(v) {
    let m;
    const big = v.endsWith("n") && !/^0[xob]/i.test(v.slice(0, -1)) ? " big int" : /^0[xob].*n$/i.test(v) ? " big int" : "";
    let n = big ? v.slice(0, -1) : v;
    n = n.replace(/_/g, "");
    if ((m = n.match(/^0[xX]([\da-fA-F]+)$/))) return `hex ${m[1].toUpperCase().split("").join(" ")}${big}`;
    if ((m = n.match(/^0[bB]([01]+)$/))) return `binary ${m[1].split("").join(" ")}${big}`;
    if ((m = n.match(/^0[oO]([0-7]+)$/))) return `octal ${m[1].split("").join(" ")}${big}`;
    if ((m = n.match(/^(\d*\.?\d+)[eE]([+-]?\d+)$/))) return `${m[1].startsWith(".") ? "0" + m[1] : m[1]} e ${m[2].replace("-", "minus ").replace("+", "")}`;
    if (n.startsWith(".")) n = "0" + n;
    if (n.endsWith(".")) n = n.slice(0, -1);
    return n + big;
  }
  // The words for a string's contents. Short runs of symbols are named; text keeps its punctuation.
  const ESCAPES = { n: "backslash n", t: "backslash t", r: "backslash r", "0": "backslash zero", b: "backslash b", f: "backslash f", v: "backslash v", "\\": "backslash", "\"": "quote", "'": "single quote", "`": "backtick", $: "dollar" };
  const symbolName = (c) => SYMBOL_NAMES[c] ?? (/\p{Extended_Pictographic}/u.test(c) ? "emoji" : /[\u0300-\u036f\ufe0f\u200d]/.test(c) ? "" : c);
  function literal(content) {
    if (content === "") return "";
    // Escapes first, left to right, so "\\n" is a backslash then an n, not a new line.
    let s = "";
    for (let i = 0; i < content.length; i++) {
      const c = content[i];
      if (c !== "\\" || i === content.length - 1) { s += c; continue; }
      const n = content[++i];
      let m;
      if (n === "u" && (m = content.slice(i + 1).match(/^\{([\da-fA-F]+)\}|^[\da-fA-F]{4}/))) { s += ` backslash u ${(m[1] ?? m[0]).toUpperCase().split("").join(" ")} `; i += m[0].length; }
      else if (n === "x" && (m = content.slice(i + 1).match(/^[\da-fA-F]{2}/))) { s += ` backslash x ${m[0].toUpperCase().split("").join(" ")} `; i += 2; }
      else s += ` ${ESCAPES[n] ?? `backslash ${n}`} `;
    }
    // Tags in strings: "<p>" is "tag p", "</p>" is "end tag p".
    s = s.replace(/<(\/?)([a-zA-Z][\w-]*)[^<>]*>/g, (x, end, tag) => ` ${end ? "end tag" : "tag"} ${tag} `);
    const chars = Array.from(s);
    if (!hasLetters(s.replace(/backslash|tag|end tag|emoji|zero/g, ""))) {
      if (/^ +$/.test(s)) return s.length === 1 ? "space" : `${s.length} spaces`;
      // Say runs of one symbol once: "-".repeat(20) is "20 times dash".
      const out = [];
      for (let i = 0; i < chars.length; ) {
        let j = i;
        while (j < chars.length && chars[j] === chars[i]) j++;
        const name = /\s/.test(chars[i]) && chars[i] !== " " ? symbolName(chars[i]) : chars[i] === " " && j - i === 1 && i > 0 && j < chars.length ? "" : symbolName(chars[i]);
        if (name) out.push(j - i >= 3 ? `${j - i} times ${name}` : Array(j - i).fill(name).join(" "));
        i = j;
      }
      return out.join(" ").replace(/\s+/g, " ").trim();
    }
    if (chars.length === 1 && LETTER.test(s)) return s;
    // Inside text, a lone symbol is named ("SELECT * FROM" → "select star from"); emoji are announced.
    s = chars.map((c) => (/\p{Extended_Pictographic}/u.test(c) ? " emoji " : c)).join("")
      .replace(/(^|\s)([*\/=<>+#@~^|&%-])(?=\s|$)/g, (x, pre, sym) => `${pre}${SYMBOL_NAMES[sym]}`)
      .replace(/(.)\1{3,}/g, (run, c) => ` ${run.length} times ${symbolName(c)} `);
    return join(prose(s)).text;
  }

  // ------------------------------------------------------------------ JavaScript tokenizer (line by line)
  // state carries what a line leaves open: a block comment or a template literal (with ${ } nesting).
  function newState() { return { comment: false, template: false, braces: [], blocks: [], parens: [] }; }

  function lexLine(line, st) {
    const toks = [];
    let i = 0;
    const push = (t, s, e, extra) => toks.push({ t, s, e, v: line.slice(s, e), ...extra });
    const lastSig = () => { for (let k = toks.length - 1; k >= 0; k--) if (toks[k].t !== "ws" && toks[k].t !== "comment") return toks[k]; return null; };
    while (i < line.length) {
      const c = line[i];
      if (st.comment) {
        const end = line.indexOf("*/", i);
        const e = end < 0 ? line.length : end + 2;
        push("comment", i, e, { block: true, cont: true, closes: end >= 0 });
        if (end >= 0) st.comment = false;
        i = e;
        continue;
      }
      if (st.template) {
        let j = i;
        while (j < line.length && line[j] !== "`" && !(line[j] === "$" && line[j + 1] === "{")) j += line[j] === "\\" ? 2 : 1;
        if (j > i) push("tpl", i, Math.min(j, line.length));
        if (j >= line.length) break;
        if (line[j] === "`") { push("tplEnd", j, j + 1); st.template = false; i = j + 1; continue; }
        push("tplOpen", j, j + 2);
        st.template = false;
        st.braces.push(0);
        i = j + 2;
        continue;
      }
      if (/\s/.test(c)) { let j = i; while (j < line.length && /\s/.test(line[j])) j++; push("ws", i, j); i = j; continue; }
      if (c === "/" && line[i + 1] === "/") { push("comment", i, line.length); i = line.length; continue; }
      if (c === "/" && line[i + 1] === "*") {
        const end = line.indexOf("*/", i + 2);
        const e = end < 0 ? line.length : end + 2;
        push("comment", i, e, { block: true, closes: end >= 0 });
        if (end < 0) st.comment = true;
        i = e;
        continue;
      }
      if (c === "\"" || c === "'") {
        let j = i + 1;
        while (j < line.length && line[j] !== c) j += line[j] === "\\" ? 2 : 1;
        push("str", i, Math.min(j + 1, line.length), { q: c });
        i = j + 1;
        continue;
      }
      if (c === "`") { push("tplStart", i, i + 1); st.template = true; i++; continue; }
      if (c === "}" && st.braces.length && st.braces[st.braces.length - 1] === 0) {
        st.braces.pop();
        push("tplClose", i, i + 1);
        st.template = true;
        i++;
        continue;
      }
      if (/\d/.test(c) || (c === "." && /\d/.test(line[i + 1] ?? ""))) {
        const m = line.slice(i).match(/^(?:0[xX][\da-fA-F_]+n?|0[bB][01_]+n?|0[oO][0-7_]+n?|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?n?)/);
        push("num", i, i + m[0].length);
        i += m[0].length;
        continue;
      }
      if (isWordChar(c) || c === "#" && isWordChar(line[i + 1] ?? "")) {
        let j = i + 1;
        while (j < line.length && isWordChar(line[j])) j++;
        const v = line.slice(i, j);
        push(KEYWORDS.has(v) ? "kw" : "id", i, j);
        i = j;
        continue;
      }
      if (c === "/") {
        const prev = lastSig();
        if (!prev || (prev.t === "p" && REGEX_AFTER.has(prev.v)) || (prev.t === "kw" && REGEX_AFTER.has(prev.v))) {
          let j = i + 1;
          let cls = false;
          while (j < line.length && (cls || line[j] !== "/")) {
            if (line[j] === "\\") j++;
            else if (line[j] === "[") cls = true;
            else if (line[j] === "]") cls = false;
            j++;
          }
          if (j < line.length) {
            let k = j + 1;
            while (k < line.length && /[a-z]/.test(line[k])) k++;
            push("re", i, k, { body: line.slice(i + 1, j), flags: line.slice(j + 1, k) });
            i = k;
            continue;
          }
        }
      }
      const p = PUNCT.find((x) => line.startsWith(x, i));
      if (p) {
        if (st.braces.length) {
          if (p === "{") st.braces[st.braces.length - 1]++;
          else if (p === "}") st.braces[st.braces.length - 1]--;
        }
        push("p", i, i + p.length);
        i += p.length;
        continue;
      }
      push("other", i, i + 1);
      i++;
    }
    return toks;
  }

  // ------------------------------------------------------------------ JavaScript to speech
  // Reads one line; `st` (from newState) carries open blocks across lines so "}" can say "end if".
  function codeLine(line, st, mode = "natural") {
    const toks = lexLine(line, st);
    const sig = toks.filter((t) => t.t !== "ws");
    const out = [];
    const say = (t, words) => out.push({ s: t.s, e: t.e, say: words });
    const sym = mode === "symbols";
    // Match brackets within the line so "(" knows what its ")" is followed by.
    const match = new Map();
    {
      const stack = [];
      sig.forEach((t, k) => {
        if (t.t !== "p") return;
        if ("([{".includes(t.v)) stack.push(k);
        else if (")]}".includes(t.v) && stack.length) match.set(stack.pop(), k);
      });
    }
    const parenKind = new Map();   // index of ")" or "]" → what its opener was
    const ternary = [];            // depth markers for "? :" (natural mode)
    let depth = 0;
    const code = sig.filter((t) => t.t !== "comment");
    let nest = 0;   // every bracket kind: a ":" inside { } is not the ternary's
    for (let k = 0; k < sig.length; k++) {
      const t = sig[k];
      if (t.t === "p" && ")]}".includes(t.v)) nest = Math.max(0, nest - 1);
      if (t.t === "p" && "([{".includes(t.v)) nest++;
      const prev = sig[k - 1];
      const next = sig[k + 1];
      const prevV = prev?.v;
      if (t.t === "comment") { out.push(...comment(t, line, k > 0 && code.length > 0 && sig.indexOf(code[0]) < k, sym)); continue; }
      if (t.t === "id") { say(t, ident(t.v)); continue; }
      if (t.t === "kw") { say(t, IDENTS[t.v] ?? WORDS[t.v] ?? t.v); continue; }
      if (t.t === "num") { say(t, number(t.v)); continue; }
      if (t.t === "str") {
        const content = t.v.slice(1, t.v.endsWith(t.q) && t.v.length > 1 ? -1 : undefined);
        if (sym) say(t, `${SYMBOL_NAMES[t.q]} ${literal(content)} ${SYMBOL_NAMES[t.q]}`);
        else say(t, content === "" ? "empty string" : `string ${literal(content)}`);
        continue;
      }
      if (t.t === "tplStart") { say(t, sym ? "backtick" : next?.t === "tplEnd" ? "empty template string" : "template string"); if (next?.t === "tplEnd" && !sym) k++; continue; }
      if (t.t === "tpl") { say(t, literal(t.v)); continue; }
      if (t.t === "tplOpen") { say(t, sym ? "dollar brace" : ", insert"); continue; }
      if (t.t === "tplClose") { say(t, sym ? "close brace" : ","); continue; }
      if (t.t === "tplEnd") { say(t, sym ? "backtick" : ""); continue; }
      if (t.t === "re") { say(t, `regex ${regex(t.body)}${t.flags ? `, flags ${t.flags.split("").join(" ")}` : ""}`); continue; }
      if (t.t === "other") { say(t, SYMBOL_NAMES[t.v] ?? t.v); continue; }
      // punctuation
      const v = t.v;
      if (sym) {
        if (v === "-" && isUnary(sig, k)) say(t, "minus");
        else say(t, v.length > 1 || !(v in SYMBOL_NAMES) ? OPERATORS[v] ?? v : SYMBOL_NAMES[v]);
        if (v === "{") st.blocks.push({ label: "block", line: true });
        if (v === "}") st.blocks.pop();
        continue;
      }
      switch (v) {
        case ";": say(t, k === sig.length - 1 || sig.slice(k + 1).every((x) => x.t === "comment") ? "" : depth > 0 ? "semicolon" : "."); break;
        case ",": say(t, ","); break;
        case "(": {
          depth++;
          const close = match.get(k);
          const empty = close === k + 1;
          const after = close != null ? sig[close + 1] : null;
          let kind;
          if (after?.v === "=>") kind = "params";
          else if (prev && (prev.t === "kw" && CONTROL.has(prevV))) kind = "control";
          else if (prev && prev.t === "id" && sig[k - 2]?.v === "function" || prevV === "function") kind = "function";
          // A method definition: "name(a) {" at the start of the line (after get/set/static/async at most).
          else if (prev?.t === "id" && sig[close + 1]?.v === "{" && (k === 1 || (k === 2 && /^(get|set|static|async)$/.test(sig[0].v)))) kind = "function";
          else if (prev && (prev.t === "id" || prev.t === "tplEnd" || prevV === ")" || prevV === "]" || (prev.t === "kw" && /^(super|import|this)$/.test(prevV)))) kind = "call";
          else kind = "group";
          if (close == null) st.parens.push(kind);
          else parenKind.set(close, kind);
          if (empty) {
            say(t, kind === "params" ? "no parameters," : kind === "function" ? ", with no parameters," : kind === "group" ? "empty parens" : "parens");
            parenKind.set(close, "silent");
          } else {
            say(t, { params: "", control: "", function: ", taking", call: ",", group: "open paren" }[kind]);
          }
          break;
        }
        case ")": {
          depth = Math.max(0, depth - 1);
          // A ")" that closes a "(" from an earlier line (a callback passed to a call) ends that call quietly.
          const kind = parenKind.get(k) ?? (st.parens.length ? `open:${st.parens.pop()}` : "group");
          const more = next && next.v !== ";" && next.v !== ")" && next.v !== "," && next.v !== "{" && next.t !== "comment";
          const control = kind === "control" && sig.slice(0, k).find((x) => x.t === "kw" && CONTROL.has(x.v))?.v;
          say(t, kind === "group" || kind === "open:group" ? "close paren" : control === "if" ? ", then" : kind === "control" || kind === "function" ? "," : kind === "call" && more ? "," : "");
          break;
        }
        case "[": {
          const close = match.get(k);
          const index = prev && (prev.t === "id" || prevV === ")" || prevV === "]" || prev.t === "str" || (prev.t === "kw" && prevV === "this"));
          if (!index && close === k + 1) { say(t, "empty array"); parenKind.set(close, "silent"); break; }
          parenKind.set(close, index ? "index" : close == null ? "array-open" : "array");
          say(t, index ? "at" : "array,");
          if (close == null && !index) st.blocks.push({ label: "array", line: false, bracket: true });
          break;
        }
        case "]": {
          const kind = parenKind.get(k);
          if (kind == null && st.blocks.length && st.blocks[st.blocks.length - 1].bracket) { st.blocks.pop(); say(t, "end array"); }
          else say(t, kind === "index" && next && next.v !== ";" && next.v !== "." && next.v !== ")" && next.v !== "[" && next.v !== "," ? "," : "");
          break;
        }
        case "{": {
          const close = match.get(k);
          const kind = braceKind(sig, k, close);
          if (kind === "object" && close === k + 1) { say(t, "empty object"); parenKind.set(close, "silent"); break; }
          if (kind === "block" && close === k + 1) { say(t, blockLabel(sig, k, st) === "function" ? "empty body" : "empty block"); parenKind.set(close, "silent"); break; }
          if (kind === "pattern") { say(t, "open brace"); parenKind.set(close, "pattern"); if (close == null) st.blocks.push({ label: "pattern" }); break; }
          if (kind === "object") {
            say(t, "object,");
            if (close == null) st.blocks.push({ label: "object" });
            else parenKind.set(close, "object-inline");
            break;
          }
          const label = blockLabel(sig, k, st);
          if (close == null) st.blocks.push({ label });
          else parenKind.set(close, `block:${label}`);
          say(t, "");
          break;
        }
        case "}": {
          const kind = parenKind.get(k);
          if (kind === "silent") { say(t, ""); break; }
          if (kind === "object-inline") { say(t, ""); break; }
          if (kind === "pattern") { say(t, "close brace"); break; }
          // A block that opens and closes on one line ("get value() { return v; }") ends without a word.
          if (kind?.startsWith("block:")) { say(t, ""); break; }
          let label = null;
          if (!kind) { const b = st.blocks.pop(); label = b?.label ?? "block"; if (label === "pattern") { say(t, "close brace"); break; } }
          // "} else {", "} catch (e) {", "} finally {", "} while (x);": the next keyword says it.
          if (next && next.t === "kw" && /^(else|catch|finally|while)$/.test(next.v)) { say(t, ""); break; }
          say(t, label === "object" ? "end object" : `end ${label}`);
          break;
        }
        case "?": ternary.push(nest); say(t, ", if so,"); break;
        case ":":
          if (ternary.length && ternary[ternary.length - 1] === nest) { ternary.pop(); say(t, ", otherwise,"); }
          else if (sig[0]?.v === "case" || sig[0]?.v === "default") say(t, ":");
          else say(t, "colon");
          break;
        case "-": say(t, isUnary(sig, k) ? (next?.t === "num" ? "negative" : "minus") : "minus"); break;
        case "+": say(t, isUnary(sig, k) ? "plus" : "plus"); break;
        default: say(t, OPERATORS[v] ?? SYMBOL_NAMES[v] ?? v);
      }
    }
    // A statement ends with a falling voice: close every line with a full stop unless it already has punctuation.
    const last = [...out].reverse().find((p) => String(p.say).trim());
    if (last && !/[.;:!?]$/.test(String(last.say).trim())) out.push({ s: null, e: null, say: "." });
    return out;
  }
  function isUnary(sig, k) {
    const p = sig[k - 1];
    return !p || (p.t === "p" && !")]}".includes(p.v)) || (p.t === "kw" && /^(return|typeof|case|in|of|void|delete|throw|yield|await)$/.test(p.v));
  }
  // What a "{" opens: a block of statements, an object literal, or a destructuring pattern.
  function braceKind(sig, k, close) {
    const p = sig[k - 1];
    const looksLikeObject = (sig[k + 1]?.t === "id" || sig[k + 1]?.t === "str") && sig[k + 2]?.v === ":" || (close != null && sig[close + 1]?.t === "p" && !/^[;)}\]]$/.test(sig[close + 1].v) && sig[close + 1].v !== ".");
    if (!p) return looksLikeObject && close != null ? "object" : "block";
    if (p.t === "kw" && /^(typeof|void|delete|in|of|instanceof|yield|await|case|new)$/.test(p.v)) return "object";
    if (p.t === "kw" && /^(const|let|var)$/.test(p.v)) return "pattern";
    if (p.t === "kw" && /^(else|try|finally|do|return|default)$/.test(p.v)) return p.v === "return" || p.v === "default" ? "object" : "block";
    if (p.v === ")" || p.v === "=>") return "block";
    if (p.t === "id" && sig.slice(0, k).some((x) => x.v === "class")) return "block";
    if (p.v === ";" || p.v === "{" || p.v === "}") return looksLikeObject && close != null ? "object" : "block";
    // After any other operator or opening bracket, "{" starts a value: an object (or a pattern in arrow parameters).
    if (p.t === "p") return p.v === "(" && sig.slice(k).some((x) => x.v === "=>") ? "pattern" : "object";
    return "block";
  }
  function blockLabel(sig, k, st) {
    const head = sig.slice(0, k).filter((t) => t.t === "kw" || t.v === "=>").map((t) => t.v);
    const first = head.find((v) => /^(if|else|for|while|do|switch|try|catch|finally|class|function|=>)$/.test(v));
    // "} else {" closes the if and opens its else: carry the label of the block that just closed.
    if (sig[0]?.v === "}" && /^(else|catch|finally)$/.test(sig[1]?.v)) {
      return { else: "if", catch: "try", finally: "try" }[sig[1].v];
    }
    const known = { if: "if", else: "if", for: "loop", while: "loop", do: "loop", switch: "switch", try: "try", catch: "try", finally: "try", class: "class", function: "function", "=>": "function" }[first];
    if (known) return known;
    // "name(a, b) {" with no keyword is a method.
    if (sig[k - 1]?.v === ")") {
      let d = 0;
      for (let j = k - 1; j >= 0; j--) {
        if (sig[j].v === ")") d++;
        else if (sig[j].v === "(" && --d === 0) return sig[j - 1]?.t === "id" || sig[j - 1]?.t === "kw" && /^(get|set|static|async)$/.test(sig[j - 1].v) ? "function" : "block";
      }
    }
    return "block";
  }
  function comment(t, line, trailing, sym) {
    let body = t.v;
    let lead = "";
    if (t.block) body = body.replace(/^\/\*\*?/, "").replace(/\*\/$/, "").replace(/^\s*\*(?!\/)/, "");
    else body = body.replace(/^\/\/+/, "");
    const off = t.s + t.v.indexOf(body.trimStart()[0] ?? "");
    body = body.trim();
    if (!body) return [];
    if (sym) lead = t.block ? (t.cont ? "" : "slash star ") : "slash slash ";
    // A trailing comment that starts with a value ("// 42", "// \"number\"", "// [1, 2]") is the line's result: "gives".
    if (trailing && !sym && /^(["'`\[{\d-]|true\b|false\b|null\b|undefined\b|NaN\b|Infinity\b|-?Infinity\b)/.test(body)) {
      const cut = body.search(/\s(<-|←|—|-)\s|\s{2,}|[.;]\s|\s\(|\.$/);
      const value = cut > 0 ? body.slice(0, cut) : body;
      const sep = cut > 0 ? body.slice(cut).match(/^\s*(<-|←|—|-|\.|;|\()?\s*/)[1] : null;
      const rest = cut > 0 ? body.slice(cut).replace(/^\s*(<-|←|—|-|\.|;)?\s*/, "") : "";
      const pieces = [{ s: null, e: null, say: ", gives" }];
      const st = newState();
      for (const p of codeLine(value, st, "natural")) if (p.s != null || p.say !== ".") pieces.push(shift(p, off));
      if (rest) {
        pieces.push({ s: null, e: null, say: sep === "." || sep === ";" || sep === "(" ? "." : ". Note:" });
        const restAt = off + body.indexOf(rest);
        for (const p of prose(rest)) pieces.push(shift(p, restAt));
      }
      return pieces;
    }
    const pieces = [{ s: t.s, e: t.s + Math.min(2, t.v.length), say: lead || (t.cont ? "" : trailing ? ". Comment:" : "Comment:") }];
    for (const p of prose(body.replace(/<-/g, "←"))) pieces.push(shift(p, off));
    return pieces;
  }
  function regex(body) {
    const words = [];
    let inSet = false;
    for (let i = 0; i < body.length; i++) {
      const c = body[i];
      if (c === "[") inSet = true;
      if (c === "]") inSet = false;
      if (c === "\\" && i + 1 < body.length) {
        const n = body[++i];
        words.push({ d: "digit", D: "non-digit", w: "word character", W: "non-word character", s: "space", S: "non-space", b: "word boundary", n: "new line", t: "tab" }[n] ?? `literal ${SYMBOL_NAMES[n] ?? n}`);
      } else if (c === "{") {
        const m = body.slice(i).match(/^\{(\d+)(,(\d*))?\}/);
        if (m) { words.push(m[2] ? (m[3] ? `${m[1]} to ${m[3]} times` : `${m[1]} or more times`) : `${m[1]} times`); i += m[0].length - 1; } else words.push("open brace");
      } else if (c === "^" && body[i - 1] === "[") {
        words[words.length - 1] = "none of";
      } else if (inSet && /[A-Za-z0-9]/.test(c)) {
        words.push(c);
      } else if (/[A-Za-z0-9]/.test(c)) {
        let j = i;
        while (j < body.length && /[A-Za-z0-9]/.test(body[j])) j++;
        words.push(body.slice(i, j));
        i = j - 1;
      } else {
        words.push({ ".": "any character", "*": "zero or more", "+": "one or more", "?": "optional", "^": "start", "$": "end", "|": "or", "(": "group", ")": "end group", "[": "one of", "]": "end of set", "-": inSet ? "to" : "dash" }[c] ?? SYMBOL_NAMES[c] ?? c);
      }
    }
    return words.join(", ");
  }
  // Inline code inside prose: a short expression or a single name.
  function inlineCode(text) {
    if (/^\s*$/.test(text)) return [];
    if (/^[A-Za-z_$][\w$]*$/.test(text)) return [{ s: 0, e: text.length, say: ident(text) }];
    // A file or folder: deep/, ./index.js, src/app.mjs, package.json
    if (/^[\w.~-]*\/[\w./~-]*$|^[\w-]+\.(m?js|cjs|ts|json|md|html|css|txt|sh)$/.test(text)) return [{ s: 0, e: text.length, say: shellWord(text) }];
    const st = newState();
    return codeLine(text, st, "natural").filter((p, i, a) => !(p.s == null && p.say === "." && i === a.length - 1));
  }

  // ------------------------------------------------------------------ shell commands, REPL lines and output
  function shellLine(line) {
    const out = [];
    let m = line.match(/^(\s*)([$%#])\s/);
    let i = m ? m[0].length : 0;
    if ((m = line.match(/^(\s*)>\s?/)) && !/^\s*>>/.test(line)) {
      // A REPL prompt: the rest is JavaScript.
      out.push({ s: m[1].length, e: m[0].length, say: "At the prompt:" });
      const st = newState();
      for (const p of codeLine(line.slice(m[0].length), st)) out.push(shift(p, m[0].length));
      return out;
    }
    if (!looksLikeCommand(line.slice(i))) return plainLine(line);
    let evalNext = false;
    const re = /\s+|"(?:\\.|[^"])*"?|'[^']*'?|`[^`]*`?|&&|\|\||2>&1|>>|[|;&<>]|#.*$|[^\s"'`|;&<>]+/g;
    re.lastIndex = i;
    for (let mm; (mm = re.exec(line)); ) {
      const tok = mm[0];
      const s = mm.index;
      const e = s + tok.length;
      if (/^\s+$/.test(tok)) continue;
      if (tok.startsWith("#")) { out.push({ s, e: s + 1, say: ". Comment:" }); for (const p of prose(tok.slice(1).trim())) out.push(shift(p, s + 1 + (tok.slice(1).length - tok.slice(1).trimStart().length))); continue; }
      if (/^["'`]/.test(tok)) {
        const q = tok[0];
        const inner = tok.slice(1, tok.endsWith(q) && tok.length > 1 ? -1 : undefined);
        if (evalNext) {
          out.push({ s, e: s + 1, say: "the code:" });
          const st = newState();
          for (const p of codeLine(inner, st)) if (p.s != null) out.push(shift(p, s + 1));
          out.push({ s: null, e: null, say: "," });
        } else out.push({ s, e, say: literal(inner) || "empty string" });
        evalNext = false;
        continue;
      }
      const ops = { "|": "pipe into", "||": "or else", "&&": "and then", ";": ". Then", "&": "in the background", ">": "write to", ">>": "append to", "<": "read from", "2>&1": "with errors to output" };
      if (ops[tok]) { out.push({ s, e, say: ops[tok] }); continue; }
      evalNext = /^(-e|-p|--eval|--print|-pe)$/.test(tok);
      out.push({ s, e, say: shellWord(tok) });
    }
    if (out.length && out[out.length - 1].say === ",") out.pop();
    return out;
  }
  const looksLikeCommand = (s) => /^(node|npm|npx|yarn|pnpm|git|cd|ls|echo|cat|export|curl|kill|mkdir|rm|cp|mv|touch|code|open|which|chmod|sudo|brew|deno|bun|tsc|python3?|NODE_[A-Z_]*=|[A-Z_]+=\S*\s|\.\/|\$)/.test(s.trim());
  function shellWord(tok) {
    let m;
    if ((m = tok.match(/^(--?)([\w-]+)(=(.*))?$/))) return `${m[1] === "--" ? "dash dash" : "dash"} ${m[2].replace(/-/g, " ")}${m[3] ? ` equals ${shellWord(m[4])}` : ""}`;
    if ((m = tok.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/))) return `${ident(m[1])} equals ${shellWord(m[2] || "nothing")}`;
    if (/^[\w.-]+\.[a-z]{1,4}$/i.test(tok) || /[/~]/.test(tok)) {
      return tok.split(/([/.~])/).filter(Boolean).map((p) => ({ "/": "slash", ".": "dot", "~": "home" }[p] ?? proseWord(p))).join(" ")
        .replace(/\bdot (m?js|cjs|ts)\b/g, (x, ext) => `dot ${ext.toUpperCase().split("").join(" ")}`);
    }
    return proseWord(tok);
  }
  // Program output and other plain text in <pre>: read as prose, keeping code-looking words as code.
  function plainLine(line) {
    return prose(line);
  }

  // ------------------------------------------------------------------ sentences
  const ABBREV = /\b(e\.g|i\.e|etc|vs|cf|approx|Mr|Mrs|Ms|Dr|St|No|Fig|ch|sec)\.$/i;
  // Sentence boundaries as [start, end] pairs. Intl.Segmenter when there is one; a regex otherwise. Splits are undone
  // after abbreviations ("e.g. this") and inside dotted names ("Node.js").
  function sentences(text) {
    let cuts = [];
    if (typeof Intl !== "undefined" && Intl.Segmenter) {
      for (const seg of new Intl.Segmenter("en", { granularity: "sentence" }).segment(text)) cuts.push([seg.index, seg.index + seg.segment.length]);
    } else {
      const re = /[^.!?]+(?:[.!?]+["')\]]*\s+|[.!?]*$)/g;
      for (let m; (m = re.exec(text)) && m[0]; ) cuts.push([m.index, m.index + m[0].length]);
    }
    const merged = [];
    for (const c of cuts) {
      const prev = merged[merged.length - 1];
      if (prev && (ABBREV.test(text.slice(prev[0], prev[1]).trimEnd()) || /^\s*[a-z(`]/.test(text.slice(c[0], c[1])) && /[.]\s*$/.test(text.slice(prev[0], prev[1])) && text.slice(prev[0], prev[1]).trim().length < 4)) prev[1] = c[1];
      else merged.push([...c]);
    }
    // Very long sentences become several utterances, split after a ";" or ":" or ", " near the middle.
    const out = [];
    for (const [s, e] of merged) splitLong(text, s, e, out);
    return out.filter(([s, e]) => text.slice(s, e).trim());
  }
  function splitLong(text, s, e, out, max = 260) {
    if (e - s <= max) { out.push([s, e]); return; }
    const part = text.slice(s, e);
    const mid = part.length / 2;
    let best = -1;
    for (const re of [/[;:]\s/g, /,\s/g, /\s(and|but|or|so|which|because)\s/g, /\s/g]) {
      for (const m of part.matchAll(re)) if (best < 0 || Math.abs(m.index - mid) < Math.abs(best - mid)) best = m.index + (re.source === "\\s" ? 0 : 1);
      if (best > part.length * 0.2 && best < part.length * 0.8) break;
      best = -1;
    }
    if (best <= 0) { out.push([s, e]); return; }
    splitLong(text, s, s + best + 1, out, max);
    splitLong(text, s + best + 1, e, out, max);
  }

  const api = { join, prose, codeLine, newState, shellLine, plainLine, sentences, ident, number, literal, inlineCode, looksLikeCommand };
  root.JsSpeechText = api;
})(globalThis);
