# 04. Strings

**What you will learn:** how strings are stored, every way to write one, template literals, every useful string method grouped by what it does, how to search, slice, transform, split, join, and compare text, and how Unicode affects all of it.

**Prerequisites:** topics 01–03.

**How this topic is organised:** §1–§16 are the foundations, with their own cheat sheet and exercises. §17–§27 are the expert layer: the four different lengths of a string, surrogates and encodings, normalization, locale-aware case and comparison, segmentation and collation, template-literal internals and safe tags, escaping by context, the sharp edges of familiar methods, and limits and performance.

---

## 1. What a string is

A string is a sequence of characters representing text. In JavaScript:

- Strings are **primitives** (topic 02): copied by value, compared by value.
- Strings are **immutable**: no method ever changes a string. Every method returns a *new* string.
- Strings have no separate "character" type. A single character is just a string of length 1.
- Internally, a string is a sequence of **UTF-16 code units** (16-bit numbers). For most text (Latin, Cyrillic, Greek, CJK basic range) one character = one code unit. For emoji and some scripts, one character = two code units. This matters for `.length` and indexing (§9).

---

## 2. Writing strings

### 2.1 Quotes

```js
"double quotes";
'single quotes';
`backticks (template literal)`;
```

Keep the semicolons in code like this: without one, a string followed by a template literal on the next line is read as a *tagged template* (§2.3), so `'single quotes'` would be called as a function and throw `TypeError: "single quotes" is not a function`.

Single and double are identical in behaviour. Pick one and be consistent. The only practical difference: a string containing `"` is easier in single quotes and vice versa.

```js
'She said "hello"'
"It's fine"
```

### 2.2 Escape sequences

Inside quotes, backslash gives special characters:

| Escape | Meaning |
|--------|---------|
| `\n` | newline |
| `\t` | tab |
| `\\` | literal backslash |
| `\'` | single quote |
| `\"` | double quote |
| `` \` `` | backtick |
| `\r` | carriage return |
| `\0` | null character |
| `\uXXXX` | Unicode code unit (4 hex digits), e.g. `\u00e9` is é |
| `\u{XXXXX}` | Unicode code point (any length), e.g. `\u{1F600}` is 😀 |
| `\xXX` | Latin-1 character (2 hex digits) |

```js
"Line 1\nLine 2"
"It\'s"                  // or just 'It\'s' → "It's"
"C:\\Users\\name"       // C:\Users\name
"caf\u00e9"             // café
```

A backslash before any other character is ignored: `"\a"` is `"a"`.

### 2.3 Template literals

Backticks give you three things regular quotes don't.

**Interpolation.** Embed any expression with `${ }`:

```js
const name = "Ada";
const age = 36;
`${name} is ${age} years old`;          // "Ada is 36 years old"
`Next year: ${age + 1}`;                // "Next year: 37"
`Upper: ${name.toUpperCase()}`;         // "Upper: ADA"
`Nested: ${age > 30 ? "senior" : "junior"}`;
```

The expression is evaluated and converted to a string (via `String()`). Objects become `[object Object]`, arrays become comma-joined.

**Multi-line.** Newlines inside backticks are kept:

```js
const poem = `Roses are red
Violets are blue`;
```

Leading whitespace on each line is kept too, which can be annoying for indented code. Use `.trim()` or build from an array with `.join("\n")`.

**Tagged templates (advanced).** A function placed before the backtick receives the string parts and the values separately. Used by libraries (styled-components, GraphQL, SQL builders). You rarely write one.

```js
function tag(strings, ...values) {
  return strings.raw.join("|") + " / " + values.join(",");
}
tag`a${1}b${2}c`;   // "a|b|c / 1,2"

String.raw`C:\new\table`;   // "C:\\new\\table" — backslashes not interpreted
```

**Rule: use template literals for any string that includes a variable.** Use plain quotes for fixed text.

---

## 3. Length and access

```js
const s = "hello";
s.length;        // 5
s[0];            // "h"
s[4];            // "o"
s[5];            // undefined   (out of range)
s[-1];           // undefined   (no negative indexing with [])
s.at(-1);        // "o"         (at() supports negatives, ES2022)
s.charAt(0);     // "h"         (older; returns "" for out of range)
```

`length` is a property, not a method: `s.length`, not `s.length()`.

Index starts at 0. The last index is `length - 1`.

---

## 4. Searching

```js
const s = "the quick brown fox jumps over the lazy dog";

s.indexOf("the");         // 0     (first occurrence)
s.indexOf("the", 1);      // 31    (start searching at index 1)
s.indexOf("cat");         // -1    (not found)
s.lastIndexOf("the");     // 31    (last occurrence)

s.includes("fox");        // true
s.includes("Fox");        // false (case-sensitive)
s.startsWith("the");      // true
s.startsWith("quick", 4); // true  (check from position 4)
s.endsWith("dog");        // true
s.endsWith("fox", 19);    // true  (treat string as if it ended at 19)

s.search(/o\w/);          // 12    (regex search, returns index)
s.match(/o\w/g);          // [ 'ow', 'ox', 'ov', 'og' ]  (regex, topic 17)
```

**Gotcha:** `indexOf` returns `-1` for not found, not `false` or `null`. `if (s.indexOf(x))` is a bug: index 0 is falsy. Use `includes` for yes/no or compare `!== -1`.

**Gotcha:** everything is case-sensitive. To search case-insensitively, lowercase both sides.

---

## 5. Extracting parts

```js
const s = "JavaScript";

s.slice(0, 4);      // "Java"      (start inclusive, end exclusive)
s.slice(4);         // "Script"    (to end)
s.slice(-6);        // "Script"    (negative = from end)
s.slice(-6, -2);    // "Scri"
s.slice(4, 2);      // ""          (start > end gives empty)

s.substring(0, 4);  // "Java"
s.substring(4, 0);  // "Java"      (swaps arguments if start > end)
s.substring(-3);    // "JavaScript" (negatives treated as 0)

