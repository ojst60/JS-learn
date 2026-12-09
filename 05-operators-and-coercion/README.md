# 05. Operators and Coercion

**What you will learn:** every operator in JavaScript, what order they run in, the exact rules by which values convert between types (coercion), why `==` is dangerous and `===` is safe, how `&&` and `||` really work, and the modern operators `??`, `?.`, and logical assignment. After this you can predict the result of any expression, including the famously weird ones.

**Prerequisites:** topics 01–04.

**How this topic is organised:** §1–§13 are the foundations, with their own cheat sheet and exercises. §14–§22 are the expert layer: the specification's conversion operations traced live (which method runs, with which hint), the complete `==` algorithm and its 441-cell table, how `<`, `<=` and `>=` are really defined, evaluation order, the exact semantics of `?.`, `??` and logical assignment, precedence corner cases verified by the parser, and the less common operators.

---

## 1. What an operator is

An operator takes one or more values (**operands**) and produces a new value. `2 + 3` has operator `+` and operands `2` and `3`. Operators are classified by how many operands they take:

- **Unary**: one operand. `-x`, `!x`, `typeof x`.
- **Binary**: two operands. `a + b`, `a === b`.
- **Ternary**: three operands. There is exactly one: `cond ? a : b`.

Every operator expression evaluates to a value. That's what makes them composable: `(a + b) * c`.

---

## 2. Arithmetic operators

Covered in detail in topic 03. Summary:

| Operator | Name | Example |
|----------|------|---------|
| `+` | addition (or string concatenation) | `2 + 3` → 5, `"a" + "b"` → "ab" |
| `-` | subtraction | `5 - 2` → 3 |
| `*` | multiplication | `2 * 3` → 6 |
| `/` | division | `7 / 2` → 3.5 |
| `%` | remainder | `7 % 2` → 1 |
| `**` | exponent | `2 ** 3` → 8 |
| `-x` | unary negation | `-5` |
| `+x` | unary plus (to number) | `+"5"` → 5 |
| `x++` `++x` | increment | |
| `x--` `--x` | decrement | |

`+` is the only arithmetic operator that works on strings. All others convert operands to numbers.

---

## 3. Assignment operators

```js
x = 5;        // assign
x += 5;       // x = x + 5
x -= 5;
x *= 5;
x /= 5;
x %= 5;
x **= 5;
x &&= 5;      // x = x && 5   (ES2021)
x ||= 5;      // x = x || 5
x ??= 5;      // x = x ?? 5
```

**Assignment is an expression.** `x = 5` evaluates to 5. That enables chaining `a = b = c = 0` (right to left) but also causes the classic bug:

```js
if (x = 5) { ... }   // assigns 5 to x, then checks 5 (truthy). Always runs. Bug.
if (x === 5) { ... } // compares. Correct.
```

Never put an assignment inside a condition. Some linters flag it.

---

## 4. Comparison operators

All return a boolean.

| Operator | Name |
|----------|------|
| `===` | strict equal |
| `!==` | strict not equal |
| `==` | loose equal |
| `!=` | loose not equal |
| `<` `>` `<=` `>=` | relational |

### 4.1 Strict equality `===`

Two values are strictly equal if they have the **same type and same value**. No conversion.

```js
5 === 5;          // true
5 === "5";        // false   (different types)
"a" === "a";      // true
null === null;    // true
undefined === undefined;  // true
null === undefined;       // false
NaN === NaN;      // false   (the one exception)
0 === -0;         // true    (the other exception)
{} === {};        // false   (objects compare by reference)
[] === [];        // false
```

For objects, `===` is true only if both sides are the *same object*.

### 4.2 Loose equality `==`

If the types differ, `==` **converts** them and then compares. The conversion rules (simplified, in order):

1. If types are the same, behave like `===`.
2. `null == undefined` is `true`. Neither equals anything else.
3. If one is a number and the other a string, convert the string to a number.
4. If one is a boolean, convert it to a number (`true`→1, `false`→0), then retry.
5. If one is an object and the other a primitive, convert the object to a primitive (via `valueOf`/`toString`), then retry.

This produces results that are hard to predict without knowing the algorithm:

```js
5 == "5";           // true    (string → number)
0 == "";            // true    ("" → 0)
0 == "0";           // true    ("0" → 0)
"" == "0";          // false   (both strings, compare as strings)
false == "0";       // true    (false → 0, "0" → 0)
false == "";        // true
false == [];        // true    ([] → "" → 0)
false == null;      // false   (null only equals undefined)
null == 0;          // false
null == undefined;  // true
[] == "";           // true    ([] → "")
[1] == 1;           // true    ([1] → "1" → 1)
[1,2] == "1,2";     // true
{} == "[object Object]";  // true
NaN == NaN;         // false
```

Note that `==` is not transitive: `0 == ""` and `0 == "0"` but `"" != "0"`.

**Rule: always use `===` and `!==`.** The only acceptable use of `==` is `x == null` to check for both `null` and `undefined` in one go, and even that is often written `x === null || x === undefined` or `x ?? ...` for clarity.

### 4.3 `Object.is`

A third equality that's like `===` except it treats `NaN` as equal to itself and distinguishes `0` from `-0`.

```js
Object.is(NaN, NaN);   // true
Object.is(0, -0);      // false
Object.is(5, 5);       // true
```

Rarely needed directly. React compares state with it. `Array.prototype.includes`, `Map` and `Set` use a close cousin, **SameValueZero**, which also finds `NaN` but treats `0` and `-0` as equal (so `[NaN].includes(NaN)` is true while `[NaN].indexOf(NaN)` is -1). Topic 02 §14 has the full table of which feature uses which algorithm.

### 4.4 Relational `<` `>` `<=` `>=`

- If **both** operands are strings: compare lexicographically by code unit (topic 04).
- Otherwise: convert both to numbers and compare.

```js
5 < 10;          // true
"5" < "10";      // false   (string compare: "5" > "1")
"5" < 10;        // true    (number compare)
"abc" < "abd";   // true
null < 1;        // true    (null → 0)
undefined < 1;   // false   (undefined → NaN, any comparison with NaN is false)
NaN < 1;         // false
NaN >= 1;        // false   (NaN makes EVERY relational false)
```

