// §18 ESLint in depth: a custom rule with RuleTester, flat-config matching pitfalls, rule timing, the cost of typed
// linting, and legacy .eslintrc support in ESLint 9 vs 10 ("eslint10" is an npm alias).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ESLint, Linter, RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { expect, indent, run, section, tempDir, topic } from "./lib/sh.mjs";

// The analytics incident from topic 28 §3 as a lint rule: never push an object with a `null` field to the data layer.
const noNullAnalyticsFields = {
  meta: {
    type: "problem",
    docs: { description: "disallow null values in objects pushed to dataLayer" },
    hasSuggestions: true,
    messages: {
      nullField:
        "'{{name}}' is null: omit unknown fields instead (null fails string-typed schemas)",
      remove: "Remove '{{name}}'",
    },
    schema: [],
  },
  create(context) {
    const isDataLayerPush = (callee) =>
      callee.type === "MemberExpression" &&
      callee.property.type === "Identifier" &&
      callee.property.name === "push" &&
      context.sourceCode.getText(callee.object).replace(/^window\./, "") === "dataLayer";
    return {
      CallExpression(node) {
        if (!isDataLayerPush(node.callee) || node.arguments[0]?.type !== "ObjectExpression") return;
        for (const prop of node.arguments[0].properties) {
          if (
            prop.type !== "Property" ||
            prop.value.type !== "Literal" ||
            prop.value.value !== null
          )
            continue;
          const name = context.sourceCode.getText(prop.key);
          context.report({
            node: prop,
            messageId: "nullField",
            data: { name },
            suggest: [{ messageId: "remove", data: { name }, fix: (fixer) => fixer.remove(prop) }],
          });
        }
      },
    };
  },
};

section("18.1 A custom rule, tested with RuleTester");
{
  const tester = new RuleTester({ languageOptions: { ecmaVersion: 2024, sourceType: "module" } });
  const cases = {
    valid: [
      "dataLayer.push({ event: 'pageView', hashedEmail: 'abc' })",
      "items.push({ a: null })",
      "dataLayer.push(buildEvent())",
    ],
    invalid: [
      {
        code: "window.dataLayer.push({ event: 'pageView', hashedGivenName: null })",
        errors: [
          {
            messageId: "nullField",
            suggestions: [
              { messageId: "remove", output: "window.dataLayer.push({ event: 'pageView',  })" },
            ],
          },
        ],
      },
    ],
  };
  let passed = 0;
  const realIt = RuleTester.it;
  RuleTester.it = (title, fn) => {
    fn();
    passed++;
  };
  tester.run("no-null-analytics-fields", noNullAnalyticsFields, cases);
  RuleTester.it = realIt;
  console.log(
    `RuleTester ran ${passed} cases (${cases.valid.length} valid, ${cases.invalid.length} invalid): all passed`,
  );
  const linter = new Linter({ configType: "flat" });
  const messages = linter.verify(
    "dataLayer.push({ event: 'addToCart', hashedEmail: null, price: 10 });",
    [
      {
        plugins: { analytics: { rules: { "no-null-fields": noNullAnalyticsFields } } },
        rules: { "analytics/no-null-fields": "error" },
      },
    ],
  );
  console.log(
    `Linter on real code: ${messages.map((m) => `${m.line}:${m.column} ${m.message}`).join(" | ")}`,
  );
  expect(passed === 4 && messages.length === 1, "custom rule reports exactly the null field");
}

section("18.2 Flat config: which objects apply to which file");
{
  const dir = tempDir("flat");
  for (const f of ["src/a.js", "src/legacy/c.js", "scripts/b.js", "dist/x.js", "root.js"]) {
    mkdirSync(join(dir, f, ".."), { recursive: true });
    writeFileSync(join(dir, f), "export const x = 1;\n");
  }
  const config = [
    { ignores: ["dist/**"] }, // ONLY `ignores`: a global ignore
    { files: ["src/**/*.js"], rules: { "no-console": "error" } },
    { ignores: ["src/legacy/**"], rules: { eqeqeq: "error" } }, // `ignores` + rules: NOT global, just "all files except"
    { files: ["*.js"], rules: { "no-alert": "error" } }, // relative to the config's directory: root files only
  ];
  const eslint = new ESLint({ cwd: dir, overrideConfigFile: true, overrideConfig: config });
  console.log("  file              no-console  eqeqeq  no-alert");
  for (const f of ["src/a.js", "src/legacy/c.js", "scripts/b.js", "root.js", "dist/x.js"]) {
    if (await eslint.isPathIgnored(join(dir, f))) {
      console.log(`  ${f.padEnd(17)} (ignored: not linted at all)`);
      continue;
    }
    const rules = (await eslint.calculateConfigForFile(join(dir, f))).rules ?? {};
    const on = (r) => (rules[r] && rules[r][0] !== 0 ? "on" : "-");
    console.log(
      `  ${f.padEnd(17)} ${on("no-console").padEnd(11)} ${on("eqeqeq").padEnd(7)} ${on("no-alert")}`,
    );
  }
  console.log(
    '→ an object with only `ignores` ignores files everywhere; `ignores` next to rules only narrows that object. `files: ["*.js"]` matched root.js only.',
  );
}