s.substr(4, 3);     // "Scr"       (start, LENGTH) — legacy, avoid
```

**Use `slice`.** It's the most predictable and works like array slice.

Mental model for `slice(start, end)`: think of indexes as positions *between* characters.

```
  J  a  v  a  S  c  r  i  p  t
 0  1  2  3  4  5  6  7  8  9  10
```

`slice(0, 4)` takes everything between position 0 and position 4: "Java". The number of characters is `end - start`.

---

## 6. Transforming

All of these return a new string.

### Case

```js
"Hello".toUpperCase();     // "HELLO"
"Hello".toLowerCase();     // "hello"
"istanbul".toLocaleUpperCase("tr-TR");  // "İSTANBUL" (locale-aware, rare)
```

### Whitespace

```js
"  hi  ".trim();          // "hi"
"  hi  ".trimStart();     // "hi  "
"  hi  ".trimEnd();       // "  hi"
```

"Whitespace" includes spaces, tabs, newlines, and Unicode spaces.

### Padding

```js
"5".padStart(3, "0");     // "005"
"5".padEnd(3, "0");       // "500"
"abc".padStart(6);        // "   abc"   (default pad is space)
"abc".padStart(2);        // "abc"      (already long enough: no change)
"7".padStart(5, "ab");    // "abab7"    (pad string repeats and truncates)
```

Use for aligning columns, formatting times (`"9".padStart(2, "0")` → `"09"`), zero-padding IDs.

### Repeat

```js
"ab".repeat(3);     // "ababab"
"-".repeat(20);     // "--------------------"
"x".repeat(0);      // ""
```

### Replace

```js
const s = "cat bat cat";

s.replace("cat", "dog");       // "dog bat cat"   (FIRST occurrence only)
s.replaceAll("cat", "dog");    // "dog bat dog"   (all, ES2021)
s.replace(/cat/g, "dog");      // "dog bat dog"   (regex with g flag, same as replaceAll)
s.replace(/CAT/gi, "dog");     // "dog bat dog"   (case-insensitive)

// Replacement can be a function:
"a1b2c3".replace(/\d/g, d => d * 2);   // "a2b4c6"

// Special patterns in replacement string:
"John Smith".replace(/(\w+) (\w+)/, "$2, $1");   // "Smith, John"
```

**Gotcha:** `replace` with a string pattern replaces only the first match. This surprises everyone once.

### Concatenation

```js
"a" + "b";                  // "ab"
"a".concat("b", "c");       // "abc"   (rarely used; + is clearer)
["a", "b", "c"].join("");   // "abc"   (best for many pieces)
`${a}${b}`;                 // template
```

**Gotcha:** `+` with a non-string converts it: `"Total: " + 5 + 5` is `"Total: 55"`, not `"Total: 10"`. Add parentheses: `"Total: " + (5 + 5)`.

Building a long string in a loop with `+=` is fine in modern engines (they optimize it). For clarity, collect pieces in an array and `join`.

---

## 7. Splitting and joining

```js
"a,b,c".split(",");           // [ 'a', 'b', 'c' ]
"a,b,c".split(",", 2);        // [ 'a', 'b' ]          (limit)
"hello".split("");            // [ 'h', 'e', 'l', 'l', 'o' ]  (each code unit; breaks emoji)
"hello".split();              // [ 'hello' ]           (no separator: whole string)
"a  b   c".split(" ");        // [ 'a', '', 'b', '', '', 'c' ]  (empty strings between consecutive spaces)
"a  b   c".split(/\s+/);      // [ 'a', 'b', 'c' ]     (regex: one or more whitespace)
"one\ntwo\nthree".split("\n"); // [ 'one', 'two', 'three' ]

["a", "b", "c"].join("-");    // "a-b-c"
["a", "b", "c"].join("");     // "abc"
["a", "b", "c"].join();       // "a,b,c"  (default comma)
```

To split a string into characters correctly (including emoji): `[...s]` or `Array.from(s)` (see §9).

Common pattern: split → transform → join.

```js
"hello world".split(" ").map(w => w[0].toUpperCase() + w.slice(1)).join(" ");
// "Hello World"
```

---

## 8. Comparing strings

### Equality

`===` compares character by character. Case-sensitive.

```js
"abc" === "abc";    // true
"abc" === "ABC";    // false
"abc" === "abc ";   // false (trailing space)
```

### Ordering

`<`, `>`, `<=`, `>=` compare **lexicographically by UTF-16 code unit value**. This means:

```js
"a" < "b";        // true
"a" < "B";        // false  <- uppercase letters (65–90) come before lowercase (97–122)
"10" < "9";       // true   <- string comparison, "1" < "9"
"apple" < "apples"; // true (shorter prefix comes first)
"Z" < "a";        // true
"é" > "z";        // true   (é is 233)
```

For human-friendly sorting (case-insensitive, accent-aware, locale rules) use `localeCompare`:

```js
"a".localeCompare("b");        // -1  (a before b)
"b".localeCompare("a");        // 1
"a".localeCompare("a");        // 0
"a".localeCompare("B");        // -1  (locale-aware: a before B)
"é".localeCompare("f");        // -1

// Sorting an array of names properly:
names.sort((a, b) => a.localeCompare(b));

// Options: ignore case and accents
"a".localeCompare("Á", undefined, { sensitivity: "base" });  // 0

// Natural number ordering ("file2" before "file10"):
["file10", "file2"].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
// [ 'file2', 'file10' ]
```

### Character codes

```js
"A".charCodeAt(0);       // 65     (UTF-16 code unit)
"a".charCodeAt(0);       // 97
"😀".charCodeAt(0);      // 55357  (first half of a surrogate pair, not useful)
"😀".codePointAt(0);     // 128512 (the real code point)
String.fromCharCode(65); // "A"
String.fromCodePoint(128512);  // "😀"

// Caesar shift
String.fromCharCode("a".charCodeAt(0) + 1);   // "b"
```

---

## 9. Unicode: when `.length` lies

Strings are sequences of 16-bit code units. Characters outside the Basic Multilingual Plane (emoji, many historic scripts, some CJK) need **two** code units, called a **surrogate pair**.

```js
"a".length;        // 1
"é".length;        // 1    (U+00E9, one code unit)
"😀".length;       // 2    (U+1F600, two code units)
"👍🏽".length;      // 4    (thumbs up + skin tone modifier = two code points)
"👨‍👩‍👧".length;     // 8    (family: three people joined by zero-width joiners)

