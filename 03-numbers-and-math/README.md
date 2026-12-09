# 03. Numbers and Math

**What you will learn:** how JavaScript stores numbers and why `0.1 + 0.2` isn't `0.3`, every way to write a number, the special values `NaN` and `Infinity`, converting strings to numbers, rounding, random numbers, the `Math` object, `BigInt`, and formatting numbers for display.

**Prerequisites:** topics 01–02.

**How this topic is organised:** §1–§14 are the foundations, with their own cheat sheet and exercises. §15–§25 are the expert layer: the IEEE 754 format bit by bit, how numbers become strings and strings become numbers (exact grammars), error accumulation and compensated summation, every rounding mode, randomness and bias, BigInt and big integers in JSON, money done properly, and `Intl.NumberFormat` beyond the basics. Every output quoted there comes from the "DEEP DIVE" block at the end of `index.js` (Node 24.21).

---

## 1. One number type

JavaScript has a single `number` type for integers and decimals. There is no `int`, `float`, `double`, `long`. `5` and `5.0` are the same value.

```js
5 === 5.0;          // true
typeof 5;           // "number"
typeof 5.5;         // "number"
```

Every number is stored as a **64-bit floating point** value following the IEEE 754 standard (the same as `double` in C or Java). This has consequences you must understand.

### 1.1 Integers are exact up to 2⁵³

Of the 64 bits, 52 are for the "significand" (the digits), 11 for the exponent, 1 for the sign. That means integers are represented exactly only up to 2⁵³ − 1 = **9,007,199,254,740,991**. Above that, gaps appear between representable integers.

```js
Number.MAX_SAFE_INTEGER;          // 9007199254740991
Number.MAX_SAFE_INTEGER + 1;      // 9007199254740992
Number.MAX_SAFE_INTEGER + 2;      // 9007199254740992   <- WRONG, should end in 3
Number.isSafeInteger(2 ** 53);    // false
```

For anything bigger (cryptography, big IDs from databases, very large counts), use `BigInt` (§8).

### 1.2 Decimals are approximate

Many decimal fractions cannot be stored exactly in binary, the same way 1/3 cannot be written exactly in decimal (0.3333…). `0.1` in binary is a repeating fraction, so it gets rounded.

```js
0.1 + 0.2;              // 0.30000000000000004
0.1 + 0.2 === 0.3;      // false
0.3 - 0.1;              // 0.19999999999999998
1.1 * 3;                // 3.3000000000000003
```

This is not a JavaScript bug. Python, Java, C, and every language using IEEE 754 does exactly the same. The number `0.1` is stored as `0.1000000000000000055511151231257827…`.

**How to handle it:**

1. **For display:** round when showing. `(0.1 + 0.2).toFixed(2)` gives `"0.30"`.
2. **For comparison:** check if the difference is tiny, not if they're equal.
   ```js
   Math.abs((0.1 + 0.2) - 0.3) < Number.EPSILON;   // true
   ```
   `Number.EPSILON` is the smallest gap between 1 and the next representable number (~2.2e-16). For larger magnitudes use a relative tolerance.
3. **For money:** never store money as decimal floats. Store cents as integers (`1999` not `19.99`), or use a decimal library. Integer arithmetic is exact.

### 1.3 Limits

```js
Number.MAX_VALUE;          // 1.7976931348623157e+308   (largest finite number)
Number.MIN_VALUE;          // 5e-324                    (smallest POSITIVE number, not most negative)
Number.MAX_VALUE * 2;      // Infinity                  (overflow)
Number.MIN_VALUE / 2;      // 0                         (underflow)
```

---

## 2. Writing numbers (literals)

```js
42          // decimal integer
3.14        // decimal
.5          // 0.5 (leading zero optional, but write it: 0.5)
5.          // 5 (trailing dot legal, don't do it)
-7          // negative (actually unary minus applied to 7)
1e3         // 1000      (exponent notation: 1 × 10³)
1.5e-4      // 0.00015
1_000_000   // 1000000   (numeric separators, ES2021, purely visual)
0xFF        // 255       (hexadecimal, prefix 0x)
0o17        // 15        (octal, prefix 0o)
0b1010      // 10        (binary, prefix 0b)
```

**Gotcha:** a leading zero like `017` is legacy octal in sloppy mode and a SyntaxError in strict mode. Never write leading zeros.

**Gotcha:** `5.toFixed(2)` is a SyntaxError because the parser reads `5.` as a number and then sees `toFixed`. Write `(5).toFixed(2)` or `5..toFixed(2)` or `5.0.toFixed(2)`.

---

## 3. Special values

### 3.1 `Infinity` and `-Infinity`

Result of overflow or division by zero. They behave like you'd expect mathematically.

```js
1 / 0;              // Infinity
-1 / 0;             // -Infinity
Infinity + 1;       // Infinity
Infinity - Infinity;// NaN
Infinity > 1e308;   // true
Number.POSITIVE_INFINITY === Infinity;  // true
```

**Gotcha:** division by zero does *not* throw in JavaScript. It returns `Infinity`. If you need to catch it, check the divisor yourself.

### 3.2 `NaN` (Not a Number)

The result of a numeric operation that has no meaningful answer.

```js
"abc" * 2;          // NaN
0 / 0;              // NaN
Math.sqrt(-1);      // NaN
parseInt("hello");  // NaN
undefined + 1;      // NaN
```

`NaN` has three properties you must memorize:

1. **Its type is `"number"`.** `typeof NaN === "number"`. Yes, "Not a Number" is a number. It's a number *value* that means "invalid."
2. **It is the only value not equal to itself.** `NaN === NaN` is `false`. `NaN == NaN` is `false`.
3. **It is contagious.** Any arithmetic involving NaN produces NaN. One bad input poisons the whole calculation.

Because of (2), you cannot check for NaN with `===`. Use:

```js
Number.isNaN(value);   // true ONLY if value is actually NaN
isNaN(value);          // legacy global: converts to number FIRST, then checks. Avoid.

Number.isNaN(NaN);     // true
Number.isNaN("abc");   // false   ("abc" is a string, not NaN)
isNaN("abc");          // true    (converts "abc" to NaN first, misleading)
Object.is(NaN, NaN);   // true    (Object.is treats NaN as equal to itself)
```

Always use `Number.isNaN`.

### 3.3 Negative zero

IEEE 754 has both `0` and `-0`. They are equal under `===` but distinguishable.

```js
0 === -0;            // true
Object.is(0, -0);    // false
1 / -0;              // -Infinity
Math.sign(-0);       // -0
```

You'll almost never care. It shows up when multiplying by a negative, e.g. `0 * -1` is `-0`. `console.log(-0)` prints `-0`.

---

## 4. Converting to numbers

### 4.1 `Number(value)`

Strict conversion. The whole string must be a valid number (whitespace allowed at ends).

```js
Number("42");        // 42
Number("3.14");      // 3.14
Number("  42  ");    // 42
Number("42px");      // NaN     <- any junk means NaN
Number("");          // 0       <- empty string is 0 (!)
Number("0x1F");      // 31      (hex works)
Number("1e3");       // 1000
Number(true);        // 1
Number(null);        // 0
Number(undefined);   // NaN
Number([]);          // 0
Number([5]);         // 5
Number([1, 2]);      // NaN
Number({});          // NaN
```

### 4.2 Unary plus `+value`

Identical to `Number(value)`, shorter. Common in codebases.

