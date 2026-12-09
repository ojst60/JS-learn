"use strict";
// =====================================================================
// 04. STRINGS — runnable examples
// Run:  node 04-strings/index.js
// =====================================================================


// ---------------------------------------------------------------------
// §2 Writing strings
// ---------------------------------------------------------------------
console.log("=== §2 writing strings ===");

console.log('She said "hello"');
console.log("It's fine");
console.log("Line 1\nLine 2");
console.log("Tab\there");
console.log("C:\\Users\\name");
console.log("caf\u00e9", "\u{1F600}");       // café 😀

const name = "Ada";
const age = 36;
console.log(`${name} is ${age} years old`);
console.log(`Next year: ${age + 1}`);
console.log(`Upper: ${name.toUpperCase()}`);
console.log(`Status: ${age > 30 ? "senior" : "junior"}`);

const poem = `Roses are red
Violets are blue`;
console.log(poem);

function tag(strings, ...values) {
  return strings.raw.join("|") + " / " + values.join(",");
}
console.log(tag`a${1}b${2}c`);                // a|b|c / 1,2
console.log(String.raw`C:\new\table`);        // C:\new\table


// ---------------------------------------------------------------------
// §3 Length and access
// ---------------------------------------------------------------------
console.log("=== §3 length and access ===");

const s = "hello";
console.log(s.length);              // 5
console.log(s[0], s[4], s[5]);      // h o undefined
console.log(s[-1], s.at(-1));       // undefined o
console.log(s.charAt(0), s.charAt(99) === "");  // h true


// ---------------------------------------------------------------------
// §4 Searching
// ---------------------------------------------------------------------
console.log("=== §4 searching ===");

const fox = "the quick brown fox jumps over the lazy dog";
console.log(fox.indexOf("the"), fox.indexOf("the", 1), fox.indexOf("cat"));  // 0 31 -1
console.log(fox.lastIndexOf("the"));                                            // 31
console.log(fox.includes("fox"), fox.includes("Fox"));                          // true false
console.log(fox.startsWith("the"), fox.startsWith("quick", 4));                 // true true
console.log(fox.endsWith("dog"), fox.endsWith("fox", 19));                      // true true
console.log(fox.search(/o\w/));                                                 // 12
console.log(fox.match(/o\w/g));                                                 // [ 'ow', 'ox', 'ov', 'og' ]

// indexOf trap: 0 is falsy
console.log(fox.indexOf("the") ? "found?" : "NOT found (bug!)");   // NOT found (bug!)
console.log(fox.includes("the") ? "found" : "not found");           // found


// ---------------------------------------------------------------------
// §5 Extracting
// ---------------------------------------------------------------------
console.log("=== §5 extracting ===");

const js = "JavaScript";
console.log(js.slice(0, 4), js.slice(4), js.slice(-6), js.slice(-6, -2));  // Java Script Script Scri
console.log(js.slice(4, 2) === "");                                         // true
console.log(js.substring(0, 4), js.substring(4, 0), js.substring(-3));      // Java Java JavaScript
console.log(js.substr(4, 3));                                               // Scr (legacy)


// ---------------------------------------------------------------------
// §6 Transforming
// ---------------------------------------------------------------------
console.log("=== §6 transforming ===");

console.log("Hello".toUpperCase(), "Hello".toLowerCase());       // HELLO hello
console.log(`[${"  hi  ".trim()}] [${"  hi  ".trimStart()}] [${"  hi  ".trimEnd()}]`); // [hi] [hi  ] [  hi]
console.log("5".padStart(3, "0"), "5".padEnd(3, "0"));           // 005 500
console.log(`[${"abc".padStart(6)}]`, "7".padStart(5, "ab"));    // [   abc] abab7
console.log("ab".repeat(3), "-".repeat(20));                     // ababab --------------------

const cats = "cat bat cat";
console.log(cats.replace("cat", "dog"));        // dog bat cat    (first only!)
console.log(cats.replaceAll("cat", "dog"));     // dog bat dog
console.log(cats.replace(/cat/g, "dog"));       // dog bat dog
console.log(cats.replace(/CAT/gi, "dog"));      // dog bat dog
console.log("a1b2c3".replace(/\d/g, d => d * 2));              // a2b4c6
console.log("John Smith".replace(/(\w+) (\w+)/, "$2, $1"));    // Smith, John

console.log("Total: " + 5 + 5);       // Total: 55
console.log("Total: " + (5 + 5));     // Total: 10
console.log(["a", "b", "c"].join(""));  // abc


