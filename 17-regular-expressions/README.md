# 17. Regular Expressions

**What you will learn:** the complete regular expression syntax JavaScript supports, every flag, how matching works (including greedy vs lazy and backtracking), groups and lookaround, all the string and RegExp methods and their quirks, a library of practical patterns, and how to avoid catastrophic performance.

**Prerequisites:** topics 01–16 (especially 04, strings).

**How this topic is organised:** §1–§16 are the foundations, with their own cheat sheet and exercises. §17–§24 are the expert layer: exponential and quadratic backtracking measured (with the real outages they caused), V8's linear-time engine, isolating untrusted patterns in a worker, stateful regexes and `lastIndex`, Unicode case-folding surprises, the `v` flag's set operations and emoji properties, ES2025 syntax, sticky-flag tokenizers, and performance practice.

---

## 1. What a regular expression is

A **regular expression** (regex) is a pattern that describes a set of strings. You use it to **test** whether text matches, **find** where it matches, **extract** parts, **replace** parts, or **split** on it.

```js
const re = /\d{3}-\d{4}/;      // "three digits, hyphen, four digits"
re.test("555-1234");           // true
"call 555-1234 now".match(re); // ["555-1234", index: 5, ...]
```

Regex is a small language of its own, dense and unforgiving. Three principles:

1. **Build incrementally.** Start with the simplest version, test, add one piece at a time.
2. **Test negatives too.** A pattern that matches what you want is half the job; it must also reject what you don't.
3. **Know when not to use it.** Regex can't parse nested structures (HTML, JSON, balanced parentheses). For those, use a real parser. For a simple `includes` or `startsWith`, use the string method.

---

## 2. Creating a regex

```js
// Literal: pattern between slashes, flags after. Compiled once when the code is parsed.
const re1 = /hello/i;

// Constructor: pattern as a string. Use when the pattern is dynamic.
const re2 = new RegExp("hello", "i");
const word = "a.b";
const re3 = new RegExp(word);              // /a.b/ — the dot is a METACHARACTER here, matches any char
const re4 = new RegExp(escapeRegex(word)); // /a\.b/ — literal dot

// Escaping helper (built-in RegExp.escape() exists in ES2025 / Node 24+)
function escapeRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
RegExp.escape("a.b");                      // "a\\.b"
```

In the constructor, backslashes must be doubled because they're inside a JS string: `new RegExp("\\d+")` is `/\d+/`. `String.raw` helps: `new RegExp(String.raw`\d+`)`.

Properties:

```js
re1.source;      // "hello"
re1.flags;       // "i"
re1.global;      // false   (also .ignoreCase .multiline .dotAll .unicode .sticky .hasIndices)
re1.lastIndex;   // 0       (position for the next match with g/y; see §10)
```

---

## 3. Flags

| Flag | Name | Effect |
|------|------|--------|
| `g` | global | find **all** matches, not just the first; changes behaviour of `match`, `replace`, `exec`, `test` |
| `i` | ignore case | `/a/i` matches `A` |
| `m` | multiline | `^` and `$` match at line starts/ends, not just string start/end |
| `s` | dotAll | `.` also matches newlines |
| `u` | unicode | correct handling of code points beyond BMP (emoji), enables `\p{…}` and `\u{…}` |
| `y` | sticky | match only at exactly `lastIndex`, no searching ahead |
| `d` | indices | match results include start/end indices of each group (`match.indices`) |
| `v` | unicodeSets | ES2024: superset of `u` with set operations in classes (`[\p{L}--[a-z]]`) and string properties |

Use `u` (or `v`) by default for any pattern that might meet non-ASCII text. Use `g` whenever you want all matches. The others as needed.

---

## 4. Characters and escapes