```js
+"42";       // 42
+"";         // 0
+"abc";      // NaN
```

### 4.3 `parseInt(string, radix)`

Reads digits from the start until it hits something that isn't a digit, then stops. Returns an integer. Ignores trailing junk.

```js
parseInt("42px");       // 42       <- stops at "p"
parseInt("3.99");       // 3        <- stops at "."
parseInt("  12  ");     // 12
parseInt("abc");        // NaN      <- no leading digits
parseInt("");           // NaN
parseInt("0x1F");       // 31       <- recognises hex prefix
parseInt("1e3");        // 1        <- stops at "e"
```

**Always pass the radix** (the base). Without it, strings starting with `0x` are hex and old engines treated leading `0` as octal.

```js
parseInt("101", 2);     // 5    (binary)
parseInt("ff", 16);     // 255  (hex)
parseInt("077", 8);     // 63   (octal)
parseInt("42", 10);     // 42   (decimal, be explicit)
```

**Gotcha:** `["1", "2", "3"].map(parseInt)` gives `[1, NaN, NaN]` because `map` passes the index as the second argument, which becomes the radix. Use `.map(Number)` or `.map(s => parseInt(s, 10))`.

### 4.4 `parseFloat(string)`

Like `parseInt` but keeps decimals. No radix argument.

```js
parseFloat("3.14abc");   // 3.14
parseFloat("3.14.15");   // 3.14    (stops at second dot)
parseFloat(".5");        // 0.5
parseFloat("1e3");       // 1000    (understands exponent)
parseFloat("abc");       // NaN
```

### 4.5 Which to use

| Input | Use |
|-------|-----|
| User typed a number, must be fully valid | `Number()` then check `Number.isNaN` |
| String with units like `"42px"` | `parseInt(s, 10)` or `parseFloat(s)` |
| Quick conversion in an expression | `+s` |

### 4.6 Converting to integer

```js
Math.trunc(4.7);     // 4     (drop the decimal part)
Math.trunc(-4.7);    // -4
Math.floor(4.7);     // 4     (round DOWN toward -Infinity)
Math.floor(-4.7);    // -5    <- note the difference from trunc
Math.ceil(4.2);      // 5     (round UP toward +Infinity)
Math.ceil(-4.2);     // -4
Math.round(4.5);     // 5     (round to nearest, .5 goes UP)
Math.round(-4.5);    // -4    <- .5 goes toward +Infinity, so -4.5 becomes -4
Math.round(4.49);    // 4
~~4.7;               // 4     (bitwise trick, only works for 32-bit, avoid)
4.7 | 0;             // 4     (same trick, avoid)
```

---

## 5. Arithmetic operators

```js
10 + 3;    // 13   addition
10 - 3;    // 7    subtraction
10 * 3;    // 30   multiplication
10 / 3;    // 3.3333333333333335   division (always decimal, no integer division)
10 % 3;    // 1    remainder
2 ** 10;   // 1024 exponentiation (ES2016; same as Math.pow(2, 10))
-x;        //      unary negation
+x;        //      unary plus (converts to number)
```

### 5.1 Remainder `%`, not modulo

`%` takes the sign of the **left** operand. For negative numbers this differs from mathematical modulo.

```js
7 % 3;       // 1
-7 % 3;      // -1     <- mathematically mod would be 2
7 % -3;      // 1
5.5 % 2;     // 1.5    (works on decimals)
```

True modulo (always non-negative for positive divisor):

```js
function mod(a, n) {
  return ((a % n) + n) % n;
}
mod(-7, 3);  // 2
```

Common uses of `%`:
- Even/odd: `n % 2 === 0`
- Wrap-around: `(index + 1) % length` cycles through an array
- Extract digits: `n % 10` is the last digit
- Convert units: `157 % 60` is minutes left over from hours

### 5.2 Integer division

There is none. `Math.floor(10 / 3)` or `Math.trunc(10 / 3)` gives 3 (they differ for negatives).

### 5.3 Increment and decrement

```js
let i = 5;
i++;        // i is now 6. The EXPRESSION i++ evaluated to 5 (old value).
++i;        // i is now 7. The EXPRESSION ++i evaluated to 7 (new value).
i--;        // 6
--i;        // 5

let a = 5;
let b = a++;   // b = 5, a = 6   (postfix: use then increment)
let c = ++a;   // c = 7, a = 7   (prefix: increment then use)
```

Style: use `i++` on its own line and never rely on the returned value. If you need the value, write it in two statements.

### 5.4 Compound assignment

```js
x += 5;    // x = x + 5
x -= 5;    // x = x - 5
x *= 2;    // x = x * 2
x /= 2;    // x = x / 2
x %= 3;    // x = x % 3
x **= 2;   // x = x ** 2
```

### 5.5 Precedence

`**` binds tighter than `*` `/` `%`, which bind tighter than `+` `-`. Unary minus binds tighter than `**` on the right but there's a special rule: `-2 ** 2` is a SyntaxError (ambiguous), write `(-2) ** 2` or `-(2 ** 2)`. `**` is right-associative: `2 ** 3 ** 2` is `2 ** 9` = 512. Use parentheses whenever it isn't obvious. Full precedence table in topic 05.

---

## 6. The `Math` object

`Math` is a built-in object with mathematical functions and constants. It is not a constructor; you never write `new Math()`.

### Constants

```js
Math.PI;       // 3.141592653589793
Math.E;        // 2.718281828459045
Math.SQRT2;    // 1.4142135623730951
Math.LN2;      // 0.6931471805599453
```

### Rounding (see §4.6 for sign behaviour)

```js
Math.round(x) Math.floor(x) Math.ceil(x) Math.trunc(x)
```

### Sign and absolute value

```js
Math.abs(-5);        // 5
Math.sign(-5);       // -1   (returns -1, 0, -0, 1, or NaN)
Math.sign(0);        // 0
```

### Powers and roots

```js
Math.pow(2, 10);     // 1024   (prefer 2 ** 10)
Math.sqrt(16);       // 4
Math.cbrt(27);       // 3      (cube root)
Math.hypot(3, 4);    // 5      (√(3² + 4²), works with any number of args)
Math.exp(1);         // 2.718… (e^x)
Math.log(Math.E);    // 1      (natural log, base e)
Math.log10(1000);    // 3
Math.log2(8);        // 3
```

### Min and max

```js
Math.max(3, 7, 2);   // 7
Math.min(3, 7, 2);   // 2
Math.max();          // -Infinity  (no args)
Math.min();          // Infinity
Math.max(...[3, 7, 2]);  // 7   (spread an array into arguments)
Math.max(1, "5");    // 5   (coerces)
Math.max(1, NaN);    // NaN
```

**Gotcha:** `Math.max(array)` is NaN. You must spread. For very large arrays (100k+) spread can overflow the call stack; use `reduce` instead.

### Trigonometry (radians, not degrees)

```js
Math.sin(Math.PI / 2);   // 1
Math.cos(0);             // 1
Math.tan(Math.PI / 4);   // 0.9999999999999999  (floating point)
Math.atan2(y, x);        // angle of point (x, y)
// degrees to radians: deg * Math.PI / 180
```

### Random

`Math.random()` returns a decimal in `[0, 1)`: 0 inclusive, 1 exclusive.

```js
Math.random();                                // e.g. 0.7283…

// Random integer from 0 to n-1:
Math.floor(Math.random() * n);

// Random integer from min to max INCLUSIVE:
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
randomInt(1, 6);   // dice roll

// Random element from array:
arr[Math.floor(Math.random() * arr.length)];
```