// ---------------------------------------------------------------------
// §7 Splitting and joining
// ---------------------------------------------------------------------
console.log("=== §7 split / join ===");

console.log("a,b,c".split(","));               // [ 'a', 'b', 'c' ]
console.log("a,b,c".split(",", 2));            // [ 'a', 'b' ]
console.log("hello".split(""));                // [ 'h', 'e', 'l', 'l', 'o' ]
console.log("hello".split());                  // [ 'hello' ]
console.log("a  b   c".split(" "));            // [ 'a', '', 'b', '', '', 'c' ]
console.log("a  b   c".split(/\s+/));          // [ 'a', 'b', 'c' ]
console.log(["a", "b", "c"].join("-"), ["a", "b"].join());  // a-b-c a,b

console.log("hello world".split(" ").map(w => w[0].toUpperCase() + w.slice(1)).join(" "));  // Hello World


// ---------------------------------------------------------------------
// §8 Comparing
// ---------------------------------------------------------------------
console.log("=== §8 comparing ===");

console.log("abc" === "abc", "abc" === "ABC");       // true false
console.log("a" < "b", "a" < "B", "10" < "9");       // true false true
console.log("apple" < "apples", "Z" < "a");          // true true
console.log("a".localeCompare("b"), "b".localeCompare("a"), "a".localeCompare("a"));  // -1 1 0
console.log("a".localeCompare("B"));                 // -1
console.log("a".localeCompare("Á", undefined, { sensitivity: "base" }));  // 0

const names = ["banana", "Apple", "cherry", "apple"];
console.log([...names].sort());                                  // [ 'Apple', 'apple', 'banana', 'cherry' ]
console.log([...names].sort((a, b) => a.localeCompare(b)));      // [ 'apple', 'Apple', 'banana', 'cherry' ]
console.log(["file10", "file2"].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })));  // [ 'file2', 'file10' ]

console.log("A".charCodeAt(0), "a".charCodeAt(0));   // 65 97
console.log(String.fromCharCode(65));                // A
console.log(String.fromCharCode("a".charCodeAt(0) + 1));  // b


// ---------------------------------------------------------------------
// §9 Unicode
// ---------------------------------------------------------------------
console.log("=== §9 unicode ===");

console.log("a".length, "é".length, "😀".length, "👍🏽".length, "👨‍👩‍👧".length);  // 1 1 2 4 8
console.log("😀".charCodeAt(0), "😀".codePointAt(0));   // 55357 128512
console.log(String.fromCodePoint(128512));              // 😀
console.log("😀".split(""));                            // [ '\ud83d', '\ude00' ]
console.log([..."😀"], [..."😀"].length);               // [ '😀' ] 1
console.log(Array.from("a😀b"));                        // [ 'a', '😀', 'b' ]
for (const ch of "a😀b") process.stdout.write(ch + " ");
console.log();

console.log([..."a😀b"].slice(1, 2).join(""));          // 😀
console.log("héllo😀".split("").reverse().join(""));    // broken emoji
console.log([..."héllo😀"].reverse().join(""));         // 😀olléh

console.log("\u00e9" === "e\u0301");                               // false
console.log("\u00e9".normalize() === "e\u0301".normalize());       // true

const seg = new Intl.Segmenter("en", { granularity: "grapheme" });
console.log([...seg.segment("👨‍👩‍👧é")].length);       // 2


// ---------------------------------------------------------------------
// §10 Converting to strings
// ---------------------------------------------------------------------
console.log("=== §10 to string ===");

console.log(String(42), String(null), String(undefined), String(true));  // 42 null undefined true
console.log(String([1, 2, 3]), String({}));            // 1,2,3 [object Object]
console.log((42).toString(2));                         // 101010
try {
  null.toString();
} catch (err) {
  console.log("null.toString():", err.message);
}
console.log(JSON.stringify({ a: 1 }));                 // {"a":1}


// ---------------------------------------------------------------------
// §12 Common tasks
// ---------------------------------------------------------------------
console.log("=== §12 patterns ===");