**Gotcha:** `a <= b` is not the same as `!(a > b)` when NaN is involved. Both are false.

---

## 5. Logical operators

### 5.1 `!` (NOT)

Converts its operand to boolean and flips it. Always returns a boolean.

```js
!true;        // false
!0;           // true
!"hello";     // false
!!value;      // convert any value to boolean (same as Boolean(value))
```

### 5.2 `&&` (AND) and `||` (OR) return operands, not booleans

This is the thing most people don't know.

- `a && b`: if `a` is falsy, return `a`. Otherwise return `b`.
- `a || b`: if `a` is truthy, return `a`. Otherwise return `b`.

```js
true && "yes";       // "yes"   (true is truthy, return second)
false && "yes";      // false   (first is falsy, return it)
0 && "yes";          // 0
"a" && "b";          // "b"
"a" && 0;            // 0

true || "no";        // true
false || "default";  // "default"
0 || "default";      // "default"
"" || "default";     // "default"
"value" || "default"; // "value"
null || undefined;   // undefined  (both falsy, return the last)
```

They **short-circuit**: the right side is not evaluated if the result is already known.

```js
false && expensiveFunction();   // expensiveFunction never runs
true || expensiveFunction();    // never runs
```

### 5.3 Idioms built on these

**Default value with `||`:**
```js
const name = input || "Anonymous";
```
Problem: any falsy input (`0`, `""`, `false`) gets replaced, even if it's a legitimate value. That's what `??` fixes.

**Guard with `&&`:**
```js
user && user.name;             // if user is falsy, result is user (null/undefined), else user.name
isLoggedIn && showDashboard(); // only call if true
```

**Chained fallbacks:**
```js
const config = userConfig || defaultConfig || {};
```

### 5.4 `??` (nullish coalescing, ES2020)

Like `||` but only falls through on `null` or `undefined`, not on other falsy values.

```js
0 || 10;           // 10    (0 is falsy)
0 ?? 10;           // 0     (0 is not nullish)
"" || "default";   // "default"
"" ?? "default";   // ""
null ?? "default"; // "default"
undefined ?? 5;    // 5
false ?? true;     // false
```

**Use `??` for defaults** unless you specifically want to treat `0`/`""`/`false` as missing.

**Gotcha:** you cannot mix `??` with `||` or `&&` without parentheses. `a || b ?? c` is a SyntaxError. Write `(a || b) ?? c`.

### 5.5 `?.` (optional chaining, ES2020)

Safely access a property, call a method, or index, when the thing before it might be `null`/`undefined`. If it is, the whole expression evaluates to `undefined` instead of throwing.

```js
const user = null;
user.name;           // TypeError: Cannot read properties of null
user?.name;          // undefined

const obj = { a: { b: { c: 42 } } };
obj?.a?.b?.c;        // 42
obj?.x?.y?.z;        // undefined  (stops at first nullish)
obj.a?.["b"]?.c;     // 42         (bracket form)
obj.method?.();      // undefined  (method doesn't exist, no call, no error)
```

Short-circuits: once a nullish value is hit, the rest of the chain is skipped.

Combine with `??` for safe defaults:
```js
const city = user?.address?.city ?? "Unknown";
```

Don't overuse. `a?.b?.c?.d` everywhere hides bugs. Use it where the value is *legitimately* optional.

### 5.6 Logical assignment (ES2021)

```js
x ||= y;    // x = x || y    assign if x is falsy
x &&= y;    // x = x && y    assign if x is truthy
x ??= y;    // x = x ?? y    assign if x is nullish

// Practical:
settings.theme ??= "light";       // set default only if missing
cache[key] ??= computeValue();    // compute once
```

They short-circuit too: `x ??= y` doesn't evaluate `y` if `x` isn't nullish.

---

## 6. Conditional (ternary) operator

The only three-operand operator. An expression version of if/else.

```js
condition ? valueIfTrue : valueIfFalse

const label = age >= 18 ? "adult" : "minor";
const fee = isMember ? 0 : 10;
```

Use it for choosing between two **values**. Do not use it for side effects or to replace multi-line if/else.

Nesting is legal but hurts readability. Format carefully if you must:

```js
const size =
  n < 10 ? "small" :
  n < 100 ? "medium" :
  "large";
```

---

## 7. Other operators

### `typeof`

Returns a string naming the type (topic 02).

### `instanceof`

`obj instanceof Constructor` checks whether `Constructor.prototype` is in `obj`'s prototype chain (topic 11).

```js
[] instanceof Array;      // true
[] instanceof Object;     // true
"s" instanceof String;    // false   (primitives aren't instances)
```

### `in`

Checks if a property exists in an object (including inherited).

```js
"name" in { name: "Ada" };     // true
"toString" in {};              // true  (inherited from Object.prototype)
0 in [10, 20];                 // true  (array index exists)
5 in [10, 20];                 // false
```

### `delete`

Removes a property from an object. Returns true.

```js
const o = { a: 1, b: 2 };
delete o.a;      // o is now { b: 2 }
```

Does not work on variables. Don't use on arrays (leaves a hole); use `splice`.

### `void`

Evaluates its operand and returns `undefined`. Rare. `void 0` is an old way to write `undefined`.

### Comma `,`

Evaluates left to right, returns the last. Mostly seen in `for` loops: `for (let i = 0, j = 10; i < j; i++, j--)`.

### Spread `...` and rest `...`

Not strictly operators but look like one. Spread expands an iterable into elements; rest collects remaining elements. Topics 07, 09, 10.

### Bitwise `& | ^ ~ << >> >>>`

Operate on 32-bit integer representations. Rarely needed outside flags, hashing, and low-level work.

```js
5 & 3;      // 1    (0101 & 0011 = 0001)
5 | 3;      // 7    (0101 | 0011 = 0111)
5 ^ 3;      // 6    (XOR)
~5;         // -6   (NOT: -(x+1))
1 << 3;     // 8    (shift left = multiply by 2^3)
8 >> 1;     // 4    (shift right = divide by 2)
-8 >>> 1;   // 2147483644  (unsigned shift)
```