section("18.3 Which rules cost time (TIMING=5 on this topic)");
{
  const r = run(
    process.execPath,
    [join(topic, "node_modules/eslint/bin/eslint.js"), ".", "--ignore-pattern", "fixtures"],
    {
      cwd: topic,
      env: { ...process.env, TIMING: "5" },
    },
  );
  console.log(
    indent(
      r.out
        .split("\n")
        .filter((l) => /\|/.test(l))
        .join("\n"),
    ),
  );
}

section("18.4 The cost of typed linting");
{
  const files = ["apps/web/src/types.ts"];
  const untyped = [...tseslint.configs.recommended];
  const typed = [
    ...tseslint.configs.recommendedTypeChecked,
    { languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: topic } } },
  ];
  const time = async (config) => {
    const t0 = performance.now();
    const results = await new ESLint({
      cwd: topic,
      overrideConfigFile: true,
      overrideConfig: config,
    }).lintFiles(files);
    return {
      ms: Math.round(performance.now() - t0),
      problems: results.reduce((s, x) => s + x.messages.length, 0),
    };
  };
  const a = await time(untyped);
  const b = await time(typed);
  console.log(
    `tseslint recommended (syntax only)             ${String(a.ms).padStart(5)} ms, ${a.problems} problems`,
  );
  console.log(
    `tseslint recommendedTypeChecked (projectService) ${String(b.ms).padStart(5)} ms, ${b.problems} problems`,
  );
  console.log(
    "→ type-aware rules need a TypeScript program: worth it for rules like no-floating-promises, but budget the time in CI and editors.",
  );
}

section("18.5 Legacy .eslintrc in ESLint 9 and ESLint 10");
{
  const dir = tempDir("eslintrc");
  writeFileSync(
    join(dir, ".eslintrc.json"),
    JSON.stringify({ root: true, rules: { eqeqeq: "error" } }),
  );
  writeFileSync(join(dir, "a.js"), "if (a == b) {}\n");
  for (const [label, bin] of [
    ["ESLint 9", "node_modules/eslint/bin/eslint.js"],
    ["ESLint 10", "node_modules/eslint10/bin/eslint.js"],
  ]) {
    const version = run(process.execPath, [join(topic, bin), "--version"]).stdout.trim();
    const r = run(process.execPath, [join(topic, bin), "a.js"], {
      cwd: dir,
      env: { ...process.env, ESLINT_USE_FLAT_CONFIG: "false" },
    });
    const line =
      r.out
        .split("\n")
        .find((l) =>
          /eqeqeq|Expected|deprecated|flat config|eslint\.config|ESLINT_USE_FLAT_CONFIG|Could not find/i.test(
            l,
          ),
        ) ?? r.out.split("\n")[0];
    console.log(
      `${label} (${version}), ESLINT_USE_FLAT_CONFIG=false → exit ${r.status}: ${line.trim().slice(0, 150)}`,
    );
  }
  const flat10 = run(
    process.execPath,
    [join(topic, "node_modules/eslint10/bin/eslint.js"), ".", "--ignore-pattern", "fixtures"],
    { cwd: topic },
  );
  console.log(
    `ESLint 10 on this topic's eslint.config.js → exit ${flat10.status} (the flat config loads and the repo lints clean)`,
  );
  // the React, hooks and a11y plugins only apply to .jsx, and the only .jsx file is the bad fixture: lint it with both versions
  const ruleIds = (bin) =>
    [
      ...new Set(
        JSON.parse(
          run(process.execPath, [join(topic, bin), "fixtures/bad.jsx", "--format", "json"], {
            cwd: topic,
          }).out,
        ).flatMap((f) => f.messages.map((m) => m.ruleId)),
      ),
    ].sort();
  const ids9 = ruleIds("node_modules/eslint/bin/eslint.js");
  const ids10 = ruleIds("node_modules/eslint10/bin/eslint.js");
  console.log(
    `fixtures/bad.jsx: ESLint 9 reports ${ids9.length} distinct rules, ESLint 10 ${ids10.length}; same rule ids: ${JSON.stringify(ids9) === JSON.stringify(ids10)} (the React, hooks and a11y plugins run under both)`,
  );
}