**Gotcha:** `Math.round(Math.random() * 6)` is wrong for a dice: 0 and 6 get half the probability of 1–5. Use `floor` with `* 6 + 1`.

`Math.random()` is not cryptographically secure. For tokens, passwords, or anything security-related, use `crypto.getRandomValues()` or `crypto.randomInt()` (Node).

---

## 7. Rounding to decimal places

There's no `Math.round(x, 2)`. Two approaches:

### 7.1 `toFixed(digits)` → string

```js
(3.14159).toFixed(2);     // "3.14"    <- a STRING
(2).toFixed(2);           // "2.00"
(1.005).toFixed(2);       // "1.00"    <- expected "1.01", floating point strikes
(1234.5678).toFixed(0);   // "1235"
```

It returns a **string**, which is what you want for display. If you need a number, wrap in `Number()`. But be careful: `Number((1.005).toFixed(2))` is still 1.

### 7.2 Multiply, round, divide → number

```js
Math.round(3.14159 * 100) / 100;    // 3.14
Math.round(1.005 * 100) / 100;      // 1     <- same floating point problem (1.005*100 = 100.49999…)
```

A more robust version uses exponent notation to avoid the intermediate multiplication error:

```js
function roundTo(value, decimals) {
  return Number(Math.round(value + "e" + decimals) + "e-" + decimals);
}
roundTo(1.005, 2);    // 1.01
roundTo(3.14159, 3);  // 3.142
```

### 7.3 `toPrecision(digits)` → string

Total significant digits, not decimals.

```js
(123.456).toPrecision(4);   // "123.5"
(0.001234).toPrecision(2);  // "0.0012"
(123456).toPrecision(2);    // "1.2e+5"
```

---

## 8. BigInt

For integers beyond 2⁵³. Written with a trailing `n` or via `BigInt()`.

```js
const big = 9007199254740993n;
typeof big;                    // "bigint"
BigInt(123);                   // 123n
BigInt("12345678901234567890"); // 12345678901234567890n
BigInt(1.5);                   // RangeError: not an integer

big + 1n;                      // 9007199254740994n   (exact)
2n ** 100n;                    // 1267650600228229401496703205376n
10n / 3n;                      // 3n     <- integer division, truncates
10n % 3n;                      // 1n
```

Rules:

- **Cannot mix with `number`.** `1n + 1` throws TypeError. Convert explicitly: `1n + BigInt(1)` or `Number(1n) + 1`.
- **No decimals.** Division truncates.
- **Comparison works across types.** `1n == 1` is true, `1n === 1` is false, `2n > 1` is true.
- **No `Math` methods.** `Math.sqrt(4n)` throws. Write your own or convert.
- **`JSON.stringify` throws on BigInt.** Convert to string first.
- Sorting mixed arrays is fine; `typeof` tells them apart.

When to use: database IDs over 2⁵³, cryptography, factorials, exact large arithmetic. When not to: everyday math. BigInt is slower and the mixing rules are annoying.

---

## 9. Checking numbers

```js
Number.isInteger(5);          // true
Number.isInteger(5.0);        // true   (5.0 is the integer 5)
Number.isInteger(5.5);        // false
Number.isInteger("5");        // false  (no coercion)

Number.isFinite(5);           // true
Number.isFinite(Infinity);    // false
Number.isFinite(NaN);         // false
Number.isFinite("5");         // false  (no coercion; global isFinite("5") is true, avoid it)

Number.isSafeInteger(2 ** 53); // false

typeof x === "number" && !Number.isNaN(x)   // "is a usable number"
```

---

## 10. Formatting numbers for display

### `toString(radix)`

```js
(255).toString();      // "255"
(255).toString(16);    // "ff"
(255).toString(2);     // "11111111"
(0.5).toString(2);     // "0.1"
```

### `toLocaleString()` and `Intl.NumberFormat`

Thousand separators, currency, percent, according to a locale.

```js
(1234567.891).toLocaleString();              // "1,234,567.891"  (depends on system locale)
(1234567.891).toLocaleString("en-US");       // "1,234,567.891"
(1234567.891).toLocaleString("de-DE");       // "1.234.567,891"
(1234.5).toLocaleString("en-US", { style: "currency", currency: "USD" });  // "$1,234.50"
(0.256).toLocaleString("en-US", { style: "percent", maximumFractionDigits: 1 }); // "25.6%"
(1234.5678).toLocaleString("en-US", { maximumFractionDigits: 2 }); // "1,234.57"

// Reusable formatter (faster when formatting many numbers):
const fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
fmt.format(99.9);     // "$99.90"
```

Use this for anything a human reads. Never hand-roll thousand separators.

---

## 11. Common patterns

```js
// Clamp a value to a range
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

// Check even/odd
const isEven = n => n % 2 === 0;

// Sum digits of an integer
function sumDigits(n) {
  let sum = 0;
  n = Math.abs(n);
  while (n > 0) {
    sum += n % 10;
    n = Math.floor(n / 10);
  }
  return sum;
}

// Convert seconds to h:m:s
function toHMS(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${h}h ${m}m ${s}s`;
}

// Percentage
const pct = (part, whole) => (part / whole) * 100;

// Linear interpolation
const lerp = (a, b, t) => a + (b - a) * t;

// Average
const avg = nums => nums.reduce((a, b) => a + b, 0) / nums.length;
```

---

## 12. Common mistakes

- `0.1 + 0.2 === 0.3` → false. Compare with tolerance or work in integers.
- `Math.max(arr)` → NaN. Spread: `Math.max(...arr)`.
- `parseInt` without radix. Always `parseInt(s, 10)`.
- `arr.map(parseInt)` → wrong. Use `arr.map(Number)`.
- `x === NaN` → always false. Use `Number.isNaN(x)`.
- `toFixed` returns a string. Doing math on it concatenates.
- `Math.round(Math.random() * n)` for random ints: biased. Use `Math.floor`.
- `Math.floor(-4.5)` is -5, not -4. Use `Math.trunc` if you want to just drop the decimal.
- `1n + 1` → TypeError. Convert explicitly.
- `5.toFixed(2)` → SyntaxError. Wrap: `(5).toFixed(2)`.
- Using `%` for negative numbers expecting modulo. Use the `mod` helper.
- Dividing by zero silently gives Infinity. Check the divisor.

---

## 13. Cheat sheet

```
Literals:   42  3.14  1e3  1_000_000  0xFF  0o17  0b1010
Special:    Infinity  -Infinity  NaN  (typeof NaN === "number", NaN !== NaN)
Limits:     Number.MAX_SAFE_INTEGER (2^53-1)  Number.EPSILON  MAX_VALUE  MIN_VALUE

To number:  Number(s)  +s  parseInt(s, 10)  parseFloat(s)
Check:      Number.isNaN  Number.isInteger  Number.isFinite  Number.isSafeInteger

Round:      Math.round  floor  ceil  trunc   (to decimals: toFixed(n) -> string)
Misc:       Math.abs  sign  min  max  pow  sqrt  cbrt  hypot  random
Random int: Math.floor(Math.random() * (max - min + 1)) + min

Operators:  + - * / % **   ++ --   += -= *= /= %= **=
Remainder:  a % b takes sign of a.  True mod: ((a % n) + n) % n

BigInt:     123n  BigInt(x)   no mixing with number, no decimals, no Math

Format:     n.toString(radix)  n.toFixed(d)  n.toPrecision(d)
            n.toLocaleString(locale, options)  new Intl.NumberFormat(...)
```

---

## 14. Exercises

### Beginner

1. **Arithmetic.** Compute and print: the area of a circle with radius 7, 2 to the power 16, the remainder of 100 divided by 7, and 17 divided by 5 rounded down.
2. **Even or odd.** For each number in the list provided, print whether it is even or odd using `%`.
3. **Conversions.** Convert `"42"`, `"42.9px"`, `"abc"`, and `""` using `Number`, `parseInt`, and `parseFloat`. Print a table of the results.
4. **Minutes.** Convert 500 minutes into hours and minutes. Print "8 hours 20 minutes".
5. **Dice.** Write `rollDie()` returning a random integer 1–6. Roll it 10 times and print the results.

### Intermediate

6. **Float trap.** Demonstrate three different calculations where floating point gives an "unexpected" result. Then show the correct way to compare each.
7. **Rounding function.** Implement `roundTo(value, decimals)` that returns a number (not string) and handles `1.005` → `1.01` correctly.
8. **Random in range.** Implement `randomInt(min, max)` (inclusive) and `randomFloat(min, max)`. Verify `randomInt(1, 3)` produces all three values roughly equally over 10,000 calls by counting.
9. **Digit operations.** Write functions `digitCount(n)`, `sumDigits(n)`, `reverseNumber(n)` (e.g. 1234 → 4321) using only arithmetic (no string conversion).
10. **NaN hunting.** Given an array mixing numbers, strings, `null`, `undefined`, and `NaN`, write a function that returns only the values that are usable numbers (finite, not NaN).
11. **Formatting.** Format 1234567.891 as: US currency, German plain number, a percentage (given it's 0.891), and with exactly 2 decimals and thousand separators.

### Advanced

12. **Safe integer boundary.** Show, with code, that `Number.MAX_SAFE_INTEGER + 1 === Number.MAX_SAFE_INTEGER + 2`. Explain in a comment why in terms of the 52-bit significand. Then do the same calculation correctly with BigInt.
13. **Money.** Write a tiny money module that stores amounts as integer cents. Implement `add`, `multiply` (by a decimal rate, rounded to nearest cent), and `format` (returns `"$12.34"`). Show that adding 0.1 + 0.2 dollars gives exactly 0.3.
14. **True modulo.** Implement `mod(a, n)` that behaves like mathematical modulo for negatives. Use it to implement `wrapIndex(i, length)` for cycling through an array backwards and forwards, then demonstrate with a circular buffer.
15. **Base conversion.** Implement `toBase(n, base)` and `fromBase(str, base)` for bases 2–36 **without** using `toString(radix)` or `parseInt`. Verify against the built-ins.
16. **Statistics.** Given an array of numbers, compute mean, median, mode, variance, and standard deviation. Handle empty arrays and arrays with multiple modes.
17. **Floating point explorer.** Write a function that, given a number, prints its exact decimal expansion (hint: `toPrecision(21)` or `toFixed(20)`), and use it to show what `0.1`, `0.2`, and `0.3` really are. Then explain in a comment why `0.1 + 0.2 !== 0.3` but `0.5 + 0.25 === 0.75`.

---

# Expert layer

## 15. IEEE 754 binary64, bit by bit

### 15.1 The three fields

A number is 64 bits: **1 sign bit**, an **11-bit exponent** stored with a **bias of 1023**, and a **52-bit fraction** (the mantissa). For normal numbers the value is

```
(-1)^sign × 1.fraction (in binary) × 2^(exponent − 1023)
```

The leading `1.` is **implicit** (not stored), which is how 52 stored bits give 53 bits of precision. `index.js` decodes real values with a `DataView`:

| Value | Sign | Exponent (stored, unbiased) | Fraction (first bits) | Kind |
|-------|------|-----------------------------|-----------------------|------|
| `1` | 0 | `01111111111` (1023, 0) | `000000…` | normal |
| `2` | 0 | `10000000000` (1024, 1) | `000000…` | normal |
| `0.5` | 0 | `01111111110` (1022, −1) | `000000…` | normal |
| `0.1` | 0 | `01111111011` (1019, −4) | `100110011001…` (repeats forever, then rounded) | normal |
| `-0` | **1** | `00000000000` | `000000…` | zero |
| `Infinity` | 0 | `11111111111` (all ones) | `000000…` | infinity |
| `NaN` | 0 | `11111111111` (all ones) | `100000…` (any non-zero fraction) | NaN |
| `2**53` | 0 | `10000110100` (1076, 53) | `000000…` | normal |
| `Number.MIN_VALUE` | 0 | `00000000000` | `000…001` | **subnormal** |
| `Number.MAX_VALUE` | 0 | `11111111110` (2046, 1023) | `111111…` | normal |

Reading the table:

- **Exponent all zeros** means zero or a **subnormal** (denormal) number: the implicit leading bit becomes `0`, which lets values fade gradually toward zero instead of jumping. `Number.MIN_VALUE` (`5e-324`) is `2**-1074`, the smallest subnormal; the smallest *normal* number is `2**-1022` ≈ `2.2250738585072014e-308`. Arithmetic on subnormals can be much slower on some CPUs.
- **Exponent all ones** means `Infinity` (fraction zero) or `NaN` (fraction non-zero). There are about 2⁵³ different NaN bit patterns; JavaScript exposes only one NaN *value*, and V8 writes the canonical pattern `7ff8000000000000` (✔). Typed arrays can observe other patterns, but `Number.isNaN` treats them all alike.
- The sign bit is separate, which is why `-0` exists (topic 02 §14.1).

### 15.2 What `0.1` really is

`toFixed` can print up to 100 digits, enough to show the exact binary value (✔):

```
0.1       is stored as 0.1000000000000000055511151231257827021181583404541015625
0.2       is stored as 0.2000000000000000111022302462515654042363166809082031250
0.3       is stored as 0.2999999999999999888977697537484345957636833190917968750
0.1 + 0.2 is         0.3000000000000000444089209850062616169452667236328125000
```

`0.1` and `0.2` are both stored slightly **high**; their sum, rounded to the nearest double, lands one step above the double nearest to `0.3` (which is stored slightly **low**). Every finite double is an exact binary fraction, so every one has an exact, finite decimal expansion; it is just long. Fractions whose denominators are powers of two (`0.5`, `0.25`, `0.375`) are exact, which is why `0.5 + 0.25 === 0.75`.

### 15.3 Spacing: ulp, `EPSILON`, and the safe-integer limit

Between any two consecutive doubles there is a gap called one **ulp** (unit in the last place). `index.js` computes it by incrementing the 64-bit pattern (`nextUp`):

| Around | Gap to the next double |
|--------|------------------------|
| 1 | `2.220446049250313e-16` (= `Number.EPSILON`, ✔) |
| 1e6 | `1.1641532182693481e-10` |
| 2⁵² | `1` |
| 2⁵³ | `2` (so `2**53 + 1 === 2**53`, ✔) |
| 1e300 | `1.487016908477783e+284` |

The gap **doubles every time the exponent goes up by one**. That is the real meaning of "integers are exact up to 2⁵³": from 2⁵³ on, the gap is 2, so odd integers cannot be represented. It also means `Number.EPSILON` is the right tolerance only for values near 1:

```js
const nearlyEqual = (a, b, rel = 1e-9, abs = 1e-12) =>
  Math.abs(a - b) <= Math.max(rel * Math.max(Math.abs(a), Math.abs(b)), abs);

