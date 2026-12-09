// README §15–§16: what each tool believes "the targets" are, polyfill strategies measured, Babel's pipeline,
// a custom Babel plugin, and assumptions. Run: node deep/babel-deep.mjs   (from the topic folder)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { require, table, topic, kb, gz } from "./lib/wp.mjs";

const babel = require("@babel/core");
const browserslist = require("browserslist");
const getTargets = require("@babel/helper-compilation-targets").default;
const compat = require("core-js-compat");
const esbuild = require("esbuild");
const pkg = JSON.parse(readFileSync(join(topic, "package.json"), "utf8"));
const out = (...a) => console.log(...a);

out("--- §15.1 one browserslist, three interpretations ---");
{
  const resolved = browserslist(pkg.browserslist);
  const families = [...new Set(resolved.map((b) => b.split(" ")[0]))];
  const babelTargets = getTargets({ browsers: pkg.browserslist });
  const compatTargets = Object.keys(compat({ targets: resolved, modules: ["es.array.at"] }).targets["es.array.at"] ?? {});
  out(`browserslist ${JSON.stringify(pkg.browserslist)} resolves to ${resolved.length} versions in ${families.length} families: ${families.join(", ")}`);
  out(`Babel's resolved targets (${Object.keys(babelTargets).length} families): ${Object.entries(babelTargets).map(([b, v]) => `${b} ${v}`).join(", ")}`);
  // ask Babel about each family on its own: a family it has no data for resolves to an empty target set
  const versionOf = (f) => resolved.find((b) => b.startsWith(f + " "));
  const babelView = families.map((f) => [f, Object.keys(getTargets({ browsers: [versionOf(f)] }))]);
  out(`families Babel merges into another: ${babelView.filter(([f, t]) => t.length && t[0] !== f).map(([f, t]) => `${f} → ${t[0]}`).join(", ")}`);
  out(`families Babel has no data for, silently dropped: ${babelView.filter(([, t]) => !t.length).map(([f]) => f).join(", ")}`);
  const parseCompatTargets = require("core-js-compat/targets-parser");
  const compatView = families.map((f) => [f, [...parseCompatTargets([versionOf(f)]).keys()]]);
  out(`core-js-compat's own targets parser drops: ${compatView.filter(([, t]) => !t.length).map(([f]) => f).join(", ")} (and maps and_ff → ${compatView.find(([f]) => f === "and_ff")[1][0]})`);
  out(`getTargets({ browsers: ["kaios 2.5"] }) alone → ${JSON.stringify(getTargets({ browsers: ["kaios 2.5"] }))} (an EMPTY target set, which preset-env treats as "transform everything")`);
  const handler = require("webpack/lib/config/browserslistTargetHandler");
  const rows = [["target", "webpack thinks optional chaining is supported", "Babel keeps ?. for a list with only this target + chrome 120"]];
  for (const t of ["kaios 2.5", "and_uc 15.5", "and_qq 14.9", "chrome 109"]) {
    const code = babel.transformSync("export const v = x?.y;", { configFile: false, babelrc: false, presets: [["@babel/preset-env", { targets: [t, "chrome 120"] }]] }).code;
    rows.push([t, handler.resolve([t]).optionalChaining, code.includes("?.")]);
  }
  table(rows);
  out("→ the project's list contains KaiOS 2.5 (Firefox-48 era, no ?.). webpack's runtime avoids ?. because of it; Babel and core-js have no KaiOS data,");
  out("  drop it, and ship ?. untransformed to a browser the list promised to support. Either remove it from the query or accept the risk knowingly.");
  const fixed = [...pkg.browserslist, "not kaios <= 2.5"];
  out(`with "not kaios <= 2.5" added: ${browserslist(fixed).filter((b) => b.startsWith("kaios")).join(", ") || "no kaios"}; webpack runtime optionalChaining: ${handler.resolve(browserslist(fixed)).optionalChaining}`);
}

out("\n--- §15.2 polyfill strategies, measured ---");
{
  const compile = (code, presetOptions, targets) => babel.transformSync(code, { filename: "x.js", configFile: false, babelrc: false, sourceType: "module", presets: [["@babel/preset-env", { modules: false, ...(presetOptions.useBuiltIns ? { corejs: { version: "3.51" } } : {}), ...presetOptions, ...(targets ? { targets } : {}) }]] }).code;
  const legacySource = readFileSync(join(topic, "src/legacy.js"), "utf8");
  const bundleBytes = async (code) => {
    const r = await esbuild.build({ stdin: { contents: code, resolveDir: topic, loader: "js" }, bundle: true, write: false, minify: true, format: "esm", logLevel: "silent" });
    const text = r.outputFiles[0].contents;
    return `${kb(text.length)} (${kb(gz(text))} gzip)`;
  };
  const count = (code) => (code.match(/import "core-js\/modules\//g) ?? []).length;
  const rows = [["strategy", "targets", "core-js modules imported", "bundle of legacy.js + polyfills"]];
  for (const [label, targets] of [["project browserslist", undefined], ["chrome 60, safari 11", { chrome: "60", safari: "11" }]]) {
    const usage = compile(legacySource, { useBuiltIns: "usage" }, targets);
    const entry = compile(`import "core-js/stable";\n${legacySource}`, { useBuiltIns: "entry" }, targets);
    const none = compile(legacySource, { useBuiltIns: false }, targets);
    rows.push([`useBuiltIns: "usage"`, label, count(usage), await bundleBytes(usage)]);
    rows.push([`useBuiltIns: "entry" + import "core-js/stable"`, label, count(entry), await bundleBytes(entry)]);
    rows.push(["useBuiltIns: false", label, count(none), await bundleBytes(none)]);
  }
  table(rows);
  out('→ "entry" polyfills everything the TARGETS lack, used or not; "usage" polyfills what the CODE references (by name), per file.');
  out("  false ships nothing: the app breaks on browsers lacking an API (Array.prototype.at, structuredClone) unless polyfilled elsewhere.");
}

out("\n--- §16.1 Babel's pipeline: parse → transform → generate ---");
{
  const code = "const total = items.filter(i => i.inStock)?.length ?? 0;";
  const ast = babel.parseSync(code, { configFile: false, babelrc: false });
  const types = [];
  babel.traverse(ast, { enter(path) { types.push(path.node.type); } });
  out(`"${code}" parses into ${types.length} AST nodes: ${types.join(" › ")}`);
  const { code: regenerated } = babel.transformFromAstSync(ast, code, { configFile: false, babelrc: false, presets: [["@babel/preset-env", { targets: { chrome: "60" } }]] });
  out(`transformed for chrome 60 and generated:\n  ${regenerated.replace(/\n/g, "\n  ")}`);
}

out("\n--- §16.2 a custom Babel plugin ---");
{
  // Removes console.debug(...) statements and replaces __DEV__ with false, so the minifier can drop dev-only branches.
  const stripDebug = ({ types: t }) => ({
    name: "strip-debug",
    visitor: {
      CallExpression(path, state) {
        const callee = path.get("callee");
        if (callee.matchesPattern("console.debug") && path.parentPath.isExpressionStatement()) { path.parentPath.remove(); state.file.metadata.removed = (state.file.metadata.removed ?? 0) + 1; }
      },
      Identifier(path) { if (path.node.name === "__DEV__" && path.isReferencedIdentifier() && !path.scope.hasBinding("__DEV__")) path.replaceWith(t.booleanLiteral(false)); },
    },
  });
  const source = [
    "export function placeOrder(cart) {",
    "  console.debug('cart', cart);",
    "  if (__DEV__) validateDeeply(cart);",
    "  return cart.total;",
    "}",
    "export function report(__DEV__) {      // a parameter named __DEV__ is a local binding: left alone",
    "  console.log(__DEV__);",
    "}",
  ].join("\n");
  const res = babel.transformSync(source, { filename: "order.js", configFile: false, babelrc: false, plugins: [stripDebug] });
  out(`input:\n  ${source.replace(/\n/g, "\n  ")}\noutput:\n  ${res.code.replace(/\n/g, "\n  ")}`);
  out(`plugin metadata: removed ${res.metadata.removed} console.debug call(s); the shadowed __DEV__ binding was respected (path.scope.hasBinding)`);
}

out("\n--- §16.3 assumptions: smaller output, if your code obeys the rules ---");
{
  const source = "export class Cart { items = []; static create() { return new Cart(); } add(i) { this.items.push(i); } }\nexport const copy = { ...a, b: 1 };";
  const targets = { chrome: "60" };
  const plain = babel.transformSync(source, { filename: "b.js", configFile: false, babelrc: false, presets: [["@babel/preset-env", { targets, modules: false }]] }).code;
  const assumed = babel.transformSync(source, { filename: "b.js", configFile: false, babelrc: false, assumptions: { setPublicClassFields: true, setSpreadProperties: true, noDocumentAll: true }, presets: [["@babel/preset-env", { targets, modules: false }]] }).code;
  out(`chrome 60 output: ${plain.length} chars by default, ${assumed.length} chars with assumptions { setPublicClassFields, setSpreadProperties, noDocumentAll }`);
  out(`  default class field:  ${plain.match(/_defineProperty\(this, "items", \[\]\)|this\.items = \[\]/)?.[0]}`);
  out(`  with assumptions:     ${assumed.match(/_defineProperty\(this, "items", \[\]\)|this\.items = \[\]/)?.[0]}`);
  out("  defineProperty respects setters and non-writable inherited properties; plain assignment does not. Assumptions are promises about your code, checked by nobody.");
}
