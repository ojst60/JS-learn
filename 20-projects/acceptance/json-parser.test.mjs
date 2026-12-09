// Acceptance tests for Project 17: a JSON parser and serializer written from scratch.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { loadProject } from "./helpers.mjs";

const { skip, mod } = await loadProject("json-parser");
const CONTROL = String.fromCharCode(1);
const valid = [
  "0", "-0", "1.5e3", "-2.25E-2", "123456789", "true", "false", "null", '""', '"plain"',
  '"escapes: \\" \\\\ \\/ \\b \\f \\n \\r \\t"', '"unicode: \\u00e9 \\ud83d\\ude00"',
  "[]", "{}", "[1, [2, [3, []]]]", '{"a": {"b": {"c": [true, null, {"d": "e"}]}}}',
  '  \n\t {"spaced" : [ 1 , 2 ] }  \n', '{"dup": 1, "dup": 2}',
];

describe("Project 17: JSON parser", { skip }, () => {
  test("parses every valid document exactly like JSON.parse", () => {
    for (const text of valid) assert.deepStrictEqual(mod.parse(text), JSON.parse(text), `input: ${text}`);
  });

  test("reports SyntaxError with 1-based line and column of the offending character", () => {
    const cases = [
      ['{"a":1,}', /line 1 column 8/],
      ["[\n  1,\n  oops\n]", /line 3 column 3/],
      ['"abc', /line 1 column 5/],
      ["01", /line 1 column 2/],
      ['{"a" 1}', /line 1 column 6/],
      ["[1 2]", /line 1 column 4/],
      ["", /line 1 column 1/],
      ["tru", /line 1 column 1/],
    ];
    for (const [text, where] of cases) {
      assert.throws(() => mod.parse(text), (err) => err instanceof SyntaxError && where.test(err.message), `input: ${JSON.stringify(text)}`);
    }
  });

  test("rejects raw control characters inside strings", () => {
    assert.throws(() => mod.parse(`"a${CONTROL}b"`), SyntaxError);
  });

  test("stringify matches JSON.stringify for JSON-compatible values, with and without indentation", () => {
    const values = [0, -0, 1.5, "q\"uote\\ " + CONTROL + "\n", true, null, [], {}, [1, [2, []], {}], { a: 1, b: [true, { c: null }], d: "x" }];
    for (const v of values) {
      assert.equal(mod.stringify(v), JSON.stringify(v), `value: ${JSON.stringify(v)}`);
      assert.equal(mod.stringify(v, 2), JSON.stringify(v, null, 2), `value (indent 2): ${JSON.stringify(v)}`);
    }
  });

  test("stringify drops undefined/functions in objects, writes null for them in arrays, and null for NaN/Infinity", () => {
    const v = { keep: 1, drop: undefined, fn() {}, list: [undefined, () => {}, NaN, Infinity] };
    assert.equal(mod.stringify(v), JSON.stringify(v));
  });

  test("round trip: parse(stringify(x)) deep-equals x", () => {
    const x = { users: [{ id: 1, name: "Ada", tags: ["math", "é"], active: true, manager: null }], total: 1 };
    assert.deepStrictEqual(mod.parse(mod.stringify(x, 2)), x);
  });
});
