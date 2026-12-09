// README §24: Babel 8 next to Babel 7. Babel 8 lives in the npm workspace deep/babel8/ (installed by the topic's npm install).
// Run: node deep/babel8.mjs   (from the topic folder)
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { require as require7, table, topic } from "./lib/wp.mjs";

const require8 = createRequire(join(topic, "deep/babel8/package.json"));
const out = (...a) => console.log(...a);
const babel7 = require7("@babel/core");
const babel8 = require8("@babel/core");
const meta = (req, name) => JSON.parse(readFileSync(req.resolve(`${name}/package.json`), "utf8"));
const core8 = meta(require8, "@babel/core");
out(`@babel/core ${babel7.version} vs ${babel8.version}; Babel 8 package: "type": ${JSON.stringify(core8.type ?? "commonjs")}, engines.node: ${JSON.stringify(core8.engines?.node)}`);

const source = readFileSync(join(topic, "src/legacy.js"), "utf8");
const legacyTargets = { chrome: "60", safari: "11" };
// comments: false, because legacy.js's header comment itself mentions "?." (the trap from §5)
const transform = (babel, req, presetOptions, plugins = [], extra = {}) => babel.transformSync(source, { filename: "legacy.js", configFile: false, babelrc: false, comments: false, presets: [[req.resolve("@babel/preset-env"), presetOptions]], plugins, ...extra });
const polyfills = (code) => [...code.matchAll(/core-js\/modules\/([\w.-]+)/g)].map((m) => m[1].replace(/\.js$/, ""));

out("\n--- §24.1 the same polyfill config in both versions ---");
const rows = [["version and config", "result"]];
const v7 = transform(babel7, require7, { targets: legacyTargets, useBuiltIns: "usage", corejs: { version: "3.51" }, modules: false });
rows.push(['Babel 7: preset-env { useBuiltIns: "usage", corejs: "3.51" }', `${polyfills(v7.code).length} core-js imports`]);
try { transform(babel8, require8, { targets: legacyTargets, useBuiltIns: "usage", corejs: "3.51", modules: false }); rows.push(["Babel 8: same options", "accepted"]); }
catch (e) { rows.push(["Babel 8: same options", e.message.replace(/^\[BABEL\][^:]*: /, "").split(" (While processing")[0]]); }
const polyfillPlugin = [require8.resolve("babel-plugin-polyfill-corejs3"), { method: "usage-global", version: "3.51" }];
const trap = transform(babel8, require8, { targets: legacyTargets, modules: false }, [polyfillPlugin]);
rows.push(["Babel 8: polyfill plugin, targets still on preset-env", `${polyfills(trap.code).length} core-js imports (the plugin never saw them: it used the browserslist in package.json)`]);
const v8 = transform(babel8, require8, { modules: false }, [polyfillPlugin], { targets: legacyTargets });
rows.push(["Babel 8: polyfill plugin + TOP-LEVEL targets", `${polyfills(v8.code).length} core-js imports`]);
table(rows);
const only7 = polyfills(v7.code).filter((p) => !polyfills(v8.code).includes(p));
const only8 = polyfills(v8.code).filter((p) => !polyfills(v7.code).includes(p));
out(`same polyfills: ${only7.length === 0 && only8.length === 0 ? "yes" : `no (only Babel 7: ${only7.join(", ") || "none"}; only Babel 8: ${only8.join(", ") || "none"})`}`);
out(`syntax: Babel 7 output keeps ?.: ${v7.code.includes("?.")}, Babel 8 output keeps ?.: ${v8.code.includes("?.")}; private #count rewritten in both: ${!v7.code.includes("#count") && !v8.code.includes("#count")}`);

out("\n--- §24.2 target resolution in Babel 8 ---");
const pkg = JSON.parse(readFileSync(join(topic, "package.json"), "utf8"));
const t7 = require7("@babel/helper-compilation-targets").default({ browsers: pkg.browserslist });
const t8 = require8("@babel/helper-compilation-targets").default({ browsers: pkg.browserslist });
out(`Babel 7 families: ${Object.keys(t7).join(", ")}`);
out(`Babel 8 families: ${Object.keys(t8).join(", ")}`);
out(`kaios still dropped in Babel 8: ${!Object.keys(t8).includes("kaios")}`);
out("→ the migration path for configs like this topic's: move polyfilling from preset-env options to babel-plugin-polyfill-corejs3, check Node and");
out("  module-format requirements, and re-run a comparison like this one so the polyfill set does not change silently.");