nearlyEqual(0.1 + 0.2, 0.3);    // true
nearlyEqual(1e20 + 1e5, 1e20);  // true  (1e5 is negligible at that magnitude)
nearlyEqual(1, 1.0001);         // false
```

A **relative** tolerance scales with the size of the numbers; an **absolute** floor handles values near zero, where relative error explodes. Choose both from the problem's real precision (pixels, cents, millimetres), not from `EPSILON`.

---

## 16. Number to string: the exact rules

### 16.1 Shortest round-trip

`String(x)` (and `console.log`, template literals, `toString()`) prints the **shortest decimal string that converts back to exactly the same double**. That is why `0.1` prints as `0.1` even though the stored value is not 0.1, and why `0.1 + 0.2` prints as `0.30000000000000004`: no shorter decimal maps back to that double (✔ `Number(String(x)) === x`). Engines implement this with algorithms such as Grisu and Ryū.

### 16.2 When exponent notation appears

| Value | `String(value)` |
|-------|-----------------|
| `1e20` | `100000000000000000000` |
| `1e21` | `1e+21` |
| `123456789012345680000` | `123456789012345680000` |
| `1e-6` | `0.000001` |
| `1e-7` | `1e-7` |

The rule: magnitudes **≥ 10²¹** or **< 10⁻⁶** use exponent notation. This silently breaks code that builds strings from numbers and parses them back with `parseInt` (§17).

### 16.3 The formatting methods' limits

- `toFixed(d)`: `d` from 0 to 100 (`toFixed(101)` throws `RangeError`); for values ≥ 1e21 it gives up and returns `String(x)` (✔ `(1e21).toFixed(2)` is `"1e+21"`).
- `toPrecision(p)`: `p` from 1 to 100; switches to exponent notation when the exponent is outside the precision (`(123456).toPrecision(2)` is `"1.2e+5"`).
- `toExponential(d)`: always exponent form (`(123456).toExponential(3)` is `"1.235e+5"`).
- `toString(radix)`: radix 2–36 (else `RangeError`), works on fractions and negatives (`(-255.5).toString(16)` is `"-ff.8"`, `(0.1).toString(2)` shows the repeating pattern `0.000110011001100…01101`, rounded at the 53rd significant bit).

---

## 17. String to number: the exact grammars

`index.js` runs 21 inputs through each parser:

| Input | `Number(s)` | `parseInt(s, 10)` | `parseInt(s)` | `parseFloat(s)` |
|-------|-------------|-------------------|---------------|-----------------|
| `"42"`, `" \n42\t "`, `"+42"`, `"00042"` | 42 | 42 | 42 | 42 |
| `""`, `"   "` | **0** | NaN | NaN | NaN |
| `"0x10"` | 16 | **0** | **16** | 0 |
| `"0b101"`, `"0o17"` | 5, 15 | 0 | 0 | 0 |
| `"-0x10"` | **NaN** | -0 | -16 | -0 |
| `"1_000"` | NaN | 1 | 1 | 1 |
| `"1e3"` | 1000 | **1** | 1 | 1000 |
| `".5"` | 0.5 | NaN | NaN | 0.5 |
| `"Infinity"` | Infinity | NaN | NaN | Infinity |
| `"infinity"` | NaN | NaN | NaN | NaN |
| `"12px"` | NaN | 12 | 12 | 12 |
| `"1.2.3"` | NaN | 1 | 1 | 1.2 |
| `"٤٢"` (Arabic-Indic digits) | NaN | NaN | NaN | NaN |

The grammars behind it:

- **`Number(s)`** (StringToNumber) trims whitespace (including newlines, tabs and no-break spaces), then requires the **entire** remainder to be a numeric literal: decimal with optional exponent, `0x`/`0b`/`0o` prefixes (but **not** with a sign), `Infinity` (case-sensitive). The empty string is `0`. Numeric separators (`1_000`) are **not** allowed in strings, only in source code.
- **`parseInt(s, radix)`** converts its argument **to a string first**, trims leading whitespace, reads an optional sign, then as many digits valid in the radix as it can and **stops at the first invalid character**. With no radix it auto-detects `0x` only. It never understands exponents or fractions: `"1e3"` is `1`.
- **`parseFloat(s)`** reads the longest prefix that is a decimal literal (with exponent, `Infinity`), ignoring the rest. No hex.
- Non-ASCII digits are never understood by any of them. Locale-formatted input (`"1.234,5"`) needs explicit handling (§23).

The famous traps, each explained by those rules:

- `parseInt(0.0000005)` is `5`, because `String(0.0000005)` is `"5e-7"` (§16.2).
- `parseInt(null, 36)` is `1112745`: the string `"null"` read in base 36.
- `["1", "2", "3"].map(parseInt)` is `[1, NaN, NaN]`: `map` passes `(value, index)`, so the calls are `parseInt("2", 1)` (invalid radix) and `parseInt("3", 2)` (3 is not a binary digit).
- `Number` of objects goes through `ToPrimitive`: `Number([])` is `0` (`""`), `Number([5])` is `5`, `Number([1, 2])` is `NaN` (`"1,2"`), `Number(new Date(0))` is `0`, an object with `valueOf` returns what it returns.
- `Number(1n)` converts (`Number(2n ** 64n)` rounds to `18446744073709552000`), but unary `+1n` throws `TypeError: Cannot convert a BigInt value to a number`: `+` is reserved for the "convert to number" operation and BigInt opts out so that `asm.js`-style code stays correct.

**Rule of thumb:** validate with a regular expression for the format you accept, then convert with `Number`. `parseInt`/`parseFloat` are for extracting a number from the *start* of a string (`"12px"`), nothing else.

---

## 18. Arithmetic semantics and error accumulation

### 18.1 Floating-point arithmetic is not real arithmetic

Every operation rounds its exact result to the nearest double (ties to even), so the usual algebraic laws fail:

- **Not associative**: `(0.1 + 0.2) + 0.3` is `0.6000000000000001`; `0.1 + (0.2 + 0.3)` is `0.6`.
- **Catastrophic cancellation**: subtracting nearly equal numbers destroys the significant digits that were lost earlier. `(1e16 + 1) - 1e16` is `0` because `1e16 + 1` was already rounded back to `1e16` (the gap there is 2).
- **Error accumulates**: summing `0.1` a million times gives `100000.00000133288`.

**Compensated summation** carries the lost low-order bits in a separate variable:

| Method | One million `0.1`s | `[1e16, 1, -1e16]` (true sum 1) |
|--------|--------------------|---------------------------------|
| naive left-to-right `reduce` | `100000.00000133288` | `0` |
| sort by magnitude, then sum | (not shown) | `0` |
| **Kahan** | `100000` | `0` |
| **Neumaier** (improved Kahan) | `100000` | **`1`** |

Kahan fails on the second input because the large term comes *after* the running sum; Neumaier compensates whichever operand is smaller. `Math.sumPrecise` (an exact-sum proposal) is not in Node 24 yet (✔ `false`). For statistics, finance or physics that sum many values, use compensated summation or integers.

### 18.2 Operators, precisely

- `%` takes the **sign of the dividend** and works on fractions: `-5 % 2` is `-1`, `5 % -2` is `1`, `5.5 % 2` is `1.5`, `-0 % 5` is `-0`, `x % 0` is `NaN`, `Infinity % 2` is `NaN`, `5 % Infinity` is `5`.
- `**` is **right-associative** (`2 ** 3 ** 2` is `512`), and `-2 ** 2` is a **SyntaxError** (the language refuses to guess whether you mean `(-2) ** 2` or `-(2 ** 2)`). A negative base with a fractional exponent is `NaN`: `(-8) ** (1/3)` is `NaN`, `Math.cbrt(-8)` is `-2`.
- `0 ** 0` is `1`, `NaN ** 0` is `1`, but `1 ** Infinity` is `NaN` (differs from C's `pow`, where it is 1).

### 18.3 Bitwise operators convert to 32-bit integers

`|`, `&`, `^`, `~`, `<<`, `>>` apply **ToInt32**: drop the fraction, then wrap modulo 2³² into the signed range. `>>>` applies **ToUint32**.

| Expression | Result | Why |
|-----------|--------|-----|
| `3.9 \| 0`, `-3.9 \| 0` | `3`, `-3` | truncation toward zero |
| `2**31 \| 0` | `-2147483648` | wraps into the sign bit |
| `(2**32 + 5) \| 0` | `5` | modulo 2³² |
| `~~1e10` | `1410065408` | `Math.trunc(1e10)` is `10000000000` |
| `-1 >>> 0` | `4294967295` | unsigned view of all ones |
| `1 << 31`, `1 << 32` | `-2147483648`, `1` | shift counts are taken modulo 32 |

So `x | 0` and `~~x` are **not** safe replacements for `Math.trunc` outside ±2³¹. Their legitimate uses: real bit manipulation (flags, hashing, colour channels), and hints in hot numeric code. `Math.imul(a, b)` multiplies as 32-bit integers (`Math.imul(0x7fffffff, 2)` is `-2`), `Math.clz32` counts leading zero bits, `Math.fround` rounds to 32-bit float precision (`Math.fround(0.1)` is `0.10000000149011612`, what a `Float32Array` or a GPU would store).

### 18.4 `Math` functions that exist for accuracy

| Naive | Accurate | Observed |
|-------|----------|----------|
| `Math.sqrt(a*a + b*b)` | `Math.hypot(a, b)` | with `1e200`: `Infinity` vs `1.414213562373095e+200` (no intermediate overflow) |
| `Math.exp(x) - 1` | `Math.expm1(x)` | at `1e-10`: `1.000000082740371e-10` vs `1.00000000005e-10` |
| `Math.log(1 + x)` | `Math.log1p(x)` | at `1e-17`: `0` vs `1e-17` |

Also: the spec lets `Math.sin`, `Math.exp`, `Math.pow` and friends be *approximations* whose last bits may differ between engines and platforms. Do not build lockstep multiplayer simulations or cross-machine hashes on them; use integer or fixed-point arithmetic for anything that must be bit-identical everywhere.

---

## 19. Rounding, every mode

### 19.1 The built-ins disagree on halves

| x | `Math.round` | `toFixed(0)` | `trunc` | `floor` | `ceil` | `Intl` default (halfExpand) | `Intl` halfEven |
|---|---|---|---|---|---|---|---|
| -2.5 | **-2** | -3 | -2 | -3 | -2 | -3 | -2 |
| -1.5 | **-1** | -2 | -1 | -2 | -1 | -2 | -2 |
| -0.5 | **-0** | -1 | -0 | -1 | -0 | -1 | **-0** |
| 0.5 | 1 | 1 | 0 | 0 | 1 | 1 | 0 |
| 1.5 | 2 | 2 | 1 | 1 | 2 | 2 | 2 |
| 2.5 | 3 | 3 | 2 | 2 | 3 | 3 | **2** |

- `Math.round` rounds halves **toward +∞** ("half up"), so negative halves go *toward zero*. It is not symmetric, and `Math.round(-0.5)` is `-0`.
- `toFixed` and `Intl.NumberFormat`'s default round halves **away from zero** ("half expand", what people learn at school).
- **Half-even** ("banker's rounding") rounds halves to the even neighbour, so rounding errors cancel out over many values; it is the IEEE default and common in finance and statistics. `Intl.NumberFormat` supports `roundingMode` values `ceil`, `floor`, `expand`, `trunc`, `halfCeil`, `halfFloor`, `halfExpand` (default), `halfTrunc`, `halfEven`. Note it formats `-0.5` half-even as `"-0"`.

### 19.2 `toFixed` rounds the binary value, `Intl` rounds the decimal

```
(1.005).toFixed(2) = 1.00   because 1.005 is stored as 1.0049999999999998934185896
(1.255).toFixed(2) = 1.25   because 1.255 is stored as 1.2549999999999998934185896
(8.335).toFixed(2) = 8.34   because 8.335 is stored as 8.3350000000000008526512829
(8.345).toFixed(2) = 8.35   because 8.345 is stored as 8.3450000000000006394884622
(0.125).toFixed(2) = 0.13   because 0.125 is exact; the tie goes away from zero
```

So whether a "5" rounds up depends on which side of the decimal the binary approximation fell, which looks random. `Intl.NumberFormat` works from the shortest decimal representation instead (`1.005` to two places is `"1.01"`, ✔), which matches human expectations. It also supports **`roundingIncrement`** for cash rounding (`1.23` to the nearest 0.05 is `"1.25"`, ✔), used in countries without small coins.

For computation (not display), round once, at a well-defined point, with an explicit mode, on integers (minor units, §22).

---

## 20. Randomness

### 20.1 `Math.random` is a fast, predictable PRNG

V8 implements `Math.random` with **xorshift128+**: fast, good statistical quality, but **not cryptographically secure**. Its internal state can be reconstructed from a handful of outputs, after which every future value is predictable, and it cannot be seeded. Never use it for tokens, passwords, IDs that must be unguessable, lotteries, or shuffling anything with money attached.

| Need | Use |
|------|-----|
| unpredictable integer in a range | `crypto.randomInt(min, max)` (Node; unbiased, max exclusive) |
| unpredictable bytes | `crypto.getRandomValues(new Uint32Array(n))` (browsers and Node) |
| unique id | `crypto.randomUUID()` (version 4: 122 random bits) |
| reproducible "random" for tests, simulations, procedural content | a **seeded** PRNG such as mulberry32 (✔ same seed, same sequence: `0.601104 0.448291 0.852466` twice) |

### 20.2 Modulo bias

Mapping random bytes to a range with `%` is biased unless the range divides the source evenly. `index.js` counts it: with `byte % 100`, each of 0–55 can be produced **3** ways and each of 56–99 only **2** ways, a **50%** bias. Unbiased methods reject values above the largest multiple of the range and draw again; `crypto.randomInt` does this for you. `Math.floor(Math.random() * n)` has a tiny bias too (2⁵³ is not a multiple of most `n`), negligible for games and UI.

### 20.3 Shuffling

Fisher–Yates is the only correct simple shuffle: walk from the end, swap each element with a random earlier-or-same position. The popular `arr.sort(() => Math.random() - 0.5)` is **badly biased**, because sort algorithms assume a consistent comparator. 60,000 shuffles of `["a", "b", "c"]` (six permutations, 10,000 each expected):

| | bca | abc | cab | acb | cba | bac |
|---|---|---|---|---|---|---|
| Fisher–Yates | 10122 | 9998 | 9868 | 9928 | 10111 | 9973 |
| `sort(() => random - 0.5)` | 3700 | **22498** | 3740 | 3813 | **18807** | 7442 |

The broken version leaves the array in its original order more than twice as often as it should. This exact bug shipped in a browser-choice ballot screen in 2010.

```js
function shuffle(arr, rand = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
```

---

## 21. BigInt in depth

- **Division truncates toward zero** (`-7n / 2n` is `-3n`) and the remainder takes the dividend's sign (`-7n % 2n` is `-1n`). Division by `0n` throws `RangeError: Division by zero` instead of returning `Infinity`.
- **Fixed-width arithmetic**: `BigInt.asIntN(64, x)` and `BigInt.asUintN(64, x)` wrap to a two's-complement width, emulating `int64`/`uint64` (`asIntN(64, 2n ** 63n)` is `-9223372036854775808n`, `asUintN(64, -1n)` is `18446744073709551615n`, `asUintN(8, 257n)` is `1n`). `BigInt64Array`/`BigUint64Array` store 64-bit integers and wrap the same way.
- **Missing operations**: no `>>>` (`TypeError: BigInts have no unsigned right shift`), no unary `+`, no `Math` functions, no implicit mixing with `number` in arithmetic. Comparisons do mix (`2n > 1`), and `Array.prototype.sort` works with a comparator that uses `<`/`>` rather than subtraction (subtraction would mix types).
- **Conversions**: `BigInt(1e21)` is the double's exact value (`1000000000000000000000n`); `BigInt(1.5)` and `BigInt("1.5")` throw; `BigInt(" 42 ")` trims; `BigInt("0x1f")` accepts prefixes.
- **Cost**: in `index.js`, two million additions took about 15× longer with BigInt than with numbers. Use BigInt where you need it (64-bit IDs, cryptography, exact large arithmetic), not as a general integer type.

### 21.1 Big integers in JSON

JSON has no integer size limit; JavaScript's parser converts to doubles and silently loses precision:

```js
JSON.parse('{"id": 9007199254740993, "orderId": 1234567890123456789}');
// { id: 9007199254740992, orderId: 1234567890123456800 }   ← both wrong
```

This is a real-world bug: database and payment IDs above 2⁵³ are common (Twitter's API added `id_str` fields for exactly this reason). Fixes, best first:

1. **Send them as strings** from the server. IDs are labels, not quantities.
2. **Source text access** (✔ supported in Node 24): `JSON.parse`'s reviver receives a third argument whose `source` is the original text of the value, so it can build a BigInt from the exact digits:
   ```js
   JSON.parse(text, (key, value, context) =>
     typeof value === "number" && !Number.isSafeInteger(value) ? BigInt(context.source) : value);
   // { id: 9007199254740993n, orderId: 1234567890123456789n }
   ```
   And `JSON.rawJSON(str)` lets `JSON.stringify` emit a raw number: `JSON.stringify({ id: 9007199254740993n }, (k, v) => typeof v === "bigint" ? JSON.rawJSON(v.toString()) : v)` gives `{"id":9007199254740993}`.
3. Without that, `JSON.stringify` throws `TypeError: Do not know how to serialize a BigInt`; add a `toJSON` method or a replacer that converts to strings.

---

## 22. Money, properly

- **Store integer minor units** (cents) as numbers, safe up to ±2⁵³ (about 90 trillion dollars in cents), or as BigInt beyond that. Never store money as a float.
- **Minor units differ by currency**: `Intl.NumberFormat(...).resolvedOptions().maximumFractionDigits` gives USD 2, **JPY 0**, **KWD 3**, **BHD 3**, CLF 4 (✔). Hard-coding "divide by 100" is a bug for a third of the world's currencies.
- **Allocation must conserve the total.** Splitting $100.00 three ways by rounding each share loses a cent (`99.99`); the **largest remainder** method gives `[3334, 3333, 3333]`, summing to `10000` (✔). The same applies to discounts across cart lines and tax across items.
- **Percentages**: compute on integers and round once with an explicit rule (`Math.round(1999 * 0.2)` is `400` cents of sales tax), never `19.99 * 0.2` (`3.9979999999999998`).
- **Rounding mode** is a business rule: half-up for prices in most retail, half-even in some accounting, always down for interest owed to the customer in some jurisdictions. Name it in code.
- **Exchange rates** have more decimal places than currencies; keep them as decimal strings or scaled integers and round only the final amount.
- **Libraries**: `decimal.js` / `big.js` (arbitrary-precision decimals), `dinero.js` (money objects with currency and allocation). A native `Decimal` type has been discussed at TC39 for years; until it ships, integers or a library are the answer.

---

## 23. `Intl.NumberFormat` beyond the basics

Run in `index.js`:

| Options | Input | Output |
|---------|-------|--------|
| `en-GB`, `notation: "compact"` | 1234567 | `1.2m` |
| ... `compactDisplay: "long"` | 1234567 | `1.2 million` |
| `notation: "engineering"` | 123456 | `123.456E3` |
| `notation: "scientific"`, `maximumSignificantDigits: 3` | 123456 | `1.23E5` |
| `style: "unit"`, `unit: "kilometer-per-hour"`, `unitDisplay: "long"` (en-GB) | 50 | `50 kilometres per hour` |
| `style: "unit"`, `unit: "kilobyte"`, `unitDisplay: "narrow"` | 512 | `512kB` |
| `style: "percent"`, `signDisplay: "always"` | 0.042 | `+4%` |
| `currency: "USD"`, `currencySign: "accounting"` | -12.5 | `($12.50)` |
| `currency: "EUR"`, `currencyDisplay: "name"` (en-GB) | 3 | `3.00 euros` |
| `en-IN` | 1234567.89 | `12,34,567.89` (lakh/crore grouping) |
| `de-CH` | 1234567.89 | `1'234'567.89` |
| `fr-FR` | 1234567.89 | `1 234 567,89` |
| `ar-EG` | 1234567.89 | `١٬٢٣٤٬٥٦٧٫٨٩` (Arabic-Indic digits) |
| `minimumIntegerDigits: 3` | 7 | `007` |
| `useGrouping: false` | 1234567 | `1234567` |
| `maximumSignificantDigits: 2` | 0.012345 | `0.012` |

More tools:

- **`formatRange(10, 25)`** → `$10 – $25` with locale-correct range punctuation.
- **`formatToParts(1234.5)`** (de-DE, EUR) → `integer:"1" group:"." integer:"234" decimal:"," fraction:"50" literal:" " currency:"€"`: style each part separately (smaller currency symbol, coloured decimals) without parsing strings.
- **Invisible characters**: French grouping uses **U+202F, NARROW NO-BREAK SPACE** (✔ code points `31 202f 32 33 34 2c 35`), and the literal between number and `€` is a no-break space. Tests that compare against `"1 234,5"` typed with an ordinary space fail. Compare against the formatter's own output, or normalise whitespace, or use `formatToParts` (topic 24 hit this).
- **Parsing is not provided.** To read localised input, derive the group and decimal separators from `formatToParts` and normalise (✔ `parseLocaleNumber("1.234,5", "de-DE")` is `1234.5`). Prefer `<input type="number">` or separate fields where you can.
- **Performance**: `toLocaleString(locale, options)` creates a formatter every call. 20,000 calls took **403 ms**, versus **6 ms** reusing one `Intl.NumberFormat` (✔, about 65×). Create formatters once per locale and option set.
- `resolvedOptions()` tells you what the formatter actually chose (locale after negotiation, digits, rounding), which is useful when a locale is not available and fell back.

---

## 24. Expert cheat sheet

```
IEEE 754     1 sign · 11 exponent (bias 1023) · 52 fraction (+ implicit 1) → 53-bit precision
             exponent 0 → zero/subnormal (MIN_VALUE = 2**-1074) · exponent 2047 → Infinity/NaN · canonical NaN 7ff8…
             ulp doubles with each power of two: 2.2e-16 at 1, 1 at 2**52, 2 at 2**53 → odd integers lost
             (x).toFixed(55) shows the exact stored value · compare with relative + absolute tolerance, not EPSILON alone
to string    shortest round-trip · exponent form when |x| >= 1e21 or < 1e-6 · toFixed 0–100 and ≥1e21 → String(x)
             toString(radix 2–36) works on fractions
to number    Number: whole string, trims, 0x/0b/0o unsigned, "" → 0, no separators, "Infinity" only
             parseInt: String() first, prefix digits, stops at junk, no exponent ("1e3" → 1), map(parseInt) breaks
             parseFloat: decimal prefix · none understand non-ASCII digits or locale separators
arithmetic   not associative · cancellation · Kahan, Neumaier (handles [1e16, 1, -1e16]) · Math.sumPrecise not yet in Node 24
             % sign of dividend · ** right-assoc, -2 ** 2 SyntaxError, (-8) ** (1/3) NaN → Math.cbrt · 1 ** Infinity NaN
             bitwise → Int32 (2**31 | 0 negative, ~~1e10 wrong) · >>> 0 → Uint32 · shifts mod 32 · imul clz32 fround
             hypot, expm1, log1p for accuracy · Math.sin etc. may differ across engines
rounding     Math.round: half toward +∞ (-2.5 → -2, -0.5 → -0) · toFixed / Intl default: half away from zero
             Intl roundingMode: halfEven, halfTrunc, trunc, ceil, floor, expand… · roundingIncrement: 5 for cash
             toFixed rounds the binary value (1.005 → 1.00, 8.335 → 8.34) · Intl rounds the decimal (1.005 → 1.01)
random       Math.random: xorshift128+, predictable, unseedable · crypto.randomInt / getRandomValues / randomUUID
             % causes modulo bias · seeded PRNG (mulberry32) for tests · Fisher–Yates; never sort(() => random - 0.5)
BigInt       truncating division, / 0n throws · asIntN/asUintN(64) · no >>>, no unary +, no Math · ~15× slower here
JSON         big integers lose precision → send strings · reviver context.source → BigInt · JSON.rawJSON for output
money        integer minor units · digits per currency (JPY 0, KWD 3) · largest-remainder allocation · round once, by rule
Intl         compact, engineering, unit, accounting, signDisplay, formatRange, formatToParts · fr uses U+202F
             reuse formatters (toLocaleString with options ≈ 65× slower) · resolvedOptions() · no built-in parsing
```

---

## 25. Expert exercises

18. **Decode and encode.** Write `decodeDouble(x)` returning `{ sign, exponent, fraction, kind }` and `encodeDouble({ sign, exponent, fraction })` returning the number, using `DataView`. Round-trip 10,000 random doubles (from random 64-bit patterns, including NaNs and subnormals) and prove the round trip is exact for every non-NaN value.
19. **nextUp / nextDown.** Implement `nextUp(x)` and `nextDown(x)` for *all* doubles, including negatives, zero, `-0`, `MAX_VALUE` and subnormals. Use them to print the exact interval of real numbers that round to `0.1`.
20. **Shortest representation.** Without using `String(x)`, write `shortest(x)` that finds the shortest decimal string that round-trips (try increasing `toPrecision` from 1 to 17). Verify it agrees with `String(x)` for 100,000 random doubles. Explain why 17 significant digits always suffice.
21. **A strict number parser.** Write `parseNumberStrict(text, { allowExponent, allowSign, decimals, locale })` that rejects everything `Number` would silently accept that you do not want (`""`, whitespace-only, hex, `Infinity`), accepts locale separators via `formatToParts`, and returns a number or throws a descriptive error. Test it against every row of §17's table.
22. **Summation shoot-out.** Implement naive, sorted, pairwise (recursive halves), Kahan and Neumaier summation. Build inputs that defeat each of the first four. Measure accuracy against an exact BigInt-based sum (scale inputs to integers) and time each on a million values.
23. **Rounding library.** Implement `round(value, decimals, mode)` for all nine `Intl` rounding modes, working on the decimal string (`String(value)` or `toPrecision(17)`) rather than on the binary value, so that `round(1.005, 2, "halfExpand")` is `1.01`. Cross-check thousands of random inputs against `Intl.NumberFormat`'s formatted output.
24. **Unbiased random.** Implement `randomIntUnbiased(min, max)` on top of `crypto.getRandomValues` using rejection sampling. Run a chi-squared test over a million draws for a range that does not divide 2³² (for example 1..100) and compare against `bytes % 100`.
25. **Shuffle audit.** Generalise the shuffle tally to arrays of length 4 (24 permutations) and run 240,000 shuffles of each implementation: Fisher–Yates, `sort(() => random - 0.5)`, and "swap each element with any random index" (the naive variant). Show the distributions and explain where each bias comes from.
26. **int64 calculator.** Using `BigInt.asIntN(64, …)`, implement 64-bit signed `add`, `mul`, `div` (truncating), `shr` (arithmetic) and `ushr` (logical, via `asUintN`) that wrap exactly like Java's `long`. Test overflow boundaries.
27. **Safe JSON.** Write `parseJsonWithBigInts(text)` that keeps integers beyond 2⁵³ exact (using the reviver's `context.source`), and `stringifyJsonWithBigInts(value)` that writes BigInts as raw JSON numbers (`JSON.rawJSON`). Round-trip a payload of order IDs and prove nothing changed.
28. **Money module.** Build `Money` with currency-aware minor units (via `resolvedOptions`), `add`, `subtract`, `multiply(rate, roundingMode)`, `allocate(ratios)` using largest remainder, and `format(locale)`. Test that allocating $100 by ratios `[1, 1, 1]`, `[70, 20, 10]` and `[1, 2]` always sums exactly, and that JPY never gets decimals.
29. **Format explorer.** Build a CLI that takes a number and prints it in 10 locales and 10 option sets (currency, compact, unit, percent, accounting, significant digits), marking every output that contains a non-ASCII space or digit, with its code point.

---

## Further reading

- IEEE 754 explained interactively: https://float.exposed/
- "What Every Computer Scientist Should Know About Floating-Point Arithmetic" (Goldberg): https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html
- ECMAScript Number type and `Number::toString`: https://tc39.es/ecma262/#sec-ecmascript-language-types-number-type
- V8 blog, "There's Math.random(), and then there's Math.random()": https://v8.dev/blog/math-random
- JSON.parse source text access proposal: https://github.com/tc39/proposal-json-parse-with-source
- MDN `Intl.NumberFormat`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat
- Kahan summation: https://en.wikipedia.org/wiki/Kahan_summation_algorithm
- MDN Number: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number
- MDN Math: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math
- MDN BigInt: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt
- What Every Programmer Should Know About Floating-Point: https://floating-point-gui.de/
- MDN Intl.NumberFormat: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat
