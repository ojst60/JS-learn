// Acceptance tests for Project 18: a tiny ES-module bundler.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import vm from "node:vm";
import { loadProject } from "./helpers.mjs";

const { skip, mod } = await loadProject("bundler");

function fixture(files) {
  const dir = mkdtempSync(join(tmpdir(), "bundler-"));
  for (const [name, src] of Object.entries(files)) { mkdirSync(dirname(join(dir, name)), { recursive: true }); writeFileSync(join(dir, name), src); }
  return dir;
}
function execute(code) {
  const logs = [];
  const context = vm.createContext({ log: (...a) => logs.push(a.join(" ")) });
  vm.runInContext(code, context);
  return logs;
}

describe("Project 18: bundler", { skip }, () => {
  test("bundles default, named, renamed and namespace imports into one script", async () => {
    const dir = fixture({
      "main.js": 'import greet from "./greet.js";\nimport { add, PI as pi } from "./math/ops.js";\nimport * as ops from "./math/ops.js";\nlog(greet("Ada"), add(2, 3), pi, ops.add(1, 1));\n',
      "greet.js": "export default function greet(name) { return `hello ${name}`; }\n",
      "math/ops.js": "export const PI = 3.14;\nexport function add(a, b) { return a + b; }\n",
    });
    try {
      const code = await mod.bundle(join(dir, "main.js"));
      assert.equal(typeof code, "string");
      assert.ok(!/^\s*import\s/m.test(code) && !/^\s*export\s/m.test(code), "the output must be a plain script with no import/export statements");
      assert.deepEqual(execute(code), ["hello Ada 5 3.14 2"]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("runs each module once, dependencies before dependents", async () => {
    const dir = fixture({
      "main.js": 'import "./a.js";\nimport "./b.js";\nlog("main");\n',
      "a.js": 'import "./shared.js";\nlog("a");\n',
      "b.js": 'import "./shared.js";\nlog("b");\n',
      "shared.js": 'log("shared");\nexport const x = 1;\n',
    });
    try {
      assert.deepEqual(execute(await mod.bundle(join(dir, "main.js"))), ["shared", "a", "b", "main"]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("supports export lists with renaming and default export expressions", async () => {
    const dir = fixture({
      "main.js": 'import config, { internalName as publicName, other } from "./config.js";\nlog(config.mode, publicName, other);\n',
      "config.js": 'const internalName = "renamed";\nconst other = 42;\nexport { internalName, other };\nexport default { mode: "production" };\n',
    });
    try {
      assert.deepEqual(execute(await mod.bundle(join(dir, "main.js"))), ["production renamed 42"]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("throws an error naming the module that cannot be resolved", async () => {
    const dir = fixture({ "main.js": 'import x from "./missing.js";\nlog(x);\n' });
    try {
      await assert.rejects(() => mod.bundle(join(dir, "main.js")), /missing\.js/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  test("keeps module scopes separate (same local name in two modules)", async () => {
    const dir = fixture({
      "main.js": 'import { value as a } from "./a.js";\nimport { value as b } from "./b.js";\nconst value = "main";\nlog(a, b, value);\n',
      "a.js": 'export const value = "from a";\n',
      "b.js": 'export const value = "from b";\n',
    });
    try {
      assert.deepEqual(execute(await mod.bundle(join(dir, "main.js"))), ["from a from b main"]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
