"use strict";
// =====================================================================
// 17. REGULAR EXPRESSIONS — exercises
// Run:  node 17-regular-expressions/exercises.js
// Full descriptions in README.md §16.
// =====================================================================


// ===================== BEGINNER =====================

// 1. /colou?r/i literal and constructor; safe vs unsafe dynamic regex from "a.b".
// TODO


// 2. Patterns + 3 pass / 3 fail each: zip code, username, hex color, whitespace-only line.
// TODO


// 3. Greedy vs lazy vs negated class on "<a><b></b></a>". Explain.
// TODO


// 4. Extract order number, date (named groups), ZIP from the sentence.
const order = "Order #1234 shipped on 2024-11-12 to ZIP 90210";
// TODO


// 5. Count vowels; words starting with a capital; all numbers in "Items: 3 at $4.50, 12 at $0.99".
// TODO


// 6. snake→camel, camel→snake, Title Case, all with replace + function.
// TODO


// 7. Split "a, b;c  d|e" on separators; split CSV "x,y,,z" keeping empties.
// TODO


// ===================== INTERMEDIATE =====================

// 8. isEmail, isUrl, isIsoDate (reject 2024-02-30 via Date), isTime24, isIPv4, isStrongPassword
//    with 4 valid + 4 invalid cases each.
// TODO


// 9. formatNumber(n) with lookahead; then without regex. "-1234567.891" → "-1,234,567.891"
// TODO


// 10. Parse "name=Ada; age=36; city=London" with matchAll; parse the log line.
const logLine = "2024-11-12T10:00:00Z [ERROR] db: connection refused";
// TODO


// 11. lastIndex trap + two fixes; sticky tokenizer for "12+34*5".
// TODO


// 12. render("Hi {{name}}, you have {{count}} {{count|plural:item}}", data)
// TODO


// 13. clean(html): strip tags, decode entities, collapse whitespace, trim. Comment on limits.
// TODO


// 14. Backreferences: dedupe repeated words; matching quotes; "aba" patterns.
// TODO


// 15. Unicode: \w+ vs \p{L}+ on "naïve café"; /./gu vs /./g on "👍🏽 héllo"; emoji match.
// TODO


// ===================== ADVANCED =====================

// 16. tokenize(src): numbers, identifiers, operators, strings with \" escapes. Sticky regex.
//     tokenize('x = (3.5 + y) * "a\\"b"')
// TODO


// 17. md(text): **bold**, *italic*, `code`, [text](url), # / ## headings; code stays literal.
// TODO


// 18. ReDoS timing for /^(a+)+$/ at lengths 18/22/24/26 ("a".repeat(n) + "!"); linear rewrite; explain.
//     Then try /^(\w+\s?)*$/ and note V8 optimizes it; explain why you still shouldn't write it.
// TODO


// 19. CSV parser with quoted fields and "" escapes via one matchAll regex.
const csv = 'name,quote,empty\n"Ada, Lovelace","She said ""hi""",\nBob,plain,x\r\n';
// TODO


// 20. parseQuery("?a=1&b=two&c=&a=3") and stringifyQuery(obj). Compare with URLSearchParams.
// TODO


// 21. Words in B not in A with positions, using matchAll + d flag.
// TODO


// 22. explain(regexSource) → English for simple regexes.
// TODO
