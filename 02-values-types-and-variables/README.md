# 02. Values, Types, and Variables

**What you will learn:** every type of value JavaScript has, how to name values with variables, the difference between `let`, `const`, and `var`, and the single most important mental model in the language: primitives versus references.

**Prerequisites:** topic 01.

**How this topic is organised:** §1–§10 are the foundations, with their own cheat sheet and exercises. §11–§20 are the expert layer: precise type checking across realms, how the specification models variables (environment records, the temporal dead zone, per-iteration bindings), how V8 physically represents every kind of value, the four equality algorithms and `-0`, wrapper objects, the full spectrum of "nothing", and immutability and copying. Every output quoted there comes from the "DEEP DIVE" block at the end of `index.js` (Node 24.21).

---

## 1. Values and types

Everything a program works with is a **value**: `42`, `"hello"`, `true`, a list of things, a function. Every value has a **type**, which determines what you can do with it. You can multiply two numbers; you cannot multiply two sentences.

JavaScript has exactly **eight** types. Seven are **primitives** and one is **object**.

| Type | Example values | What it's for |
|------|----------------|---------------|
| `number` | `42`, `3.14`, `-7`, `NaN`, `Infinity` | All numbers. No separate integer/decimal type. |
| `string` | `"hello"`, `'a'`, `` `x is ${x}` `` | Text. |
| `boolean` | `true`, `false` | Yes/no. The only two values. |
| `undefined` | `undefined` | "No value has been set." |
| `null` | `null` | "Intentionally empty." |
| `bigint` | `9007199254740993n` | Integers of any size. Note the `n`. |
| `symbol` | `Symbol("id")` | Unique identifiers. Rare; covered in topic 15. |
| `object` | `{}`, `[]`, `function(){}`, `new Date()` | Everything else. Collections of values. |

The first seven are primitives. Arrays, functions, dates, and everything else that isn't on the list are objects. Arrays and functions are special kinds of objects.

### 1.1 `typeof`

`typeof` is an operator that returns the type of a value as a string.

```js
typeof 42;            // "number"
typeof "hi";          // "string"
typeof true;          // "boolean"
typeof undefined;     // "undefined"
typeof 10n;           // "bigint"
typeof Symbol();      // "symbol"
typeof {};            // "object"
typeof [];            // "object"     <- arrays are objects
typeof null;          // "object"     <- a bug, see below
typeof function(){};  // "function"   <- functions are objects but typeof reports "function"
```

**Gotcha: `typeof null` is `"object"`.** This is a bug from the first version of JavaScript in 1995. Fixing it would break existing websites, so it will never be fixed. `null` is a primitive. Memorize this.

**Gotcha: `typeof []` is `"object"`.** To check for an array, use `Array.isArray(value)`.

**Gotcha: `typeof` of an undeclared name does not throw.** `typeof doesNotExist` gives `"undefined"` without a ReferenceError. This is the one safe way to check whether a global exists.

### 1.2 Literals

A **literal** is a value written directly in code. `42` is a number literal, `"hi"` is a string literal, `true` is a boolean literal, `[1, 2]` is an array literal, `{ a: 1 }` is an object literal. The engine creates the value when it reads the literal.

---

## 2. Each primitive in brief

Each primitive gets its own deep dive later. Here is what you need now.

### `number`

One type for all numbers: integers and decimals. Stored as 64-bit floating point (IEEE 754). Integers are exact up to about 9 quadrillion (`Number.MAX_SAFE_INTEGER` = 9007199254740991). Decimals are approximate: `0.1 + 0.2` is `0.30000000000000004`. Topic 03 covers all of it.

Special number values: `Infinity`, `-Infinity`, and `NaN` ("Not a Number", the result of invalid math like `"abc" * 2`). `NaN` is the only value in JS that is not equal to itself.

### `string`

Text. Any length, including empty `""`. Immutable: you can never change a string, only make new ones. Topic 04 covers all of it.

### `boolean`

`true` or `false`. The result of every comparison. Used by `if`, loops, and logical operators. Every other value can be *converted* to a boolean (the "truthy/falsy" rules, topic 05).

### `undefined`

The value a thing has when nothing has been assigned. You get it from:

- A declared variable with no value: `let x;` makes `x` undefined.
- A missing object property: `({}).foo` is undefined.
- A function that returns nothing.
- A missing function argument.
- An array index past the end.

You *can* write `undefined` explicitly, but normally you don't. It's what the engine gives you to mean "nothing here."

### `null`

Also means "nothing", but it is a value *you* assign on purpose to say "deliberately empty." Common pattern: `let user = null;` meaning "no user yet," and later `user = { ... }`.

**undefined vs null in practice:** undefined is "the engine has nothing"; null is "the programmer chose nothing." Many codebases use only one of them for simplicity. Both are falsy and both are loosely equal to each other (`null == undefined` is true) but not to anything else.

### `bigint`

Whole numbers of unlimited size, written with a trailing `n`: `123n`. Can't mix with `number` in arithmetic. Topic 03.

### `symbol`

Guaranteed-unique values used as hidden object keys. Topic 15.

---

## 3. Variables

A **variable** is a named slot that holds a value. Three keywords create variables: `let`, `const`, `var`.

### 3.1 Vocabulary

```js
let count;          // DECLARATION: creates the variable (value is undefined)
count = 0;          // ASSIGNMENT: puts a value in it
let total = 10;     // DECLARATION + INITIALIZATION in one line
total = 20;         // REASSIGNMENT: replaces the value
```

### 3.2 `let`

Creates a variable that can be reassigned.