"😀"[0];           // "\uD83D"  (half a character, prints as garbage)
"😀".split("");    // [ '\uD83D', '\uDE00' ]  (broken)
```

Iteration-based operations work on **code points** (not code units), which handles surrogate pairs:

```js
[..."😀"];                // [ '😀' ]
[..."😀"].length;         // 1
Array.from("a😀b");       // [ 'a', '😀', 'b' ]
for (const ch of "a😀b") console.log(ch);   // a, 😀, b

"a😀b".slice(1, 2);       // "\uD83D" (broken)
[..."a😀b"].slice(1, 2).join("");  // "😀" (correct)
```

But even code points aren't "characters" as humans see them. `"é"` can be one code point (U+00E9) or two (`e` + combining acute U+0301). They look identical but `===` says different:

```js
"\u00e9" === "e\u0301";                           // false
"\u00e9".normalize() === "e\u0301".normalize();   // true  (NFC normalization)
```

For user-visible characters ("grapheme clusters"), use `Intl.Segmenter`:

```js
const seg = new Intl.Segmenter("en", { granularity: "grapheme" });
[...seg.segment("👨‍👩‍👧é")].length;   // 2
```

**Practical rules:**
- For ASCII/Latin text, `.length` and `[]` are fine.
- For anything user-generated (could contain emoji), use `[...s]` to split into characters and `.length` of that for counting.
- Use `.normalize()` before comparing user input containing accents.
- Reversing a string with `split("").reverse().join("")` breaks emoji. Use `[...s].reverse().join("")`.

---

## 10. Converting to strings

```js
String(42);           // "42"
String(null);         // "null"
String(undefined);    // "undefined"
String(true);         // "true"
String([1, 2, 3]);    // "1,2,3"
String({});           // "[object Object]"
String(Symbol("x"));  // "Symbol(x)"

(42).toString();      // "42"
(42).toString(2);     // "101010"
null.toString();      // TypeError!   (null has no methods)

42 + "";              // "42"   (coercion trick, avoid in clean code)
`${42}`;              // "42"

JSON.stringify({ a: 1 });   // '{"a":1}'  — for objects, use this
```

Objects can define their own `toString()` (topic 10) and template literals/String() will use it.

---

## 11. Iterating

```js
const s = "abc";

for (const ch of s) { ... }           // each character (code point aware)
for (let i = 0; i < s.length; i++) { s[i] }   // by index (code unit)
[...s].forEach((ch, i) => ...);        // array methods
[...s].map(ch => ch.toUpperCase()).join("");
```

---

## 12. Common tasks (patterns to learn)

```js
// Capitalize first letter
const capitalize = s => s.charAt(0).toUpperCase() + s.slice(1);

// Title case
const titleCase = s => s.split(" ").map(capitalize).join(" ");

// Reverse (unicode-safe)
const reverse = s => [...s].reverse().join("");

// Palindrome (ignore case, spaces, punctuation)
const isPalindrome = s => {
  const clean = s.toLowerCase().replace(/[^a-z0-9]/g, "");
  return clean === [...clean].reverse().join("");
};

// Count occurrences of a character
const countChar = (s, ch) => [...s].filter(c => c === ch).length;
// or: s.split(ch).length - 1

// Count each character
const charFreq = s => {
  const freq = {};
  for (const ch of s) freq[ch] = (freq[ch] || 0) + 1;
  return freq;
};

// Slugify: "Hello World!" → "hello-world"
const slugify = s => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Truncate with ellipsis
const truncate = (s, max) => s.length <= max ? s : s.slice(0, max - 1) + "…";

// camelCase ↔ snake_case
const toSnake = s => s.replace(/[A-Z]/g, c => "_" + c.toLowerCase());
const toCamel = s => s.replace(/_(\w)/g, (_, c) => c.toUpperCase());

// Check if string is blank
const isBlank = s => s.trim().length === 0;

// Word count
const wordCount = s => s.trim().split(/\s+/).filter(Boolean).length;

// Remove duplicates characters
const dedupe = s => [...new Set(s)].join("");
```

---

## 13. Method reference (grouped)

| Need | Method | Returns |
|------|--------|---------|
| Length | `.length` | number |
| Char at | `s[i]`, `s.at(i)`, `s.charAt(i)` | string |
| Code | `.charCodeAt(i)`, `.codePointAt(i)` | number |
| Find | `.indexOf`, `.lastIndexOf` | index or -1 |
| Contains | `.includes`, `.startsWith`, `.endsWith` | boolean |
| Regex find | `.search`, `.match`, `.matchAll` | varies |
| Extract | `.slice(start, end)`, `.substring` | string |
| Case | `.toUpperCase`, `.toLowerCase` | string |
| Trim | `.trim`, `.trimStart`, `.trimEnd` | string |
| Pad | `.padStart(len, fill)`, `.padEnd` | string |
| Repeat | `.repeat(n)` | string |
| Replace | `.replace(a, b)`, `.replaceAll(a, b)` | string |
| Split | `.split(sep, limit)` | array |
| Join | `arr.join(sep)` | string |
| Concat | `+`, template literal, `.concat` | string |
| Compare | `===`, `<`, `.localeCompare` | boolean / number |
| Unicode | `.normalize()`, `[...s]`, `String.fromCodePoint` | varies |
| From code | `String.fromCharCode`, `String.fromCodePoint` | string |

---

## 14. Common mistakes

- `s.length()` → TypeError. It's a property.
- `s[0] = "X"` does nothing (or throws in strict). Strings are immutable.
- `replace` only replaces the first occurrence. Use `replaceAll`.
- `"Total: " + 5 + 5` → `"Total: 55"`. Parenthesize math.
- `if (s.indexOf(x))` → wrong when found at index 0. Use `includes`.
- `"10" < "9"` → true. Convert to numbers before comparing numerically.
- `"B" < "a"` → true. Use `localeCompare` for human ordering.
- `split("")` and `.length` break on emoji. Use `[...s]`.
- `null.toString()` throws. Use `String(x)` when x might be null/undefined.
- Comparing user input without `.trim()` and `.toLowerCase()`.
- `substr` vs `substring` vs `slice` confusion. Just use `slice`.

---

## 15. Cheat sheet

```
Literals:   "..."  '...'  `...${expr}...`
Escapes:    \n \t \\ \' \" \uXXXX \u{XXXXX}

