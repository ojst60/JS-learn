// README §17: RequireJS beyond the basics: circular dependencies, the anonymous-define trap, recovering from load errors,
// shims for global scripts, and mocking dependencies with Squire.js (what Karma + RequireJS suites use).
// Run: node deep/amd-deep.mjs   (from the topic folder)
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { require, topicDir } from "./lib/ko-env.mjs";
import { startStaticServer, withChromium } from "./lib/browser.mjs";

const out = (...a) => console.log(...a);

out("--- §17.1 circular dependencies (RequireJS in Node) ---");
{
  const dir = mkdtempSync(join(tmpdir(), "amd-cycle-"));
  const files = {
    "a.js": 'define(["b"], function (b) { return { name: "a", partner: b }; });',
    "b.js": 'define(["a"], function (a) { return { name: "b", aAtDefineTime: typeof a }; });',
    "c.js": 'define(["exports", "d"], function (exports, d) { exports.name = "c"; exports.partner = function () { return d.name; }; });',
    "d.js": 'define(["exports", "c"], function (exports, c) { exports.name = "d"; exports.partner = function () { return c.name; }; });',
  };
  for (const [f, text] of Object.entries(files)) writeFileSync(join(dir, f), text);
  const requirejs = require("requirejs");
  const ctx = requirejs.config({ context: "cycle", baseUrl: dir, nodeRequire: require });
  const [a] = await new Promise((resolve, reject) => ctx(["a"], (...m) => resolve(m), reject));
  out(`  a ↔ b with plain factories: a.partner = ${JSON.stringify(a.partner)} → b's factory received a = ${a.partner.aAtDefineTime}`);
  const [c, d] = await new Promise((resolve, reject) => ctx(["c", "d"], (...m) => resolve(m), reject));
  out(`  c ↔ d with the "exports" dependency: c.partner() = ${JSON.stringify(c.partner())}, d.partner() = ${JSON.stringify(d.partner())} (both read the other LATER, not at define time)`);
  rmSync(dir, { recursive: true, force: true });
}

out("\n--- §17.2–§17.5 in Chromium: loading, errors, shims, mocks ---");
const requireJsFile = join(topicDir, "node_modules/requirejs/require.js");
const squireFile = require.resolve("squirejs");
await withChromium(async (browser) => {
  const server = await startStaticServer({
    routes: {
      "/require.js": { file: requireJsFile },
      "/lib/Squire.js": { file: squireFile },
      "/js/anon.js": { type: "text/javascript", body: 'define(function () { return { anonymous: true }; });' },
      "/js/flaky.js": { type: "text/javascript", body: 'define({ loaded: "on the second attempt" });', failFirst: 1 },
      "/js/slow.js": { type: "text/javascript", body: "define({});", delay: 1500 },
      "/js/fallback-copy.js": { type: "text/javascript", body: 'define({ from: "the local fallback copy" });' },
      "/js/legacy-format.js": { type: "text/javascript", body: 'window.legacyFormat = function (n) { return "$" + n.toFixed(2); };' },
      "/js/service.js": { type: "text/javascript", body: 'define({ load: function () { return "REAL network call"; } });' },
      "/js/widget.js": { type: "text/javascript", body: 'define(["service"], function (service) { return { render: function () { return "widget shows: " + service.load(); } }; });' },
      "/anon-page": { type: "text/html", body: '<!doctype html><script src="/require.js"></script><script src="/js/anon.js"></script>' },
      "/page": { type: "text/html", body: '<!doctype html><script src="/require.js"></script>' },
    },
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message.split("\n")[0]));
    await page.goto(server.url + "/anon-page");
    await page.waitForTimeout(200);
    out(`  §17.2 <script src="anon.js"> next to require.js → uncaught: ${errors[0] ?? "(none)"}`);
    const viaRequire = await page.evaluate(() => new Promise((resolve) => require(["js/anon"], (m) => resolve(JSON.stringify(m)), (e) => resolve(e.requireType))));
    out(`         the same file loaded through require(["js/anon"]) → ${viaRequire}`);

    await page.goto(server.url + "/page");
    await page.evaluate(() => {
      window.load = (cfg, deps) => new Promise((resolve) => {
        const req = requirejs.config(cfg);
        req(deps, (...mods) => resolve({ ok: true, mods }), (err) => resolve({ ok: false, type: err.requireType, modules: err.requireModules, message: err.message.split("\n")[0] }));
      });
    });
    const flakyRequests = () => server.log.filter((e) => e.path === "/js/flaky.js").length;
    const fallback = await page.evaluate(() => load({ context: "f", baseUrl: "/js", paths: { lib: ["http://127.0.0.1:9/missing", "fallback-copy"] } }, ["lib"]));
    out(`  §17.3 paths: { lib: [unreachable CDN, "fallback-copy"] } → ${JSON.stringify(fallback.mods?.[0] ?? fallback)}`);
    const first = await page.evaluate(() => load({ context: "r", baseUrl: "/js" }, ["flaky"]));
    out(`         flaky module, first attempt → errback ${first.type} (${first.message.slice(0, 60)}…); requests for flaky.js: ${flakyRequests()}`);
    const again = await page.evaluate(() => load({ context: "r", baseUrl: "/js" }, ["flaky"]));
    out(`         require again WITHOUT undef → ${again.ok ? JSON.stringify(again.mods[0]) : `errback ${again.type} again`}; requests for flaky.js: ${flakyRequests()} (the failure is cached)`);
    const second = await page.evaluate(() => { requirejs.config({ context: "r" }).undef("flaky"); return load({ context: "r", baseUrl: "/js" }, ["flaky"]); });
    out(`         require.undef("flaky"), then require again → ${JSON.stringify(second.mods?.[0] ?? second)}; requests for flaky.js: ${flakyRequests()}`);
    const timeout = await page.evaluate(() => load({ context: "t", baseUrl: "/js", waitSeconds: 1 }, ["slow"]));
    out(`         a module slower than waitSeconds: 1 → errback ${timeout.type}: ${timeout.message}`);
    const shims = await page.evaluate(async () => {
      const noShim = await load({ context: "s1", baseUrl: "/js" }, ["legacy-format"]);
      const shim = await load({ context: "s2", baseUrl: "/js", shim: { "legacy-format": { exports: "legacyFormat" } } }, ["legacy-format"]);
      return { noShim: noShim.mods?.[0], formatted: shim.ok ? shim.mods[0](12.5) : null };
    });
    out(`  §17.4 a global script without a shim → module value ${JSON.stringify(shims.noShim)}; with shim { exports: "legacyFormat" } → formats 12.5 as ${shims.formatted}`);

    const mocked = await page.evaluate(() => new Promise((resolve) => {
      requirejs.config({ baseUrl: "/js", paths: { Squire: "/lib/Squire" } });
      require(["Squire"], (Squire) => {
        new Squire()
          .mock("service", { load: () => "a FAKE response" })
          .require(["widget"], (widget) => {
            new Squire().require(["widget"], (fresh) => {                       // a second injector, no mocks
              require(["widget"], (real) => resolve({ mocked: widget.render(), other: fresh.render(), real: real.render() }));
            });
          });
      });
    }));
    out(`  §17.5 Squire: injector.mock("service", fake).require(["widget"]) → "${mocked.mocked}"`);
    out(`         a second injector without mocks → "${mocked.other}"; the app's own require(["widget"]) → "${mocked.real}"`);
  } finally {
    await server.close();
  }
});
