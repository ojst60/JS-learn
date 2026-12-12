// Audio reader: reads the notes, the code, tables and the menu aloud, highlighting each sentence and word as it is
// spoken. Two voices:
//   natural  Kokoro-82M, an open-source neural voice (Apache-2.0) run in the page by kokoro-js (tts-worker.js).
//            Uses the GPU (WebGPU) when the browser has one, else the CPU. Downloads once, then works offline.
//   device   the browser's built-in speechSynthesis voices: instant, and reports exact word positions.
// While the natural voice downloads, the device voice reads, and the reader switches at the next sentence.
//
// What gets read: the page from where you are, one section, a selection (select text, then "Read selection" or
// Alt+Shift+S), a code block (its Listen button), or the menu. speech-text.js decides the words; this file finds the
// text on the page, keeps every spoken word tied to its place in the DOM, and highlights it with the CSS Custom
// Highlight API (no DOM changes, so the page's own scripts and editors are never disturbed).
(function () {
  "use strict";
  const T = window.JsSpeechText;
  if (!T) return;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  // ---------------------------------------------------------------- settings
  const KEY = "jslearn:tts";
  const DEFAULTS = { engine: "natural", voice: "af_heart", codeVoice: "", deviceVoice: "", rate: 1, codeStyle: "natural", follow: true, activities: false, announce: true, fillIn: true };
  // Phones and tablets start with the device voice: the natural voice is a large download and heavy on memory.
  // Choosing it in the settings is remembered.
  if (matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 820) DEFAULTS.engine = "device";
  const settings = { ...DEFAULTS, ...(() => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } })() };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ } };

  // The Kokoro voices worth offering (grades from the model card), best first.
  const VOICES = [
    ["af_heart", "Heart: American, warm (best)"], ["af_bella", "Bella: American, bright"], ["af_nicole", "Nicole: American, soft"],
    ["bf_emma", "Emma: British"], ["af_aoede", "Aoede: American"], ["af_kore", "Kore: American"], ["af_sarah", "Sarah: American"],
    ["am_michael", "Michael: American, male"], ["am_fenrir", "Fenrir: American, male"], ["am_puck", "Puck: American, male"],
    ["bm_george", "George: British, male"], ["bm_fable", "Fable: British, male"],
  ];

  // Pauses after each kind of utterance, in milliseconds at 1x speed: rhythm is most of what makes reading pleasant.
  const PAUSE = { sentence: 200, paragraph: 480, heading: 650, item: 320, code: 140, codeEnd: 520, intro: 260, row: 300, menu: 220 };

  // ---------------------------------------------------------------- finding the text
  // Inline runs of text are grouped under their nearest block; nested blocks (a list inside a list item) get their own.
  const BLOCK_TAGS = new Set(["P", "LI", "H1", "H2", "H3", "H4", "H5", "H6", "DT", "DD", "BLOCKQUOTE", "FIGCAPTION", "CAPTION", "SUMMARY", "DIV",
    "SECTION", "MAIN", "ASIDE", "HEADER", "NAV", "ARTICLE", "UL", "OL", "DL", "DETAILS", "FIGURE", "FORM", "LABEL", "TR", "TD", "TH", "FOOTER", "HR"]);
  const SKIP = "script,style,button,select,textarea,input,svg,iframe,canvas,audio,video,noscript,.example-bar,.h5p-holder,.read-row,.tts-ui,.tts-listen,[aria-hidden='true'],.cm-editor,.mode-chip,.badge,.icap-guide,.mode-bars,.data-actions";
  const ACTIVITY = ".activities,details.warmup";

  function skipped(el, menu) {
    if (el.hidden || el.matches(SKIP)) return true;
    if (!settings.activities && !menu && el.matches(ACTIVITY)) return true;
    if (el.parentElement?.tagName === "DETAILS" && !el.parentElement.open && el.tagName !== "SUMMARY") return true;
    if (el.checkVisibility && !el.checkVisibility() && !el.closest("nav")) return true;
    return false;
  }

  // Walk `root` and return blocks: { kind, el, nodes? } (nodes: the text nodes of an inline run).
  // `clip` (a Range) keeps only text inside a selection; `menu` turns every link into its own block.
  function collect(root, { clip = null, menu = false } = {}) {
    const blocks = [];
    let run = null;
    const flush = () => {
      if (run && run.nodes.some((n) => clipped(n, clip)[2].trim())) blocks.push({ kind: kindOf(run.el, menu), el: run.el, nodes: run.nodes });
      run = null;
    };
    const visit = (node, blockEl) => {
      if (node.nodeType === Node.TEXT_NODE) {
        if (clip && !clip.intersectsNode(node)) return;
        (run ??= { el: blockEl, nodes: [] }).nodes.push(node);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE || skipped(node, menu)) return;
      if (clip && !clip.intersectsNode(node)) return;
      const tag = node.tagName;
      if (tag === "PRE") { flush(); blocks.push({ kind: preKind(node), el: node }); return; }
      if (tag === "TABLE") { flush(); blocks.push({ kind: "table", el: node }); return; }
      if (tag === "BR") { if (run) run.nodes.push(document.createTextNode(" ")); return; }
      if (BLOCK_TAGS.has(tag) || (menu && tag === "A")) {
        flush();
        for (const c of node.childNodes) visit(c, node);
        flush();
        return;
      }
      for (const c of node.childNodes) visit(c, blockEl);
    };
    visit(root, root);
    flush();
    return blocks;
  }
  function kindOf(el, menu) {
    if (menu) return "menu";
    if (/^H[1-6]$/.test(el.tagName)) return "heading";
    if (el.tagName === "LI" || el.tagName === "DT" || el.tagName === "DD") return "item";
    return "paragraph";
  }
  function preKind(pre) {
    if (pre.closest(".terminal")) return "shell";
    if (pre.closest(".output") || pre.classList.contains("error-output")) return "output";
    if (pre.closest(".example") || pre.classList.contains("snippet") || $("code.language-javascript", pre)) return "code";
    return "plain";
  }

  // The part of a text node a selection covers: [start, end, text].
  function clipped(node, clip) {
    let s = 0;
    let e = node.data.length;
    if (clip) {
      if (node === clip.startContainer) s = clip.startOffset;
      if (node === clip.endContainer) e = clip.endOffset;
    }
    return [s, e, node.data.slice(s, e)];
  }
  // A text map: the flat string of some text nodes, and where each character lives. Newlines become spaces (same
  // length) so sentence splitting is not fooled by the line breaks of the HTML source.
  function textMap(nodes, clip, { keepNewlines = false } = {}) {
    let text = "";
    const parts = [];
    const code = [];
    for (const node of nodes) {
      const [s, e, t] = clipped(node, clip);
      if (s >= e) continue;
      const codeEl = node.parentElement?.closest("code");
      const inPre = node.parentElement?.closest("pre");
      if (codeEl && !inPre) {
        const last = code[code.length - 1];
        if (last && last.el === codeEl && last.e === text.length) last.e += t.length;
        else code.push({ el: codeEl, s: text.length, e: text.length + t.length });
      }
      parts.push({ node, from: s, at: text.length, len: e - s });
      text += keepNewlines ? t : t.replace(/[\n\r\t]/g, " ");
    }
    return { text, parts, code: code.map((c) => [c.s, c.e]) };
  }
  function staticRange(map, s, e) {
    if (s == null || e == null || e <= s) return null;
    const find = (pos, end) => map.parts.find((p) => (end ? pos > p.at && pos <= p.at + p.len : pos >= p.at && pos < p.at + p.len));
    const a = find(s, false);
    const b = find(e, true);
    if (!a || !b) return null;
    try {
      return new StaticRange({ startContainer: a.node, startOffset: a.from + (s - a.at), endContainer: b.node, endOffset: b.from + (e - b.at) });
    } catch { return null; }
  }
  const wholeRange = (el) => new StaticRange({ startContainer: el, startOffset: 0, endContainer: el, endOffset: el.childNodes.length });

  // ---------------------------------------------------------------- building the script (what to say, in order)
  // A segment is one utterance: { pieces: [{ say, map, s, e }], kind, pause, el, code, section }.
  function buildScript(blocks, { clip = null } = {}) {
    const segs = [];
    blocks.forEach((b, bi) => {
      const add = (pieces, kind, pause, extra = {}) => {
        if (!T.join(pieces).text.replace(/[,.;:!?…\s]/g, "")) return;   // nothing a voice would say
        segs.push({ pieces, kind, pause, el: b.el, block: bi, ...extra });
      };
      const intro = (say) => settings.announce && add([{ say }], "intro", PAUSE.intro, { range: wholeRange(b.el), code: false });
      if (b.kind === "code" || b.kind === "shell" || b.kind === "plain" || b.kind === "output") return preSegments(b, clip, add, intro);
      if (b.kind === "table") return tableSegments(b, clip, add, intro);
      const map = textMap(b.nodes, clip);
      const sentences = b.kind === "heading" || b.kind === "menu" ? [[0, map.text.length]] : T.sentences(map.text);
      sentences.forEach(([s, e], k) => {
        const inside = map.code.filter(([cs, ce]) => cs < e && ce > s).map(([cs, ce]) => [Math.max(cs, s) - s, Math.min(ce, e) - s]);
        const pieces = T.prose(map.text.slice(s, e), inside).map((p) => ({ ...p, map, s: p.s == null ? null : p.s + s, e: p.e == null ? null : p.e + s }));
        if (k === 0) {
          // Section headings say "Section 4" before their title; numbered list items say their number.
          if (b.kind === "heading" && /^H2$/.test(b.el.tagName) && /^\d+\.\s/.test(map.text.trim()) && b.el.closest("section.topic-section")) pieces.unshift({ say: "Section" });
          if (b.kind === "item" && b.el.parentElement?.tagName === "OL") pieces.unshift({ say: `${[...b.el.parentElement.children].indexOf(b.el) + (Number(b.el.parentElement.getAttribute("start")) || 1)}.` });
        }
        const last = k === sentences.length - 1;
        const pause = b.kind === "heading" ? PAUSE.heading : b.kind === "menu" ? PAUSE.menu : !last ? PAUSE.sentence : b.kind === "item" ? PAUSE.item : PAUSE.paragraph;
        add(pieces, b.kind, pause, { code: false });
      });
    });
    for (const seg of segs) {
      const h = seg.el.closest?.("section.topic-section")?.querySelector("h2");
      seg.section = h ? h.textContent.trim() : document.querySelector("#view .view")?.dataset.title ?? "JsLearn";
    }
    return segs;
  }
  function preSegments(b, clip, add, intro) {
    const codeEl = $("code", b.el) ?? b.el;
    const walker = document.createTreeWalker(codeEl, NodeFilter.SHOW_TEXT);
    const nodes = [];
    for (let n; (n = walker.nextNode()); ) if (!clip || clip.intersectsNode(n)) nodes.push(n);
    const map = textMap(nodes, clip, { keepNewlines: true });
    const lines = [];
    let at = 0;
    for (const line of map.text.split("\n")) { lines.push([at, line]); at += line.length + 1; }
    const real = lines.filter(([, l]) => l.trim());
    if (!real.length) return;
    const isCode = b.kind === "code";
    if (isCode && settings.codeStyle === "skip") {
      add([{ say: `A code example, ${real.length} line${real.length > 1 ? "s" : ""}, skipped.` }], "intro", PAUSE.codeEnd, { range: wholeRange(b.el) });
      return;
    }
    if (b.kind === "code") intro(real.length > 1 ? `Code, ${real.length} lines.` : "Code.");
    else if (b.kind === "shell") intro(real.length > 1 ? "In the terminal:" : "In the terminal, run:");
    else if (b.kind === "output") intro("It prints:");
    const st = T.newState();
    const mode = settings.codeStyle === "symbols" ? "symbols" : "natural";
    lines.forEach(([offset, line], k) => {
      if (!line.trim()) return;
      const raw = b.kind === "code" ? T.codeLine(line, st, mode) : b.kind === "shell" ? T.shellLine(line) : T.plainLine(line);
      const pieces = raw.map((p) => ({ ...p, map, s: p.s == null ? null : p.s + offset, e: p.e == null ? null : p.e + offset }));
      const lastLine = !lines.slice(k + 1).some(([, l]) => l.trim());
      add(pieces, isCode ? "code" : b.kind, lastLine ? PAUSE.codeEnd : PAUSE.code, { code: isCode || b.kind === "shell", line: k });
    });
  }
  function tableSegments(b, clip, add, intro) {
    const rows = [...b.el.rows].filter((r) => !clip || clip.intersectsNode(r));
    if (!rows.length) return;
    const headRow = b.el.tHead?.rows[0] ?? ([...b.el.rows[0].cells].every((c) => c.tagName === "TH") ? b.el.rows[0] : null);
    const cellText = (cell) => {
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      const nodes = [];
      for (let n; (n = walker.nextNode()); ) nodes.push(n);
      return textMap(nodes, null);
    };
    // Column names are spoken like everything else ("NaN vs NaN" is "nan versus nan").
    const headers = headRow ? [...headRow.cells].map((c) => { const m = cellText(c); return T.join(T.prose(m.text, m.code)).text.replace(/[.,;:]+$/, ""); }) : [];
    const body = rows.filter((r) => r !== headRow);
    intro(`A table${body.length ? `, ${body.length} row${body.length > 1 ? "s" : ""}` : ""}${headers.some(Boolean) ? `. Columns: ${headers.filter(Boolean).join(", ")}` : ""}.`);
    for (const row of body) {
      const pieces = [];
      [...row.cells].forEach((cell, i) => {
        const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
        const nodes = [];
        for (let n; (n = walker.nextNode()); ) nodes.push(n);
        const map = textMap(nodes, clip);
        if (!map.text.trim()) return;
        if (headers[i] && i > 0) pieces.push({ say: `${headers[i]}:` });
        for (const p of T.prose(map.text, map.code)) pieces.push({ ...p, map });
        pieces.push({ say: ";" });
      });
      if (pieces.length) pieces[pieces.length - 1] = { say: "." };
      add(pieces, "row", PAUSE.row, { code: false, el: row });
    }
  }
  // The words of a segment, and where each piece sits in them.
  function utterance(seg) {
    if (!seg.joined) seg.joined = T.join(seg.pieces);
    return seg.joined;
  }
  function pieceRange(p) { return p.range ?? (p.map ? staticRange(p.map, p.s, p.e) : null); }

  // ---------------------------------------------------------------- highlighting
  const canHighlight = typeof CSS !== "undefined" && CSS.highlights && typeof Highlight === "function";
  let marked = null;
  // One band from the first word to the last (per text map: a table row spans several cells).
  function sentenceRanges(seg) {
    if (seg.range) return [seg.range];
    const byMap = new Map();
    for (const p of seg.pieces) {
      if (!p.map || p.s == null || p.e == null || p.e <= p.s) continue;
      const r = byMap.get(p.map) ?? [Infinity, -Infinity];
      byMap.set(p.map, [Math.min(r[0], p.s), Math.max(r[1], p.e)]);
    }
    return [...byMap].map(([map, [s, e]]) => staticRange(map, s, e)).filter(Boolean);
  }
  function highlightSegment(seg) {
    clearHighlight();
    const ranges = sentenceRanges(seg);
    if (canHighlight && ranges.length) CSS.highlights.set("tts-sentence", new Highlight(...ranges));
    marked = seg.el;
    marked?.classList?.add("tts-reading");
  }
  function highlightPiece(p) {
    if (!canHighlight) return;
    const r = p && pieceRange(p);
    if (r) CSS.highlights.set("tts-word", new Highlight(r));
    else CSS.highlights.delete("tts-word");
  }
  function clearHighlight() {
    if (canHighlight) { CSS.highlights.delete("tts-sentence"); CSS.highlights.delete("tts-word"); }
    marked?.classList?.remove("tts-reading");
    marked = null;
  }

  // Keep the sentence in view, unless the reader has scrolled away on purpose (then wait 6 s before following again).
  let userScrolledAt = 0;
  for (const ev of ["wheel", "touchmove"]) window.addEventListener(ev, () => { userScrolledAt = Date.now(); }, { passive: true });
  window.addEventListener("keydown", (e) => { if (/^(PageUp|PageDown|Home|End|ArrowUp|ArrowDown|Space)$/.test(e.code) && !e.altKey && !editable(e.target)) userScrolledAt = Date.now(); });
  function follow(seg) {
    if (!settings.follow || Date.now() - userScrolledAt < 6000) return;
    const r = sentenceRanges(seg)[0];
    const rect = r ? toRange(r)?.getBoundingClientRect() : seg.el?.getBoundingClientRect?.();
    if (!rect || (!rect.width && !rect.height)) return;
    const top = ($("header.site")?.getBoundingClientRect().bottom ?? 0) + 12;
    const bottom = window.innerHeight - (bar?.offsetHeight ?? 0) - 12;
    if (rect.top < top || rect.bottom > bottom) {
      window.scrollBy({ top: rect.top - (top + (bottom - top) * 0.3), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
    // A horizontally scrolled code block: bring the line's start into view too.
    const pre = seg.el?.closest?.("pre");
    if (pre && seg.code && rect) { const pr = pre.getBoundingClientRect(); if (rect.left < pr.left || rect.right > pr.right) pre.scrollLeft += rect.left - pr.left - 16; }
  }
  function toRange(sr) {
    try { const r = document.createRange(); r.setStart(sr.startContainer, sr.startOffset); r.setEnd(sr.endContainer, sr.endOffset); return r; } catch { return null; }
  }

  // ---------------------------------------------------------------- device voices (speechSynthesis)
  const synth = window.speechSynthesis;
  const NOVELTY = /\b(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Ralph|Kathy|Grandma|Grandpa|Rocko|Shelley|Flo|Eddy|Reed|Sandy)\b/;
  function deviceVoices() {
    if (!synth) return [];
    const score = (v) => (/premium/i.test(v.name) ? 9 : 0) + (/enhanced/i.test(v.name) ? 7 : 0) + (/natural|neural|online/i.test(v.name) ? 8 : 0) +
      (/google/i.test(v.name) ? 5 : 0) + (/^en[-_](US|GB)/i.test(v.lang) ? 3 : 0) + (/samantha|daniel|karen|moira|serena|ava|zoe|evan|nathan/i.test(v.name) ? 2 : 0) - (NOVELTY.test(v.name) ? 20 : 0);
    return synth.getVoices().filter((v) => /^en\b|^en[-_]/i.test(v.lang)).sort((a, b) => score(b) - score(a));
  }
  function pickDeviceVoice() {
    const list = deviceVoices();
    return list.find((v) => v.voiceURI === settings.deviceVoice) ?? list[0] ?? null;
  }

  // ---------------------------------------------------------------- natural voice (Kokoro in a worker)
  const Kokoro = {
    state: "idle", device: null, dtype: null, worker: null, files: {}, pending: new Map(), cache: new Map(), nextId: 1, tried: [],
    load(prefer = "auto") {
      if (this.state === "loading" || this.state === "ready") return;
      if (typeof Worker === "undefined") { this.fail("this browser has no Web Workers"); return; }
      this.state = "loading";
      this.tried.push(prefer);
      this.files = {};
      try {
        this.worker = new Worker(new URL("tts-worker.js", document.querySelector('script[src$="reader.js"]')?.src ?? location.href), { type: "module" });
      } catch (e) { this.fail(e.message); return; }
      this.worker.onmessage = ({ data }) => this.message(data);
      this.worker.onerror = (e) => { e.preventDefault?.(); this.fail(e.message || "the voice worker could not start"); };
      this.worker.postMessage({ type: "load", prefer });
      ui.status();
    },
    message(d) {
      if (d.type === "progress") {
        if (d.total) this.files[d.file] = { loaded: d.done ? d.total : d.loaded, total: d.total };
        ui.status();
      } else if (d.type === "ready") {
        this.state = "ready";
        this.device = d.device;
        this.dtype = d.dtype;
        navigator.storage?.persist?.().catch(() => {});
        ui.status();
        Player.kokoroReady();
      } else if (d.type === "audio") {
        const job = this.pending.get(d.id);
        this.pending.delete(d.id);
        job?.resolve(d);
      } else if (d.type === "error") {
        if (d.stage === "load") {
          // The GPU path failed or hung: try once more on the CPU before giving up.
          this.worker.terminate();
          this.state = "idle";
          if (d.device === "webgpu" && !this.tried.includes("wasm")) { this.load("wasm"); return; }
          this.fail(d.message);
        } else {
          const job = this.pending.get(d.id);
          this.pending.delete(d.id);
          job?.reject(new Error(d.message));
        }
      }
    },
    fail(message) {
      this.state = "failed";
      this.error = message;
      for (const job of this.pending.values()) job.reject(new Error(message));
      this.pending.clear();
      ui.status();
      Player.kokoroFailed();
    },
    progress() {
      // Percentages only once the model file itself (tens of MB) is on its way, not for the small config files.
      if (!Object.values(this.files).some((f) => f.total > 20e6)) return { loaded: 0, total: 0 };
      const files = Object.values(this.files);
      const total = files.reduce((n, f) => n + f.total, 0);
      const loaded = files.reduce((n, f) => n + f.loaded, 0);
      return { loaded, total };
    },
    // Audio for one utterance, as { url, speech (seconds of speech), duration }, cached by voice, pause and text.
    clip(text, voice, pauseMs) {
      const key = `${voice}|${pauseMs}|${text}`;
      let entry = this.cache.get(key);
      if (entry) { this.cache.delete(key); this.cache.set(key, entry); return entry.promise; }
      const id = this.nextId++;
      entry = { id, key, promise: null, url: null };
      entry.promise = new Promise((resolve, reject) => {
        this.pending.set(id, { resolve, reject });
        this.worker.postMessage({ type: "speak", id, text, voice });
      }).then((d) => {
        const wav = encodeWav(d.pcm, d.sampleRate, pauseMs);
        entry.url = URL.createObjectURL(wav);
        return { url: entry.url, speech: d.pcm.length / d.sampleRate, duration: d.pcm.length / d.sampleRate + pauseMs / 1000 };
      });
      entry.promise.catch(() => this.cache.delete(key));
      this.cache.set(key, entry);
      // Keep the most recent 60 clips; older blob URLs are released.
      while (this.cache.size > 60) {
        const [oldKey, old] = this.cache.entries().next().value;
        if (old.url && old.url === Player.currentUrl) break;
        this.cache.delete(oldKey);
        if (old.url) URL.revokeObjectURL(old.url);
        else { this.pending.delete(old.id); this.worker?.postMessage({ type: "cancel", ids: [old.id] }); }
      }
      return entry.promise;
    },
    // Forget queued work the reader skipped past.
    keepOnly(keys) {
      const ids = [];
      for (const [key, entry] of this.cache) if (!entry.url && !keys.has(key)) { ids.push(entry.id); this.cache.delete(key); this.pending.get(entry.id)?.reject(new Error("skipped")); this.pending.delete(entry.id); }
      if (ids.length) this.worker?.postMessage({ type: "cancel", ids });
    },
  };
  // 16-bit PCM WAV with `pauseMs` of silence at the end (the pause belongs to the audio, so timing survives a
  // background tab, where timers are throttled but audio is not).
  function encodeWav(pcm, rate, pauseMs) {
    const pad = Math.round((rate * pauseMs) / 1000);
    const n = pcm.length + pad;
    const buf = new ArrayBuffer(44 + n * 2);
    const v = new DataView(buf);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE"); str(12, "fmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, n * 2, true);
    for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
    return new Blob([buf], { type: "audio/wav" });
  }
  // Kokoro gives no word timings: estimate them from syllables, with extra weight where the voice pauses.
  function wordTimeline(seg) {
    const { spans } = utterance(seg);
    const weights = seg.pieces.map((p, i) => {
      if (!spans[i]) return 0;
      const say = String(p.say);
      const syllables = Math.max(1, (say.match(/[aeiouy]+/gi) ?? []).length) + (say.match(/\d/g) ?? []).length * 0.6;
      return syllables + (/[,;:]$/.test(say.trim()) ? 0.8 : 0) + (/[.!?]$/.test(say.trim()) ? 1.2 : 0);
    });
    const total = weights.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    return weights.map((w) => { const start = acc / total; acc += w; return w ? [start, acc / total] : null; });
  }

  // ---------------------------------------------------------------- the player
  const audio = new Audio();
  audio.preload = "auto";
  const Player = {
    segs: [], i: 0, state: "stopped", token: 0, currentUrl: null, scope: null, engineNow: null, onEnd: null, segStarted: 0,
    get playing() { return this.state === "playing" || this.state === "waiting"; },
    start(segs, index = 0, scope = "page") {
      unlockAudio();
      this.stop(false);
      if (!segs.length) { ui.flash("Nothing to read here."); return; }
      this.segs = segs;
      this.i = Math.max(0, Math.min(index, segs.length - 1));
      this.scope = scope;
      if (settings.engine === "natural" && Kokoro.state === "idle") Kokoro.load();
      this.run();
    },
    run() {
      const token = ++this.token;
      this.state = "playing";
      ui.update();
      (async () => {
        while (token === this.token && this.i < this.segs.length) {
          const ok = await this.speak(this.segs[this.i], token);
          if (token !== this.token) return;
          if (!ok) { await sleep(150); }
          this.i++;
        }
        if (token === this.token) { this.stop(); ui.flash("Finished reading."); }
      })();
    },
    // Which voice reads the next utterance: the natural voice once it is ready; the device voice until then (or
    // always, if chosen); and if there is no device voice at all, wait for the natural one.
    engineFor() {
      if (settings.engine === "natural" && Kokoro.state === "ready") return "kokoro";
      if (settings.engine === "natural" && Kokoro.state === "loading" && (!settings.fillIn || !pickDeviceVoice())) return "wait";
      if (settings.engine === "natural" && Kokoro.state === "failed" && !pickDeviceVoice()) return "none";
      return synth && pickDeviceVoice() ? "device" : Kokoro.state === "ready" ? "kokoro" : Kokoro.state === "loading" ? "wait" : "none";
    },
    async speak(seg, token) {
      const { text } = utterance(seg);
      if (!text.trim()) return true;
      this.segStarted = performance.now();
      highlightSegment(seg);
      follow(seg);
      ui.progress();
      let engine = this.engineFor();
      if (engine === "wait") {
        this.state = "waiting";
        ui.update();
        while (token === this.token && (engine = this.engineFor()) === "wait") await sleep(250);
        if (token !== this.token) return false;
        if (this.state !== "paused") this.state = "playing";
        ui.update();
      }
      if (engine === "none") { this.stop(); ui.flash(Kokoro.error ? `No voice available: ${Kokoro.error}` : "This browser has no speech voices."); return false; }
      this.engineNow = engine;
      return engine === "kokoro" ? this.speakKokoro(seg, token) : this.speakDevice(seg, token);
    },
    voiceFor(seg) { return seg.code && settings.codeVoice ? settings.codeVoice : settings.voice; },
    prefetch(from) {
      if (Kokoro.state !== "ready") return;
      const keys = new Set();
      for (let k = from; k < Math.min(this.segs.length, from + 4); k++) {
        const s = this.segs[k];
        const { text } = utterance(s);
        if (!text.trim()) continue;
        keys.add(`${this.voiceFor(s)}|${s.pause}|${text}`);
        Kokoro.clip(text, this.voiceFor(s), s.pause).catch(() => {});
      }
      Kokoro.keepOnly(keys);
    },
    async speakKokoro(seg, token) {
      const { text } = utterance(seg);
      this.prefetch(this.i);
      let clip;
      const slow = setTimeout(() => { if (token === this.token) { this.state = "waiting"; ui.update(); } }, 350);
      // No dead air: if this sentence is not ready in 1.5 s (the CPU path, or the GPU's first run), the device voice
      // reads it while the natural voice keeps preparing the ones after it.
      const LATE = Symbol("late");
      const canFill = settings.fillIn && synth && pickDeviceVoice();
      const pending = Kokoro.clip(text, this.voiceFor(seg), seg.pause);
      try {
        clip = await (canFill ? Promise.race([pending, sleep(1500).then(() => LATE)]) : pending);
      } catch (e) {
        clearTimeout(slow);
        if (token !== this.token) return false;
        return this.speakDevice(seg, token);   // one bad utterance should not stop the reading
      }
      clearTimeout(slow);
      if (token !== this.token) return false;
      if (clip === LATE) {
        pending.catch(() => {});
        if (this.state !== "paused") this.state = "playing";
        this.engineNow = "device";
        ui.update();
        return this.speakDevice(seg, token);
      }
      if (this.state !== "paused") this.state = "playing";
      ui.update();
      const timeline = wordTimeline(seg);
      this.currentUrl = clip.url;
      // Loading a new source resets playbackRate to defaultPlaybackRate: set both.
      audio.defaultPlaybackRate = audio.playbackRate = this.rateFor(seg);
      audio.src = clip.url;
      audio.playbackRate = this.rateFor(seg);
      mediaSession(seg);
      return new Promise((resolve) => {
        let raf = 0;
        let lastPiece = -1;
        const tick = () => {
          if (token !== this.token) return;
          const f = Math.min(1, audio.currentTime / Math.max(0.05, clip.speech));
          const k = timeline.findIndex((t) => t && f >= t[0] && f < t[1]);
          if (k !== lastPiece && k >= 0) { lastPiece = k; highlightPiece(seg.pieces[k]); }
          if (f >= 1 && lastPiece !== -2) { lastPiece = -2; highlightPiece(null); }
          raf = requestAnimationFrame(tick);
        };
        const done = (ok) => { cancelAnimationFrame(raf); audio.onended = audio.onerror = null; this.onEnd = null; resolve(ok); };
        this.onEnd = () => done(false);
        audio.onended = () => done(true);
        audio.onerror = () => done(false);
        const start = () => audio.play().then(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }).catch((e) => {
          // Autoplay rules can block audio that does not follow a click: pause and wait for the play button.
          if (token !== this.token) return;
          if (e?.name === "NotAllowedError") { this.state = "paused"; ui.update(); ui.flash("Press play to start the audio."); }
          else if (e?.name !== "AbortError") done(false);
        });
        this.resumeKokoro = start;
        if (this.state !== "paused") start();   // when paused, resume() starts it
      });
    },
    speakDevice(seg, token) {
      const { text, spans } = utterance(seg);
      const voice = pickDeviceVoice();
      return new Promise((resolve) => {
        const u = new SpeechSynthesisUtterance(text);
        this.utterance = u;   // Chrome drops events of utterances that get garbage-collected
        if (voice) { u.voice = voice; u.lang = voice.lang; }
        u.rate = this.rateFor(seg);
        u.onboundary = (e) => {
          if (token !== this.token || e.name === "sentence") return;
          const k = spans.findIndex((sp) => sp && e.charIndex >= sp[0] && e.charIndex < sp[1]);
          if (k >= 0) highlightPiece(seg.pieces[k]);
        };
        let finished = false;
        const done = (ok) => {
          if (finished) return;
          finished = true;
          this.onEnd = null;
          highlightPiece(null);
          if (!ok || token !== this.token) { resolve(false); return; }
          // The pause between utterances, at the reading speed.
          setTimeout(() => resolve(true), seg.pause / this.rateFor(seg));
        };
        this.onEnd = () => done(false);
        u.onend = () => done(true);
        u.onerror = (e) => done(e.error === "interrupted" || e.error === "canceled" ? false : true);
        synth.cancel();
        if (this.state === "paused") { this.pendingDevice = u; return; }
        synth.speak(u);
      });
    },
    rateFor(seg) { return settings.rate * (seg.code ? 0.94 : 1); },
    pause() {
      if (!this.playing) return;
      this.state = "paused";
      if (this.engineNow === "kokoro") audio.pause();
      else synth?.pause();
      ui.update();
    },
    resume() {
      if (this.state !== "paused") return;
      unlockAudio();
      this.state = "playing";
      if (this.engineNow === "kokoro") this.resumeKokoro?.();
      else if (this.pendingDevice) { synth.speak(this.pendingDevice); this.pendingDevice = null; }
      else {
        synth?.resume();
        // Some voices (Chrome's online ones) cannot resume: start the sentence again.
        setTimeout(() => { if (this.state === "playing" && this.engineNow === "device" && !synth.speaking) this.jump(0); }, 400);
      }
      ui.update();
    },
    toggle() {
      if (this.playing) this.pause();
      else if (this.state === "paused") this.resume();
      else ui.readFromHere();
    },
    halt() {
      this.token++;
      this.onEnd?.();
      audio.pause();
      audio.removeAttribute("src");
      synth?.cancel();
      this.pendingDevice = null;
    },
    stop(clear = true) {
      this.halt();
      this.state = "stopped";
      if (clear) clearHighlight();
      ui.update();
    },
    // Move by `delta` utterances (0 restarts the current one); "Previous" restarts the sentence when it is more than 2 s in.
    jump(delta) {
      if (!this.segs.length) return;
      if (delta === -1 && performance.now() - this.segStarted > 2000 && this.playing) delta = 0;
      this.halt();
      this.i = Math.max(0, Math.min(this.segs.length - 1, this.i + delta));
      this.run();
    },
    jumpBlock(delta) {
      if (!this.segs.length) return;
      const cur = this.segs[this.i]?.block;
      let k = this.i;
      if (delta > 0) { while (k < this.segs.length - 1 && this.segs[k].block === cur) k++; }
      else {
        while (k > 0 && this.segs[k - 1].block === cur) k--;
        if (k > 0) { const prev = this.segs[k - 1].block; k--; while (k > 0 && this.segs[k - 1].block === prev) k--; }
      }
      this.halt();
      this.i = k;
      this.run();
    },
    seek(index) { this.halt(); this.i = Math.max(0, Math.min(this.segs.length - 1, index)); this.run(); },
    kokoroReady() {
      // The next utterance switches to the natural voice; get it ready now.
      if (this.playing && settings.engine === "natural") this.prefetch(this.i + 1);
    },
    kokoroFailed() { if (this.state === "waiting" && !pickDeviceVoice()) this.stop(); },
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // iOS Safari plays audio only when a tap starts it. Playing a moment of silence inside the tap that starts the
  // reader unlocks the element, so the natural voice can play each later sentence on its own.
  let unlocked = false;
  function unlockAudio() {
    if (unlocked) return;
    unlocked = true;
    const was = audio.src;
    audio.src = URL.createObjectURL(encodeWav(new Float32Array(240), 24000, 0));
    audio.play().then(() => { if (audio.src !== was && Player.engineNow !== "kokoro") audio.pause(); }).catch(() => { unlocked = false; });
  }

  // Media keys, headphone buttons and the system's Now Playing panel (natural voice; it plays through <audio>).
  let mediaHandlers = false;
  function mediaSession(seg) {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: seg.section, artist: "JsLearn audio reader", album: document.querySelector("#view .view")?.dataset.title ?? "JsLearn" });
      if (mediaHandlers) return;
      mediaHandlers = true;
      const set = (action, fn) => { try { navigator.mediaSession.setActionHandler(action, fn); } catch { /* unsupported action */ } };
      set("play", () => Player.resume());
      set("pause", () => Player.pause());
      set("stop", () => Player.stop());
      set("previoustrack", () => Player.jump(-1));
      set("nexttrack", () => Player.jump(1));
    } catch { /* metadata unsupported */ }
  }

  // ---------------------------------------------------------------- what to read
  const viewRoot = () => $("#view main") ?? $("#view");
  const headerBottom = () => ($("header.site")?.getBoundingClientRect().bottom ?? 0) + 8;
  function pageScript() { return buildScript(collect(viewRoot())); }
  // The first utterance at or below the top of the window.
  function firstVisible(segs) {
    const top = headerBottom();
    const k = segs.findIndex((s) => {
      const r = (s.range ?? s.pieces.map(pieceRange).find(Boolean));
      const rect = r ? toRange(r)?.getBoundingClientRect() : s.el.getBoundingClientRect?.();
      return rect && (rect.width || rect.height) && rect.bottom > top;
    });
    return Math.max(0, k);
  }
  function currentSection() {
    const top = headerBottom() + 40;
    const secs = $$("#view section.topic-section");
    let found = null;
    for (const s of secs) if (s.getBoundingClientRect().top <= top) found = s; else break;
    return found ?? secs[0] ?? null;
  }
  function readScope(scope) {
    if (scope !== "menu") { settings.scope = scope; save(); }
    if (scope === "menu") return readMenu();
    if (scope === "section") { const s = currentSection(); return s ? readSection(s) : readScope("page"); }
    const segs = pageScript();
    Player.start(segs, scope === "here" ? firstVisible(segs) : 0, scope);
  }
  function readSection(section) {
    Player.start(buildScript(collect(section)), 0, "section");
  }
  function readMenu() { Player.start(menuScript(), 0, "menu"); }
  function menuScript() {
    const segs = [];
    const nav = $("header.site nav");
    const toc = $("#view aside.toc");
    const add = (root, title) => {
      if (!root) return;
      const s = buildScript(collect(root, { menu: true }));
      if (!s.length) return;
      segs.push({ pieces: [{ say: title }], kind: "intro", pause: PAUSE.intro, el: root, range: wholeRange(root), code: false, section: "Menu", block: -1 });
      segs.push(...s);
    };
    add(nav, "Site menu.");
    add(toc, "Contents of this page.");
    return segs;
  }
  function readSelection(range) {
    if (!range || range.collapsed) return;
    range = range.cloneRange();
    const sc = range.startContainer;
    const ec = range.endContainer;
    if (sc.nodeType === Node.TEXT_NODE) { let o = range.startOffset; while (o > 0 && /\S/.test(sc.data[o - 1])) o--; range.setStart(sc, o); }
    if (ec.nodeType === Node.TEXT_NODE) { let o = range.endOffset; while (o < ec.data.length && /[\w'’-]/.test(ec.data[o])) o++; range.setEnd(ec, o); }
    let root = range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
    root = root.closest("pre") ?? root;
    const segs = buildScript(collect(root, { clip: range, menu: !!root.closest("nav, aside.toc") }), { clip: range });
    window.getSelection()?.removeAllRanges();
    Player.start(segs, 0, "selection");
  }
  function readCode(block) {
    const pre = $("pre", block);
    if (!pre) return;
    Player.start(buildScript([{ kind: preKind(pre), el: pre }]), 0, "code");
  }
  // Option/Alt-click a paragraph to start reading there.
  function readFromBlock(el) {
    const segs = pageScript();
    const k = segs.findIndex((s) => s.el === el || el.contains(s.el) || s.el.contains?.(el));
    Player.start(segs, Math.max(0, k), "here");
  }

  // ---------------------------------------------------------------- interface
  const ICON = {
    play: '<path d="M8 5v14l11-7z"/>', pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>', stop: '<path d="M7 7h10v10H7z"/>',
    prev: '<path d="M7 6h2v12H7zM20 6v12l-9-6z"/>', next: '<path d="M15 6h2v12h-2zM4 6v12l9-6z"/>',
    gear: '<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm8.6 4.9-.1-2.8 2-1.6-2-3.4-2.4.8-2.3-1.4L15.3 2h-4l-.5 2.6-2.3 1.4-2.4-.8-2 3.4 2 1.6-.1 2.8-2 1.6 2 3.4 2.4-.8 2.3 1.4.5 2.4h4l.5-2.6 2.3-1.4 2.4.8 2-3.4z"/>',
    close: '<path d="M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6z"/>',
    phones: '<path d="M12 3a9 9 0 0 0-9 9v6a3 3 0 0 0 3 3h2v-8H5v-1a7 7 0 0 1 14 0v1h-3v8h2a3 3 0 0 0 3-3v-6a9 9 0 0 0-9-9z"/>',
    speaker: '<path d="M4 9v6h4l5 4V5L8 9zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/>',
  };
  const icon = (name) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">${ICON[name]}</svg>`;
  let bar = null;
  let floatBtn = null;
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const mb = (n) => `${Math.round(n / 1e6)} MB`;
  const ui = {
    build() {
      const header = $("header.site");
      if (!header || $(".tts-toggle")) return;
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "tts-toggle tts-ui";
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-controls", "tts-bar");
      toggle.innerHTML = `${icon("phones")}<span>Listen</span>`;
      toggle.title = "Audio reader (Alt+Shift+L)";
      header.append(toggle);
      toggle.addEventListener("click", () => ui.open(bar.hidden));

      bar = document.createElement("div");
      bar.id = "tts-bar";
      bar.className = "tts-ui";
      bar.hidden = true;
      bar.setAttribute("role", "region");
      bar.setAttribute("aria-label", "Audio reader");
      const speeds = [0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
      bar.innerHTML = `
<div class="tts-settings" id="tts-settings" hidden>
  <fieldset><legend>Voice</legend>
    <label><input type="radio" name="tts-engine" value="natural"> <span>Natural voice: Kokoro, an open-source neural voice that runs in your browser <span class="tts-size"></span></span></label>
    <label><input type="radio" name="tts-engine" value="device"> <span>Device voice: built into your system, instant</span></label>
  </fieldset>
  <div class="tts-grid">
    <label>Natural voice <select class="tts-voice">${VOICES.map(([id, name]) => `<option value="${id}">${esc(name)}</option>`).join("")}</select></label>
    <label>Voice for code <select class="tts-code-voice"><option value="">Same voice</option>${VOICES.map(([id, name]) => `<option value="${id}">${esc(name)}</option>`).join("")}</select></label>
    <label>Device voice <select class="tts-device-voice"></select></label>
  </div>
  <fieldset><legend>How to read code</legend>
    <label><input type="radio" name="tts-code" value="natural"> Like a developer: “const total equals price times quantity”</label>
    <label><input type="radio" name="tts-code" value="symbols"> Every symbol: “open paren … semicolon”</label>
    <label><input type="radio" name="tts-code" value="skip"> Skip code blocks</label>
  </fieldset>
  <fieldset><legend>Options</legend>
    <label><input type="checkbox" class="tts-opt" data-key="follow"> Scroll to follow the reading</label>
    <label><input type="checkbox" class="tts-opt" data-key="announce"> Announce sections, code, tables and output</label>
    <label><input type="checkbox" class="tts-opt" data-key="activities"> Also read activities and warm-ups</label>
    <label><input type="checkbox" class="tts-opt" data-key="fillIn"> Use the device voice while the natural voice downloads</label>
  </fieldset>
  <p class="tts-model"></p>
  <p class="tts-keys"><strong>Keys:</strong> Alt+Shift+P play or pause · Alt+Shift+S read the selection · Alt+Shift+← → previous or next sentence · Alt+Shift+↑ ↓ previous or next paragraph · Alt+Shift+L open or close · Esc stop. Alt-click (Option-click) a paragraph to start reading there.</p>
  <p class="tts-credit">The natural voice is <a href="https://huggingface.co/hexgrad/Kokoro-82M" target="_blank" rel="noopener">Kokoro-82M</a> (Apache-2.0), run in the page by <a href="https://github.com/hexgrad/kokoro/tree/main/kokoro.js" target="_blank" rel="noopener">kokoro-js</a> and Transformers.js. Nothing you read leaves your browser.</p>
</div>
<div class="tts-main">
  <div class="tts-buttons">
    <button type="button" class="tts-prev" aria-label="Previous sentence" title="Previous sentence (Alt+Shift+←)">${icon("prev")}</button>
    <button type="button" class="tts-play primary" aria-label="Play" title="Play or pause (Alt+Shift+P)">${icon("play")}</button>
    <button type="button" class="tts-next" aria-label="Next sentence" title="Next sentence (Alt+Shift+→)">${icon("next")}</button>
    <button type="button" class="tts-stop" aria-label="Stop" title="Stop (Esc)">${icon("stop")}</button>
  </div>
  <div class="tts-middle">
    <div class="tts-now"><span class="tts-where"></span><span class="tts-status" role="status"></span></div>
    <input type="range" class="tts-seek" min="0" max="0" value="0" step="1" aria-label="Reading position">
  </div>
  <label class="tts-scope-label">Read <select class="tts-scope">
    <option value="here">from where I am</option><option value="section">this section</option><option value="page">the whole page</option><option value="menu">the menu</option>
  </select></label>
  <label class="tts-speed-label">Speed <select class="tts-speed">${speeds.map((s) => `<option value="${s}">${s}×</option>`).join("")}</select></label>
  <button type="button" class="tts-gear" aria-expanded="false" aria-controls="tts-settings" aria-label="Voice settings" title="Voice settings">${icon("gear")}</button>
  <button type="button" class="tts-close" aria-label="Close the audio reader" title="Close">${icon("close")}</button>
</div>`;
      document.body.append(bar);
      floatBtn = document.createElement("button");
      floatBtn.type = "button";
      floatBtn.className = "tts-float tts-ui";
      floatBtn.hidden = true;
      floatBtn.innerHTML = `${icon("speaker")}<span>Read selection</span>`;
      document.body.append(floatBtn);
      this.wire();
      this.sync();
      new ResizeObserver(() => { if (!bar.hidden) document.body.style.paddingBottom = `${bar.offsetHeight + 16}px`; }).observe(bar);
      if (settings.open) this.open(true);
    },
    wire() {
      const q = (s) => $(s, bar);
      q(".tts-play").addEventListener("click", () => Player.toggle());
      q(".tts-stop").addEventListener("click", () => Player.stop());
      q(".tts-prev").addEventListener("click", () => Player.segs.length ? Player.jump(-1) : null);
      q(".tts-next").addEventListener("click", () => Player.segs.length ? Player.jump(1) : null);
      q(".tts-close").addEventListener("click", () => { Player.stop(); ui.open(false); $(".tts-toggle")?.focus(); });
      q(".tts-gear").addEventListener("click", (e) => {
        const box = q(".tts-settings");
        box.hidden = !box.hidden;
        e.currentTarget.setAttribute("aria-expanded", String(!box.hidden));
        if (!box.hidden) this.fillDeviceVoices();
      });
      q(".tts-scope").addEventListener("change", (e) => readScope(e.target.value));
      q(".tts-speed").addEventListener("change", (e) => {
        settings.rate = Number(e.target.value);
        save();
        if (Player.engineNow === "kokoro" && Player.segs[Player.i]) audio.defaultPlaybackRate = audio.playbackRate = Player.rateFor(Player.segs[Player.i]);
      });
      q(".tts-seek").addEventListener("change", (e) => Player.seek(Number(e.target.value)));
      for (const r of $$("input[name=tts-engine]", bar)) r.addEventListener("change", () => {
        settings.engine = r.value;
        save();
        if (r.value === "natural" && Kokoro.state === "idle") Kokoro.load();
        this.status();
      });
      for (const r of $$("input[name=tts-code]", bar)) r.addEventListener("change", () => {
        settings.codeStyle = r.value;
        save();
        // Re-read the code with the new style from the current place.
        if (Player.segs.length && Player.state !== "stopped") { const el = Player.segs[Player.i]?.el; readFromBlock(el.closest?.("pre") ?? el); }
      });
      for (const c of $$(".tts-opt", bar)) c.addEventListener("change", () => { settings[c.dataset.key] = c.checked; save(); });
      q(".tts-voice").addEventListener("change", (e) => { settings.voice = e.target.value; save(); });
      q(".tts-code-voice").addEventListener("change", (e) => { settings.codeVoice = e.target.value; save(); });
      q(".tts-device-voice").addEventListener("change", (e) => { settings.deviceVoice = e.target.value; save(); });
      q(".tts-model").addEventListener("click", (e) => {
        const action = e.target.closest("button")?.dataset.action;
        if (action === "download") Kokoro.load();
        if (action === "retry") { Kokoro.state = "idle"; Kokoro.tried = []; Kokoro.load(); }
        if (action === "remove") removeModel();
      });
      synth?.addEventListener?.("voiceschanged", () => this.fillDeviceVoices());

      // Selection → a floating "Read selection" button. Pressing it must not clear the selection first.
      floatBtn.addEventListener("mousedown", (e) => e.preventDefault());
      floatBtn.addEventListener("click", () => { const r = selectionRange(); floatBtn.hidden = true; ui.open(true); readSelection(r); });
      document.addEventListener("mouseup", (e) => { if (!e.target.closest?.(".tts-float")) setTimeout(() => this.placeFloat(), 0); });
      document.addEventListener("keyup", (e) => { if (e.shiftKey) this.placeFloat(); });
      let selTimer = 0;
      document.addEventListener("selectionchange", () => {
        clearTimeout(selTimer);
        if (!selectionRange()) { floatBtn.hidden = true; return; }
        selTimer = setTimeout(() => this.placeFloat(), 350);   // phones: after the long-press selection settles
      });
      document.addEventListener("click", (e) => {
        if (!e.altKey || bar.hidden || e.target.closest("a, button, input, textarea, select, .cm-editor, .tts-ui")) return;
        const el = e.target.closest("p, li, h1, h2, h3, h4, h5, h6, pre, td, th, dd, dt, blockquote");
        if (!el || !viewRoot()?.contains(el)) return;
        e.preventDefault();
        readFromBlock(el.closest("pre") ?? el);
      });
      document.addEventListener("keydown", (e) => this.keys(e));
      // A new view (another topic, the review page) replaces everything the script points at.
      const view = $("#view");
      if (view) new MutationObserver((list) => {
        if (list.some((m) => [...m.addedNodes].some((n) => n.classList?.contains("view")))) { Player.stop(); Player.segs = []; this.decorate(); this.update(); }
      }).observe(view, { childList: true });
    },
    keys(e) {
      if (e.key === "Escape" && Player.state !== "stopped" && !editable(e.target)) { Player.stop(); return; }
      if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return;
      if (editable(e.target) && e.code !== "KeyP" && e.code !== "KeyL") return;
      const act = {
        KeyP: () => { this.open(true); Player.toggle(); },
        KeyS: () => { const r = selectionRange(); if (r) { this.open(true); readSelection(r); } },
        KeyL: () => this.open(bar.hidden),
        ArrowRight: () => Player.jump(1), ArrowLeft: () => Player.jump(-1),
        ArrowDown: () => Player.jumpBlock(1), ArrowUp: () => Player.jumpBlock(-1),
      }[e.code];
      if (!act) return;
      e.preventDefault();
      act();
    },
    open(show) {
      bar.hidden = !show;
      document.body.classList.toggle("tts-open", show);
      document.body.style.paddingBottom = show ? `${bar.offsetHeight + 16}px` : "";
      $(".tts-toggle")?.setAttribute("aria-expanded", String(show));
      settings.open = show;
      save();
      if (show) this.status();
    },
    placeFloat() {
      const r = selectionRange();
      if (!r) { floatBtn.hidden = true; return; }
      const rects = r.getClientRects();
      const last = rects[rects.length - 1] ?? r.getBoundingClientRect();
      floatBtn.hidden = false;
      const w = floatBtn.offsetWidth;
      floatBtn.style.left = `${Math.max(8, Math.min(window.scrollX + last.right - w / 2, window.scrollX + document.documentElement.clientWidth - w - 8))}px`;
      floatBtn.style.top = `${window.scrollY + last.bottom + 8}px`;
    },
    // Listen buttons on section headings and code blocks.
    decorate() {
      for (const h of $$("#view section.topic-section > h2")) {
        if (h.nextElementSibling?.classList.contains("tts-listen")) continue;
        const b = document.createElement("button");
        b.type = "button";
        b.className = "tts-listen";
        b.innerHTML = `${icon("speaker")}<span>Listen</span>`;
        b.setAttribute("aria-label", `Listen to section ${h.textContent.trim()}`);
        b.addEventListener("click", () => { this.open(true); readSection(h.closest("section")); });
        h.after(b);
      }
      for (const barEl of $$("#view .example .example-bar, #view .terminal .example-bar")) {
        if ($(".tts-code", barEl)) continue;
        const b = document.createElement("button");
        b.type = "button";
        b.className = "tts-code";
        b.textContent = "Listen";
        b.setAttribute("aria-label", "Listen to this code");
        b.addEventListener("click", () => { this.open(true); readCode(barEl.parentElement); });
        barEl.append(b);
      }
    },
    sync() {
      for (const r of $$("input[name=tts-engine]", bar)) r.checked = r.value === settings.engine;
      for (const r of $$("input[name=tts-code]", bar)) r.checked = r.value === settings.codeStyle;
      for (const c of $$(".tts-opt", bar)) c.checked = !!settings[c.dataset.key];
      $(".tts-voice", bar).value = settings.voice;
      $(".tts-code-voice", bar).value = settings.codeVoice;
      $(".tts-speed", bar).value = String(settings.rate);
      if (settings.scope) $(".tts-scope", bar).value = settings.scope;
      this.fillDeviceVoices();
    },
    fillDeviceVoices() {
      const sel = $(".tts-device-voice", bar);
      const list = deviceVoices();
      sel.innerHTML = list.length ? list.map((v) => `<option value="${esc(v.voiceURI)}">${esc(v.name)} (${esc(v.lang)})</option>`).join("") : "<option value=''>None found in this browser</option>";
      const pick = pickDeviceVoice();
      if (pick) sel.value = pick.voiceURI;
    },
    update() {
      if (!bar) return;
      const play = $(".tts-play", bar);
      const playing = Player.playing;
      play.innerHTML = icon(playing ? "pause" : "play");
      play.setAttribute("aria-label", playing ? "Pause" : Player.state === "paused" ? "Resume" : "Play");
      bar.dataset.state = Player.state;
      this.progress();
      this.status();
    },
    progress() {
      if (!bar) return;
      const seek = $(".tts-seek", bar);
      seek.max = String(Math.max(0, Player.segs.length - 1));
      seek.value = String(Player.i);
      const seg = Player.segs[Player.i];
      $(".tts-where", bar).textContent = seg && Player.state !== "stopped" ? seg.section : "";
    },
    status() {
      if (!bar) return;
      const s = $(".tts-status", bar);
      const model = $(".tts-model", bar);
      const size = $(".tts-size", bar);
      const { loaded, total } = Kokoro.progress();
      const pct = total ? Math.round((100 * loaded) / total) : 0;
      let text = "";
      if (Player.state === "waiting") text = Kokoro.state === "loading" ? `Getting the natural voice ready${total ? `: ${pct}%` : "…"}` : "Preparing…";
      else if (Player.state === "paused") text = "Paused";
      else if (Player.playing && settings.engine === "natural" && Kokoro.state === "loading") text = `Device voice for now; natural voice ${total ? `${pct}% downloaded` : "loading"}`;
      else if (Player.playing) text = Player.engineNow === "kokoro" ? "Natural voice" : settings.engine === "natural" && Kokoro.state === "ready" ? "Device voice while the natural voice catches up" : "Device voice";
      else if (Kokoro.state === "loading") text = `Downloading the natural voice${total ? `: ${pct}% of ${mb(total)}` : "…"}`;
      if (s.textContent !== text) s.textContent = text;
      size.textContent = Kokoro.state === "ready" ? "(downloaded)" : "(a one-time download of about 90 to 165 MB)";
      const where = Kokoro.device === "webgpu" ? "on your GPU" : "on your CPU (it may pause between sentences; the device voice is instant)";
      model.innerHTML = {
        idle: 'Natural voice: not downloaded yet. <button type="button" data-action="download">Download it now</button>',
        loading: `Natural voice: downloading${total ? ` ${pct}% (${mb(loaded)} of ${mb(total)})` : "…"}. It is stored in your browser for next time.`,
        ready: `Natural voice: ready, running ${where}. <button type="button" data-action="remove">Remove the download</button>`,
        failed: `Natural voice: not available here (${esc(Kokoro.error ?? "unknown error")}). The device voice reads instead. <button type="button" data-action="retry">Try again</button>`,
      }[Kokoro.state];
    },
    flash(message) {
      if (!bar) return;
      $(".tts-status", bar).textContent = message;
    },
    readFromHere() { readScope($(".tts-scope", bar)?.value ?? "here"); },
  };
  async function removeModel() {
    Player.stop();
    Kokoro.worker?.terminate();
    Object.assign(Kokoro, { state: "idle", worker: null, files: {}, device: null, tried: [] });
    for (const e of Kokoro.cache.values()) if (e.url) URL.revokeObjectURL(e.url);
    Kokoro.cache.clear();
    try { await caches.delete("transformers-cache"); } catch { /* no Cache Storage */ }
    ui.status();
    ui.flash("Removed the natural voice from this browser.");
  }
  function selectionRange() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const r = sel.getRangeAt(0);
    const node = r.commonAncestorContainer;
    const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    if (!el || el.closest(".tts-ui, textarea, input, .cm-editor") || !(el.closest("#view") || el.closest("header.site"))) return null;
    return r.toString().trim() ? r : null;
  }
  function editable(t) { return !!t?.closest?.("input, textarea, select, [contenteditable=''], [contenteditable='true'], .cm-editor"); }

  // For verify.mjs: the script the reader would speak, without speaking it.
  window.JsReader = {
    settings, Player, Kokoro,
    script: (scope = "page") => (scope === "menu" ? menuScript() : pageScript()).map((s) => ({ kind: s.kind, text: utterance(s).text, code: !!s.code })),
    textOf: (segs) => segs.map((s) => utterance(s).text),
    buildScript, collect, readSelection, readSection, readScope, readCode,
  };

  function init() { ui.build(); ui.decorate(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