s.length  s[i]  s.at(-1)
s.indexOf(x)  s.lastIndexOf(x)  s.includes(x)  s.startsWith(x)  s.endsWith(x)
s.slice(start, end)         negative indexes OK
s.toUpperCase()  s.toLowerCase()
s.trim()  s.trimStart()  s.trimEnd()
s.padStart(n, fill)  s.padEnd(n, fill)
s.repeat(n)
s.replace(a, b)  s.replaceAll(a, b)
s.split(sep)  arr.join(sep)
s.localeCompare(t)          -1 / 0 / 1, locale-aware
s.charCodeAt(i)  s.codePointAt(i)  String.fromCharCode(n)  String.fromCodePoint(n)
[...s]                      unicode-safe character array
s.normalize()               canonical unicode form
String(x)                   safe conversion
```

---

## 16. Exercises

### Beginner

1. **Basics.** Given `const s = "JavaScript is fun"`, print: its length, the first character, the last character (using `at`), the index of `"is"`, and whether it includes `"fun"`.
2. **Template.** Given variables `item`, `qty`, `price`, print `"3 × Widget = $29.97"` using a template literal and `toFixed`.
3. **Slice.** From `"2024-11-12"`, extract year, month, and day as separate strings using `slice`. Then do it again using `split`.
4. **Case & trim.** Normalize the user input `"   JoHn.DOE@Example.COM  "` to `"john.doe@example.com"`.
5. **Pad.** Print a 3-row receipt where names are left-aligned to 10 chars and prices right-aligned to 8 chars with `padEnd`/`padStart`.
6. **Repeat.** Print a 5-line right triangle of `*` using `repeat`.

### Intermediate

7. **Capitalize & title case.** Implement `capitalize(s)` and `titleCase(s)`. Handle empty strings and multiple spaces.
8. **Count.** Implement `countOccurrences(text, word)` that counts whole-word matches, case-insensitive. `"The cat and the hat"` with `"the"` → 2.
9. **Reverse words.** `"the quick brown fox"` → `"fox brown quick the"`. Then reverse each word in place: `"eht kciuq nworb xof"`.
10. **Palindrome.** Implement `isPalindrome(s)` that ignores case, spaces, and punctuation. Test with `"A man, a plan, a canal: Panama"`.
11. **Character frequency.** Return an object counting each character in a string, ignoring spaces. Then print the most common character.
12. **Replace all, two ways.** Replace every `"-"` in a phone number with `"."` using (a) `replaceAll`, (b) `split`/`join`, (c) `replace` with a regex.
13. **Sorting strings.** Sort `["banana", "Apple", "cherry", "apple", "Banana"]` three ways: default `sort()`, with `localeCompare`, and case-insensitive. Explain each result in a comment.

### Advanced

14. **Unicode-safe length.** Write `charLength(s)` that returns the number of visible characters, not code units. Test with `"héllo"`, `"😀😀"`, `"👍🏽"`. Explain the last result.
15. **Unicode-safe truncate.** Write `truncate(s, max)` that never cuts an emoji in half and adds `"…"` when truncated.
16. **Caesar cipher.** Implement `caesar(text, shift)` that shifts letters (wrapping z→a), preserves case, and leaves non-letters alone. Negative shifts must work. Then write `decode` using `caesar`.
17. **Slugify.** `"  Hello, World! Ça va?  "` → `"hello-world-ca-va"`. Hint: `normalize("NFD")` splits accents into separate combining marks that a regex can strip.
18. **Word wrap.** Implement `wrap(text, width)` that breaks a long string into lines no longer than `width` without splitting words. Return the lines joined by `"\n"`.
19. **Template engine.** Implement `render(template, data)` where `template` is `"Hello {{name}}, you are {{age}}"` and `data` is `{ name: "Ada", age: 36 }`. Missing keys render as empty string. Use `replace` with a function.
20. **Anagram groups.** Given an array of words, group the anagrams together: `["eat","tea","tan","ate","nat","bat"]` → `[["eat","tea","ate"],["tan","nat"],["bat"]]`. Hint: a sorted string is a good key.
21. **Run-length encoding.** `"aaabccdddd"` → `"a3b1c2d4"` and back. Handle empty strings and single characters.
22. **Longest common prefix.** Given an array of strings, return the longest prefix they all share. `["flower","flow","flight"]` → `"fl"`.

---

# Expert layer

The sections below go past everyday string handling into Unicode, encodings, internationalisation and security. Every output quoted comes from the "DEEP DIVE" block at the end of `index.js` (Node 24.21). Special characters there are built with `String.fromCodePoint` so the source text stays unambiguous.

## 17. Four different "lengths"

A string has at least four sizes, and confusing them causes most text bugs:

| String | `.length` (UTF-16 code units) | `[...s].length` (code points) | Graphemes (what a reader calls characters) | UTF-8 bytes | Code points |
|--------|---|---|---|---|---|
| `a` | 1 | 1 | 1 | 1 | U+0061 |
| `é` precomposed | 1 | 1 | 1 | 2 | U+00E9 |
| `é` as `e` + combining acute | 2 | 2 | 1 | 3 | U+0065 U+0301 |
| `€` | 1 | 1 | 1 | 3 | U+20AC |
| `😀` | 2 | 1 | 1 | 4 | U+1F600 |
| `👍🏽` thumb + skin tone | 4 | 2 | 1 | 8 | U+1F44D U+1F3FD |
| `👨‍👩‍👧` family | 8 | 5 | 1 | 18 | U+1F468 U+200D U+1F469 U+200D U+1F467 |
| `🇬🇧` flag | 4 | 2 | 1 | 8 | U+1F1EC U+1F1E7 |
| `नमस्ते` (Hindi) | 6 | 6 | 3 | 18 | U+0928 U+092E U+0938 U+094D U+0924 U+0947 |

- **Code points** are Unicode's abstract numbers (U+0000 to U+10FFFF), grouped into 17 *planes* of 65,536. Plane 0, the **Basic Multilingual Plane** (BMP), holds most living scripts; emoji and many historic scripts live above it.
- **UTF-16 code units** are what JavaScript strings are made of: 16-bit numbers. BMP code points take one unit; code points above U+FFFF take two, a **surrogate pair** (a *high* surrogate in U+D800–U+DBFF followed by a *low* one in U+DC00–U+DFFF). `.length`, indexing, `slice`, `charCodeAt` and `split("")` all count units.
- **Grapheme clusters** are user-perceived characters: a base plus combining marks, an emoji plus modifiers, emoji glued with ZERO WIDTH JOINER (U+200D), a pair of regional indicators forming a flag, a Devanagari consonant cluster with its virama (U+094D). Only `Intl.Segmenter` with `granularity: "grapheme"` counts these.
- **UTF-8 bytes** matter at every boundary: HTTP bodies, files, database column limits, cookie and header sizes, `Content-Length`. ASCII is 1 byte, most European and Middle-Eastern letters 2, the rest of the BMP 3 (including `€` and all of CJK), anything above the BMP 4. Measure with `new TextEncoder().encode(s).length` or `Buffer.byteLength(s)`.

Which one to use: graphemes for anything a human sees or edits (character counters, truncation, cursor movement, "max 20 characters" limits), bytes for storage and transport limits, code points for Unicode algorithms, code units only for indexing into the string itself.

---

## 18. Surrogates, well-formedness and encodings

### 18.1 Lone surrogates

Because strings are just sequences of 16-bit units, nothing stops a string from containing **half** a surrogate pair. `"😀".slice(0, 1)` produces exactly that (U+D83D on its own, `isWellFormed()` is `false`). Such strings cannot be encoded as UTF-8:

| Operation on `"ab" + U+D83D + "c"` | Result |
|------------------------------------|--------|
| `s.isWellFormed()` (ES2024) | `false` |
| `s.toWellFormed()` | replaces it with U+FFFD REPLACEMENT CHARACTER |
| `encodeURIComponent(s)` | **throws** `URIError: URI malformed` |
| `new TextEncoder().encode(s)` | silently writes `ef bf bd` (U+FFFD) |
| `JSON.stringify(s)` | writes the escape sequence (backslash, `u`, `d83d`) instead of an invalid character (well-formed `JSON.stringify`, ES2019) |

Where they come from: truncating user text by `.length`, `split("")`, reversing with `split("").reverse()`, or binary data mistakenly decoded as text. Truncate by graphemes (§21) and call `toWellFormed()` before sending text to systems that require valid UTF-8.

### 18.2 Decoding bytes

- `new TextDecoder().decode(bytes)` is **lenient**: invalid UTF-8 becomes U+FFFD (`[0x61, 0xff, 0x62]` decodes to `a`, U+FFFD, `b`). With `{ fatal: true }` it throws `TypeError: The encoded data was not valid for encoding utf-8`. Use fatal mode when you must reject corrupt input instead of storing replacement characters forever.
- A UTF-8 **byte-order mark** (`ef bb bf`) at the start of a file is stripped by default (`"hi"`, length 2); `{ ignoreBOM: true }` keeps it as U+FEFF (length 3). CSV files exported from Excel often start with one, and an unstripped BOM makes the first column header fail to match.
- `TextDecoder` also decodes legacy encodings (`"windows-1252"`, `"shift_jis"`, `"utf-16le"`); `TextEncoder` only produces UTF-8.
- `Buffer.byteLength("😀")` is `4` (UTF-8 default), `Buffer.byteLength("😀", "utf16le")` is `4`, `Buffer.byteLength("é", "latin1")` is `1`.

### 18.3 Base64

`btoa`/`atob` work on "binary strings" where each code unit is a byte, so `btoa("€")` throws (`InvalidCharacterError`, a `DOMException`). To base64 real text, encode to UTF-8 first: `Buffer.from("€ 😀").toString("base64")` is `4oKsIPCfmIA=` and decodes back exactly. `"base64url"` replaces `+/` with `-_` and drops padding (bytes `fb ff`: `-_8` vs `+/8=`), which is what JWTs and URL tokens use. The standard `Uint8Array.prototype.toBase64` is not in Node 24 yet (✔ `false`); use `Buffer` in Node and `TextEncoder` + `btoa` over bytes in browsers.

---

## 19. Normalization

Unicode allows the same text to be encoded several ways. **Normalization** picks one. There are four forms:

- **NFC** (canonical composition): combine where possible. The form to **store and compare** text in; most keyboards produce it, macOS file names historically used NFD.
- **NFD** (canonical decomposition): split into base + combining marks. Useful for processing (stripping accents).
- **NFKC / NFKD** (compatibility): additionally replace "compatibility" characters with their plain equivalents, *losing formatting distinctions*.

| Input | NFC | NFD | NFKC |
|-------|-----|-----|------|
| `é` U+00E9 | U+00E9 | U+0065 U+0301 | U+00E9 |
| `e` + U+0301 | **U+00E9** | U+0065 U+0301 | U+00E9 |
| `Å` ANGSTROM SIGN U+212B | U+00C5 (the letter Å) | U+0041 U+030A | U+00C5 |
| `ﬁ` ligature U+FB01 | unchanged | unchanged | `fi` |
| `①` | unchanged | unchanged | `1` |
| `ＡＢＣ` full-width | unchanged | unchanged | `ABC` |
| `x²` | unchanged | unchanged | `x2` |
| `한` (Hangul syllable) | U+D55C | U+1112 U+1161 U+11AB (three jamo) | U+D55C |

Practical rules:

- **Normalize at the boundary** (input from users, files, other systems) to NFC, then compare with `===`. Two visually identical usernames, file names or search terms will otherwise not match (`"é" === "e" + U+0301` is `false`; after NFC on both sides it is `true`).
- **Strip accents** for search and slugs with NFD then remove combining marks: `s.normalize("NFD").replace(/\p{M}/gu, "")` turns `Crème Brûlée à la Ça` into `Creme Brulee a la Ca`.
- **NFKC for identifiers** (usernames, coupon codes) folds look-alike variants (`ＡＢＣ` → `ABC`), but it is not a complete defence against **confusables** (Cyrillic `а` U+0430 looks exactly like Latin `a` and is unchanged by every form). Restrict identifiers to a script or use the Unicode confusables data for that.
- Normalization can change `.length` (Hangul NFD triples it), so do it before measuring.

---

## 20. Case mapping and case-insensitive comparison

Case is a property of scripts and languages, not a byte flip:

- `"ß".toUpperCase()` is `"SS"`: **the length changes** (1 to 2). `"ﬁ".toUpperCase()` is `"FI"`. Code that uppercases and then indexes by the original positions breaks.
- `"İ".toLowerCase()` (Turkish dotted capital I, U+0130) is U+0069 U+0307: `i` plus a combining dot, length 2.
- **Turkish and Azeri** have dotted and dotless i as separate letters: `"I".toLocaleLowerCase("tr")` is `ı` (U+0131) and `"i".toLocaleUpperCase("tr")` is `İ`, while the default `"i".toUpperCase()` is `I`. A server running with a Turkish default locale that lowercases `"FILE"` with a locale-sensitive method gets `"fıle"`. Use `toLowerCase()` (locale-independent) for protocol identifiers, and `toLocaleLowerCase(lang)` only for display text in a known language.
- **Greek final sigma**: `"ΟΔΟΣ".toLowerCase()` is `οδος` with a final `ς`; context changes the result.

**Comparing case-insensitively**: lowercasing both sides is wrong in general (`"STRASSE".toLowerCase() === "straße".toLowerCase()` is `false`, while uppercasing both happens to give `true`). Use a collator with an explicit **sensitivity**:

| Sensitivity | `a` vs `A` | `a` vs `á` | `a` vs `b` |
|-------------|-----------|-----------|-----------|
| `base` | equal | equal | different |
| `accent` | equal | different | different |
| `case` | different | equal | different |
| `variant` (default for sorting) | different | different | different |

`a.localeCompare(b, undefined, { sensitivity: "base" }) === 0` is the standard "same letters, ignoring case and accents" test. For search across case only, `sensitivity: "accent"`.

---

## 21. Segmentation and collation

### 21.1 `Intl.Segmenter`

Splitting text into units is language-specific; `split(" ")` and regexes only work for space-separated languages.

- **Words** (`granularity: "word"`, keep segments with `isWordLike`): `"Don't stop—it's 3.5 km!"` → `[ "Don't", "stop", "it's", "3.5", "km" ]` (apostrophes and decimals handled). Japanese has no spaces: `"今日はいい天気です"` → `[ "今日", "は", "いい", "天気", "です" ]`, while `split(" ")` returns one piece. Use this for word counts, search tokenisation and "double-click selects a word" behaviour.
- **Sentences**: `"Mr. Smith arrived. He sat down! Did he? Yes."` → `[ "Mr.", "Smith arrived.", "He sat down!", "Did he?", "Yes." ]`. Note it splits after `Mr.`: the segmenter is good, not perfect.
- **Graphemes**: the only correct way to truncate, count or reverse user-visible text. Truncating `"Hi 👨‍👩‍👧 there"` to 5 code units gives `"Hi 👨"` (the family is torn apart, leaving a man and a dangling joiner); truncating to 5 graphemes with an ellipsis gives `Hi 👨‍👩‍👧…`.

### 21.2 Collation (sorting)

`sort()` without a comparator compares UTF-16 code units, which puts every uppercase letter before every lowercase letter and every accented letter after `z`:

```
default:  Eagle Ole Zoë apple zebra Äpfel Ångström Øre éclair
en / de:  Ångström Äpfel apple Eagle éclair Ole Øre zebra Zoë
sv:       apple Eagle éclair Ole zebra Zoë Ångström Äpfel Øre
da:       apple Eagle éclair Ole zebra Zoë Äpfel Øre Ångström
```

**Alphabetical order is a property of the language**: in Swedish `Å`, `Ä`, `Ö` are separate letters after `Z`; in Danish the order is `Æ`/`Ä`, `Ø`, `Å`. Sort with the user's locale. `Intl.Collator` options:

- `numeric: true`: `file2` before `file10` ("natural sort").
- `caseFirst: "upper" | "lower"`: tie-break order of case variants (`File1.txt` before `file1.txt`).
- `sensitivity` (§20), `ignorePunctuation: true` (`co-op` equals `coop`), `usage: "search"` for matching rather than ordering, and `collation` for variants such as `"phonebk"` (German phonebook order) or `"pinyin"`.

**Reuse collators.** Sorting 20,000 strings with `a.localeCompare(b, "en", { numeric: true })` took **840 ms**; with one shared `new Intl.Collator("en", { numeric: true }).compare` it took **44 ms** (✔, about 19×). Every `localeCompare` call with options resolves a locale and builds collation tables.

---

## 22. Template literals in depth

### 22.1 Cooked and raw strings, frozen and cached

A tag function receives a **strings array** and the substituted values. The array has two views: **cooked** (escapes processed: `a\tb` contains a real tab) and **`raw`** (exactly as typed: `a\\tb` in the printed form). Both arrays are **frozen** (✔ `frozen: true`).

The strings array is created **once per call site** and reused: calling a tag four times from two call sites produced only **2** distinct strings objects (✔). Libraries use the array as a cache key (styled-components, lit-html, GraphQL tags parse each template once).

### 22.2 Invalid escapes are allowed in tagged templates

Since ES2018, a tagged template may contain escapes that would be syntax errors elsewhere. The cooked value becomes `undefined` and the raw text is preserved: `` tag`C:\users\name` `` gives `{ cooked: undefined, raw: 'C:\\users\\name' }`, while the same untagged template is `SyntaxError: Invalid Unicode escape sequence` (the `\u` of `\users` starts a Unicode escape). This exists for embedded languages such as LaTeX and Windows paths. `String.raw` is the built-in tag that returns the raw text with values substituted (`` String.raw`x${1 + 1}\n` `` is `x2\n` with a literal backslash-n).

### 22.3 Tags as a safety tool

The most valuable use of tags is **context-aware escaping**: the tag sees which parts are trusted literals (written by the programmer) and which are values (possibly from users), so it can escape only the values.

```js
const html = (strings, ...values) => new SafeHtml(/* literals as-is, values escaped, nested SafeHtml trusted */);
html`<p>Hello ${userName}</p><ul>${items.map((it) => html`<li>${it}</li>`)}</ul>`;
// <p>Hello &lt;img src=x onerror=&quot;alert(&#39;pwned&#39;)&quot;&gt;</p><ul><li>&lt;b&gt;bold&lt;/b&gt;</li><li>Tom &amp; Jerry</li></ul>