Most characters match themselves. These **metacharacters** have special meaning and must be escaped with `\` to match literally:

```
.  *  +  ?  ^  $  (  )  [  ]  {  }  |  \  /
```

(`/` only needs escaping inside a literal, because it would end the regex.)

```js
/a.c/.test("abc");     // true — . matches any character except newline
/a\.c/.test("abc");    // false — \. is a literal dot
/a\.c/.test("a.c");    // true
/\$\d+/.test("$42");   // true
/C\+\+/.test("C++");   // true
```

Escape sequences for special characters: `\n` newline, `\t` tab, `\r`, `\v`, `\f`, `\0` null, `\xHH` hex, `\uHHHH`, `\u{HHHHH}` (with `u`), `\cX` control.

---

## 5. Character classes

Match **one** character from a set.

```js
/[abc]/        // a, b, or c
/[a-z]/        // any lowercase letter (range)
/[a-zA-Z0-9]/  // alphanumeric
/[^abc]/       // NOT a, b, or c (^ at the start negates)
/[.]/          // a literal dot — most metacharacters lose their meaning inside [ ]
/[\]\-\\]/     // ] - \ need escaping inside a class (or put - first/last: [-a])
```

Predefined classes:

| Class | Matches | Equivalent |
|-------|---------|------------|
| `\d` | digit | `[0-9]` |
| `\D` | non-digit | `[^0-9]` |
| `\w` | word character | `[A-Za-z0-9_]` (ASCII only, even with `u`) |
| `\W` | non-word | `[^A-Za-z0-9_]` |
| `\s` | whitespace | space, tab, newline, and Unicode spaces |
| `\S` | non-whitespace | |
| `.` | any char except `\n` `\r` `\u2028` `\u2029` | with `s` flag: truly any |

Unicode property escapes (need `u` or `v`):

```js
/\p{L}/u          // any letter in any script
/\p{Lu}/u         // uppercase letter
/\p{N}/u          // any number
/\p{Script=Greek}/u
/\p{Emoji}/u
/[\p{L}\p{N}]+/u  // letters and numbers, any language
/\P{L}/u          // NOT a letter
```

`\w` is ASCII-only, so for real-world "word characters" use `[\p{L}\p{N}_]` with `u`.

---

## 6. Anchors and boundaries

Match **positions**, not characters. They consume nothing.

| Anchor | Matches |
|--------|---------|
| `^` | start of string (or start of line with `m`) |
| `$` | end of string (or end of line with `m`) |
| `\b` | word boundary: between a `\w` and a `\W` (or string edge) |
| `\B` | not a word boundary |

```js
/^abc$/.test("abc");         // true — the WHOLE string is abc
/^abc$/.test("xabc");        // false
/abc/.test("xabcx");         // true — no anchors: found anywhere
/\bcat\b/.test("concat");    // false — cat isn't a whole word
/\bcat\b/.test("a cat!");    // true
/^\d+$/m.test("abc\n123");   // true — with m, ^ and $ work per line
```

**Validation always needs `^...$`.** Without them, `/\d+/` "validates" `"abc123xyz"`.

With `u`/`v`, `\b` is still ASCII-based. For Unicode-aware word boundaries, use lookaround with `\p{L}`.

---

## 7. Quantifiers

Apply to the preceding item (a character, class, group).

| Quantifier | Meaning |
|------------|---------|
| `*` | 0 or more |
| `+` | 1 or more |
| `?` | 0 or 1 (optional) |
| `{n}` | exactly n |
| `{n,}` | n or more |
| `{n,m}` | between n and m |

```js
/colou?r/           // color or colour
/\d{3}/             // exactly 3 digits
/\d{2,4}/           // 2 to 4 digits
/a+/                // one or more a
/.*/                // anything (including nothing)
```

### Greedy vs lazy

Quantifiers are **greedy** by default: they match as much as possible, then **backtrack** if the rest of the pattern can't match. Add `?` to make them **lazy**: match as little as possible, expanding only if needed.

```js
"<b>bold</b> and <i>italic</i>".match(/<.+>/)[0];    // "<b>bold</b> and <i>italic</i>"  — greedy ate everything
"<b>bold</b> and <i>italic</i>".match(/<.+?>/)[0];   // "<b>"                             — lazy stopped at first >
"<b>bold</b>".match(/<[^>]+>/)[0];                   // "<b>"  — negated class: usually better than lazy
```

Lazy quantifiers: `*?`, `+?`, `??`, `{n,m}?`.

Prefer a **negated character class** (`[^>]+`) over a lazy quantifier when you can: it's clearer and faster (no backtracking).

---

## 8. Groups and alternation

### Alternation `|`

Either/or. Lowest precedence: `/cat|dog/` is "cat" or "dog"; `/gr(a|e)y/` groups it.

```js
/^(yes|no|maybe)$/
/\.(jpg|png|gif)$/i
```

Alternatives are tried **left to right**; the first that matches wins (not the longest). `/a|ab/` on `"ab"` matches `"a"`.

### Capturing groups `( )`

Group a sub-pattern **and** remember what it matched, numbered by the opening parenthesis, left to right.

```js
const m = "2024-11-12".match(/(\d{4})-(\d{2})-(\d{2})/);
m[0];   // "2024-11-12"  (whole match)
m[1];   // "2024"
m[2];   // "11"
m[3];   // "12"
```

### Named groups `(?<name> )`

```js
const m = "2024-11-12".match(/(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})/);
m.groups.year;    // "2024"
const { year, month, day } = m.groups;
```

Always prefer named groups when extracting more than one thing. Numbers shift when you edit the pattern; names don't.

### Non-capturing groups `(?: )`

Group without capturing. Use whenever you just need grouping for a quantifier or alternation.

```js
/(?:ab)+/          // one or more "ab", nothing captured
/(?:Mr|Ms|Dr)\.? (\w+)/   // only the name is captured as group 1
```

### Backreferences `\1`, `\k<name>`

Match the same text a group matched earlier.

```js
/(\w)\1/.test("hello");             // true — "ll": a char followed by the same char
/\b(\w+) \1\b/.test("the the");     // true — repeated word
/(?<q>['"]).*?\k<q>/.test(`"hi"`);  // true — matching quotes
```

---

## 9. Lookaround

Assertions that check what's **around** the current position without consuming it.

| Syntax | Name | Asserts |
|--------|------|---------|
| `(?=X)` | positive lookahead | X follows |
| `(?!X)` | negative lookahead | X does not follow |
| `(?<=X)` | positive lookbehind | X precedes |
| `(?<!X)` | negative lookbehind | X does not precede |

```js
/\d+(?= dollars)/.exec("100 dollars")[0];      // "100" — matched only the number
/\d+(?! dollars)/.exec("100 euros")[0];        // "100"
/(?<=\$)\d+/.exec("cost: $42")[0];             // "42"
/(?<!\$)\b\d+/.exec("$42 and 17")[0];          // "17"

// Password: at least 8 chars, one digit, one upper, one lower
/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}$/

// Thousands separators: insert comma before every group of 3 digits from the end
"1234567".replace(/\B(?=(\d{3})+(?!\d))/g, ",");   // "1,234,567"
```

Lookaround is how you express "followed by" or "preceded by" without including that part in the match. Multiple lookaheads at the start let you AND several conditions.

---

## 10. Methods

### `regex.test(str)` → boolean

```js
/\d/.test("a1");    // true
```

**Gotcha with `g` or `y`:** `test` updates `regex.lastIndex` and starts the next search from there. Reusing one `/x/g` regex object across calls gives alternating results. Don't use `g` with `test`, or reset `lastIndex = 0`.

```js
const re = /a/g;
re.test("aa");   // true, lastIndex = 1
re.test("aa");   // true, lastIndex = 2
re.test("aa");   // false, lastIndex reset to 0
re.test("aa");   // true again
```

### `regex.exec(str)` → match array or null

Returns one match with details. With `g`, each call returns the next match (using `lastIndex`); loop until `null`.

```js
const re = /(\w)(\d)/g;
let m;
while ((m = re.exec("a1 b2 c3")) !== null) {
  console.log(m[0], m[1], m[2], m.index, re.lastIndex);
}
// a1 a 1 0 2
// b2 b 2 3 5
// c3 c 3 6 8
```

Match array anatomy: `[fullMatch, group1, group2, ...]` plus properties `index` (where it starts), `input` (the string), `groups` (named groups or `undefined`), and `indices` (with `d` flag: `[[start, end], ...]`).

### `str.match(regex)`

- Without `g`: same as `exec`, one match with groups.
- With `g`: an array of all full matches (**no groups, no index**), or `null`.

```js
"a1 b2".match(/\w\d/);      // ["a1", index: 0, input: "a1 b2", groups: undefined]
"a1 b2".match(/\w\d/g);     // ["a1", "b2"]
"xyz".match(/\d/g);         // null   (not [] — check before using!)
```

### `str.matchAll(regex)` → iterator of match arrays

Requires `g`. Every match with full details. The modern replacement for the `exec` loop.

```js
for (const m of "a1 b2".matchAll(/(?<letter>\w)(?<digit>\d)/g)) {
  console.log(m[0], m.groups.letter, m.index);
}
[..."a1 b2".matchAll(/\d/g)].map(m => m[0]);   // ["1", "2"]
```

### `str.search(regex)` → index or −1

Like `indexOf` with a regex. Ignores `g`.

### `str.replace(regex | string, replacement)` and `replaceAll`

- `replace` with a string pattern or a non-`g` regex replaces the **first** match. With a `g` regex, all matches.
- `replaceAll` replaces all; with a regex it **requires** `g` (TypeError otherwise).

Replacement string special patterns:

| Pattern | Inserts |
|---------|---------|
| `$1`, `$2` … | group n |
| `$<name>` | named group |
| `$&` | the whole match |
| `` $` `` | text before the match |
| `$'` | text after the match |
| `$$` | a literal `$` |

```js
"John Smith".replace(/(\w+) (\w+)/, "$2, $1");                   // "Smith, John"
"2024-11-12".replace(/(?<y>\d+)-(?<m>\d+)-(?<d>\d+)/, "$<d>/$<m>/$<y>");   // "12/11/2024"
"price: 5".replace(/\d+/, "[$&]");                               // "price: [5]"
```

Replacement **function**: receives `(match, g1, g2, ..., offset, string, groups)`; returns the replacement.

```js
"a1b22c333".replace(/\d+/g, d => String(d.length));              // "a1b2c3"
"hello world".replace(/\b\w/g, c => c.toUpperCase());            // "Hello World"
"x=1, y=2".replace(/(\w)=(\d)/g, (m, k, v) => `${k}:${v * 10}`); // "x:10, y:20"
"2024-11-12".replace(/(?<y>\d+)-(?<m>\d+)/, (...args) => {
  const groups = args.at(-1);          // last argument is the groups object
  return `${groups.m}/${groups.y}`;
});
```

### `str.split(regex, limit)`

Split on a pattern. Captured groups are **included** in the output.

```js
"a1b2c3".split(/\d/);         // ["a", "b", "c", ""]
"a1b2c3".split(/(\d)/);       // ["a", "1", "b", "2", "c", "3", ""]
"a,  b ,c".split(/\s*,\s*/);  // ["a", "b", "c"]
"one\ntwo\r\nthree".split(/\r?\n/);
```

### Summary

| Need | Use |
|------|-----|
| Does it match? | `re.test(s)` (no `g`) |
| First match with groups | `s.match(re)` or `re.exec(s)` |
| All matches, text only | `s.match(/re/g)` |
| All matches with groups | `s.matchAll(/re/g)` |
| Position | `s.search(re)` |
| Replace | `s.replace(/re/g, str \| fn)`, `s.replaceAll` |
| Split | `s.split(re)` |

---

## 11. Pattern library

Tested, pragmatic patterns. Adjust strictness to your needs.

```js
// Numbers
/^-?\d+$/                              // integer
/^-?\d+(\.\d+)?$/                      // decimal
/^-?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/ // float with exponent
/^\d{1,3}(,\d{3})*(\.\d+)?$/           // 1,234,567.89
/^0x[0-9a-f]+$/i                       // hex

// Text
/^[a-z0-9]+(?:-[a-z0-9]+)*$/           // slug: lowercase-with-dashes
/^\s*$/                                // blank
/\s+/g                                 // runs of whitespace (collapse with replace(/\s+/g, " "))
/^\s+|\s+$/g                           // trim (use .trim() instead)
/\b(\w+)\s+\1\b/gi                     // repeated words
/[A-Z]/g                               // uppercase letters (camelCase → snake: s.replace(/[A-Z]/g, c => "_" + c.toLowerCase()))
/_(\w)/g                               // snake → camel: s.replace(/_(\w)/g, (_, c) => c.toUpperCase())
/#\w+/g                                // hashtags
/@(\w+)/g                              // mentions, user in group 1

// Formats
/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/     // YYYY-MM-DD (shape only; not Feb 30 aware)
/^([01]\d|2[0-3]):[0-5]\d$/                         // HH:MM 24h
/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i                    // hex color
/^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/   // IPv4
/^\+?[\d\s()-]{7,}$/                                // phone (very loose; real validation needs a library)
/^[^\s@]+@[^\s@]+\.[^\s@]+$/                        // email (pragmatic; the full RFC regex is absurd)
/^https?:\/\/[^\s/$.?#].[^\s]*$/i                   // URL (loose; prefer `new URL(s)` in try/catch)
/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[^\w\s]).{8,}$/   // password: digit, lower, upper, symbol, 8+

// Extraction
/(\w+)=([^&]*)/g                        // key=value pairs in a query string (prefer URLSearchParams)
/"([^"\\]*(?:\\.[^"\\]*)*)"/g           // double-quoted strings with escapes
/<\/?[^>]+>/g                           // HTML tags (for stripping simple markup ONLY; never parse real HTML with regex)
/\/\*[\s\S]*?\*\//g                     // /* block comments */ ([\s\S] = any char including newline, without s flag)
/^(?<key>[^:]+):\s*(?<value>.*)$/gm     // "Key: value" lines
```

---

## 12. Performance and catastrophic backtracking

Regex engines try alternatives by **backtracking**. Certain patterns make the number of attempts explode exponentially with input length, freezing the program. This is called **catastrophic backtracking**, and when triggered by user input it's a security problem (**ReDoS**).

The dangerous shape: **nested quantifiers** or **overlapping alternatives** that can match the same text many ways, followed by something that fails.

```js
/^(a+)+$/.test("aaaaaaaaaaaaaaaaaaaaaaaaaaaa!");   // hangs: 2^28 ways to split the a's
/^(\w+\s?)*$/.test("word word word word word!");   // the classic example; current V8 happens to optimize this one, but don't count on it
/(.*a){10}/                                          // polynomial but still bad
```

How to avoid:

- Don't nest quantifiers (`(x+)+`, `(x*)*`, `(x+)*`).
- Make alternatives mutually exclusive (`(a|b)` is fine; `(\w|\d)+` overlaps).
- Use negated classes instead of `.*?`: `"[^"]*"` not `".*?"`.
- Anchor patterns so failures are found fast.
- Put the most likely alternative first.
- Limit input length before matching.
- Test with adversarial input: long strings that almost match.

Modern V8 has some protections (and an experimental non-backtracking engine), but don't rely on them.

---

## 13. Readability

JavaScript has no "verbose" flag for comments inside patterns. Options:

```js
// 1. Build from parts
const year = String.raw`(?<year>\d{4})`;
const month = String.raw`(?<month>0[1-9]|1[0-2])`;
const day = String.raw`(?<day>0[1-9]|[12]\d|3[01])`;
const isoDate = new RegExp(`^${year}-${month}-${day}$`);

// 2. Comment above, test below
// Matches "Key: value" where value may be empty
const kv = /^(?<key>[^:]+):\s*(?<value>.*)$/;

// 3. Name the regex by what it matches, not how
const HEX_COLOR = /^#?[0-9a-f]{6}$/i;
```

Tools: regex101.com (choose the "ECMAScript" flavor) explains every piece and shows match steps.

---

## 14. Common mistakes

- Forgetting `^` and `$` when validating.
- Forgetting `g` when you want all matches (`replace` replaces one; `match` returns one).
- Using `g` with `test`/`exec` on a shared regex and getting alternating results (`lastIndex`).
- `match(/x/g)` returns `null` for no matches, not `[]`.
- Greedy `.*` eating too much. Use lazy or negated classes.
- Not escaping user input in `new RegExp`.
- Doubling backslashes wrong in `new RegExp("\d")` (should be `"\\d"`).
- `\w` and `\b` are ASCII-only; non-English text needs `\p{L}` with `u`.
- `.` not matching newlines (use `s` flag or `[\s\S]`).
- `[a-Z]` is a SyntaxError (Z < a). You wanted `[a-zA-Z]`.
- `^` inside `[ ]` means NOT, outside means start-of-string.
- Capturing groups when you only needed grouping (`(?:`), which clutters `split` output and group numbering.
- `replaceAll` with a non-global regex: TypeError.
- Parsing HTML, JSON, or nested brackets with regex.
- Nested quantifiers on user input (ReDoS).

---

## 15. Cheat sheet

```
Create:   /pattern/flags   new RegExp(str, flags)   RegExp.escape(s)
Flags:    g all  i case  m ^$ per line  s . matches \n  u unicode  y sticky  d indices  v unicode sets
Escape:   . * + ? ^ $ ( ) [ ] { } | \ /
Classes:  [abc] [a-z] [^abc]  \d \D \w \W \s \S  .  \p{L} \p{N} \p{Script=X} (u)
Anchors:  ^ $ \b \B
Quant:    * + ? {n} {n,} {n,m}   lazy: *? +? ?? {n,m}?
Groups:   (x) capture  (?:x) no capture  (?<name>x) named  \1 \k<name> backref  a|b alternation
Look:     (?=x) (?!x) (?<=x) (?<!x)

re.test(s)                 boolean (avoid g)
re.exec(s)                 one match + index/groups; loop with g
s.match(re)                one match (no g) | all strings (g) | null
s.matchAll(/re/g)          iterator of full matches
s.search(re)               index or -1
s.replace(re, "$1 $<n> $& $$") | fn(match, ...groups, offset, input, groups)
s.replaceAll(/re/g, ...)
s.split(re)                captures are included

Match:    m[0] whole, m[1..] groups, m.index, m.input, m.groups, m.indices (d)
Danger:   (x+)+  (x*)*  overlapping alternatives → catastrophic backtracking
```

---

## 16. Exercises

### Beginner

1. **Literal vs dynamic.** Create `/colou?r/i` as a literal and with `new RegExp`. Test both against `"Color"`, `"colour"`, `"colr"`. Then build a regex from the user-supplied string `"a.b"` safely (escaped) and unsafely, and show the difference on `"axb"`.
2. **Classes and anchors.** Write patterns and test each with 3 matching and 3 non-matching strings: a 5-digit zip code; a username of 3–16 letters/digits/underscores; a hex color with optional `#`; a line that is only whitespace.
3. **Greedy vs lazy.** On `"<a><b></b></a>"`, show the result of `/<.+>/`, `/<.+?>/`, and `/<[^>]+>/`. Explain each in a comment.
4. **Extract.** From `"Order #1234 shipped on 2024-11-12 to ZIP 90210"`, extract the order number, the date (as named groups year/month/day), and the ZIP using one regex with `match`.
5. **All matches.** Count the vowels in a sentence, list every word starting with a capital letter, and find all numbers (integers or decimals) in `"Items: 3 at $4.50, 12 at $0.99"`.
6. **Replace.** Convert `"john_doe_smith"` to camelCase, `"helloWorldAgain"` to snake_case, and capitalize the first letter of every word in a sentence, all with `replace` and a function.
7. **Split.** Split `"a, b;c  d|e"` on any of `, ; |` or whitespace (with surrounding spaces removed), and split a CSV line `"x,y,,z"` keeping empty fields.

### Intermediate

8. **Validators.** Write `isEmail`, `isUrl`, `isIsoDate`, `isTime24`, `isIPv4`, `isStrongPassword`. For each, write 4 valid and 4 invalid test cases in an array and loop over them printing pass/fail. For `isIsoDate`, also reject `2024-02-30` by checking with `Date` after the regex.
9. **Thousands separators.** Implement `formatNumber(n)` that inserts commas using the lookahead trick, handling negatives and decimals (`-1234567.891` → `"-1,234,567.891"`). Then do it without regex and compare.
10. **matchAll with groups.** Parse `"name=Ada; age=36; city=London"` into an object using `matchAll` with named groups. Then parse a log line like `2024-11-12T10:00:00Z [ERROR] db: connection refused` into `{ timestamp, level, source, message }`.
11. **lastIndex trap.** Reproduce the alternating `test` results with a global regex. Fix it two ways (no `g`; reset `lastIndex`). Then use the `y` sticky flag to tokenize `"12+34*5"` into numbers and operators by advancing `lastIndex` manually.
12. **Template renderer.** Implement `render("Hi {{name}}, you have {{count}} {{count|plural:item}}", data)` supporting a simple `|plural:word` filter that adds `s` when count ≠ 1. Use one `replace` with a function.
13. **Strip and collapse.** Write `clean(html)` that removes tags, decodes `&amp; &lt; &gt; &quot;`, collapses whitespace, and trims. Note in a comment why this is acceptable for *stripping* but not for *parsing* HTML.
14. **Backreferences.** Find repeated words in a paragraph case-insensitively and replace with a single copy. Find strings wrapped in matching quotes (`'…'` or `"…"`) using a named backreference. Detect "aba"-style palindromic 3-letter sequences.
15. **Unicode.** Show `\w+` failing on `"naïve café"` and `[\p{L}]+` with `u` working. Count grapheme-ish characters in `"👍🏽 héllo"` with `/./gu` vs `/./g`. Match any emoji with `\p{Emoji_Presentation}`.

### Advanced

16. **Tokenizer.** Write `tokenize(src)` for a tiny expression language: numbers (`12`, `3.5`), identifiers, operators `+ - * / ( ) =`, and strings in double quotes with `\"` escapes. Use a single sticky regex with named-group alternation, advance `lastIndex`, and throw on unknown characters with the position. Tokenize `x = (3.5 + y) * "a\"b"`.
17. **Markdown-lite.** Implement `md(text)` converting `**bold**`, `*italic*`, `` `code` ``, `[text](url)`, and lines starting with `# ` / `## ` to HTML. Apply the conversions in the right order so `` `**not bold**` `` stays literal inside code.
18. **ReDoS demo.** Time `/^(a+)+$/.test(input)` for inputs of lengths 18, 22, 24, 26 made of `"a"` repeated plus a trailing `"!"`. Observe the growth (it should roughly quadruple per +2). Rewrite the regex to be linear and show the timing is flat. Explain why in a comment. Then try `/^(\w+\s?)*$/` on `"a "` repeated and note that V8 handles that one; explain why you still shouldn't write it.
19. **Regex-based CSV parser.** Parse CSV with quoted fields containing commas and escaped quotes (`"a ""quoted"" field"`) using one regex with `matchAll`. Handle empty fields and lines with `\r\n`. Return an array of rows.
20. **Query string ↔ object.** Implement `parseQuery("?a=1&b=two&c=&a=3")` → `{ a: ["1","3"], b: "two", c: "" }` (repeated keys become arrays) with URL-decoding, and `stringifyQuery(obj)` back. Compare with `URLSearchParams` in a comment.
21. **Diff highlighter.** Given two strings, use `matchAll(/\S+/g)` with `indices` (`d` flag) to list every word in the second string that doesn't appear in the first, with its start/end positions.
22. **Pattern explainer.** Write `explain(regexSource)` that splits a simple regex (no nesting) into tokens and returns an English description: `"^\d{3}-\d{4}$"` → `"start of string, 3 digits, '-', 4 digits, end of string"`. Support classes, common escapes, quantifiers, anchors, and literals.

---

# Expert layer

Every output below comes from the "DEEP DIVE" block at the end of `index.js` (Node 24.21).

## 17. Backtracking, measured

V8's regex engine (Irregexp) compiles each pattern to bytecode or machine code for a **backtracking** matcher: it tries one way to match, and on failure goes back to the last choice point and tries the next. Most patterns have few choice points. Some have exponentially or polynomially many.

### 17.1 Exponential: nested quantifiers

`/^(a+)+$/` against `n` letters `a` followed by `!` (which makes every attempt fail):

| Input | Time |
|-------|------|
| 16 a's + `!` | 0.5 ms |
| 18 | 1.6 ms |
| 20 | 6.8 ms |
| 22 | 26.9 ms |
| 24 | **108.6 ms** |

Every two extra characters multiply the time by about four: the inner and outer `+` can divide the run of `a`s in 2ⁿ⁻¹ ways, and the engine tries them all before concluding there is no match. At 30 characters it is seconds; at 40, longer than anyone will wait.

### 17.2 Quadratic: the trailing-whitespace trap

Polynomial blow-ups are more common and look innocent. `/\s+$/` against `x`, then `n` spaces, then `x`:

| Spaces | `/\s+$/.test(...)` | `trimEnd()` |
|--------|--------------------|-------------|
| 5,000 | 39.5 ms | 0.1 ms |
| 10,000 | 158.5 ms | 0 ms |
| 20,000 | 631.5 ms | 0 ms |
| 40,000 | **2,542.8 ms** | 0.4 ms |

Doubling the input quadruples the time: from each of the `n` starting positions, `\s+` consumes the rest of the spaces, then `$` fails at the final `x`. This exact shape caused a **34-minute Stack Overflow outage in July 2016**: a trimming regex met a post containing about 20,000 consecutive whitespace characters on the home page. A **Cloudflare outage in July 2019** came from a WAF rule containing `.*(?:.*=.*)`, which backtracked catastrophically on every request.

### 17.3 Defences

- **Avoid ambiguous repetition**: no nested quantifiers (`(a+)+`, `(\w+\s?)*`), no overlapping alternatives (`(\d|\w)+`), and no unanchored `\s+$` / `.*x.*` patterns on untrusted input. Prefer string methods (`trimEnd`, `includes`, `split`) when they do the job.
- **Bound the input** before matching (a 40,000-space comment field should be rejected by length, not by a regex).
- **Lint** for dangerous patterns (`eslint-plugin-regexp`'s `no-super-linear-backtracking`, `redos-detector`, `safe-regex2`).
- **Use V8's linear-time engine**: with `node --enable-experimental-regexp-engine`, the `l` flag compiles a pattern to an automaton that cannot backtrack: `/^(a+)+$/l` on 40 `a`s and `!` took **0.03 ms**. It refuses features that need backtracking (`/(a)\1/l` → "Cannot be executed in linear time"). `--enable-experimental-regexp-engine-on-excessive-backtracks` switches to it automatically when a pattern backtracks too much, without any flag in the code (1.1 ms here). Both are experimental V8 flags; treat them as a safety net, not a design.
- **Isolate untrusted patterns**: a running regex cannot be interrupted from JavaScript (no timeouts, no abort). If users can supply patterns (search filters, routing rules), run them in a **worker** and terminate it on a deadline: the catastrophic pattern above was stopped after 202 ms with `worker.terminate()`, and the main thread stayed free throughout.

---

## 18. Regexes with state

- A regex with **`g` or `y` is stateful**: `test` and `exec` start at `lastIndex` and update it. Reusing one global regex across inputs alternates results: four calls of `/cat/g.test("cat")` gave `true false true false`, because each success left `lastIndex` at 3 and the next call started past the end (then failed and reset it to 0). Do not use `g` with `test`, or create the regex per use, or reset `lastIndex = 0`.
- **`y` (sticky)** matches only **at** `lastIndex`, never searching ahead: with `lastIndex = 3`, `/\d+/y` found `42` in `"ab 42"`; with `lastIndex = 2` (a space) it returned `null`. That is exactly what a tokenizer needs (§21).
- **`match` with `g` drops capture groups** (`[ 'a1', 'b2' ]`); `matchAll` keeps them and **requires** `g` (`TypeError: String.prototype.matchAll called with a non-global RegExp argument`).
- A **replacer function** receives `(match, p1, …, pN, offset, string, groups)`: for `/(?<amount>\d+) (?<cur>[A-Z]{3})/` on `"price: 42 USD"` that was `'42 USD', '42', 'USD', 7, 'price: 42 USD', { amount, cur }`. The number of leading arguments depends on the number of groups; read `groups` from the last argument when the pattern has named groups.
- The **`d` flag** adds `indices`: `[6, 13]` for the whole match and `indices.groups.y` `[6, 10]` for a group, for highlighting and source maps. `groups` objects have a **null prototype**.

---

## 19. Unicode, completely

| Test | Result |
|------|--------|
| `/^.$/` on `😀` without `u` | `false` (two code units) |
| with `u` | `true` |
| `/^.$/v` on the 👨‍👩‍👧 family | `false`: `.` is one code point, never a grapheme |
| `/k/i` on KELVIN SIGN (U+212A) | `false` |
| `/k/iu` on KELVIN SIGN | **`true`** (Unicode case folding) |
| `/\w/iu` on LONG S `ſ` (U+017F) | **`true`**, while `/\w/i` is `false` |
| `/^\p{RGI_Emoji}$/v` on the family | `true`: string property, matches the whole sequence |
| `/^\p{Emoji}$/u` on the family | `false` (one code point at a time) |
| `/\p{Emoji}/u` on `"7"` | **`true`**: digits, `#` and `*` have the Emoji property (they can start keycap sequences) |

Lessons:

- Always use `u` or `v` for text that may contain anything beyond ASCII. Without them, `.`, ranges and quantifiers operate on UTF-16 halves.
- **Case-insensitive Unicode matching folds characters you did not expect**: with `iu`, `\w` and `[a-z]` also match `ſ` (long s) and `K` (Kelvin sign), because they case-fold to `s` and `k`. Security-sensitive identifiers (usernames, domains) must be normalised and restricted explicitly (topic 04 §19), not validated with `/^[a-z]+$/iu`.
- To match emoji, use `\p{RGI_Emoji}` with the `v` flag ("recommended for general interchange": the sequences that render as one emoji), not `\p{Emoji}`.

### 19.1 The `v` flag (ES2024)

`v` is `u` plus **set operations and string properties** inside character classes:

- **Difference** `--`: `[\p{L}--\p{Script=Latin}]` on `aβγ` → `β, γ`.
- **Intersection** `&&`: `[\p{Script=Greek}&&\p{Ll}]` on `αΑβΒ` → `α, β`.
- **String literals** `\q{ch}`: a class that matches the two-character string `ch` as one alternative (`[\q{ch}a-z]` on `ch c h` → `ch, c, h`), for digraphs in languages like Czech or Welsh.
- **Stricter syntax**: `(`, `)`, `[`, `{`, `/`, `-`, `|` and some doubled punctuators must be escaped inside classes (`/[(]/v` → `SyntaxError: Invalid character in character class`), which is what makes the set operators unambiguous.
- `u` and `v` are mutually exclusive (`Invalid flags … 'uv'`). Prefer `v` for new code.

---

## 20. Newer syntax

- **Duplicate named groups** (ES2025): the same name may appear in different alternatives, so one `groups.year` works for both `2024-11` and `11/2025`.
- **Inline modifiers** (ES2025): `(?i:...)` turns case-insensitivity on for part of a pattern (`/a(?i:b)c/` matches `aBc` but not `ABC`), and `(?-i:...)` turns it off inside an `i` regex (`/a(?-i:b)c/i` matches `AbC` but not `ABC`). Also `m` and `s` can be toggled.
- **Lookbehind of any length** (ES2018; unlike many engines, JavaScript allows variable-length lookbehind): `(?<=\$\d+\.)\d{2}` extracts cents (`50`, `07`); `(?<![$€])\b\d\b` finds digits not preceded by a currency sign (`7`).
- **`RegExp.escape`** (ES2025) makes user text safe inside a pattern (`1+1=2?` matched literally). See topic 04 §23 for why it escapes a leading letter.

---

## 21. Tokenizing with the sticky flag

A lexer tries several token patterns **at the current position** and advances. `y` makes each pattern anchored at `lastIndex` without slicing the string:

```js
const rules = [["ws", /\s+/y], ["num", /\d+(?:\.\d+)?/y], ["id", /[A-Za-z_]\w*/y], ["op", /[+\-*/()=]/y]];
// tokenize("total = price * 1.2 + (tax - 3)")
// → id:total op:= id:price op:* num:1.2 op:+ op:( id:tax op:- num:3 op:)
// tokenize("a = 3 $ 4") → SyntaxError: unexpected "$" at 6
```

This is the right division of labour: **regexes for tokens, code for structure**. Regular expressions cannot match arbitrarily nested structures: a pattern written for three levels of parentheses accepts `((()))` and rejects `(((())))`, and no single (backreference-free) regex handles every depth. Nested data (JSON, HTML, expressions, code) needs a parser: `JSON.parse`, `DOMParser`, a parser generator, or a hand-written recursive-descent parser over the tokens.

---

## 22. Performance practices

- **Compile once**: a regex literal is compiled once per evaluation site and reused; `new RegExp(...)` inside a loop recompiles (V8 caches some compilations, which narrows the gap). Filtering 200,000 lines took 14 ms with a hoisted literal and 22.6 ms with `new RegExp` per line.
- **Prefer string methods for fixed text**: `includes` did the same job in **4 ms**. Use regexes for patterns, not for constants.
- Anchors (`^`, `\b`), specific classes (`[^"]*` instead of `.*?`) and literal prefixes let the engine reject non-matches quickly.
- For many alternative keywords, a `Set` lookup on tokens beats a giant alternation; for many patterns over large text, use a dedicated library (Aho–Corasick).

---

## 23. Expert cheat sheet

```
backtracking  exponential: nested quantifiers (a+)+ → ×4 per 2 chars (108 ms at 24) · quadratic: \s+$ on long runs (2.5 s at 40k)
              incidents: Stack Overflow 2016 (whitespace trim), Cloudflare 2019 (.*(?:.*=.*))
defences      unambiguous patterns · length limits · lint (eslint-plugin-regexp) · string methods instead
              node --enable-experimental-regexp-engine + l flag (linear, no backreferences) · …-on-excessive-backtracks
              untrusted patterns in a worker + terminate() on a deadline (regexes can't be interrupted)
state         g/y regexes keep lastIndex → test() alternates true/false · y matches only at lastIndex
              match(g) drops groups · matchAll needs g · replacer(match, …groups, offset, string, groups) · d → indices
unicode       always u or v · /k/iu matches KELVIN SIGN, /\w/iu matches ſ · \p{RGI_Emoji} with v for real emoji
              \p{Emoji} matches digits · . is one code point even with v
v flag        [A--B] difference · [A&&B] intersection · \q{ch} strings · stricter escaping · not combinable with u
ES2025        duplicate named groups across alternatives · (?i:…) and (?-i:…) modifiers · RegExp.escape
lookbehind    any length in JS · (?<=…) (?<!…)
design        regexes for tokens, parsers for structure · y-flag tokenizers · compile once · includes for fixed text
```

---

## 24. Expert exercises

17. **ReDoS lab.** For each of these patterns, find an input of at most 50 characters that takes over one second, or explain why none exists: `/^(\d+)*$/`, `/^(a|aa)+$/`, `/^(.*,)*x$/`, `/\s*,\s*$/`, `/^[a-z]+@[a-z]+\.[a-z]+$/`. Rewrite each vulnerable one to be linear and prove it with timings on 10× longer inputs.
18. **Safe user-supplied search.** Build `searchWithUserPattern(text, pattern, { timeoutMs })` that validates the pattern, runs it in a worker, returns matches or a timeout error, and reuses workers from a small pool. Test with the patterns from exercise 17.
19. **Linear engine survey.** Run your project's regexes under `--enable-experimental-regexp-engine` with the `l` flag added, list which ones are rejected and why (backreferences, lookarounds), and decide for each whether that matters.
20. **Unicode-aware validators.** Write validators for a display name (letters of any script, combining marks, spaces, apostrophes, hyphens; 1–50 graphemes), a username (ASCII letters, digits, underscore, no case-folding surprises), and a hashtag (any letters or digits after `#`, emoji allowed via `\p{RGI_Emoji}`). Include tests with Kelvin sign, long s, Cyrillic look-alikes, ZWJ emoji and combining accents.
21. **Tokenizer and parser.** Extend the §21 tokenizer to support strings with escapes and comments, then write a recursive-descent parser for arithmetic with precedence and parentheses that evaluates expressions. Report errors with the exact position.
22. **`lastIndex` audit.** Write a function that scans a JavaScript source file (with a regex, carefully) for module-level `/.../g` or `/.../y` literals that are later used with `.test(` or `.exec(` in different functions, and flag them as potential shared-state bugs. Run it on topic 20's projects.
23. **Highlighter.** Using the `d` flag, write `highlight(text, regex)` that returns HTML with every match and every named group wrapped in `<mark class="group-name">`, escaping the rest (topic 04 §22.3), and handling overlapping groups correctly.

---

## Further reading

- V8 blog, "An additional non-backtracking RegExp engine": https://v8.dev/blog/non-backtracking-regexp
- Stack Overflow outage postmortem (July 2016): https://stackstatus.tumblr.com/post/147710624694/outage-postmortem-july-20-2016
- Cloudflare outage details (July 2019): https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/
- V8 feature notes: RegExp `v` flag https://v8.dev/features/regexp-v-flag · match indices https://v8.dev/features/regexp-match-indices
- `eslint-plugin-regexp`: https://ota-meshi.github.io/eslint-plugin-regexp/
- OWASP ReDoS: https://owasp.org/www-community/attacks/Regular_expression_Denial_of_Service_-_ReDoS

## Further reading (foundations)

- MDN Regular expressions guide: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions
- MDN Regular expression syntax cheat sheet: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions/Cheatsheet
- regex101 (ECMAScript flavor): https://regex101.com/
- Catastrophic backtracking: https://www.regular-expressions.info/catastrophic.html
- Unicode property escapes: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions/Unicode_character_class_escape
