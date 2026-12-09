"use strict";
// =====================================================================
// 17. REGULAR EXPRESSIONS — runnable examples
// Run:  node 17-regular-expressions/index.js
// =====================================================================


// ---------------------------------------------------------------------
// §2 Creating
// ---------------------------------------------------------------------
console.log("=== §2 creating ===");

const lit = /hello/i;
const ctor = new RegExp("hello", "i");
console.log(lit.test("HELLO"), ctor.test("Hello"), lit.source, lit.flags, lit.ignoreCase);   // true true hello i true

const userInput = "a.b";
console.log(new RegExp(userInput).test("axb"));                        // true  (. is a metachar)
console.log(new RegExp(RegExp.escape(userInput)).test("axb"));         // false (escaped)
console.log(RegExp.escape(userInput));                                 // \x61\.b  (RegExp.escape also escapes a leading letter as hex)
const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
console.log(escapeRegex("a.b*c"), new RegExp(escapeRegex("a.b")).test("a.b"));   // a\.b\*c true
console.log(new RegExp("\\d+").source, new RegExp(String.raw`\d+`).source);     // \d+ \d+


// ---------------------------------------------------------------------
// §3 Flags
// ---------------------------------------------------------------------
console.log("=== §3 flags ===");

console.log("aAa".match(/a/g), "aAa".match(/a/gi));                    // [ 'a', 'a' ] [ 'a', 'A', 'a' ]
console.log(/^\d+$/.test("abc\n123"), /^\d+$/m.test("abc\n123"));      // false true
console.log(/a.b/.test("a\nb"), /a.b/s.test("a\nb"));                  // false true
console.log(/^.$/.test("😀"), /^.$/u.test("😀"));                       // false true
console.log("a1b2".match(/\d/d).indices[0]);                           // [ 1, 2 ]
console.log(/[\p{L}--[a-z]]/v.test("A"), /[\p{L}--[a-z]]/v.test("a")); // true false  (v: set subtraction)


// ---------------------------------------------------------------------
// §4–5 Characters, escapes, classes
// ---------------------------------------------------------------------
console.log("=== §4-5 classes ===");

console.log(/a.c/.test("abc"), /a\.c/.test("abc"), /a\.c/.test("a.c"));   // true false true
console.log(/\$\d+/.test("$42"), /C\+\+/.test("C++"));                    // true true
console.log(/[abc]/.test("b"), /[a-z]/.test("Q"), /[^abc]/.test("a"), /[.]/.test("x"));   // true false false false
console.log("a-b]c\\d".match(/[\]\-\\]/g));                                // [ '-', ']', '\\' ]
console.log("a1 b2_c".match(/\d/g), "a1 b2_c".match(/\w+/g), "a b\tc\nd".split(/\s/));
// [ '1', '2' ] [ 'a1', 'b2_c' ] [ 'a', 'b', 'c', 'd' ]
console.log("naïve café".match(/\w+/g));                                   // [ 'na', 've', 'caf' ]  ← \w is ASCII
console.log("naïve café".match(/\p{L}+/gu));                               // [ 'naïve', 'café' ]
console.log("Αθήνα 東京 123".match(/\p{Script=Greek}+/u)[0], "ab12".match(/\p{N}/gu));   // Αθήνα [ '1', '2' ]
console.log("hi 😀 👍🏽".match(/\p{Emoji_Presentation}/gu));              // [ '😀', '👍', '🏽' ]  (the skin-tone modifier counts too)


// ---------------------------------------------------------------------
// §6 Anchors
// ---------------------------------------------------------------------
console.log("=== §6 anchors ===");

console.log(/^abc$/.test("abc"), /^abc$/.test("xabc"), /abc/.test("xabcx"));   // true false true
console.log(/\bcat\b/.test("concat"), /\bcat\b/.test("a cat!"));              // false true
console.log(/\d+/.test("abc123xyz"), /^\d+$/.test("abc123xyz"));              // true false  ← validation needs anchors
console.log("line1\nline2".match(/^line\d$/gm));                              // [ 'line1', 'line2' ]


// ---------------------------------------------------------------------
// §7 Quantifiers, greedy vs lazy
// ---------------------------------------------------------------------
console.log("=== §7 quantifiers ===");

console.log(/colou?r/.test("color"), /colou?r/.test("colour"), /colou?r/.test("colr"));   // true true false
console.log("1 12 123 1234".match(/\b\d{2,3}\b/g));                                     // [ '12', '123' ]
const html = "<b>bold</b> and <i>italic</i>";
console.log(html.match(/<.+>/)[0]);                                                     // <b>bold</b> and <i>italic</i>
console.log(html.match(/<.+?>/)[0], html.match(/<[^>]+>/g));                            // <b> [ '<b>', '</b>', '<i>', '</i>' ]
console.log("aaa".match(/a*?/)[0] === "", "aaa".match(/a+?/)[0]);                       // true a


// ---------------------------------------------------------------------
// §8 Groups
// ---------------------------------------------------------------------
console.log("=== §8 groups ===");

console.log(/^(yes|no|maybe)$/.test("maybe"), "a|ab".match(/a|ab/)[0]);        // true a  (first alternative wins)
const m = "2024-11-12".match(/(\d{4})-(\d{2})-(\d{2})/);
console.log(m[0], m[1], m[2], m[3], m.index, m.groups);                          // 2024-11-12 2024 11 12 0 undefined
const named = "2024-11-12".match(/(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})/);
console.log(named.groups, named.groups.year);
const { year, month, day } = named.groups;
console.log(year, month, day);                                                   // 2024 11 12
console.log("ababab".match(/(?:ab)+/)[0], "Dr. Who".match(/(?:Mr|Ms|Dr)\.? (\w+)/)[1]);   // ababab Who
console.log(/(\w)\1/.test("hello"), /(\w)\1/.test("helo"), /\b(\w+) \1\b/.test("the the"));   // true false true
console.log(/(?<q>['"]).*?\k<q>/.exec(`say "hi" now`)[0]);                      // "hi"


// ---------------------------------------------------------------------
// §9 Lookaround
// ---------------------------------------------------------------------
console.log("=== §9 lookaround ===");

console.log(/\d+(?= dollars)/.exec("100 dollars")[0], /\d+(?! dollars)/.exec("100 euros")[0]);   // 100 100
console.log(/(?<=\$)\d+/.exec("cost: $42")[0], /(?<!\$)\b\d+/.exec("$42 and 17")[0]);         // 42 17
const strong = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}$/;
console.log(strong.test("Passw0rdX"), strong.test("password"), strong.test("Pa0"));            // true false false
console.log("1234567".replace(/\B(?=(\d{3})+(?!\d))/g, ","), "-1234567.891".replace(/\B(?=(\d{3})+(?!\d))/g, ","));
// 1,234,567  -1,234,567.891


// ---------------------------------------------------------------------
// §10 Methods
// ---------------------------------------------------------------------
console.log("=== §10 methods ===");

// test + lastIndex trap
const g = /a/g;
console.log(g.test("aa"), g.lastIndex, g.test("aa"), g.lastIndex, g.test("aa"), g.lastIndex);   // true 1 true 2 false 0
g.lastIndex = 0;
console.log("reset:", g.test("aa"));

// exec loop
const re = /(\w)(\d)/g;
let mm;
const execResults = [];
while ((mm = re.exec("a1 b2 c3")) !== null) execResults.push(`${mm[0]}@${mm.index}`);
console.log(execResults);                                                        // [ 'a1@0', 'b2@3', 'c3@6' ]

// match
console.log("a1 b2".match(/\w\d/));                                              // [ 'a1', index: 0, input: 'a1 b2', groups: undefined ]
console.log("a1 b2".match(/\w\d/g), "xyz".match(/\d/g));                         // [ 'a1', 'b2' ] null
console.log(("xyz".match(/\d/g) ?? []).length);                                  // 0

// matchAll
for (const x of "a1 b2".matchAll(/(?<letter>\w)(?<digit>\d)/g)) process.stdout.write(`${x[0]}:${x.groups.letter}${x.groups.digit}@${x.index} `);
console.log();
console.log([..."a1 b2 c3".matchAll(/\d/g)].map(x => x[0]));                     // [ '1', '2', '3' ]
try {
  "a".matchAll(/a/);
} catch (err) {
  console.log("matchAll without g:", err.constructor.name);                      // TypeError
}

// search
console.log("abc123".search(/\d/), "abc".search(/\d/));                          // 3 -1

// replace / replaceAll
console.log("John Smith".replace(/(\w+) (\w+)/, "$2, $1"));                     // Smith, John
console.log("2024-11-12".replace(/(?<y>\d+)-(?<m>\d+)-(?<d>\d+)/, "$<d>/$<m>/$<y>"));   // 12/11/2024
console.log("price: 5".replace(/\d+/, "[$&]"), "a-b".replace(/-/, "$`"), "cost".replace(/o/, "$$"));   // price: [5] aab c$st
console.log("a1b22c333".replace(/\d+/g, d => String(d.length)));               // a1b2c3
console.log("hello world".replace(/\b\w/g, c => c.toUpperCase()));              // Hello World
console.log("x=1, y=2".replace(/(\w)=(\d)/g, (match, k, v, offset) => `${k}:${v * 10}@${offset}`));   // x:10@0, y:20@5
console.log("2024-11".replace(/(?<y>\d+)-(?<m>\d+)/, (...args) => { const grp = args.at(-1); return `${grp.m}/${grp.y}`; }));   // 11/2024
console.log("cat cat".replace("cat", "dog"), "cat cat".replaceAll("cat", "dog"), "cat cat".replace(/cat/g, "dog"));   // dog cat dog dog dog dog
try {
  "a".replaceAll(/a/, "b");
} catch (err) {
  console.log("replaceAll non-global regex:", err.constructor.name);             // TypeError
}

// split
console.log("a1b2c3".split(/\d/), "a1b2c3".split(/(\d)/));                      // [ 'a', 'b', 'c', '' ] [ 'a', '1', 'b', '2', 'c', '3', '' ]
console.log("a,  b ,c".split(/\s*,\s*/), "one\ntwo\r\nthree".split(/\r?\n/));   // [ 'a', 'b', 'c' ] [ 'one', 'two', 'three' ]


// ---------------------------------------------------------------------
// §11 Pattern library (spot checks)
// ---------------------------------------------------------------------
console.log("=== §11 patterns ===");

const patterns = {
  integer: /^-?\d+$/,
  decimal: /^-?\d+(\.\d+)?$/,
  slug: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
  isoDate: /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
  time24: /^([01]\d|2[0-3]):[0-5]\d$/,
  hexColor: /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i,
  ipv4: /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
};
const cases = {
  integer: [["42", true], ["-7", true], ["4.2", false], ["", false]],
  decimal: [["3.14", true], ["-0.5", true], ["3.", false], ["abc", false]],
  slug: [["hello-world", true], ["a", true], ["Hello", false], ["a--b", false]],
  isoDate: [["2024-11-12", true], ["2024-13-01", false], ["2024-1-1", false], ["2024-02-30", true]],   // shape only!
  time24: [["23:59", true], ["24:00", false], ["9:05", false]],
  hexColor: [["#fff", true], ["A1B2C3", true], ["#ggg", false]],
  ipv4: [["192.168.1.1", true], ["256.1.1.1", false], ["1.2.3", false]],
  email: [["a@b.co", true], ["a@b", false], ["a b@c.d", false]],
};
for (const [name, tests] of Object.entries(cases)) {
  const ok = tests.every(([input, expected]) => patterns[name].test(input) === expected);
  console.log(name.padEnd(9), ok ? "all cases pass" : "FAIL");
}
console.log("collapse:", "a   b \t c".replace(/\s+/g, " "));                              // a b c
console.log("camel→snake:", "userFirstName".replace(/[A-Z]/g, c => "_" + c.toLowerCase()));   // user_first_name
console.log("snake→camel:", "user_first_name".replace(/_(\w)/g, (_, c) => c.toUpperCase()));  // userFirstName
console.log("hashtags:", "love #js and #regex!".match(/#\w+/g));                           // [ '#js', '#regex' ]
console.log("dedupe words:", "the the cat sat sat".replace(/\b(\w+)\s+\1\b/gi, "$1"));    // the cat sat
console.log("strip tags:", "<p>Hi <b>there</b></p>".replace(/<\/?[^>]+>/g, ""));          // Hi there
console.log("kv lines:", [..."Name: Ada\nAge: 36".matchAll(/^(?<key>[^:]+):\s*(?<value>.*)$/gm)].map(x => [x.groups.key, x.groups.value]));
console.log("quoted:", `say "a \\"b\\" c" and "d"`.match(/"([^"\\]*(?:\\.[^"\\]*)*)"/g));  // [ '"a \\"b\\" c"', '"d"' ]


// ---------------------------------------------------------------------
// §12 Catastrophic backtracking
// ---------------------------------------------------------------------
console.log("=== §12 backtracking ===");

const evil = /^(a+)+$/;      // nested quantifier: 2^n ways to split the a's before failing on "!"
const safe = /^a+$/;         // same language, one way to match
for (const n of [18, 22, 24, 26]) {
  const input = "a".repeat(n) + "!";
  let t = performance.now();
  evil.test(input);
  const evilMs = performance.now() - t;
  t = performance.now();
  safe.test(input);
  const safeMs = performance.now() - t;
  console.log(`n=${String(n).padStart(2)}  evil: ${evilMs.toFixed(1).padStart(7)}ms   safe: ${safeMs.toFixed(3)}ms`);
}
// evil roughly quadruples every +2 chars; safe stays flat.
// (V8 optimizes SOME classic examples like /^(\w+\s?)*$/ away; never rely on that.)


// ---------------------------------------------------------------------
// §13 Readability: build from parts
// ---------------------------------------------------------------------
console.log("=== §13 readability ===");

const Y = String.raw`(?<year>\d{4})`;
const M = String.raw`(?<month>0[1-9]|1[0-2])`;
const D = String.raw`(?<day>0[1-9]|[12]\d|3[01])`;
const isoDate = new RegExp(`^${Y}-${M}-${D}$`);
console.log(isoDate.source, isoDate.exec("2024-11-12").groups.month);

// Sticky tokenizer
const token = /\s*(?:(?<num>\d+(?:\.\d+)?)|(?<id>[a-zA-Z_]\w*)|(?<op>[-+*/()=]))/y;
function tokenize(src) {
  const out = [];
  token.lastIndex = 0;
  while (token.lastIndex < src.length) {
    const pos = token.lastIndex;                 // save it: a failed sticky exec resets lastIndex to 0
    const t = token.exec(src);
    if (!t) {
      const bad = pos + src.slice(pos).match(/^\s*/)[0].length;   // skip the whitespace the regex would have eaten
      throw new SyntaxError(`Unexpected character at ${bad}: "${src[bad]}"`);
    }
    const [type, value] = Object.entries(t.groups).find(([, v]) => v !== undefined);
    out.push(`${type}:${value}`);
  }
  return out;
}
console.log(tokenize("x = (3.5 + y) * 2"));
try {
  tokenize("x = 3 $ 4");
} catch (err) {
  console.log(err.message);
}


// =====================================================================
// DEEP DIVE (expert level). README §17–§25. Block-scoped; the worker demo is awaited at the end.
// Non-ASCII characters are built with String.fromCodePoint so the source stays unambiguous.
// =====================================================================
{
const { spawnSync } = require("node:child_process");
const { Worker } = require("node:worker_threads");
const attempt = (fn) => { try { return fn(); } catch (e) { return `${e.constructor.name}: ${e.message}`; } };
const cp = (...c) => String.fromCodePoint(...c);
const timeIt = (fn) => { const t0 = performance.now(); const r = fn(); return { ms: +(performance.now() - t0).toFixed(1), r }; };

// §17 Backtracking, measured
console.log("=== §17 catastrophic backtracking, measured ===");
const nested = /^(a+)+$/;
console.table(Object.fromEntries([16, 18, 20, 22, 24].map((n) => [`${n} a's + '!'`, { "ms for /^(a+)+$/": timeIt(() => nested.test("a".repeat(n) + "!")).ms }])));
const trailing = /\s+$/;
console.table(Object.fromEntries([5000, 10000, 20000, 40000].map((n) => [`'x' + ${n} spaces + 'x'`, { "ms for /\\s+$/": timeIt(() => trailing.test("x" + " ".repeat(n) + "x")).ms, "ms for trimEnd() check": timeIt(() => ("x" + " ".repeat(n) + "x").trimEnd().length).ms }])));
const linear = spawnSync(process.execPath, ["--enable-experimental-regexp-engine", "-e", "const t0 = performance.now(); const r = new RegExp('^(a+)+$', 'l').test('a'.repeat(40) + '!'); console.log(r, (performance.now() - t0).toFixed(2)); try { new RegExp('(a)\\\\1', 'l') } catch (e) { console.log(e.message) }"], { encoding: "utf8" }).stdout.trim().split("\n");
console.log("V8 linear-time engine (--enable-experimental-regexp-engine, flag l) on 40 a's + '!':", linear[0], "ms | backreferences refused:", linear[1]);
const fallback = spawnSync(process.execPath, ["--enable-experimental-regexp-engine-on-excessive-backtracks", "-e", "const t0 = performance.now(); /^(a+)+$/.test('a'.repeat(40) + '!'); console.log((performance.now() - t0).toFixed(2))"], { encoding: "utf8" }).stdout.trim();
console.log("automatic fallback (--enable-experimental-regexp-engine-on-excessive-backtracks), no l flag needed:", fallback, "ms");

// §18 Stateful regexes
console.log("=== §18 lastIndex and state ===");
const globalRe = /cat/g;
console.log("reusing a /g regex with test():", ["cat", "cat", "cat", "cat"].map((s) => globalRe.test(s)).join(" "), "| lastIndex is now", globalRe.lastIndex);
const sticky = /\d+/y;
sticky.lastIndex = 3;
console.log("sticky /y matches only AT lastIndex:", sticky.exec("ab 42")?.[0], "| at 2:", (sticky.lastIndex = 2, sticky.exec("ab 42")));
console.log("match() with /g drops groups:", "a1 b2".match(/(\w)(\d)/g), "| matchAll keeps them:", [..."a1 b2".matchAll(/(\w)(\d)/g)].map((m) => `${m[0]}=${m[1]}+${m[2]}`), "| matchAll without g:", attempt(() => [..."a1".matchAll(/\d/)]));
const replacerArgs = [];
"price: 42 USD".replace(/(?<amount>\d+) (?<cur>[A-Z]{3})/, (...args) => { replacerArgs.push(args); return ""; });
console.log("replacer function receives (match, ...groups, offset, string, namedGroups):", replacerArgs[0]);
const withIndices = /(?<y>\d{4})-(?<m>\d\d)/d.exec("date: 2024-11");
console.log("d flag gives positions: whole", withIndices.indices[0], "| y", withIndices.indices.groups.y, "| groups object prototype:", Object.getPrototypeOf(withIndices.groups));

// §19 Unicode
console.log("=== §19 Unicode ===");
const grin = cp(0x1f600), family = cp(0x1f468, 0x200d, 0x1f469, 0x200d, 0x1f467), KELVIN = cp(0x212a), LONG_S = cp(0x17f);
console.log("/^.$/ on an emoji: without u", /^.$/.test(grin), "| with u", /^.$/u.test(grin), "| with v on a ZWJ family:", /^.$/v.test(family));
console.log("case folding: /k/i matches KELVIN SIGN?", /k/i.test(KELVIN), "| with u:", /k/iu.test(KELVIN), "| /\\w/iu matches LONG S (ſ):", /\w/iu.test(LONG_S), "| /\\w/i:", /\w/i.test(LONG_S), "| /s/iu matches ſ:", /s/iu.test(LONG_S));
console.log("\\p{RGI_Emoji} (v flag) matches multi-code-point emoji as one:", /^\p{RGI_Emoji}$/v.test(family), "| \\p{Emoji} (u flag) on the family:", /^\p{Emoji}$/u.test(family), "| \\p{Emoji} matches digits too:", /\p{Emoji}/u.test("7"));
console.log("v-flag set operations: letters minus Latin:", "aβγ".match(/[\p{L}--\p{Script=Latin}]/gv), "| intersection of Greek and lowercase:", "αΑβΒ".match(/[\p{Script=Greek}&&\p{Ll}]/gv), "| string literals \\q{}:", "ch c h".match(/[\q{ch}a-z]/gv));
console.log("v flag escaping is stricter: /[(]/v →", attempt(() => new RegExp("[(]", "v")), "| /[\\(]/v →", String(new RegExp("[\\(]", "v")));
console.log("u and v cannot be combined:", attempt(() => new RegExp("a", "uv")));

// §20 ES2025 additions and lookbehind
console.log("=== §20 newer syntax ===");
const dupGroups = /(?<year>\d{4})-\d\d|\d\d\/(?<year>\d{4})/;
console.log("duplicate named groups in alternatives:", "2024-11".match(dupGroups).groups.year, "|", "11/2025".match(dupGroups).groups.year);
console.log("inline modifiers (?i:...): /a(?i:b)c/ on aBc:", /a(?i:b)c/.test("aBc"), "| on ABC:", /a(?i:b)c/.test("ABC"), "| (?-i:...) inside /i:", /a(?-i:b)c/i.test("AbC"), /a(?-i:b)c/i.test("ABC"));
console.log("variable-length lookbehind: cents after a dollar amount:", "$12.50 and $3.07".match(/(?<=\$\d+\.)\d{2}/g), "| negative lookbehind:", "$5 €6 7".match(/(?<![$€])\b\d\b/g));
console.log("RegExp.escape for user input (ES2025):", new RegExp(RegExp.escape("1+1=2?")).test("is 1+1=2? yes"));

// §21 A sticky-flag tokenizer
console.log("=== §21 tokenizer with /y ===");
function tokenize(src) {
  const rules = [["ws", /\s+/y], ["num", /\d+(?:\.\d+)?/y], ["id", /[A-Za-z_]\w*/y], ["op", /[+\-*/()=]/y]];
  const tokens = []; let pos = 0;
  outer: while (pos < src.length) {
    for (const [type, re] of rules) { re.lastIndex = pos; const m = re.exec(src); if (m) { if (type !== "ws") tokens.push(`${type}:${m[0]}`); pos = re.lastIndex; continue outer; } }
    throw new SyntaxError(`unexpected ${JSON.stringify(src[pos])} at ${pos}`);
  }
  return tokens;
}
console.log(tokenize("total = price * 1.2 + (tax - 3)").join(" "), "|", attempt(() => tokenize("a = 3 $ 4")));
const balanced = /^\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)$/;
console.log("regex cannot match arbitrary nesting: a 3-level pattern accepts ((())):", balanced.test("((()))"), "| rejects (((()))):", balanced.test("(((())))"), "(needs a parser or a counter)");

// §22 Compile once
console.log("=== §22 compile once ===");
const lines = Array.from({ length: 200_000 }, (_, i) => `id=${i};status=${i % 3 ? "ok" : "err"}`);
const hoisted = /status=err/;
const tHoisted = timeIt(() => lines.filter((l) => hoisted.test(l)).length);
const tInLoop = timeIt(() => lines.filter((l) => new RegExp("status=" + "err").test(l)).length);
const tIncludes = timeIt(() => lines.filter((l) => l.includes("status=err")).length);
console.log(`200k lines: hoisted literal ${tHoisted.ms} ms | new RegExp() per line ${tInLoop.ms} ms | String.includes ${tIncludes.ms} ms (all found ${tHoisted.r})`);

// §23 Killing a runaway regex: run it in a worker and terminate
console.log("=== §23 running untrusted patterns safely ===");
globalThis.__regexWorkerDemo = new Promise((resolve) => {
  const w = new Worker(`const { parentPort } = require("node:worker_threads"); parentPort.postMessage(/^(a+)+$/.test("a".repeat(40) + "!"));`, { eval: true });
  const t0 = performance.now();
  const timer = setTimeout(async () => { await w.terminate(); resolve(`worker terminated after ${Math.round(performance.now() - t0)} ms; the main thread stayed free`); }, 200);
  w.once("message", (v) => { clearTimeout(timer); resolve(`finished: ${v}`); });
});
}

globalThis.__regexWorkerDemo.then((msg) => { console.log("catastrophic regex in a worker with a 200 ms budget:", msg); console.log("=== done ==="); });