const sql = (strings, ...values) => ({ text: strings.reduce(/* insert $1, $2… */), values });
sql`SELECT * FROM users WHERE email = ${email} AND active = ${true}`;
// { text: 'SELECT * FROM users WHERE email = $1 AND active = $2', values: [ "x' OR '1'='1", true ] }
```

The `html` tag turns a classic XSS payload into inert text; the `sql` tag never puts a value into the query text at all, it produces a **parameterised query** for the driver (`pg`, `mysql2` and `postgres.js` accept exactly this shape, and `postgres.js` uses a tag natively). A `dedent` tag removes the indentation of a multi-line template so code can stay indented (✔ the SQL above prints flush-left).

---

## 23. Escaping by context

There is no universal "escape" function; each destination has its own syntax:

| Destination | Use |
|-------------|-----|
| HTML text and quoted attributes | escape `& < > " '` (the `escapeHtml` in `index.js`), or better, set `textContent` / use a framework that escapes (React does by default, topic 22) |
| A URL component (query value, path segment) | `encodeURIComponent` (`a b&c=d/é?` → `a%20b%26c%3Dd%2F%C3%A9%3F`) |
| A whole URL | `encodeURI` leaves `& = / ?` alone (`a%20b&c=d/%C3%A9?`), so it is **not** safe for components; prefer the `URL` and `URLSearchParams` classes |
| Form-encoded query strings | `URLSearchParams` (spaces become `+`: `q=a+b%26c`; note `decodeURIComponent("a+b")` leaves the `+`) |
| A regular expression built from user text | `RegExp.escape(text)` (ES2025, ✔ in Node 24). It escapes a leading letter or digit as a hex escape (`a.b*c(1)` → `\x61\.b\*c\(1\)`) so the result is safe even when concatenated after other pattern text |
| A JavaScript string inside `<script>` | `JSON.stringify` plus escaping `<`, U+2028 and U+2029 (topic 26) |
| SQL | never escape: use parameters (§22.3) |
| Shell commands | never interpolate: pass an argument array (`execFile`, topic 14 §5) |