---

## 8. Operator precedence and associativity

When an expression has multiple operators, **precedence** decides which runs first; **associativity** decides the order among operators of the same precedence.

From highest to lowest (abbreviated to what you'll meet):

| Precedence | Operators | Associativity |
|-----------|-----------|---------------|
| 18 | `( )` grouping | |
| 17 | `.` `?.` `[ ]` `new` with args, function call `( )` | left |
| 15 | `x++` `x--` postfix | |
| 14 | `!` `~` `+x` `-x` `++x` `--x` `typeof` `void` `delete` `await` | right |
| 13 | `**` | right |
| 12 | `*` `/` `%` | left |
| 11 | `+` `-` | left |
| 10 | `<<` `>>` `>>>` | left |
| 9 | `<` `<=` `>` `>=` `in` `instanceof` | left |
| 8 | `==` `!=` `===` `!==` | left |
| 7 | `&` | left |
| 6 | `^` | left |
| 5 | `\|` | left |
| 4 | `&&` | left |
| 3 | `\|\|` `??` (`??` cannot be mixed with `\|\|` or `&&` without parentheses: §18.2) | left |
| 2 | `? :` ternary, `=` and all compound assignments, `=>` | right |
| 1 | `,` | left |

Practical consequences:

```js
2 + 3 * 4;          // 14, not 20       (* before +)
(2 + 3) * 4;        // 20
2 ** 3 ** 2;        // 512, not 64      (** is right-assoc: 2 ** 9)
-2 ** 2;            // SyntaxError      (ambiguous, use parentheses)
10 - 5 - 2;         // 3                (left-assoc: (10 - 5) - 2)
a = b = 5;          // both 5           (right-assoc: a = (b = 5))
!x === y;           // (!x) === y       (! binds tighter)
x || y && z;        // x || (y && z)    (&& before ||)
typeof x === "string";  // (typeof x) === "string"
a + b > c && d;     // ((a + b) > c) && d
```

**Rule: when in doubt, use parentheses.** They cost nothing and remove doubt for the next reader.

---

## 9. Type coercion: the complete rules

Coercion is automatic type conversion. It happens in three directions: to string, to number, to boolean. Each has a precise rule set.

### 9.1 To boolean (ToBoolean)

Used by `if`, `while`, `!`, `&&`, `||`, ternary condition, `Boolean()`.

**Falsy values** (exactly these, memorize them):

```
false  0  -0  0n  ""  null  undefined  NaN
```

**Everything else is truthy**, including: `"0"`, `"false"`, `" "` (a space), `[]`, `{}`, `function(){}`, `Infinity`, `-1`, `new Boolean(false)`.

### 9.2 To string (ToString)

Used by template literals, `String()`, `+` when one side is a string, `alert`, object keys.

| Value | Result |
|-------|--------|
| `"abc"` | `"abc"` |
| `42` | `"42"` |
| `1e21` | `"1e+21"` |
| `0.000001` | `"0.000001"` |
| `0.0000001` | `"1e-7"` |
| `true` / `false` | `"true"` / `"false"` |
| `null` | `"null"` |
| `undefined` | `"undefined"` |
| `NaN` | `"NaN"` |
| `[]` | `""` |
| `[1, 2]` | `"1,2"` |
| `[[1, 2], [3]]` | `"1,2,3"` |
| `{}` | `"[object Object]"` |
| `function(){}` | the source code |
| `Symbol()` | TypeError (implicit), `"Symbol()"` (explicit `String()`) |
| `10n` | `"10"` |

Arrays convert via `join(",")`. Plain objects produce `"[object Object]"` unless they define `toString`.

### 9.3 To number (ToNumber)

Used by arithmetic (`- * / % **`), unary `+`, relational `< >`, `==` with a number, `Number()`, `Math.*`.

| Value | Result |
|-------|--------|
| `42` | `42` |
| `"42"` | `42` |
| `"  42  "` | `42` (trimmed) |
| `""` | `0` |
| `"  "` | `0` |
| `"42px"` | `NaN` |
| `"0x10"` | `16` |
| `"1e3"` | `1000` |
| `true` / `false` | `1` / `0` |
| `null` | `0` |
| `undefined` | `NaN` |
| `[]` | `0` (via `""`) |
| `[5]` | `5` (via `"5"`) |
| `[1, 2]` | `NaN` (via `"1,2"`) |
| `{}` | `NaN` (via `"[object Object]"`) |
| `Symbol()` | TypeError |
| `10n` | TypeError (implicit), `10` (explicit `Number()`) |

### 9.4 Objects to primitives (ToPrimitive)

When an object meets an operator that needs a primitive, JS calls, in order:

1. `obj[Symbol.toPrimitive](hint)` if defined (topic 15).
2. For hint `"number"` (arithmetic, comparison): `obj.valueOf()`, then `obj.toString()`.
3. For hint `"string"` (template literal, `String()`): `obj.toString()`, then `obj.valueOf()`.
4. For hint `"default"` (`+` and `==`): same as number, except `Date` uses string.

Plain objects' `valueOf` returns the object itself (not a primitive), so it falls through to `toString` → `"[object Object]"`. Arrays' `toString` is `join(",")`.

That's why:
```js
[] + [];          // ""            ("" + "")
[] + {};          // "[object Object]"
{} + [];          // 0 in a statement position (the {} is parsed as an empty block!)
                  // "[object Object]" as an expression: ({} + [])
[1] + [2];        // "12"
[] == false;      // true   ([] → "" → 0, false → 0)
[0] == false;     // true   ([0] → "0" → 0)
[1,2] + 1;        // "1,21"
{} - 1;           // NaN    (actually -1 in statement position, same block parsing issue)
```

### 9.5 The `+` operator algorithm

1. Convert both operands to primitives (hint default).
2. If **either** is a string, convert both to strings and concatenate.
3. Otherwise convert both to numbers and add.

```js
1 + 2;            // 3
"1" + 2;          // "12"
1 + "2";          // "12"
1 + 2 + "3";      // "33"     (left to right: 3 + "3")
"1" + 2 + 3;      // "123"    ("12" + 3)
1 + true;         // 2
1 + null;         // 1
1 + undefined;    // NaN
"a" + null;       // "anull"
[1] + 1;          // "11"
1 + {};           // "1[object Object]"
```

### 9.6 Other arithmetic operators

Always convert to number. No string behaviour.

```js
"10" - 5;         // 5
"10" * "2";       // 20
"10" / "abc";     // NaN
true + true;      // 2
null * 5;         // 0
undefined * 5;    // NaN
"3" ** "2";       // 9
```

---

## 10. The famous weird results, explained

| Expression | Result | Why |
|------------|--------|-----|
| `0.1 + 0.2 === 0.3` | `false` | floating point (topic 03) |
| `typeof null` | `"object"` | 1995 bug |
| `NaN === NaN` | `false` | IEEE 754 spec |
| `[] + []` | `""` | both to `""` |
| `[] + {}` | `"[object Object]"` | `"" + "[object Object]"` |
| `[] == false` | `true` | `[]`→`""`→`0`, `false`→`0` |
| `[] == ![]` | `true` | `![]` is `false`; then as above |
| `"b" + "a" + +"a" + "a"` | `"baNaNa"` | `+"a"` is `NaN` |
| `null + 1` | `1` | `null`→`0` |
| `undefined + 1` | `NaN` | `undefined`→`NaN` |
| `"5" + 3` | `"53"` | string wins in `+` |
| `"5" - 3` | `2` | `-` is numeric only |
| `true + true` | `2` | `true`→`1` |
| `[1, 2] + [3]` | `"1,23"` | join then concat |
| `"10" < "9"` | `true` | string comparison |
| `null >= 0` | `true` | `null`→`0`, `0 >= 0` |
| `null == 0` | `false` | `==` never converts null to 0 |
| `[1] == 1` | `true` | `[1]`→`"1"`→`1` |
| `"" == 0` | `true` | `""`→`0` |
| `"0" == false` | `true` | both →`0` |
| `"" == "0"` | `false` | both strings |
| `Math.max() > Math.min()` | `false` | `-Infinity > Infinity` |
| `(!+[]+[]+![]).length` | `9` | `"truefalse"` |
| `parseInt(0.0000005)` | `5` | `0.0000005` stringifies to `"5e-7"` |
| `[10, 9, 1].sort()` | `[1, 10, 9]` | sorts as strings (topic 09) |

Nobody writes these on purpose. You learn them so that when a simpler version shows up as a bug, you recognize the mechanism.

---

## 11. Common mistakes

- `=` in a condition instead of `===`.
- Using `==`. Just don't.
- `"Total: " + a + b` when you meant to add. Parenthesize: `"Total: " + (a + b)`.
- Expecting `||` to give a default when the value is legitimately `0` or `""`. Use `??`.
- `if (x.length)` as "array is non-empty" works, but `if (x.indexOf(y))` as "found" doesn't (index 0 is falsy).
- `a || b && c` reads as `a || (b && c)`, not `(a || b) && c`.
- `-2 ** 2` is a SyntaxError; `(-2) ** 2` or `-(2 ** 2)`.
- `!x instanceof Y` is `(!x) instanceof Y`. Write `!(x instanceof Y)`.
- `typeof x === "object"` is true for `null`.
- Mixing `??` with `||` without parentheses: SyntaxError.
- `x?.y = 5` is a SyntaxError. Optional chaining can't be an assignment target.

---

## 12. Cheat sheet

```
Equality:   === !==  (always)   == !=  (never, except x == null)   Object.is(a, b)
Relational: < > <= >=   both strings → lexicographic; otherwise → numbers; NaN → always false
Logical:    !x   a && b (returns operand)   a || b (returns operand)   a ?? b (nullish only)
Optional:   obj?.prop   obj?.[key]   fn?.()
Assign:     = += -= *= /= %= **= &&= ||= ??=
Ternary:    cond ? a : b
Other:      typeof  instanceof  in  delete  void  ,  ...

Falsy:      false 0 -0 0n "" null undefined NaN   (all else truthy)
ToString:   [] → ""   [1,2] → "1,2"   {} → "[object Object]"   null → "null"
ToNumber:   "" → 0   "  " → 0   "x" → NaN   null → 0   undefined → NaN   [] → 0   [5] → 5   {} → NaN
+ rule:     either side string → concatenate; else add
Others:     - * / % ** always numeric

Precedence: () > member/call > unary > ** > * / % > + - > comparison > equality > && > || ?? > ?: = > ,
            When unsure: parentheses.
```

---

## 13. Exercises

### Beginner

1. **Predict equality.** For each pair, write `true` or `false` for both `==` and `===` before running: `(5, "5")`, `(0, "")`, `(null, undefined)`, `(null, 0)`, `("", "0")`, `(NaN, NaN)`, `([], [])`, `(true, 1)`.
2. **Predict logical.** Write the result of each before running: `0 || "a"`, `"" && "b"`, `null ?? 0`, `0 ?? 5`, `"x" && "y"`, `false || null`, `1 && 2 && 3`, `1 || 2 || 3`.
3. **Ternary.** Write a function `grade(score)` returning `"A"` (90+), `"B"` (80+), `"C"` (70+), `"F"` using only ternaries.
4. **Defaults.** Given `const opts = { retries: 0, name: "" }`, show how `||` gives the wrong default for both properties and `??` gives the right one.
5. **Precedence.** Add parentheses to each expression to make the evaluation order explicit without changing the result: `a + b * c`, `a || b && c`, `!a === b`, `a ** b ** c`, `a - b - c`, `typeof a + b`.

### Intermediate

6. **Coercion tables.** Write code that, for each value in `[0, 1, "", "0", "1", " ", null, undefined, NaN, [], [0], [1,2], {}, true, false]`, prints a table row with `Boolean(v)`, `Number(v)`, `String(v)`. Predict each before running.
7. **Plus algorithm.** Implement `plus(a, b)` that reproduces the `+` operator's behaviour for primitives without using `+` on the operands directly: decide whether to concatenate or add based on the rules in §9.5. Test against the real `+` for 10 pairs.
8. **Safe access.** Given the nested object in the file, write expressions using `?.` and `??` that get `user.profile.address.city` with a default of `"N/A"`, call `user.getName?.()`, and get `user.tags[0]` safely.
9. **Logical assignment.** Use `??=`, `||=`, and `&&=` each once to fill defaults in a config object, and explain in a comment why you chose each one for that property.
10. **Short-circuit side effects.** Write a function `log(x)` that prints and returns `x`. Then run `log(0) && log(1)`, `log(1) && log(2)`, `log(0) || log(1)`, `log(1) || log(2)`, `log(null) ?? log(3)`, `log(0) ?? log(4)`. Before running, predict exactly which calls print.

### Advanced

11. **Explain the weird ones.** For each of these, write a step-by-step coercion explanation in a comment, then verify: `[] + {}`, `[] == ![]`, `"b" + "a" + +"a" + "a"`, `[1,2] + [3,4]`, `null >= 0` vs `null == 0`, `[10, 9, 1].sort()`.
12. **Loose equality implementation.** Implement `looseEquals(a, b)` that reproduces `==` for all primitive combinations (you may ignore objects), following the algorithm in §4.2. Test it against the real `==` on at least 20 pairs including `null`, `undefined`, `NaN`, booleans, numeric strings, and empty strings.
13. **Precedence parser.** Given the string `"2 + 3 * 4 - 1"`, write an evaluator that respects `*`/`/` over `+`/`-` without using `eval` or `Function`. Support integers and the four operators. Extend it to handle parentheses.
14. **Truthiness audit.** Write `isTruthy(v)` without using `!`, `Boolean`, `if`, ternary, or any logical operator. (Hint: what does `[v].filter(Boolean)`… no, that uses Boolean. Think about what `||` or `&&` return, or about `while`.) Then write it a second way.
15. **ToPrimitive.** Create an object with custom `valueOf` and `toString` and show which gets called for `obj + 1`, `` `${obj}` ``, `obj * 2`, `obj == "x"`, `String(obj)`, `obj > 5`. Then add `[Symbol.toPrimitive]` and show it overrides both.

---

# Expert layer

Every output below comes from the "DEEP DIVE" block at the end of `index.js` (Node 24.21).

## 14. The conversion operations, traced live

The specification defines coercion through a handful of **abstract operations**. You cannot call them, but you can watch them: `index.js` builds a "spy" object whose `valueOf` returns `42` and whose `toString` returns `"str"`, both of which log when called, and a second object `h` that defines `Symbol.toPrimitive` and logs the **hint** it receives.

| Expression | Result | Hooks called |
|-----------|--------|--------------|
| `+o` | `42` | `o.valueOf` |
| `o + ''` | `"42"` | `o.valueOf` (hint "default" behaves like "number" for ordinary objects) |
| `` `${o}` `` | `"str"` | `o.toString` (hint "string") |
| `String(o)` | `"str"` | `o.toString` |
| `o == 42` | `true` | `o.valueOf` |
| `o < 50` | `true` | `o.valueOf` |
| `store[o] = 1` | key `"str"` | `o.toString` (property keys use hint "string") |
| `+h` | `42` | `h[Symbol.toPrimitive]("number")` |
| `h + ''` | `"str"` | `h[Symbol.toPrimitive]("default")` |
| `` `${h}` `` | `"str"` | `h[Symbol.toPrimitive]("string")` |
| `h == 'str'` | `true` | `h[Symbol.toPrimitive]("default")` |
| `[o, h].join()` | `"str,str"` | `o.toString`, then `h[toPrimitive]("string")` |

The operations, precisely:

- **ToPrimitive(input, hint)**: if `input[Symbol.toPrimitive]` exists, call it with the hint (`"number"`, `"string"` or `"default"`); it must return a primitive or a `TypeError` is thrown. Otherwise run **OrdinaryToPrimitive**: for hint `"string"` try `toString` then `valueOf`; for `"number"` and `"default"` try `valueOf` then `toString`; take the first result that is a primitive. If neither returns a primitive: `TypeError: Cannot convert object to primitive value` (✔, also for `Object.create(null)`, which has neither method).
- **Who passes which hint**: unary `+`, arithmetic, relational operators and `Number()` pass `"number"`; template literals, `String()`, property keys, `join` pass `"string"`; binary `+` and `==` pass `"default"`.
- **`Date` is the exception**: its `Symbol.toPrimitive` treats `"default"` as `"string"`, so `date + 1` concatenates (`"Thu Jan 01 1970 01:00:00 GMT+…1"`) while `date - 1` subtracts (`-1`). That is why `new Date() + ""` gives text but `new Date() - start` gives milliseconds.
- **Fall-through**: when `valueOf` returns an object (the default for plain objects), the next method is tried: `+vOnlyObj` is `NaN` (from `"fallback"`), `vOnlyObj + ""` is `"fallback"`.
- **ToNumber / ToNumeric**: primitives per §9.3; BigInt passes through ToNumeric (arithmetic) but throws in ToNumber (unary `+`).
- **ToString**: primitives per §9.2; Symbols throw for *implicit* conversion (`` `${Symbol("s")}` `` → `TypeError: Cannot convert a Symbol value to a string`) but `String(sym)` works (`"Symbol(s)"`), so a symbol is never accidentally turned into a property name.
- **ToPropertyKey**: ToPrimitive with hint "string", then symbols stay symbols and everything else becomes a string. `obj[1]` and `obj["1"]` are the same property; `obj[{}]` is `obj["[object Object]"]`, a classic accidental-collision bug when objects are used as keys (use `Map`).
- **ToBoolean** never calls any method: it is a table lookup (§9.1). That is why `Boolean(new Boolean(false))` is `true` and why `Symbol.toPrimitive` cannot make an object falsy.

Design guidance: implement `Symbol.toPrimitive` (or `valueOf`/`toString`) only for value-like classes (money, dates, vectors), return the same kind of value regardless of operator where possible, and throw for hints that make no sense rather than returning something surprising.

---

## 15. `==`, completely

### 15.1 The algorithm (IsLooselyEqual)

1. Same type → use `===`.
2. `null` and `undefined` → `true` with each other, `false` with everything else (no conversion happens).
3. (Annex B) `document.all` behaves like `undefined`.
4. Number and String → convert the string with ToNumber, compare.
5. BigInt and String → convert the string to a BigInt (`StringToBigInt`); if it is not a valid integer (`"1.0"`, `"x"`), the result is `false`.
6. Boolean on either side → convert it to a number (`true` → 1), start again.
7. Object and a primitive (string, number, BigInt, symbol) → ToPrimitive the object with hint "default", start again.
8. BigInt and Number → compare mathematically (`2n ** 64n == 2 ** 64` is `true`; `NaN` and infinities are never equal to a BigInt).
9. Otherwise → `false`.

Note step 6: a boolean is **never** compared as a boolean. `"true" == true` is `false` (it becomes `"true" == 1`, then `NaN == 1`). And step 2: `null == 0` is `false` even though `null` converts to `0` in arithmetic.

### 15.2 The table

`index.js` evaluates `==` for all 441 pairs of these 21 values (✓ = `true`):

```
           true fals    1    0   -1 "tru "fal  "1"  "0" "-1"   "" null unde Infi -Inf   []   {} [[]]  [0]  [1]  NaN
true        ✓    ·    ✓    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ✓    ·
false       ·    ✓    ·    ✓    ·    ·    ·    ·    ✓    ·    ✓    ·    ·    ·    ·    ✓    ·    ✓    ✓    ·    ·
1           ✓    ·    ✓    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ✓    ·
0           ·    ✓    ·    ✓    ·    ·    ·    ·    ✓    ·    ✓    ·    ·    ·    ·    ✓    ·    ✓    ✓    ·    ·
-1          ·    ·    ·    ·    ✓    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·
"true"      ·    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·
"false"     ·    ·    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·
"1"         ✓    ·    ✓    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ✓    ·
"0"         ·    ✓    ·    ✓    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ·    ·    ·    ·    ·    ✓    ·    ·
"-1"        ·    ·    ·    ·    ✓    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·
""          ·    ✓    ·    ✓    ·    ·    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ✓    ·    ✓    ·    ·    ·
null        ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ✓    ✓    ·    ·    ·    ·    ·    ·    ·    ·
undefined   ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ✓    ✓    ·    ·    ·    ·    ·    ·    ·    ·
Infinity    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ·    ·    ·
-Infinity   ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ·    ·
[]          ·    ✓    ·    ✓    ·    ·    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ·
{}          ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ✓    ·    ·    ·    ·
[[]]        ·    ✓    ·    ✓    ·    ·    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ·    ·    ✓    ·    ·    ·
[0]         ·    ✓    ·    ✓    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ·    ·    ·    ·    ·    ✓    ·    ·
[1]         ✓    ·    ✓    ·    ·    ·    ·    ✓    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ✓    ·
NaN         ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·    ·
```

64 cells are true under `==`; 20 under `===` (the diagonal, minus `NaN`). Things to read off it: `"0"` equals `false` but `""` and `"0"` do not equal each other; `[]` equals `""`, `0` and `false` but not `[]` itself in another variable; `[[]]` equals `0`; `NaN` equals nothing. This table is the strongest argument for `===`.

The one idiomatic use: `x == null` is exactly "`x` is `null` or `undefined`" (step 2), and many style guides (`eqeqeq: ["error", "smart"]` in ESLint) allow precisely this.

---

## 16. Relational comparison

`a < b` runs **IsLessThan(a, b, LeftFirst)**:

1. ToPrimitive both operands with hint "number", **left first** (`left.valueOf → right.valueOf` ✔).
2. If both results are strings, compare by UTF-16 code units (`'2' > '10'` is `true`).
3. If one is a BigInt and the other a string, convert the string to a BigInt; if it is invalid the result is `undefined`, which every relational operator turns into `false` (`1n < 'x'` and `1n >= 'x'` are both `false`).
4. Otherwise ToNumeric both and compare; any `NaN` gives `undefined` → `false`.

The other three operators are **defined in terms of `<`**:

- `a > b` is `b < a`, but with a flag that keeps conversion order left-to-right as written (✔ `left.valueOf` still runs first).
- `a <= b` is **`!(b < a)`**, and `a >= b` is **`!(a < b)`**, except that an `undefined` result (a `NaN`) stays `false`.

That definition explains the most confusing trio in the language:

```
null > 0    false   (null → 0; 0 > 0 is false)
null == 0   false   (== never converts null: step 2 of §15.1)
null >= 0   true    (defined as NOT (null < 0), and null < 0 is false)
```

And: `undefined >= 0` is `false` (`undefined` → `NaN`), `NaN <= NaN` is `false`, `[2] > 1` is `true` (`"2"` → 2), `[1, 2] > 1` is `false` (`"1,2"` → `NaN`).

Sorting comparators built from `<` on mixed or missing data inherit all of this; a comparator must be consistent (if `a < b` then not `b < a`) or `sort` produces garbage (topic 09).

---

## 17. Evaluation order

Precedence decides how an expression is **grouped**; it does not decide **when** operands are evaluated. JavaScript evaluates operands **left to right**, always:

| Code | Evaluation order observed |
|------|---------------------------|
| `obj[key] = value` | object → key → value |
| `f(a, b)` | callee → arg1 → arg2 |
| `a + b * c` | a → b → c (the multiplication happens after `a` was already read) |

Consequences that look like paradoxes until you know the rule:

- `let x = 1; x += (x = 10, 5)` gives **6**: `x += e` reads the old `x` (1) *before* evaluating `e`, which sets `x` to 10 and returns 5; then it stores `1 + 5`.
- `arr[i++] = i` with `i = 0` gives `[ 1 ]`: the index was computed (0, and `i` became 1) before the right-hand side was read.
- The classic chained-assignment puzzle:
  ```js
  let a = { n: 1 };
  const b = a;
  a.x = a = { n: 2 };
  a.x;   // undefined
  b.x;   // { n: 2 }
  ```
  The **target** `a.x` is resolved first, against the *old* object (the one `b` still points to). Then `a = { n: 2 }` runs, and its value is stored into the old object's `x`.

Rules for real code: never read and modify the same variable within one expression, and keep assignments as statements of their own.

---

## 18. Short-circuiting operators, precisely

### 18.1 Optional chaining

- `?.` short-circuits the **entire rest of the chain**, not just the next step: `nothing?.a.b.c` is `undefined` without an error on `.b`. Arguments of a short-circuited call are **not evaluated** (✔ `nothing?.f(bump())` ran `bump` zero times).
- `obj.method?.()` calls only if `method` is not `null`/`undefined`, and keeps `this` (✔ `true`). It does **not** check that the value is a function: `obj.name?.()` on a string still throws `TypeError: objM.name is not a function`.
- Forbidden forms: on the left of an assignment (`o?.a = 1` → `SyntaxError: Invalid left-hand side in assignment`), with `new` (`new a?.()` → `SyntaxError: Invalid optional chain from new expression`), and as a template tag. Allowed: `delete o?.a` (✔ returns `true`, and does nothing if `o` is nullish).
- Parentheses end the short-circuit: `(a?.b).c` throws if `a` is nullish, because `(a?.b)` is `undefined` and `.c` is then read from it.

### 18.2 `??` and its parentheses rule

`??` returns the right side only for `null` or `undefined` (`0 ?? 'd'` is `0`, `'' ?? 'd'` is `''`, `NaN ?? 'd'` is `NaN`), where `||` replaces every falsy value. Mixing `??` with `||` or `&&` **without parentheses is a SyntaxError** (`null ?? 0 || 1` → `SyntaxError: Unexpected token '||'`): the committee refused to pick a precedence that half of readers would get wrong. Write `(a ?? b) || c`.

### 18.3 Logical assignment really is short-circuiting

`a ||= b` means `a || (a = b)`, **not** `a = a || b`. The difference is observable:

- With a setter that counts calls, `obj.v ||= x` on a truthy `v` called the setter **0** times; `obj.v = obj.v || x` called it **1** time (✔).
- On a frozen object in strict mode, `frozen.v ||= "x"` with a truthy `v` succeeds silently (no write is attempted), while `frozen.v = frozen.v || "x"` throws `TypeError: Cannot assign to read only property`.

This matters for reactive state (MobX, Vue), proxies, and setters with side effects: `??=` and `||=` only trigger them when they actually assign.

---

## 19. Precedence corner cases

Each line was parsed by the engine in `index.js`:

| Code | How it parses / result |
|------|------------------------|
| `new Outer.Inner()` | `new (Outer.Inner)()`: member access binds tighter than `new` |
| `new Outer().method()` | `(new Outer()).method()` |
| `new factory()` where `factory` is an arrow returning a class | news the **arrow**: `TypeError: factory is not a constructor` |
| `new (factory())()` | news the class it returns |
| `-x ** 2`, `await x ** 2` | **SyntaxError**: "Unary operator used immediately before exponentiation expression" |
| `(await x) ** 2` | fine |
| `typeof a + 'b'` | `(typeof a) + 'b'` → `"numberb"` |
| `!'k' in {}` | `(!'k') in {}` → `false in {}` → `false` (checks for a key named `"false"`) |
| `() => { a: 1 }` | a **block** with a label `a:` → returns `undefined`; write `() => ({ a: 1 })` |
| `a = b ? c : d = e` | `a = (b ? c : (d = e))`: assignment is allowed in the ternary's branches |
| `for (let k = 'a' in {}; …)` | `SyntaxError`: inside a `for` header `in` starts a for-in loop; parenthesise: `('a' in {})` |

Also worth knowing: `??` cannot mix with `||`/`&&` (§18.2); `yield` and arrow functions have the lowest precedence after the comma; the comma operator is lower than assignment, so `x = 1, 2` assigns 1.

---

## 20. The less common operators in depth

### `instanceof`

`x instanceof C` calls `C[Symbol.hasInstance](x)` if defined, otherwise walks `x`'s prototype chain looking for `C.prototype`.

- Custom logic is possible: a class with `static [Symbol.hasInstance](n)` made `4 instanceof Even` true and `3 instanceof Even` false (✔). Useful for "interface" checks; surprising everywhere else.
- **Bound functions delegate** to their target: `new Animal() instanceof Animal.bind(null)` is `true`.
- Primitives are never instances (`5 instanceof Number` is `false`); a non-callable right side throws `TypeError: Right-hand side of 'instanceof' is not callable`.
- It fails across realms (topic 02 §11.2); use brand checks.

### `in`

`key in obj` checks own **and inherited** properties (`"toString" in {}` is `true`, `"length" in []` is `true`); `Object.hasOwn(obj, key)` checks own only. A primitive on the right throws (`'length' in 'abc'` → `TypeError`). **`#x in obj`** (ES2022) is a *private brand check*: true only for objects created by that class (✔ `true` for a `Point`, `false` for a look-alike `{ x: 1 }`), and it never throws, unlike reading `obj.#x`.

### `delete`

Removes an own, configurable property and returns `true`; `delete arr[1]` leaves a **hole** and keeps `length` (`[ 1, <1 empty item>, 3 ]`, use `splice` instead). Deleting a property that does not exist returns `true`. Deleting a variable returns `false` in sloppy mode and is a **SyntaxError** in strict mode ("Delete of an unqualified identifier"). Deleting a non-configurable property returns `false` in sloppy mode and throws in strict mode (topic 01 §16). In V8 `delete` also pushes objects into slow dictionary mode (topic 01 §11.3).

### The comma operator and the indirect call

`(a, b)` evaluates both and returns `b`. Its most important use is the **indirect call**: `(0, obj.method)()` calls the function **without** `obj` as `this` (✔ `this` is `undefined`), because the comma produces a plain value instead of a property reference. `(obj.method)()` keeps `this` (parentheses alone preserve the reference); `(obj.method = obj.method)()` loses it. Bundlers emit `(0, _module.fn)()` everywhere for exactly this reason: an imported function must not receive the module object as `this`.

### `void`

Evaluates its operand and returns `undefined`. Uses today: `void 0` as an unshadowable `undefined` (minifiers), `href="javascript:void 0"` in old markup, and `void somePromise` to mark a promise as **deliberately not awaited**, which satisfies lint rules such as `@typescript-eslint/no-floating-promises` while documenting intent.

### Bitwise operators as tools

Bit flags pack several booleans into one integer:

```js
const READ = 1 << 0, WRITE = 1 << 1, EXEC = 1 << 2;
let perms = READ | WRITE;          // 011
(perms & WRITE) !== 0;             // true: test a flag
perms &= ~WRITE;                   // clear a flag
perms |= EXEC;                     // set a flag
perms ^= READ;                     // toggle a flag   → 100
(n & (n - 1)) === 0;               // n is a power of two (for n > 0)
```

The legacy idiom `if (~arr.indexOf(x))` relies on `~-1` being `0` (falsy); write `arr.includes(x)`. Remember the 32-bit conversion (topic 03 §18.3) before using bit tricks on large numbers.

---

## 21. Expert cheat sheet

```
ToPrimitive    Symbol.toPrimitive(hint) | hint "string": toString→valueOf | "number"/"default": valueOf→toString | else TypeError
hints          number: unary +, arithmetic, < >, Number() · string: `${}`, String(), keys, join · default: binary +, ==
               Date treats default as string (date + 1 concatenates, date - 1 subtracts)
               ToBoolean calls nothing · Symbols refuse implicit ToString · obj[{}] → "[object Object]"
==             same type → === · null/undefined only each other · number vs string → number · boolean → number first
               object vs primitive → ToPrimitive(default) · BigInt vs string → StringToBigInt (invalid → false)
               64 true cells of 441 (=== has 20) · only acceptable use: x == null
relational     ToPrimitive(number) left first · two strings → code units · NaN → false
               > is swapped < · <= is NOT(b < a) → null >= 0 true while null > 0 and null == 0 are false
order          operands left to right always · x += f() reads x first · a.x = a = {} writes to the OLD a
?.             short-circuits the whole chain and skips argument evaluation · keeps this · not on the left of = · not with new
??             only null/undefined · cannot mix with || or && without parentheses
&&= ||= ??=    a || (a = b): no write, no setter call when short-circuited
precedence     new A.B() = new (A.B)() · -x ** 2 and await x ** 2 SyntaxError · !'k' in o = (!'k') in o
               () => ({}) for object literals · 'in' inside a for header needs parentheses
instanceof     Symbol.hasInstance · bound functions delegate · fails across realms
in             own + inherited · #x in obj brand check · throws on primitives
delete         holes in arrays · false/SyntaxError for variables · dictionary mode
comma          (0, obj.fn)() calls without this · void p marks an intentionally floating promise
bits           | set · & ~ clear · ^ toggle · & test · n & (n - 1) power of two · all on Int32
```

---

## 22. Expert exercises

15. **Trace every operator.** Extend the spy table in `index.js` to cover `-o`, `o * 1`, `o > 1`, `o === 42`, `o + 1n`, `Math.max(o)`, `[o].includes(42)`, `JSON.stringify(o)`, `Object.keys({ [o]: 1 })`, `new Date(o)`, `isNaN(o)`, `Number.isNaN(o)`. For each, record which hooks ran with which hint, and explain the cases where no hook ran.
16. **A money class.** Implement `Money` with `Symbol.toPrimitive` so that `+money` gives minor units, `` `${money}` `` gives `"$12.34"`, `money + 1` throws a helpful error, and `money1 < money2` compares amounts. Test that `money == 1234` behaves as you designed, and document why.
17. **Rebuild the table.** Write `looseEquals(a, b)` implementing §15.1 step by step (without using `==`). Verify it against `==` for all 441 pairs in the table plus BigInt pairs (`1n`, `"1"`, `"1.0"`, `1`, `true`).
18. **Relational edge cases.** Write a comparator `compareMixed(a, b)` for an array containing numbers, numeric strings, `null`, `undefined`, `NaN` and BigInts that produces a total order (put invalid values last). Prove consistency by checking `sign(cmp(a, b)) === -sign(cmp(b, a))` and transitivity over all triples of a 15-element sample.
19. **Evaluation-order puzzles.** Predict, then verify: `let i = 0; const a = [i++, i++, i]`; `let x = 1; x = x++ + ++x`; `const o = { v: 1 }; o.v += (o.v = 5)`; `let s = "a"; s += s += "b"`. Explain each with "operands left to right" and "targets resolved first".
20. **Optional chaining in practice.** Given a deeply nested API response type, write three accessors: with `?.` and `??`, with `&&` chains, and with a `get(obj, "a.b[0].c", fallback)` helper. Compare readability and behaviour when an intermediate value is `0`, `""` or `false`.
21. **Setters and logical assignment.** Build a tiny reactive store with a `Proxy` whose `set` trap logs. Show that `state.count ||= 1`, `state.count ??= 1` and `state.count = state.count || 1` produce different trap logs for `count` values `0`, `1`, `null` and `undefined`.
22. **Indirect calls.** Write a module-like object whose method returns `this`. Call it in eight syntactic forms (`o.m()`, `(o.m)()`, `(0, o.m)()`, `(o.m = o.m)()`, `[o.m][0]()`, `o.m.call(undefined)`, `` o.m`` ``, `(() => o.m)()()`) in strict and sloppy mode, and explain each result.
23. **Bit flags.** Implement a permissions module with 8 flags, `grant`, `revoke`, `toggle`, `has`, `hasAll`, `hasAny`, `list` (names of set flags), and serialise to a hexadecimal string. Then show what breaks if you add a 33rd flag, and fix it with BigInt.

---

## Further reading

- ECMAScript abstract operations: ToPrimitive https://tc39.es/ecma262/#sec-toprimitive · IsLooselyEqual https://tc39.es/ecma262/#sec-islooselyequal · IsLessThan https://tc39.es/ecma262/#sec-islessthan
- JavaScript equality table (visual): https://dorey.github.io/JavaScript-Equality-Table/
- MDN Operator precedence: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Operator_precedence
- MDN Optional chaining: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining

## Further reading (foundations)

- MDN Expressions and operators: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Expressions_and_operators
- MDN Operator precedence: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Operator_precedence
- MDN Equality comparisons and sameness: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Equality_comparisons_and_sameness
- ECMAScript spec, IsLooselyEqual: https://tc39.es/ecma262/#sec-islooselyequal