const capitalize = str => str.charAt(0).toUpperCase() + str.slice(1);
const titleCase = str => str.split(" ").map(capitalize).join(" ");
const reverse = str => [...str].reverse().join("");
const isPalindrome = str => {
  const clean = str.toLowerCase().replace(/[^a-z0-9]/g, "");
  return clean === [...clean].reverse().join("");
};
const charFreq = str => {
  const freq = {};
  for (const ch of str) freq[ch] = (freq[ch] || 0) + 1;
  return freq;
};
const slugify = str => str.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const truncate = (str, max) => (str.length <= max ? str : str.slice(0, max - 1) + "…");
const toSnake = str => str.replace(/[A-Z]/g, c => "_" + c.toLowerCase());
const toCamel = str => str.replace(/_(\w)/g, (_, c) => c.toUpperCase());
const wordCount = str => str.trim().split(/\s+/).filter(Boolean).length;
const dedupe = str => [...new Set(str)].join("");

console.log(capitalize("hello"));                       // Hello
console.log(titleCase("the quick brown fox"));          // The Quick Brown Fox
console.log(reverse("hello😀"));                        // 😀olleh
console.log(isPalindrome("A man, a plan, a canal: Panama"));  // true
console.log(charFreq("hello"));                         // { h: 1, e: 1, l: 2, o: 1 }
console.log(slugify("  Hello, World! "));               // hello-world
console.log(truncate("The quick brown fox", 10));       // The quick…
console.log(toSnake("userFirstName"), toCamel("user_first_name"));  // user_first_name userFirstName
console.log(wordCount("  the   quick brown  "));        // 3
console.log(dedupe("mississippi"));                     // misp