---

## 24. The sharp edges of familiar methods

### 24.1 `replace` interprets `$` in the replacement string

| Pattern | Inserts | Example | Result |
|---------|---------|---------|--------|
| `$&` | the match | `"cost: X".replace("X", "[$&]")` | `cost: [X]` |
| `$1`…`$99` | capture group | `"2024-11-16".replace(/(\d+)-(\d+)-(\d+)/, "$3/$2/$1")` | `16/11/2024` |
| `` $` `` / `$'` | text before / after the match | `"abc".replace("b", "[$`\|$']")` | `a[a\|c]c` |
| `$<name>` | named group | `/(?<y>\d{4})-(?<m>\d\d)-(?<d>\d\d)/` with `"$<d>.$<m>.$<y>"` | `16.11.2024` |
| `$$` | a literal `$` | `"price".replace("price", "$$5")` | `$5` |

**The bug**: inserting **user-supplied** text as the replacement string. `"Deal: PRICE".replace("PRICE", "$& off!")` produces `Deal: PRICE off!`, because `$&` was interpreted. Passing a **function** inserts its return value literally: `.replace("PRICE", () => userText)` gives `Deal: $& off!`. Always use a function when the replacement is data.

### 24.2 Other edges

- `replaceAll` with a non-global regex throws `TypeError` (it refuses to guess); `includes`, `startsWith` and `endsWith` throw if given a regex.
- `split` with a **capturing group** keeps the separators: `"a1b2c".split(/(\d)/)` is `[ 'a', '1', 'b', '2', 'c' ]`. `"".split(",")` is `[ '' ]` (one empty field), but `"".split("")` is `[]`. The `limit` argument truncates the result, it does not stop splitting early in a useful way (`"a,b,c,d".split(",", 2)` is `[ 'a', 'b' ]`, the rest is discarded).
- `trim` removes all Unicode whitespace and line terminators, including NBSP, the BOM and U+2028, but **not** ZERO WIDTH SPACE (U+200B), which is a "format" character. Pasted text often contains it; strip it explicitly when validating input.
- `indexOf("")` is `0`, `lastIndexOf("")` is the length. `substring(4, 1)` silently swaps its arguments (`"ell"`); `slice(4, 1)` returns `""`. Prefer `slice`.
- `padStart(4, "ab")` cycles and truncates the filler (`"aba5"`); a target shorter than the string returns it unchanged. `repeat(-1)` throws `RangeError: Invalid count value: -1`.

