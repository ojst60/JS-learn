// =====================================================================
// RequireJS / AMD under Node: load the legacy-style app, drive it, mock a dependency, and run the
// r.js optimizer the way grunt-contrib-requirejs does. Run: node amd-demo.js
// =====================================================================
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tick } from "./setup-dom.js"; // jsdom globals first: Knockout reads `document` at load

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const requirejs = require("requirejs");
let passed = 0;
const ok = (label) => { passed++; console.log(`✔ ${label}`); };

// §2 Configuration, mirroring a typical Gruntfile/requirejs config: baseUrl, paths to libraries,
// a `map` so modules asking for "knockout" get "ko", and nodeRequire so plugins can reach Node's fs.
const baseConfig = {
  baseUrl: join(here, "src/amd"),
  nodeRequire: require,
  paths: {
    ko: "../../node_modules/knockout/build/output/knockout-latest", // relative to baseUrl, no .js
    text: "../../node_modules/requirejs-text/text", // the real loader plugin the cart uses (its node_modules/text comes from a registry alias)
    json: "plugins/json", // our own plugin
  },
  map: { "*": { knockout: "ko" } }, // any module that asks for "knockout" gets the "ko" module
};
requirejs.config(baseConfig);

const load = (req, ids) => new Promise((resolve, reject) => req(ids, (...mods) => resolve(mods), reject));

// §2 Module ids, map, plugins, module identity
{
  const [ko, ko2, pubSub, routes, template] = await load(requirejs, ["ko", "knockout", "pubSub", "json!config/routes.json", "text!components/removeItem/removeItem.html"]);
  assert.equal(typeof ko.observable, "function");
  assert.equal(ko, ko2, "`map` made 'knockout' and 'ko' the same module instance");
  assert.deepEqual(routes, { cart: "/cart", order: "/order", wishlist: "/wishlist" });
  assert.match(template, /data-bind=/);
  assert.equal(typeof pubSub.subscribe, "function");
  const [pubSubAgain] = await load(requirejs, ["pubSub"]);
  assert.equal(pubSub, pubSubAgain, "modules are singletons per context: same object every time");
  ok("AMD: paths, map (knockout → ko), text! and json! plugins, singleton modules");
}

// §2 pubSub semantics
{
  const [pubSub] = await load(requirejs, ["pubSub"]);
  const seen = [];
  const off = pubSub.subscribe("cart:item:remove", (payload) => seen.push(`A:${payload}`), "1001");
  pubSub.subscribe("cart:item:remove", (payload) => seen.push(`B:${payload}`), "1002");
  pubSub.subscribe("cart:update", (cart) => seen.push(`U:${cart.items.length}`));
  assert.equal(pubSub.publish("cart:item:remove", "1001", "now"), 1, "namespace routes to one subscriber");
  pubSub.publish("cart:update", undefined, { items: [1, 2] });
  off();
  assert.equal(pubSub.publish("cart:item:remove", "1001", "again"), 0, "unsubscribed");
  assert.deepEqual(seen, ["A:now", "U:2"]);
  pubSub.reset();
  ok("pubSub: namespaced publish/subscribe with unsubscribe");
}

// §3–§6 The app end to end: components from AMD, templates from text!, custom binding, click → service → pubSub → DOM
{
  const [app, ko, pubSub, cartService, i18nText, removeItem] = await load(requirejs, ["app", "ko", "pubSub", "services/cartService", "customBindings/i18nText", "components/removeItem/removeItem"]);
  const root = document.getElementById("cart");
  const vm = await app.start(root);
  await tick(); // component rendering goes through Knockout's task queue (setTimeout 0 here)

  const names = () => [...root.querySelectorAll(".cart-item-name")].map((el) => el.textContent);
  assert.deepEqual(names(), ["Poetry book", "Road atlas", "Gift card"]);
  assert.equal(root.querySelector(".cart-total strong").textContent, "$79.50", "pureComputed total = 2×12 + 35.5 + 20");
  assert.equal(root.querySelectorAll(".cart-item-remove").length, 3, "one remove-item component per foreach row");
  assert.equal(root.querySelector(".cart-item-remove").textContent, "Remove item", "custom binding wrote the translation");
  assert.equal(root.querySelector(".cart-item-remove").getAttribute("data-id"), "1001", "attr binding");
  assert.equal(root.querySelector(".cart-item--gift-card .cart-item-name").textContent, "Gift card", "css binding on a condition");
  assert.deepEqual([...root.querySelectorAll(".cart-item-index")].map((e) => e.textContent), ["1", "2", "3"], "$index() in foreach");
  assert.equal(root.querySelector(".cart-order").getAttribute("href"), "/order?items=3");
  assert.equal(root.querySelector(".cart-empty"), null, "if: isEmpty renders nothing");
  console.log("  initial DOM:", root.innerHTML.replace(/\s+/g, " ").slice(0, 160) + "…");

  const removed = [];
  pubSub.subscribe("cart:item:removed", (id) => removed.push(id));
  const firstRemoveButton = root.querySelector('.cart-item-remove[data-id="1001"]');
  root.querySelector('.cart-item-remove[data-id="1002"]').click(); // click binding → view model → service
  await tick(10); // service latency, then publish cart:update → observableArray → foreach re-render
  assert.deepEqual(names(), ["Poetry book", "Gift card"]);
  assert.equal(root.querySelector(".cart-total strong").textContent, "$44.00");
  assert.equal(root.querySelector(".cart-order").getAttribute("href"), "/order?items=2", "root view model updated via pubSub too");
  assert.deepEqual(removed, ["1002"]);
  assert.equal(removeItem.viewModel.disposed, 1, "only the removed row's component got dispose() (identity preserved for the others); its pubSub subscription is gone");
  assert.equal(root.querySelector('.cart-item-remove[data-id="1001"]'), firstRemoveButton, "surviving rows kept their DOM nodes");

  i18nText.locale("fr"); // every i18nText binding depends on locale() → all re-render
  assert.equal(root.querySelector(".cart-item-remove").textContent, "Supprimer l'article");
  i18nText.locale("en");

  assert.throws(() => ko.applyBindings({}, root), /You cannot apply bindings multiple times to the same element/);
  ok("app: components, text! templates, foreach/if/attr/css/$index/$parent, click → promise → pubSub → re-render, dispose, locale switch");

  // reset for the next section
  ko.cleanNode(root);
  root.innerHTML = "";
  cartService._reset([
    { id: "1001", name: "Poetry book", price: 12.0, quantity: 2 },
    { id: "1002", name: "Road atlas", price: 35.5, quantity: 1 },
    { id: "1003", name: "Gift card", price: 20.0, quantity: 1, itemType: "GiftCard" },
  ]);
  pubSub.reset();
}

// §8 Testing with a mocked dependency: a second RequireJS context with `paths` pointing the service at a mock
{
  const testContext = requirejs.config({
    ...baseConfig,
    context: "with-mock", // a fresh module registry: nothing from the default context is shared
    paths: { ...baseConfig.paths, "services/cartService": "../../tests/mocks/cartService" },
  });
  const [removeItem, mock, ko, i18nText] = await load(testContext, ["components/removeItem/removeItem", "services/cartService", "ko", "customBindings/i18nText"]);
  assert.ok(Array.isArray(mock.calls), "the mock was loaded under the real module id");
  ko.bindingHandlers.i18nText = i18nText; // this context has its own Knockout instance too
  const host = document.getElementById("scratch");
  host.innerHTML = removeItem.template;
  const vm = new removeItem.viewModel({ item: { id: "X1", name: "Mocked", price: 1, quantity: 1 } });
  ko.applyBindings(vm, host);
  host.querySelector("button").click();
  await tick();
  assert.deepEqual(mock.calls, ["X1"], "the component called the MOCK service");
  assert.equal(vm.removing(), false);
  ko.cleanNode(host);
  host.innerHTML = "";
  ok("testing: a mock module via a second context (what Squire.js does for the cart's Jasmine specs)");
}

// §2 The optimizer: one bundle from the dependency graph, like grunt-contrib-requirejs / r.js -o
{
  mkdirSync(join(here, "dist"), { recursive: true });
  const out = join(here, "dist/cart.bundle.js");
  await new Promise((resolve, reject) =>
    requirejs.optimize(
      {
        baseUrl: join(here, "src/amd"),
        name: "app", // entry module; everything it depends on is traced and concatenated
        out,
        paths: { ...baseConfig.paths, ko: "empty:" }, // empty: = leave this dependency external (a shared <script>)
        map: baseConfig.map,
        inlineText: true, // text! resources become modules inside the bundle
        stubModules: ["text", "json"], // the plugins themselves are replaced by stubs: no fs/XHR at runtime
        optimize: "none", // the cart uses uglify2; "none" keeps the output readable here
        logLevel: 3,
      },
      resolve,
      reject,
    ),
  );
  const bundle = readFileSync(out, "utf8");
  const ids = [...bundle.matchAll(/define\(['"]([^'"]+)['"]/g)].map((m) => m[1]);
  console.log(`  ${(statSync(out).size / 1024).toFixed(1)} KB, named modules in the bundle:\n    ${ids.join("\n    ")}`);
  assert.ok(ids.includes("app") && ids.includes("pubSub") && ids.includes("components/removeItem/removeItem"));
  assert.ok(ids.includes("text!components/removeItem/removeItem.html"), "template inlined as a module");
  assert.ok(ids.includes("json!config/routes.json"), "our plugin's write() inlined the JSON");
  assert.ok(!ids.includes("ko"), "ko left external (empty:)");
  ok("optimizer: traced graph → single bundle with named defines, inlined text/json, external ko");
}

console.log(`\nAMD checks passed: ${passed}`);