// =====================================================================
// DEEP DIVE (expert level). README §17–§26. Block-scoped: names here cannot collide with the code above.
// Special characters are built with String.fromCodePoint so the source stays plain ASCII where it matters.
// =====================================================================
{
const attempt = (fn) => { try { return fn(); } catch (e) { return `${e.constructor.name}: ${e.message}`; } };
const cp = (...codes) => String.fromCodePoint(...codes);
const hex = (s) => [...s].map((c) => "U+" + c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")).join(" ");
const enc = new TextEncoder();
const graphemes = (s) => [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(s)].length;

// ---------------------------------------------------------------------
// §17 Four ways to measure a string
// ---------------------------------------------------------------------
console.log("=== §17 measuring strings ===");
const samples = {
  "a": "a",
  "é (precomposed)": cp(0xe9),
  "é (e + combining acute)": "e" + cp(0x301),
  "€": cp(0x20ac),
  "😀": cp(0x1f600),
  "👍🏽 (thumb + skin tone)": cp(0x1f44d, 0x1f3fd),
  "👨‍👩‍👧 (ZWJ family)": cp(0x1f468, 0x200d, 0x1f469, 0x200d, 0x1f467),
  "🇬🇧 (regional indicators)": cp(0x1f1ec, 0x1f1e7),
  "नमस्ते (Devanagari)": "नमस्ते",
};
console.table(Object.fromEntries(Object.entries(samples).map(([k, s]) => [k, { ".length (UTF-16 units)": s.length, "[...s] (code points)": [...s].length, graphemes: graphemes(s), "UTF-8 bytes": enc.encode(s).length, "code points": hex(s) }])));

// ---------------------------------------------------------------------
// §18 Surrogates, well-formedness, and encodings
// ---------------------------------------------------------------------
console.log("=== §18 surrogates and encodings ===");
const lone = "ab" + String.fromCharCode(0xd83d) + "c";              // a high surrogate with no partner
console.log("lone surrogate: isWellFormed:", lone.isWellFormed(), "| toWellFormed:", hex(lone.toWellFormed()));
console.log("encodeURIComponent(lone):", attempt(() => encodeURIComponent(lone)), "| TextEncoder replaces it with U+FFFD:", [...enc.encode(lone)].map((b) => b.toString(16)).join(" "));
console.log("slice(0, 1) of '😀' gives a lone half:", hex("😀".slice(0, 1)), "| well formed:", "😀".slice(0, 1).isWellFormed());
console.log("JSON.stringify escapes lone surrogates (well-formed JSON.stringify):", JSON.stringify(String.fromCharCode(0xd83d)));
const bad = new Uint8Array([0x61, 0xff, 0x62]);                     // 0xff is never valid UTF-8
console.log("TextDecoder lenient:", JSON.stringify(new TextDecoder().decode(bad)), hex(new TextDecoder().decode(bad)), "| fatal:", attempt(() => new TextDecoder("utf-8", { fatal: true }).decode(bad)));
const withBom = new Uint8Array([0xef, 0xbb, 0xbf, 0x68, 0x69]);      // UTF-8 BOM + "hi"
console.log("BOM: default decode strips it →", JSON.stringify(new TextDecoder().decode(withBom)), "length", new TextDecoder().decode(withBom).length, "| ignoreBOM: true keeps it →", new TextDecoder("utf-8", { ignoreBOM: true }).decode(withBom).length);
console.log("Buffer.byteLength('😀') =", Buffer.byteLength("😀"), "| 'utf16le' =", Buffer.byteLength("😀", "utf16le"), "| 'latin1' of 'é' =", Buffer.byteLength(cp(0xe9), "latin1"));
console.log("btoa('hi') =", btoa("hi"), "| btoa('€'):", attempt(() => btoa(cp(0x20ac))).split(":")[0]);
const utf8Base64 = Buffer.from("€ 😀").toString("base64");
console.log("UTF-8 base64 of '€ 😀':", utf8Base64, "→ back:", Buffer.from(utf8Base64, "base64").toString(), "| base64url of bytes fb ff:", Buffer.from([0xfb, 0xff]).toString("base64url"), "vs base64:", Buffer.from([0xfb, 0xff]).toString("base64"));
console.log("Uint8Array.prototype.toBase64 available:", typeof Uint8Array.prototype.toBase64 === "function");

// ---------------------------------------------------------------------
// §19 Normalization
// ---------------------------------------------------------------------
console.log("=== §19 normalization ===");
const norm = {
  "é precomposed": cp(0xe9),
  "e + U+0301": "e" + cp(0x301),
  "Å angstrom sign U+212B": cp(0x212b),
  "ﬁ ligature U+FB01": cp(0xfb01),
  "① circled one": cp(0x2460),
  "ＡＢＣ fullwidth": cp(0xff21, 0xff22, 0xff23),
  "x² superscript": "x" + cp(0xb2),
  "Hangul 한": cp(0xd55c),
};
console.table(Object.fromEntries(Object.entries(norm).map(([k, s]) => [k, Object.fromEntries(["NFC", "NFD", "NFKC", "NFKD"].map((f) => [f, `${s.normalize(f)} (${hex(s.normalize(f))})`]))])));
console.log("'é' === 'e'+U+0301:", cp(0xe9) === "e" + cp(0x301), "| after NFC both sides:", cp(0xe9).normalize() === ("e" + cp(0x301)).normalize());
const accents = "Crème Brûlée à la Ça".normalize("NFD").replace(/\p{M}/gu, "");
console.log("strip accents with NFD + \\p{M}:", accents);

// ---------------------------------------------------------------------
// §20 Case mapping and case-insensitive comparison
// ---------------------------------------------------------------------
console.log("=== §20 case mapping ===");
console.log("'ß'.toUpperCase() =", "ß".toUpperCase(), "(length", "ß".toUpperCase().length + ") | 'ﬁ'.toUpperCase() =", cp(0xfb01).toUpperCase());
console.log("'İ'.toLowerCase() =", hex(cp(0x130).toLowerCase()), "(length", cp(0x130).toLowerCase().length + ")");
console.log("Turkish: 'I'.toLocaleLowerCase('tr') =", "I".toLocaleLowerCase("tr"), hex("I".toLocaleLowerCase("tr")), "| 'i'.toLocaleUpperCase('tr') =", "i".toLocaleUpperCase("tr"), "| default 'i'.toUpperCase() =", "i".toUpperCase());
console.log("Greek final sigma: 'ΟΔΟΣ'.toLowerCase() =", "ΟΔΟΣ".toLowerCase(), "| 'ΣΑΣ'.toLowerCase() =", "ΣΑΣ".toLowerCase());
const ci = (a, b) => a.localeCompare(b, undefined, { sensitivity: "accent" }) === 0;
console.log("lowercase compare 'STRASSE' vs 'straße':", "STRASSE".toLowerCase() === "straße".toLowerCase(), "| toUpperCase both:", "STRASSE".toUpperCase() === "straße".toUpperCase(), "| localeCompare sensitivity 'accent':", ci("STRASSE", "straße"));
const coll = (s) => new Intl.Collator("en", { sensitivity: s });
console.table(["base", "accent", "case", "variant"].reduce((acc, s) => ({ ...acc, [s]: { "a vs A": coll(s).compare("a", "A") === 0, "a vs á": coll(s).compare("a", "á") === 0, "a vs b": coll(s).compare("a", "b") === 0 } }), {}));

// ---------------------------------------------------------------------
// §21 Segmentation and collation
// ---------------------------------------------------------------------
console.log("=== §21 segmentation and collation ===");
const words = new Intl.Segmenter("en", { granularity: "word" });
console.log("en words:", [...words.segment("Don't stop—it's 3.5 km!")].filter((s) => s.isWordLike).map((s) => s.segment));
console.log("ja words:", [...new Intl.Segmenter("ja", { granularity: "word" }).segment("今日はいい天気です")].filter((s) => s.isWordLike).map((s) => s.segment), "| split(' ') gives", "今日はいい天気です".split(" ").length, "piece");
console.log("en sentences:", [...new Intl.Segmenter("en", { granularity: "sentence" }).segment("Mr. Smith arrived. He sat down! Did he? Yes.")].map((s) => s.segment.trim()));
const truncateGraphemes = (s, n) => { const g = [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(s)].map((x) => x.segment); return g.length <= n ? s : g.slice(0, n - 1).join("") + "…"; };
const family = samples["👨‍👩‍👧 (ZWJ family)"];
console.log("truncate by code units vs graphemes:", JSON.stringify(("Hi " + family + " there").slice(0, 5)), "vs", truncateGraphemes("Hi " + family + " there", 5));
const names = ["Zoë", "zebra", "Ångström", "apple", "Äpfel", "Øre", "Ole", "éclair", "Eagle"];
console.log("default sort (code units):", [...names].sort().join(" "));
for (const loc of ["en", "de", "sv", "da"]) console.log(`  ${loc} collation:`, [...names].sort(new Intl.Collator(loc).compare).join(" "));
const files = ["file10.txt", "file2.txt", "File1.txt", "file1.txt"];
console.log("numeric + caseFirst upper:", [...files].sort(new Intl.Collator("en", { numeric: true, caseFirst: "upper" }).compare));
console.log("ignorePunctuation:", new Intl.Collator("en", { ignorePunctuation: true }).compare("co-op", "coop"));
const many = Array.from({ length: 20000 }, (_, i) => "item" + ((i * 7919) % 20000));
let t = performance.now(); [...many].sort((a, b) => a.localeCompare(b, "en", { numeric: true })); const tLocale = performance.now() - t;
const shared = new Intl.Collator("en", { numeric: true });
t = performance.now(); [...many].sort(shared.compare); const tColl = performance.now() - t;
console.log(`sorting 20,000 strings: localeCompare with options ${tLocale.toFixed(0)} ms, shared Intl.Collator ${tColl.toFixed(0)} ms`);

// ---------------------------------------------------------------------
// §22 Template literals in depth: cooked/raw, call-site caching, tags
// ---------------------------------------------------------------------
console.log("=== §22 template literals ===");
const peek = (strings, ...values) => ({ cooked: strings, raw: strings.raw, values, frozen: Object.isFrozen(strings) && Object.isFrozen(strings.raw) });
console.log("cooked vs raw:", peek`a\tb${1}`);
const seen = new Set();
const remember = (strings) => { seen.add(strings); return strings; };
for (let i = 0; i < 3; i++) remember`same call site ${i}`;
remember`a different call site`;
console.log("template objects are cached per call site: 4 calls, distinct objects:", seen.size);
const invalid = (strings) => ({ cooked: strings[0], raw: strings.raw[0] });
console.log("invalid escape in a TAGGED template is allowed (cooked is undefined):", invalid`C:\users\name`);
console.log("same text untagged:", attempt(() => new Function("return `C:" + "\\" + "users`")()));
console.log("String.raw`C:\\new\\table`:", String.raw`C:\new\table`, "| String.raw with values:", String.raw`x${1 + 1}\n`);

const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
class SafeHtml { constructor(s) { this.value = s; } toString() { return this.value; } }
const html = (strings, ...values) => new SafeHtml(strings.reduce((out, s, i) => out + s + (i < values.length ? (values[i] instanceof SafeHtml ? values[i].value : Array.isArray(values[i]) ? values[i].map((v) => (v instanceof SafeHtml ? v.value : escapeHtml(v))).join("") : escapeHtml(values[i])) : ""), ""));
const userName = `<img src=x onerror="alert('pwned')">`;
const items = ["<b>bold</b>", "Tom & Jerry"];
console.log("html tag escapes values, trusts nested html:", String(html`<p>Hello ${userName}</p><ul>${items.map((it) => html`<li>${it}</li>`)}</ul>`));
const sql = (strings, ...values) => ({ text: strings.reduce((q, s, i) => q + s + (i < values.length ? `$${i + 1}` : ""), ""), values });
const email = "x' OR '1'='1";
console.log("sql tag builds a parameterised query:", sql`SELECT * FROM users WHERE email = ${email} AND active = ${true}`);
const dedent = (strings, ...values) => { const raw = String.raw({ raw: strings }, ...values); const lines = raw.replace(/^\n/, "").split("\n"); const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length)); return lines.map((l) => l.slice(indent)).join("\n").trimEnd(); };
console.log("dedent tag:\n" + dedent`
    SELECT id
      FROM users
    WHERE id = ${42}
`);

// ---------------------------------------------------------------------
// §23 Methods: the sharp edges
// ---------------------------------------------------------------------
console.log("=== §23 sharp edges ===");
console.log("replace patterns: $& =", "cost: X".replace("X", "[$&]"), "| $1 =", "2024-11-16".replace(/(\d+)-(\d+)-(\d+)/, "$3/$2/$1"), "| $` and $' =", "abc".replace("b", "[$`|$']"), "| $$ =", "price".replace("price", "$$5"));
const userPrice = "$& off!";
console.log("user text containing $ as a replacement string:", "Deal: PRICE".replace("PRICE", userPrice), "| with a function:", "Deal: PRICE".replace("PRICE", () => userPrice));
console.log("named groups: $<y>:", "2024-11-16".replace(/(?<y>\d{4})-(?<m>\d\d)-(?<d>\d\d)/, "$<d>.$<m>.$<y>"));
console.log("replaceAll with a non-global regex:", attempt(() => "aaa".replaceAll(/a/, "b")), "| with /g:", "aaa".replaceAll(/a/g, "b"));
console.log("includes with a regex:", attempt(() => "abc".includes(/b/)), "| startsWith(x, position):", "hello".startsWith("ll", 2), "| endsWith(x, length):", "hello".endsWith("he", 2));
console.log("split with a capturing group keeps separators:", "a1b2c".split(/(\d)/), "| with limit:", "a,b,c,d".split(",", 2), "| ''.split(','):", "".split(","), "| ''.split(''):", "".split(""));
const nbsp = cp(0xa0), bom = cp(0xfeff), zwsp = cp(0x200b), ls = cp(0x2028);
console.log("trim removes NBSP, BOM, U+2028:", JSON.stringify((nbsp + "x" + bom + ls).trim()) === '"x"', "| but NOT zero-width space U+200B:", (zwsp + "x" + zwsp).trim().length, "chars left");
console.log("indexOf('') =", "abc".indexOf(""), "| lastIndexOf('') =", "abc".lastIndexOf(""), "| 'abc'.at(-1) =", "abc".at(-1), "| substring swaps args:", "hello".substring(4, 1), "| slice does not:", JSON.stringify("hello".slice(4, 1)));
console.log("padStart truncates the filler:", "5".padStart(4, "ab"), "| padEnd with longer string:", "abc".padEnd(2, "x"), "| repeat(0):", JSON.stringify("x".repeat(0)), "| repeat(-1):", attempt(() => "x".repeat(-1)));
console.log("RegExp.escape('a.b*c(1)') =", RegExp.escape("a.b*c(1)"), "| new RegExp(RegExp.escape(userText)) is safe for user input");
console.log("encodeURIComponent vs encodeURI on 'a b&c=d/é?':", encodeURIComponent("a b&c=d/é?"), "|", encodeURI("a b&c=d/é?"));
console.log("URLSearchParams uses + for spaces:", new URLSearchParams({ q: "a b&c" }).toString(), "| decodeURIComponent('a+b') =", decodeURIComponent("a+b"));

// ---------------------------------------------------------------------
// §24 Limits and performance
// ---------------------------------------------------------------------
console.log("=== §24 limits and performance ===");
console.log("maximum string length error:", attempt(() => "xy".repeat(2 ** 29)));
let lo = 0, hi = 2 ** 30;
while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); try { "x".repeat(mid); lo = mid; } catch { hi = mid - 1; } }
console.log("largest one-byte string V8 allowed here:", lo, "characters =", "2**29 -", 2 ** 29 - lo);
const N = 200000;
t = performance.now(); let acc = ""; for (let i = 0; i < N; i++) acc += "x" + i; const tPlus = performance.now() - t;
t = performance.now(); const parts = []; for (let i = 0; i < N; i++) parts.push("x" + i); const joined = parts.join(""); const tJoin = performance.now() - t;
console.log(`building a ${acc.length}-char string from ${N} pieces: += ${tPlus.toFixed(1)} ms, array.join ${tJoin.toFixed(1)} ms (same result: ${acc === joined})`);
}

console.log("=== done ===");