---

## 25. Limits and performance

- **Maximum length**: V8 limits strings to **2²⁹ − 24 = 536,870,888** characters on 64-bit platforms (found by binary search in `index.js`); beyond that, `RangeError: Invalid string length`. You hit it when reading a large file into one string or building a huge JSON document; stream instead (topics 16 and 26).
- **Building strings**: thanks to ropes (topic 02 §13), `+=` in a loop is not quadratic in V8. Building a 1.3-million-character string from 200,000 pieces took **24 ms** with `+=` and **14 ms** with `array.push` + `join` (✔). Both are fine; `join` is also clearer when you need separators.
- Immutable strings mean every "modification" allocates. Hot paths that edit text character by character (tokenisers, escapers) are faster working on arrays of code points or on a `Uint8Array` of bytes and converting once.
- Avoid repeated **flattening**: indexing into a freshly concatenated rope forces a copy; build first, then index.
- Prefer `Intl.Collator`, `Intl.Segmenter` and `Intl.NumberFormat` instances created once (§21.2, topic 03 §23).

---

## 26. Expert cheat sheet

```
sizes       .length = UTF-16 units · [...s] = code points · Intl.Segmenter(grapheme) = what users see · TextEncoder = UTF-8 bytes
            BMP 1 unit · astral 2 units (surrogates D800–DBFF + DC00–DFFF) · UTF-8: ASCII 1, Latin/Greek/Arabic 2, rest of BMP 3, astral 4
surrogates  slice/split("") can create lone halves · isWellFormed / toWellFormed (U+FFFD) · encodeURIComponent throws URIError
decode      TextDecoder lenient (U+FFFD) vs { fatal: true } · BOM stripped unless ignoreBOM · btoa only for bytes → Buffer base64/base64url
normalize   NFC to store and compare · NFD + /\p{M}/gu to strip accents · NFKC folds ﬁ ① ＡＢＣ x² · confusables survive all forms
case        ß → SS (length changes) · İ → i + U+0307 · Turkish ı/İ via toLocale*Case("tr") · Greek final ς
            compare with localeCompare / Intl.Collator sensitivity: base | accent | case | variant
segment     Intl.Segmenter granularity word (isWordLike) | sentence | grapheme · works for Japanese, Thai, emoji
collate     Intl.Collator(locale, { numeric, caseFirst, sensitivity, ignorePunctuation, usage: "search" }) · sv/da put Å Ä Ø after Z
            reuse collators (localeCompare with options ≈ 19× slower)
templates   strings + strings.raw, frozen, cached per call site · invalid escapes allowed in tagged templates (cooked undefined)
            tags for html escaping, parameterised sql, dedent · String.raw
escaping    HTML: & < > " ' or textContent · URL parts: encodeURIComponent / URLSearchParams · RegExp.escape (leading letter → \x61)
            SQL: parameters · shell: argument arrays · <script>: JSON.stringify + escape < U+2028 U+2029
replace     $& $1 $` $' $<name> $$ in replacement strings → use a function for user data
            replaceAll(non-global regex) throws · split(/(sep)/) keeps separators · trim keeps U+200B