```js
let score = 0;
score = 10;        // fine
score = score + 5; // fine, 15
let score = 99;    // SyntaxError: Identifier 'score' has already been declared
```

Can declare without a value: `let x;` (it's `undefined`).

### 3.3 `const`

Creates a variable that **cannot be reassigned**. Must be initialized at declaration.

```js
const PI = 3.14159;
PI = 3;             // TypeError: Assignment to constant variable.
const empty;        // SyntaxError: Missing initializer in const declaration
```

**Gotcha: `const` does not make the value immutable. It makes the binding immutable.** If the value is an object or array, you can still change its contents. You just can't point the name at a different object.

```js
const list = [1, 2, 3];
list.push(4);        // fine: [1, 2, 3, 4]. We changed the array's contents.
list = [9];          // TypeError. We tried to point `list` at a different array.

const person = { name: "Ada" };
person.name = "Grace";  // fine
person = {};            // TypeError
```

Think of `const` as "this name will always refer to the same box." What's in the box can change if the box is an object.

### 3.4 `var` (legacy)

The original way to declare variables, before 2015. It has two behaviours that cause bugs:

1. **Function scope instead of block scope.** A `var` inside an `if` or `for` leaks out of the block.
2. **Hoisting to `undefined`.** You can use a `var` before its declaration line and get `undefined` instead of an error.

```js
if (true) {
  var leaked = "I escaped the block";
  let contained = "I did not";
}
console.log(leaked);     // "I escaped the block"
console.log(contained);  // ReferenceError
```

**Rule: never write `var`.** You will see it in old code and tutorials. Topic 08 explains exactly how it works so you can read that code.

### 3.5 Which one to use

- Default to **`const`**. Most variables never need reassignment.
- Use **`let`** only when you will reassign (counters, accumulators, state that changes).
- Never `var`.

Using `const` by default is not just style. It tells readers "this won't change" and the engine will catch you if you accidentally reassign.

### 3.6 Naming rules

- Letters, digits, `_`, `$`. Cannot start with a digit.
- Case-sensitive.
- Cannot be a reserved word: `break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static await`.
- Unicode letters are allowed (`const café = 1`) but stick to ASCII.

Conventions (not enforced, but everyone follows them):

- `camelCase` for variables and functions: `userName`, `totalPrice`, `isLoggedIn`.
- `PascalCase` for classes and constructors: `User`, `ShoppingCart`.
- `SCREAMING_SNAKE_CASE` for hard-coded constants: `MAX_RETRIES`, `API_URL`.
- Booleans often start with `is`, `has`, `can`, `should`: `isActive`, `hasPermission`.
- Names should say what the value *is*, not what type it is: `users` not `arr`, `count` not `num`.
- `_leading` underscore conventionally means "private, don't touch" (not enforced).

### 3.7 Multiple declarations

```js
let a = 1, b = 2, c = 3;    // legal, but harder to read
let d = 1;                  // preferred: one per line
let e = 2;
```

### 3.8 Redeclaration

`let` and `const` cannot be redeclared in the same scope. `var` can (another reason to avoid it).

---

## 4. Primitives vs references (the core mental model)

This is the most important idea in this topic. Internalize it now and dozens of future bugs disappear.

### 4.1 Primitives are copied by value

When you assign a primitive to another variable, the value is **copied**. The two variables are completely independent.

```js
let a = 10;
let b = a;      // b gets a COPY of 10
b = 20;
console.log(a); // 10   <- a is untouched
```

Same for strings, booleans, everything primitive.

### 4.2 Objects are copied by reference

When you assign an object to another variable, the variable gets a **reference** (think: the address of the object in memory). Both variables now point to the **same** object.

```js
let obj1 = { count: 10 };
let obj2 = obj1;        // obj2 gets a reference to the SAME object
obj2.count = 20;
console.log(obj1.count); // 20   <- obj1 sees the change because it IS the same object
```

Picture it: a variable holding a primitive is a box containing the value. A variable holding an object is a box containing a *sticky note with an address*. Copying the box copies the sticky note; both notes point to the same house.

This applies to arrays and functions too, since they're objects:

```js
const list1 = [1, 2, 3];
const list2 = list1;
list2.push(4);
console.log(list1);  // [1, 2, 3, 4]
```

### 4.3 Why this matters

1. **Passing objects to functions.** The function receives a reference. If it modifies the object, the caller sees it. (Topic 07.)
2. **Comparing objects.** `===` on objects compares *references*, not contents. Two separately-created objects with identical contents are *not* equal.
   ```js
   { a: 1 } === { a: 1 }   // false. Different objects.
   const x = { a: 1 };
   x === x                  // true. Same reference.
   ```
3. **Copying.** To actually copy an object you need to make a new one. Topic 09 and 10 cover shallow vs. deep copies.

### 4.4 Primitives are immutable

You cannot change a primitive value. Operations on primitives always produce new values.

```js
let s = "hello";
s.toUpperCase();     // returns "HELLO" but does NOT change s
console.log(s);      // "hello"
s = s.toUpperCase(); // to "change" s, reassign it to the new value
```

The variable can be reassigned (if it's `let`), but the string `"hello"` itself is never modified. Objects, by contrast, are mutable: their contents can change in place.

### 4.5 Summary table

| | Primitives | Objects |
|---|---|---|
| Types | number, string, boolean, undefined, null, bigint, symbol | object (incl. arrays, functions) |
| Stored in variable | the value itself | a reference to the value |
| `b = a` | copies the value | copies the reference (same object) |
| Mutable? | no | yes |
| `===` compares | the values | the references |

---

## 5. Dynamic typing

A variable has no type; only values have types. A variable can hold different types over its life:

```js
let thing = 42;
thing = "now a string";
thing = true;
thing = null;
```

This is legal. It is also usually a bad idea: code is easier to understand when a variable holds one kind of thing. TypeScript exists largely to enforce that. For now, be disciplined manually.

JavaScript is also **weakly typed**: it will convert between types automatically in many situations (`"5" * 2` is `10`). This is called coercion. Topic 05 covers the complete rules.

---

## 6. Explicit type conversion

You will often need to convert deliberately. The three main conversions:

```js
Number("42");      // 42
Number("4.5");     // 4.5
Number("");        // 0
Number("abc");     // NaN
Number(true);      // 1
Number(null);      // 0
Number(undefined); // NaN

String(42);        // "42"
String(true);      // "true"
String(null);      // "null"
String([1, 2]);    // "1,2"

Boolean(0);        // false
Boolean("");       // false
Boolean("0");      // true   <- non-empty string
Boolean([]);       // true   <- any object
```

Full tables in topic 05. The one rule to carry now: **the falsy values are `false`, `0`, `-0`, `0n`, `""`, `null`, `undefined`, `NaN`. Everything else is truthy**, including `"0"`, `"false"`, `[]`, and `{}`.

---

## 7. Garbage collection (brief)

You never free memory manually. When no variable references an object anymore, the engine's **garbage collector** eventually reclaims it. You mostly don't think about this. It becomes relevant with closures and long-lived references (topic 08, 16).

---

## 8. Common mistakes

- Using `=` (assignment) when you meant `===` (comparison). `if (x = 5)` assigns 5 and is always true.
- Thinking `const` freezes an object. It doesn't. Use `Object.freeze` (topic 10) for that.
- Expecting `b = a` to copy an array. It doesn't. Use `[...a]` or `a.slice()`.
- Checking `typeof x === "array"`. There is no such type. Use `Array.isArray`.
- Comparing two objects with `===` and expecting content equality.
- Forgetting that `typeof null` is `"object"` when checking for objects: `if (typeof x === "object")` is true for null. Check `x !== null && typeof x === "object"`.

---

## 9. Cheat sheet

```
Types:     number string boolean undefined null bigint symbol | object
typeof v   -> string naming the type ("object" for null and arrays, "function" for functions)

const x = v;   cannot reassign; must initialize; object contents still mutable
let x = v;     can reassign
var            never use

Primitives: copied by value, immutable
Objects:    copied by reference, mutable, === compares identity

Falsy: false 0 -0 0n "" null undefined NaN   (everything else truthy)

Number(v) String(v) Boolean(v)   explicit conversion
Array.isArray(v)                 array check
```

---

## 10. Exercises

Write answers in `exercises.js`.

### Beginner

1. **Eight types.** Declare one variable of each of the eight types and print `typeof` for each. For `object`, use an object literal. Note the two surprising results in comments.
2. **let vs const.** Declare a `let` and reassign it. Declare a `const` and try to reassign it (keep the line commented, note the error). Declare a `const` holding an array and push into it successfully.
3. **undefined sources.** Produce `undefined` in four different ways (uninitialized variable, missing property, function with no return, missing argument). Print each.
4. **Naming.** Given the list of names in the file, mark each as valid or invalid identifier and, if valid, whether it follows convention.

### Intermediate

5. **Copy semantics.** Predict the output of the copy-by-value and copy-by-reference snippets in the file before running them. Explain in a comment why they differ.
6. **Real copy.** Make an independent copy of an array so that modifying the copy does not change the original. Use two different techniques.
7. **Conversions.** Predict and verify the result of `Number`, `String`, and `Boolean` on each value in the list provided.
8. **Null checking.** Write a function `isObject(v)` that returns `true` for objects and arrays but `false` for `null` and every primitive. Test it against all eight types.

### Advanced

9. **Shared reference bug.** The file contains a function that is supposed to return a "default settings" object, but callers end up corrupting each other's settings. Find the bug, explain it, and fix it.
10. **Immutability demo.** Show that strings are immutable: try to change a character via index assignment (`s[0] = "X"`), observe nothing happens (in sloppy mode) or throws (in strict mode), and then produce the desired string correctly.
11. **typeof edge cases.** Without running, write what `typeof` returns for: `NaN`, `Infinity`, `[]`, `null`, `undefined`, `class {}`, `Symbol()`, `10n`, `new Number(5)`, `Math`. Then verify. Explain the `new Number(5)` result.
12. **Memory model drawing.** In a comment, draw (ASCII) the boxes-and-arrows picture for the snippet given in the file after each line executes. This is the mental model; make it concrete.

---

# Expert layer

## 11. `typeof`, tags, realms: checking types properly

### 11.1 What `typeof` actually does

The specification's `typeof` is a lookup table on the value's type, with one twist for objects: an object that has an internal `[[Call]]` method (a function or class) reports `"function"`; every other object reports `"object"`. `index.js` prints the full table, with a second column from `Object.prototype.toString`:

| Value | `typeof` | `Object.prototype.toString.call(v)` |
|-------|----------|--------------------------------------|
| `undefined` | `undefined` | `[object Undefined]` |
| `null` | `object` | `[object Null]` |
| `true`, `1`, `1n`, `"s"`, `Symbol()` | `boolean`, `number`, `bigint`, `string`, `symbol` | `[object Boolean]` … `[object Symbol]` |
| `{}`, `[]` | `object` | `[object Object]`, `[object Array]` |
| `() => {}`, `class {}` | `function` | `[object Function]` |
| `new Date(0)`, `/x/`, `new Map()`, `Promise.resolve()`, `new Error()` | `object` | `[object Date]`, `[object RegExp]`, `[object Map]`, `[object Promise]`, `[object Error]` |
| `Math`, `JSON`, `globalThis` (Node) | `object` | `[object Math]`, `[object JSON]`, `[object global]` |
| `new (class Foo {})()` | `object` | `[object Object]` |
| `{ [Symbol.toStringTag]: "Custom" }` | `object` | `[object Custom]` |

- **Why `typeof null === "object"`**: the first implementation stored values with a small type tag in the low bits; the tag for objects was `0`, and `null` was represented as the null pointer, whose bits are all zero. So `null` read as an object. A proposal to fix it during ES6's design was rejected because it would break existing websites.
- **The one exception in the other direction**: Annex B's `document.all` (a legacy browser collection) has an internal `[[IsHTMLDDA]]` slot that makes `typeof document.all === "undefined"` and makes it falsy, so ancient "is this Internet Explorer?" checks keep working.
- `Object.prototype.toString` reads `Symbol.toStringTag`, so its result is **forgeable** (the last row). Built-ins set the tag; your classes can too. Use it for debugging and logging, never for security decisions.

### 11.2 Realms, and why `instanceof` is not a type check

A **realm** is a complete set of built-ins: its own `Array`, `Object`, `Error`, global object. Every iframe, every web worker, every Node `vm` context is a separate realm. `instanceof` walks the prototype chain looking for *this realm's* constructor, so it fails across realms:

```js
const otherRealmArray = vm.runInNewContext("[1, 2]");
otherRealmArray instanceof Array;   // false
Array.isArray(otherRealmArray);     // true   ← a "brand check" on an internal slot
```

**Brand checks** look at internal slots that cannot be faked and work across realms: `Array.isArray`, `Error.isError` (topic 01 §18), `ArrayBuffer.isView`, `Number.isNaN`/`isInteger`/`isSafeInteger`/`isFinite`, `Promise.resolve(x) === x` (is it a native promise?). Prefer them over `instanceof` whenever values can come from elsewhere: iframes, `postMessage`, test frameworks that run code in separate contexts (Jest does), or two copies of a library in `node_modules` (topic 14 §2.4).

### 11.3 A type-checking toolbox

All verified in `index.js`:

```js
const isPrimitive   = (v) => Object(v) !== v;             // Object(primitive) wraps it in a new object
const isObjectLike  = (v) => v !== null && typeof v === "object";
const isPlainObject = (v) => isObjectLike(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v));
                                                          // {} and Object.create(null): true; [], Date, class instances: false
const isClass       = (fn) => typeof fn === "function" && /^class[\s{]/.test(Function.prototype.toString.call(fn));
                                                          // classes cannot be called without new: "Class constructor K cannot be invoked without 'new'"
const isThenable    = (v) => v !== null && (typeof v === "object" || typeof v === "function") && typeof v.then === "function";
                                                          // what await and Promise.resolve actually test
```

Two philosophies apply. **Duck typing** ("if it has a `then` method, treat it as a promise") is how the language itself works for thenables and iterables, and it keeps code flexible. **Brand checking** (internal slots) is for when the exact kind matters. In application code, the modern answer is to check types at the boundaries (validate JSON from the network with a schema, topic 28) and let TypeScript (topic 21) enforce them inside.

---

## 12. How the language models variables

### 12.1 Environment records

The specification describes scopes as **environment records**: tables mapping names to **bindings**. Each binding records whether it is mutable and whether it is initialised yet.

| Record | Created for | Holds |
|--------|------------|-------|
| Declarative | blocks, `catch`, functions' bodies | `let`, `const`, `class`, block-level functions |
| Function | each call | parameters, `var`s, the `this` binding, `arguments`, `new.target` |
| Module | each ES module | top-level declarations and *import bindings* (live views of another module's bindings, topic 14) |
| Object | `with` statements, the global object | properties of an object, presented as variables |
| Global | the realm | an **object record** over `globalThis` (for `var` and `function`) *plus* a declarative record (for `let`, `const`, `class`) |

The split global record is visible from a classic script, which `index.js` creates with `vm.runInThisContext("var scriptVar = 1; let scriptLet = 2; function scriptFn() {}")`:

- `globalThis.scriptVar` is `1` and `typeof globalThis.scriptFn` is `"function"`: `var` and function declarations became properties of the global object.
- `globalThis.scriptLet` is `undefined`, yet a *later* script can still read `scriptLet` (`2`): it lives in the global declarative record, often called the **script scope**, shared by all classic scripts but not a property of anything.
- The `var`-created property is **non-configurable** (`{"value":1,"writable":true,"enumerable":true,"configurable":false}`): `Reflect.deleteProperty` returns `false`, and `delete` in strict mode throws `TypeError: Cannot delete property 'scriptVar'`. A global created by a sloppy-mode assignment to an undeclared name is configurable and deletes fine.
- Re-declaring `let scriptLet` in a later script is `SyntaxError: Identifier 'scriptLet' has already been declared`. This is why two unrelated `<script>` tags on one page that both use `let config` break each other, and why bundlers and modules exist.

In CommonJS files and ES modules none of this happens: their top level is a function or module scope, not the global scope.

### 12.2 The temporal dead zone

`let`, `const` and `class` bindings are **created** when their scope is entered (so they are "hoisted"), but not **initialised** until their declaration executes. The gap is the **temporal dead zone** (TDZ). Every access in it throws:

```
TDZ read:                              ReferenceError: Cannot access 'value' before initialization
typeof in the TDZ:                     ReferenceError (same)   ← typeof of an UNDECLARED name returns "undefined"
class declarations:                    ReferenceError: Cannot access 'C' before initialization
default parameter reading a later one: function f(a = b, b = 1) → ReferenceError: Cannot access 'b'
```

"Temporal" means it depends on **when** code runs, not where it is written. A function declared *above* the `let` that reads the variable works if it is *called* after the declaration has run (`'initialised'`) and throws if called before (`ReferenceError`). By contrast, `var` is hoisted *and initialised to `undefined`* (`typeof hoisted` before its line is `'undefined'`), and function declarations are hoisted with their whole body (callable before their line). The TDZ exists so that `const` is never observed with two different values (`undefined` then the real one) and to turn use-before-definition bugs into loud errors.

### 12.3 Bindings in loops

A `for (let i = ...; ...; ...)` loop creates a **fresh binding of `i` for every iteration**, copying the previous value in (the spec's `CreatePerIterationEnvironment`). Closures created in the body capture *that iteration's* binding:

```js
for (var vi = 0; vi < 3; vi++) fns.push(() => vi);   // all three closures share one vi → 3,3,3
for (let li = 0; li < 3; li++) fns.push(() => li);   // three bindings                  → 0,1,2
```

This is the classic "every click handler logs the last index" bug, fixed by changing one keyword. `for (const i = 0; i < 3; i++)` throws `TypeError: Assignment to constant variable.` at the first `i++`; `for (const x of arr)` and `for (const k in obj)` are fine and idiomatic because each iteration gets a new binding initialised once.

### 12.4 The redeclaration rules

Run by `index.js`, each in its own sloppy function:

| Code | Result |
|------|--------|
| `var x = 1; var x = 2;` | allowed, `2` |
| `let x; var x;` | `SyntaxError: Identifier 'x' has already been declared` |
| `function f(){} var f;` | allowed: `var` without an initialiser does not overwrite (`typeof f` is `'function'`) |
| `function f(){} let f;` | `SyntaxError` |
| parameter `p` + `let p` in the body | `SyntaxError` |
| parameter `p` + `var p` | allowed, keeps the argument (`5`) |
| `let s` in two `case` clauses | `SyntaxError`: all cases share **one** block |
| `case` clauses wrapped in `{ }` | fine, each has its own block |
| `catch (e)` + `let e` | `SyntaxError` |
| `catch (e)` + `var e` | allowed (an Annex B exception) |

Practical rule: wrap `case` bodies that declare variables in braces, and let `let`/`const` make every accidental redeclaration an error.

---

## 13. How V8 represents values

`deep/representation.js` asks V8 for the internal type of each value (`%DebugPrint`, available only with `--allow-natives-syntax`):

| Value | V8 internal type |
|-------|------------------|
| `"literal"` | `INTERNALIZED_ONE_BYTE_STRING_TYPE` |
| `a + b` | `CONS_ONE_BYTE_STRING_TYPE` |
| `big.slice(5, 150)` | `SLICED_ONE_BYTE_STRING_TYPE` |
| `"snow ☃ man"` | `INTERNALIZED_TWO_BYTE_STRING_TYPE` |
| `42` | Smi (not a heap object at all) |
| `1.5`, `-0` | `HEAP_NUMBER_TYPE` |
| `undefined`, `null`, `true` | `ODDBALL_TYPE` |
| `10n` | `BIG_INT_BASE_TYPE` |
| `Symbol("id")` | `SYMBOL_TYPE` |
| `{ x: 1 }`, `[1, 2, 3]` | `JS_OBJECT_TYPE`, `JS_ARRAY_TYPE` |

What this explains:

- **Strings have several shapes behind one type.** Concatenation produces a **cons string** (a *rope*: a node pointing at the two halves) in O(1), which is why `s += piece` in a loop is fast in modern engines. The rope is **flattened** into a flat string the first time something needs random access (indexing, regex, hashing). `slice`/`substring` of a long string can produce a **sliced string** that points into the original instead of copying, so a 20-character slice of a 50 MB string keeps all 50 MB alive. If you keep tiny pieces of huge strings (parsing a big file and storing a few tokens), force a copy. Verified in `index.js`: `` `${piece}` `` and `piece + ""` still return the **sliced** string; `JSON.parse(JSON.stringify(piece))`, `Buffer.from(piece).toString()` and `[...piece].join("")` return a fresh **sequential** string (`SEQ_ONE_BYTE_STRING_TYPE`) that no longer references the original.
- **One-byte vs two-byte**: strings containing only Latin-1 characters use one byte per character; a single character outside Latin-1 (`☃`) switches the whole string to two bytes per character, doubling its memory.
- **Internalized strings** are deduplicated in a table; identifiers, property keys and literals are internalized, which is why property lookups compare pointers, not characters.
- **Numbers**: integers in the Smi range (topic 01 §11.2) live directly in the pointer; everything else, including `-0`, is a boxed `HeapNumber`. Arrays of numbers have their own unboxed "double" storage (topic 09).
- **`undefined`, `null`, `true`, `false`** are **oddballs**: one shared object each, which is why comparing them is a pointer comparison.

### 13.1 "Pass by reference"? No: call by sharing

JavaScript passes **every** argument by value. For an object, the value is a reference. So:

```js
function reassign(obj) { obj = { replaced: true }; }   // rebinds the LOCAL name only
function mutate(obj)   { obj.mutated = true; }         // changes the shared object
reassign(shared); mutate(shared);
shared;                                                // { original: true, mutated: true }
```

A true pass-by-reference language could write `swap(a, b)` that swaps the caller's variables; in JavaScript `swap(s1, s2)` leaves them unchanged (`first second`), while destructuring assignment `[s1, s2] = [s2, s1]` swaps them in place. The precise name is **call by sharing**. When someone says "objects are passed by reference" they mean the mutation half of this, and the reassignment half is where their mental model breaks.

---

## 14. Equality: four algorithms and `-0`

The specification has four equality algorithms, and different features use different ones:

| Algorithm | Used by | `NaN` vs `NaN` | `0` vs `-0` |
|-----------|---------|----------------|-------------|
| **IsStrictlyEqual** | `===`, `!==`, `switch`, `indexOf`, `lastIndexOf` | `false` | `true` |
| **SameValueZero** | `includes`, `Map`/`Set` keys, `TypedArray` lookups | `true` | `true` |
| **SameValue** | `Object.is`, `Object.defineProperty` change detection, React's state comparison | `true` | `false` |
| **IsLooselyEqual** | `==`, `!=` | `false` | `true` (plus conversions: topic 05) |

`index.js` confirms each column: `[NaN].indexOf(NaN)` is `-1` but `[NaN].includes(NaN)` is `true`; `new Set([NaN]).has(NaN)` is `true`; two `{}` are never equal under any algorithm because objects compare by identity.

### 14.1 Negative zero

IEEE 754 numbers have a sign bit even for zero, so `-0` is a real value:

- **Produced by** (all verified): `-0`, `0 * -1`, `Math.round(-0.4)`, `-0 / 1`, `JSON.parse("-0")`, `Math.sign(-0)`, `Math.min(0, -0)`.
- **Hidden by** almost every conversion: `String(-0)`, template literals, `JSON.stringify(-0)` and `(-0).toFixed(1)` all print `0` / `0.0`. `console.log(-0)` shows `-0` because `util.inspect` checks for it.
- **Detected by** `Object.is(x, -0)` or `1 / x === -Infinity`; `x === 0` is `true` for both zeros.
- **Why it exists**: it preserves direction. `Math.atan2(0, -0)` is π (≈ `3.1416`) while `Math.atan2(0, 0)` is `0`. Velocities, rounding toward zero and limits in graphics code rely on the sign.
- `Map` and `Set` normalise a `-0` key to `+0` (✔ `get(0)` finds it, and the stored key is `+0`).

Where it bites (verified): a refund that rounds to nothing prints as a negative price. `new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(-0)` is `"-$0.00"` and `(-0.001).toFixed(2)` is `"-0.00"`; `{ signDisplay: "negative" }` prints `"0"` (topic 03). React's `useState` compares with `Object.is`, so setting state from `0` to `-0` triggers a re-render.

---

## 15. Primitive wrapper objects

`"abc".length` works because the engine applies **ToObject** to the primitive, creating a temporary `String` object, reads the property from it (through `String.prototype`), and discards it. The same happens for numbers, booleans, symbols and BigInts. Engines optimise the temporary object away, so this costs nothing.

You can also create wrappers explicitly, and you never should:

- `typeof new String("abc")` is `"object"`; `new Boolean(false)` is **truthy** (it is an object).
- `new String("a") === "a"` is `false`; `==` is `true` (it unwraps); two wrappers are never `===` each other.
- `new Symbol()` and `new BigInt(1)` throw `TypeError: … is not a constructor` precisely to stop people creating wrappers; `Object(Symbol("x"))` still produces one if you insist.
- `Number("5")` (a function call) converts and returns a primitive; `new Number("5")` returns an object. The same for `String(...)` and `Boolean(...)`.
- Setting a property on a primitive: in sloppy mode it is written onto the temporary wrapper and lost (`undefined` when read back); in strict mode it throws `TypeError: Cannot create property 'extra' on string 'abc'`.
- A method added to `String.prototype` sees `this` as a **wrapper object** in sloppy mode (`typeof this === "object"`) and as the primitive in strict mode (topic 01 §16).

---

## 16. The full spectrum of "nothing"

### 16.1 Seven distinct states

| State | Example | How to detect |
|-------|---------|---------------|
| Undeclared | a name never declared anywhere | `typeof x === "undefined"` (the only safe test) |
| In the TDZ | `let x` below this line | any access throws `ReferenceError` |
| Declared, unassigned | `let x;` | `x === undefined` |
| Property absent | `obj.missing` | `!("missing" in obj)`, `!Object.hasOwn(obj, "missing")` |
| Property present, value `undefined` | `{ present: undefined }` | `"present" in obj` is `true`; `Object.keys` lists it |
| Array hole | `[ , 1]` | `!(0 in arr)`; printed as `<1 empty item>`; skipped by `map`/`forEach` |
| `null` | deliberate empty | `x === null` |

`index.js` shows the property cases side by side: `'present' in` is `true`, `'absent' in` is `false`, `Object.hasOwn` agrees, and `Object.keys` includes `present`. They behave differently in many APIs:

- `JSON.stringify({ a: undefined, b: null })` is `{"b":null}`: undefined properties are **dropped**, `null` survives; inside arrays `undefined` and functions become `null` (`[null,null]`).
- **Default parameters** and **destructuring defaults** apply only for `undefined`: `withDefault(null)` returns `null`, `{ d2 = "dflt" } = { d2: null }` gives `null`.
- `??`, `?.` and `== null` treat `null` and `undefined` alike.
- Spreading `{ ...{ a: undefined } }` copies the key; `Object.assign` too. Holes become `undefined` when spread into a new array.

### 16.2 `undefined` is not a keyword

`undefined` is a property of the global object, **read-only and non-configurable** (`{"writable":false,"enumerable":false,"configurable":false}`), so you cannot overwrite the global one. But it is not reserved: a parameter or local variable named `undefined` shadows it (`f(42)` with parameter `undefined` returns `42`). `void 0` always evaluates to the real `undefined`, which is why minifiers emit it (it is also shorter).

### 16.3 Which "nothing" APIs return

| Returns `undefined` | Returns `null` |
|---------------------|----------------|
| missing property, `Array.prototype.find`, `Map.prototype.get`, a function with no `return`, a missing argument, `arr[outOfRange]` | `String.prototype.match` with no match, `RegExp.prototype.exec`, `JSON.parse("null")`, `Object.getPrototypeOf(Object.prototype)`, DOM `querySelector`/`getElementById`, `localStorage.getItem` for a missing key |

The pattern: `undefined` for "the language had nothing there", `null` for "this API deliberately reports absence".

### 16.4 Designing with "nothing"

Pick one convention per codebase and write it down. A common, robust one: **`undefined` means absent, `null` is used only where an external format requires it** (JSON from an API, the DOM). Make optional fields *optional* (absent), never `null` markers for states like "failed to load". Topic 28 §3 is a production incident caused by exactly that: `null` placed in fields whose schema said "string", which silently dropped every analytics event for affected customers. TypeScript's `strictNullChecks` and `exactOptionalPropertyTypes` make the distinction checkable.

---

## 17. Immutability and copying

### 17.1 Levels of protection

`index.js` applies each level and tries three operations with `Reflect.set`/`Reflect.deleteProperty` (which return `true`/`false` instead of throwing):

| | add a property | change `x` | delete `x` |
|---|---|---|---|
| `Object.preventExtensions` | no | yes | yes |
| `Object.seal` | no | yes | no |
| `Object.freeze` | no | no | no |

All three are **shallow**: `Object.freeze({ nested: { inner: 1 } })` still lets `frozen.nested.inner = 99` succeed (`Object.isFrozen(frozen.nested)` is `false`). A recursive `deepFreeze` fixes that, after which a write throws in strict mode (`TypeError: Cannot assign to read only property 'c'`) and is silently ignored in sloppy mode. Freezing is irreversible, and freezing objects you do not own (library data, React props in development) can break code that expected to mutate them.

`const` protects a **binding**, `freeze` protects an **object**, and TypeScript's `readonly` / `as const` protect **types** at compile time only; none of the three implies the others.

### 17.2 Copying, compared

| Technique | Depth | Keeps | Loses / breaks |
|-----------|-------|-------|----------------|
| `{ ...obj }`, `Object.assign({}, obj)`, `[...arr]`, `arr.slice()` | **shallow** (✔ `nested` is shared) | own enumerable properties, symbols | getters become plain values, prototypes, non-enumerables |
| `JSON.parse(JSON.stringify(obj))` | deep | plain data | ✔ `Date` → string, `Map`/`Set`/`RegExp` → `{}`, `NaN`/`Infinity` → `null`, `undefined` dropped, BigInt and cycles **throw** |
| `structuredClone(obj)` | deep | ✔ `Date`, `Map`, `Set`, `RegExp`, `BigInt`, `NaN`, typed arrays, **cycles** | ✔ functions and symbols throw `DataCloneError`; class instances come back as plain objects (prototype lost); getters, property descriptors |
| hand-written / library (`lodash.cloneDeep`) | deep | whatever you decide | your bugs |

`structuredClone` is the same algorithm browsers use for `postMessage`, `IndexedDB` and workers (topics 18 and 28). For state that changes often, **don't copy deeply at all**: update immutably (copy only the path that changes, topic 23's reducers) or use a library such as Immer that does it for you.

---

## 18. Names, shadowing and globals

- **Shadowing**: an inner declaration hides an outer one with the same name for the inner scope (`block-level` inside, `module-level` outside). Legal, often a bug; ESLint's `no-shadow` flags it.
- **Browser global collisions**: `window` has properties such as `name`, `status`, `length`, `top`, `self`, `event`, none of which exist in Node. In a classic browser script, a top-level `var name = 1` writes `window.name`, which the browser coerces to the string `"1"` (and which survives navigation between pages). A top-level `var top` cannot be assigned at all. The same file works in Node. Modules and `let`/`const` avoid this entirely.
- **Naming at expert level**: put **units** in names (`timeoutMs`, `sizeBytes`, `priceMinorUnits`), make booleans positive and predicate-like (`isEnabled`, `hasAccess`, not `notDisabled`), name collections in the plural and their elements in the singular (`for (const user of users)`), use the domain's vocabulary (a "cart", not a "cart", if the business says cart), and avoid abbreviations except universally known ones (`id`, `url`, `i` in short loops).

---

## 19. Expert cheat sheet

```
typeof      table lookup; objects with [[Call]] → "function"; null → "object" (type-tag history); document.all → "undefined"
tags        Object.prototype.toString.call(v) → "[object Null]" etc.; forgeable via Symbol.toStringTag
realms      instanceof fails across iframes / vm / Jest contexts → brand checks: Array.isArray, Error.isError, ArrayBuffer.isView
toolbox     isPrimitive: Object(v) !== v · isPlainObject: proto is Object.prototype or null · isThenable: typeof v.then === "function"
bindings    environment records: declarative, function, module, object, global (= globalThis props for var/function + script scope for let/const)
            var at script top level → non-configurable global property; let → script scope (shared by all classic scripts)
TDZ         let/const/class created at scope entry, initialised at their line; any access before → ReferenceError (typeof too)
            temporal: a function reading the variable works if CALLED after init · f(a = b, b) → ReferenceError
loops       for (let i …) → new binding per iteration (closures see 0,1,2) · for (const i = 0; …; i++) → TypeError · for (const x of …) fine
redeclare   var+var ok · let+anything SyntaxError · switch cases share one block → wrap in { } · catch (e) + var e allowed
V8          Smi | HeapNumber (1.5, -0) | Oddball (undefined, null, booleans) | strings: internalized, cons (ropes), sliced, one-/two-byte
            slices of huge strings keep the whole string alive · one non-Latin-1 char doubles string memory
calls       call by sharing: reassigning a parameter never affects the caller; mutating its object does
equality    === (indexOf, switch) · SameValueZero (includes, Map, Set) · SameValue (Object.is, React) · == (topic 05)
-0          made by 0*-1, Math.round(-0.4), JSON.parse("-0") · printed as 0 everywhere except console.log · Object.is(x, -0) · Map normalises to +0
wrappers    never new String/Number/Boolean · new Boolean(false) is truthy · Symbol/BigInt not constructors · props on primitives lost / TypeError
nothing     undeclared · TDZ · unassigned · absent property · present-undefined · hole · null
            JSON drops undefined props, nulls them in arrays · defaults fire for undefined only · ?? and == null treat both alike
            undefined is a read-only global but shadowable → void 0
immutable   preventExtensions < seal < freeze, all shallow · const = binding · readonly = types only
copy        spread/assign shallow · JSON loses Date/Map/undefined/NaN · structuredClone keeps Date/Map/Set/cycles, throws on functions, drops prototypes
```

---

## 20. Expert exercises

13. **Brand checks.** Create values in a second realm with `vm.runInNewContext` (an array, a `Date`, an `Error`, a `Map`, a promise). For each, compare `instanceof`, `Object.prototype.toString`, and the best available brand check. Write `typeOf(value)` that returns a precise, realm-independent name (`"null"`, `"array"`, `"date"`, `"map"`, `"promise"`, `"plain-object"`, `"class-instance:Name"`…) and test it against both realms.
14. **Script scope.** Using `vm.runInThisContext`, demonstrate every row of the global environment behaviour: `var` creates a non-configurable property, `function` too, `let`/`const`/`class` do not but are visible across scripts, redeclaration across scripts fails, and an implicit global is deletable. Explain how this maps to two `<script>` tags in a browser page.
15. **TDZ puzzles.** Predict, then verify, the result of each: `let x = x;` · `const f = () => y; let y = 1; f();` · `function g(a = a) {}; g()` · `{ typeof T; class T {} }` · `switch (1) { case 0: let z = 0; case 1: z = 1; }`. Explain each with environment-record vocabulary.
16. **Closures in loops, the old way.** Rewrite the `var` loop that logs `3,3,3` so it logs `0,1,2` *without* changing `var` to `let`, in three different ways (an IIFE, `forEach`, `bind`). Then explain why `let` makes all three unnecessary.
17. **String memory.** Build a 50 MB string, keep a 20-character `slice` of it, drop the big string, and use `--expose-gc` with `global.gc()` and `process.memoryUsage().heapUsed` to show whether the memory was released. Then copy the slice in a way that releases it and prove it.
18. **Equality table.** Produce a table of `===`, `Object.is`, `includes`, `indexOf`, `Set.has` and `Map.get` for every pair among `NaN`, `0`, `-0`, `"0"`, `null`, `undefined`, `[]`, `{}`. Mark the cells that surprise you and name the algorithm responsible.
19. **Find the -0.** Write a function that formats a temperature to one decimal place and a test showing it prints `"-0.0"` for `-0.04`. Fix it so that values that round to zero always print `"0.0"`, and keep the sign for everything else.
20. **Absent vs undefined.** Write `diff(a, b)` that reports added, removed and changed keys between two objects and treats "absent" and "present with value `undefined`" as different. Test it against the seven states in §16.1 where they apply. Then do the same comparison after a `JSON.stringify`/`JSON.parse` round trip and explain what was lost.
21. **Clone everything.** Write `deepClone(value)` that handles primitives, plain objects, arrays, `Date`, `Map`, `Set`, `RegExp`, typed arrays, class instances (keeping the prototype), getters (copying the descriptor), and cycles. Test it against `structuredClone` on the same inputs and document every difference.
22. **Immutable update.** Given a deeply nested state object (`users[3].addresses[1].city`), write `setIn(state, path, value)` that returns a new object, copying only the objects on the path and sharing everything else. Prove sharing with `===` and that the original is untouched (deep-freeze it first so any mutation throws).

---

## Further reading

- ECMAScript spec, "Environment Records": https://tc39.es/ecma262/#sec-environment-records · `typeof`: https://tc39.es/ecma262/#sec-typeof-operator · equality algorithms: https://tc39.es/ecma262/#sec-samevalue
- "The history of typeof null" (Axel Rauschmayer): https://2ality.com/2013/10/typeof-null.html
- V8 blog, "Fast properties" and string internals: https://v8.dev/blog/fast-properties
- MDN Equality comparisons and sameness: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Equality_comparisons_and_sameness
- MDN `structuredClone`: https://developer.mozilla.org/en-US/docs/Web/API/structuredClone
- MDN Data types and structures: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Data_structures
- MDN `let`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/let
- MDN `const`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/const
- MDN `typeof`: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/typeof
