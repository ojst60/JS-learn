"use strict";
// =====================================================================
// 04. STRINGS — exercises
// Run:  node 04-strings/exercises.js
// Full descriptions in README.md §16.
// =====================================================================


// ===================== BEGINNER =====================

// 1. Basics. Print length, first char, last char (at), index of "is", includes "fun".
const s = "JavaScript is fun";
// TODO


// 2. Template. Print "3 × Widget = $29.97".
const item = "Widget";
const qty = 3;
const price = 9.99;
// TODO


// 3. Slice. Extract year, month, day from the date with slice, then with split.
const date = "2024-11-12";
// TODO


// 4. Case & trim. Normalize to "john.doe@example.com".
const rawEmail = "   JoHn.DOE@Example.COM  ";
// TODO


// 5. Pad. Print a receipt: names padEnd(10), prices padStart(8).
const receipt = [["Coffee", 3.5], ["Sandwich", 7.25], ["Cookie", 1.2]];
// expected shape:
// Coffee        3.50
// Sandwich      7.25
// Cookie        1.20
// TODO


// 6. Repeat. Print a 5-line right triangle of *.
// TODO


// ===================== INTERMEDIATE =====================

// 7. capitalize(s) and titleCase(s). Handle "" and multiple spaces.
// TODO


// 8. countOccurrences(text, word): whole-word, case-insensitive.
//    countOccurrences("The cat and the hat", "the") -> 2
//    countOccurrences("theme theater the", "the") -> 1
// TODO


// 9. reverseWords("the quick brown fox") -> "fox brown quick the"
//    reverseEachWord("the quick brown fox") -> "eht kciuq nworb xof"
// TODO


// 10. isPalindrome(s) ignoring case, spaces, punctuation.
// TODO


// 11. charFrequency(s) -> object; then print the most common char.
// TODO


// 12. Replace all "-" with "." in "555-123-4567" three ways.
// TODO


// 13. Sort ["banana", "Apple", "cherry", "apple", "Banana"] three ways.
//     Explain each result in a comment.
// TODO


// ===================== ADVANCED =====================

// 14. charLength(s): visible characters. Test "héllo", "😀😀", "👍🏽".
//     Explain the last result in a comment.
// TODO


// 15. truncate(s, max): never cut an emoji in half, add "…" if truncated.
// TODO


// 16. caesar(text, shift): wrap z->a, preserve case, skip non-letters,
//     negative shifts work. decode(text, shift) uses caesar.
//     caesar("Hello, World!", 3) -> "Khoor, Zruog!"
// TODO


// 17. slugify("  Hello, World! Ça va?  ") -> "hello-world-ca-va"
//     Hint: s.normalize("NFD").replace(/[̀-ͯ]/g, "")
// TODO


// 18. wrap(text, width): break into lines <= width without splitting words.
const longText = "The quick brown fox jumps over the lazy dog and keeps running through the forest until night falls";
// TODO


// 19. render(template, data): replace {{key}} with data[key], missing -> "".
//     render("Hello {{name}}, you are {{age}}", { name: "Ada", age: 36 })
// TODO


// 20. groupAnagrams(["eat","tea","tan","ate","nat","bat"])
//     -> [["eat","tea","ate"],["tan","nat"],["bat"]]
// TODO


// 21. rle("aaabccdddd") -> "a3b1c2d4";  unrle("a3b1c2d4") -> "aaabccdddd"
// TODO


// 22. longestCommonPrefix(["flower","flow","flight"]) -> "fl"
//     longestCommonPrefix(["dog","racecar","car"]) -> ""
// TODO