limits      max length 2**29 - 24 · += is fine (ropes) · stream instead of building huge strings
```

---

## 27. Expert exercises

23. **Length audit.** Write `measure(s)` returning `{ units, codePoints, graphemes, utf8Bytes, utf16Bytes }`. Find (or build) a string for which all five numbers are different, and one where the grapheme count is 1 but UTF-8 bytes exceed 20.
24. **Safe truncation for storage.** A database column holds at most 255 UTF-8 **bytes**. Write `truncateToBytes(s, maxBytes, ellipsis = "…")` that never splits a grapheme, never produces invalid UTF-8, and includes the ellipsis within the byte budget. Test with emoji families, flags, Hindi and combining marks.
25. **Username canonicaliser.** Write `canonicalUsername(input)` that trims (including U+200B), applies NFKC, lowercases locale-independently, rejects lone surrogates, and rejects mixed-script names (Latin mixed with Cyrillic or Greek) using `\p{Script=...}`. Show that `Ａdmin`, `admin` with a zero-width space, and `аdmin` (Cyrillic а) are either canonicalised to `admin` or rejected.
26. **Search with accents.** Implement `matchesSearch(text, query)` that ignores case and accents for Latin text (via `Intl.Collator` with `usage: "search"` and `sensitivity: "base"`, or NFD + mark stripping), and returns the match positions in the *original* string for highlighting. Test with `Crème Brûlée`, `straße`, and Turkish `İstanbul`.
27. **Word frequency, any language.** Count word frequencies with `Intl.Segmenter` for an English paragraph and a Japanese paragraph. Compare with `split(/\s+/)` and explain the difference in a comment.
28. **Locale-aware table.** Sort a list of 30 names containing `Å Ä Ö Ø Æ ß é ñ` and numbers (`Room 2`, `Room 10`) with `Intl.Collator` for `en`, `de`, `sv`, `da` and `es`, and print the results side by side. Then add a `caseFirst` toggle.
29. **Tagged template toolkit.** Write `html` (escaping values, trusting nested results, supporting arrays), `css` (refusing values containing `;`, `{`, `}` or `url(`), `sql` (producing `{ text, values }` with `$n` placeholders and supporting a nested `sql.join(list, ", ")` fragment), and `dedent`. Write tests that try to inject through each one.
30. **`$` audit.** Grep a codebase you know (or topic 20's projects) for `.replace(` with a non-literal second argument. For each, decide whether user data can reach it, and fix the dangerous ones with a function replacement.
31. **Bytes in, text out.** Write `decodeUpload(bytes)` that detects and strips a UTF-8 or UTF-16 BOM, decodes with `TextDecoder` in fatal mode, falls back to `windows-1252` if UTF-8 decoding fails, and reports which path it took. Test with files saved in each encoding.
32. **String builder benchmark.** Compare `+=`, `push` + `join`, `concat`, and writing into a preallocated `Uint8Array` then `TextDecoder` for building a 10 MB CSV. Report time and peak memory (`process.memoryUsage()`), warm up first, and explain the results using ropes and flattening.

---

## Further reading

- Unicode in JavaScript (Mathias Bynens): https://mathiasbynens.be/notes/javascript-unicode
- Unicode Standard Annex #15 (normalization) and #29 (text segmentation): https://unicode.org/reports/tr15/ · https://unicode.org/reports/tr29/
- MDN `Intl.Segmenter`, `Intl.Collator`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter · https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Collator
- Unicode confusables: https://util.unicode.org/UnicodeJsps/confusables.jsp
- OWASP Cross Site Scripting Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- "The Turkey Test": https://blog.codinghorror.com/whats-wrong-with-turkey/

## Further reading (foundations)

- MDN String: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String
- MDN Template literals: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals
- The Absolute Minimum Every Software Developer Must Know About Unicode: https://tonsky.me/blog/unicode/
- MDN Intl.Segmenter: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter
