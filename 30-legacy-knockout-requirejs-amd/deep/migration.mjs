// README §18–§19: leaving AMD (a codemod, and what bundlers do with define()), sharing state across the Knockout ↔ React
// boundary, and a model of a typical legacy Preact binding (what it renders early, what it leaks, what React changes).
// Run: node deep/migration.mjs   (from the topic folder)
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { loadKnockout, mount, require, tick, topicDir } from "./lib/ko-env.mjs";

const out = (...a) => console.log(...a);
const amdToEs6 = require("@buxlabs/amd-to-es6");
const work = mkdtempSync(join(tmpdir(), "amd-migration-"));

out("--- §18.1 an AMD → ES module codemod (@buxlabs/amd-to-es6) ---");
const comments = (code) => (code.match(/\/\/.*|\/\*[\s\S]*?\*\//g) ?? []).length;
for (const file of ["pubSub.js", "services/cartService.js"]) {
  const source = readFileSync(join(topicDir, "src/amd", file), "utf8");
  const converted = amdToEs6(source);
  const firstLines = converted.split("\n").filter((l) => /^(import|export)/.test(l)).slice(0, 3);
  out(`  ${file.padEnd(24)} ${source.split("\n").length} → ${converted.split("\n").length} lines; comments ${comments(source)} → ${comments(converted)}; ${firstLines.join(" · ")}`);
  writeFileSync(join(work, file.replace("services/", "").replace(".js", ".mjs")), converted.replace(/from "pubSub"/, 'from "./pubSub.mjs"'));
}
{
  const esm = (await import(pathToFileURL(join(work, "pubSub.mjs")).href)).default;
  const requirejs = require("requirejs");
  const ctx = requirejs.config({ context: "migration", baseUrl: join(topicDir, "src/amd"), nodeRequire: require });
  const [amd] = await new Promise((resolve, reject) => ctx(["pubSub"], (...m) => resolve(m), reject));
  const exercise = (bus) => { const seen = []; const off = bus.subscribe("cart:update", (n) => seen.push(n)); bus.publish("cart:update", undefined, 3); off(); bus.publish("cart:update", undefined, 4); return JSON.stringify(seen); };
  out(`  same behaviour? AMD module via RequireJS → ${exercise(amd)}; converted ES module via import → ${exercise(esm)}`);
  out("  → the transform is mechanical (define(deps, factory) → imports + export default), but it DROPPED every comment: review the diff, keep docs.");
}

out("\n--- §18.2 bundlers and define() ---");
{
  writeFileSync(join(work, "pubSub.js"), readFileSync(join(topicDir, "src/amd/pubSub.js"), "utf8"));
  // an ES module entry importing the AMD module: the mixed state of a half-done migration
  writeFileSync(join(work, "entry.mjs"), 'import bus from "./pubSub.js";\nlet got = 0;\nbus.subscribe("x", (n) => (got = n));\nbus.publish("x", undefined, 42);\nconsole.log("ES module entry → AMD pubSub delivered", got);\n');
  const webpack = require("webpack");
  const stats = await new Promise((resolve, reject) => webpack({ mode: "production", target: "node", context: work, entry: "./entry.mjs", output: { path: join(work, "wp"), filename: "main.cjs" } }, (err, s) => (err ? reject(err) : resolve(s))));
  const { spawnSync } = await import("node:child_process");
  const wpRun = spawnSync(process.execPath, [join(work, "wp/main.cjs")], { encoding: "utf8" });
  out(`  webpack 5 (understands AMD natively): build errors ${stats.hasErrors()}; running it → ${wpRun.stdout.trim() || wpRun.stderr.split("\n").find((l) => /Error/.test(l))}`);
  const esbuildDir = join(topicDir, "../27-build-tooling-webpack-babel-rollup/node_modules/esbuild"); // borrowed from topic 27
  if (existsSync(esbuildDir)) {
    const esbuild = require(esbuildDir);
    await esbuild.build({ entryPoints: [join(work, "entry.mjs")], bundle: true, platform: "node", outfile: join(work, "esb/main.cjs"), logLevel: "silent" });
    const esRun = spawnSync(process.execPath, [join(work, "esb/main.cjs")], { encoding: "utf8" });
    out(`  esbuild (no AMD support): bundle contains define( untouched: ${readFileSync(join(work, "esb/main.cjs"), "utf8").includes("define(")}; running it → ${esRun.stdout.trim() || esRun.stderr.split("\n").find((l) => /Error/.test(l))}`);
  } else {
    out("  esbuild: skipped (it is borrowed from topic 27; run npm install there)");
  }
  out("  → webpack can bundle AMD and ES modules together, which makes it the natural bridge during a migration; with an ESM-first");
  out("    bundler such as esbuild, convert the modules first.");
}

out("\n--- §19.1 one piece of state, two frameworks (React 18 + useSyncExternalStore) ---");
{
  const ko = loadKnockout("3.5.3");
  const React = require("react");
  const { createRoot } = require("react-dom/client");
  const h = React.createElement;
  const cartCount = ko.observable(1);                                   // owned by the legacy Knockout app
  const fromObservable = (obs) => ({                                      // an adapter React understands
    subscribe: (notify) => { const s = obs.subscribe(notify); return () => s.dispose(); },
    getSnapshot: () => obs(),
  });
  const store = fromObservable(cartCount);
  let renders = 0;
  function CartBadge() { const n = React.useSyncExternalStore(store.subscribe, store.getSnapshot); renders++; return h("span", { className: "badge" }, `${n} in cart`); }
  for (const disposeProperly of [true, false]) {
    ko.bindingHandlers.reactBadge = {
      init(element) {
        const root = createRoot(element);
        React.act(() => root.render(h(CartBadge)));
        if (disposeProperly) ko.utils.domNodeDisposal.addDisposeCallback(element, () => React.act(() => root.unmount()));
        return { controlsDescendantBindings: true };
      },
    };
    const host = document.createElement("div");
    host.innerHTML = '<header><div data-bind="reactBadge: true"></div></header>';
    document.body.append(host);
    ko.applyBindings({}, host);
    renders = 0;
    React.act(() => cartCount(2));
    out(`  ${disposeProperly ? "with addDisposeCallback(root.unmount)" : "WITHOUT a dispose callback         "}: KO update → DOM "${host.textContent}", React renders ${renders}, subscriptions on the observable ${cartCount.getSubscriptionsCount()}`);
    ko.removeNode(host);
    await tick();
    renders = 0;
    React.act(() => cartCount(3));
    out(`    after ko.removeNode(host): subscriptions ${cartCount.getSubscriptionsCount()}, a later update still renders the detached badge ${renders} time(s)`);
    React.act(() => cartCount(1));
  }
  delete ko.bindingHandlers.reactBadge;
  out("  → useSyncExternalStore turns any subscribable (a KO observable, a Redux store, pubSub) into React state without tearing; the island");
  out("    must unmount its root when Knockout disposes the node, or the React tree keeps rendering into a detached element forever.");
}

out("\n--- §19.2 a typical legacy react binding (Preact), modelled, vs a tidier one ---");
{
  const ko = loadKnockout("3.5.0-beta");                                   // a build legacy test suites often resolve
  const preact = require("preact");
  // A model of a typical legacy binding: ONE function serves as both init and update.
  const cartBinding = (getComponent, stats) => {
    function reactBinding(element, valueAccessor) {
      return new (function () {                                            // returns {}: no controlsDescendantBindings
        const value = ko.unwrap(valueAccessor());
        const params = value.params || {};
        const Component = getComponent(value.component);
        preact.render(preact.h(Component, params), element);
        stats.disposeCallbacks++;
        ko.utils.domNodeDisposal.addDisposeCallback(element, () => { stats.unmounts++; preact.render(null, element); });
      })();
    }
    return { init: reactBinding, update: reactBinding };
  };
  const tidyBinding = (getComponent, stats) => ({
    init(element) {                                                        // once per element: cleanup, own the children
      stats.disposeCallbacks++;
      ko.utils.domNodeDisposal.addDisposeCallback(element, () => { stats.unmounts++; preact.render(null, element); });
      return { controlsDescendantBindings: true };
    },
    update(element, valueAccessor) {                                       // on every change: render (or render nothing)
      const { component, params = {} } = ko.unwrap(valueAccessor());
      const Component = getComponent(component);
      preact.render(Component ? preact.h(Component, params) : null, element);
    },
  });
  for (const [label, makeBinding] of [["legacy binding", cartBinding], ["tidier binding", tidyBinding]]) {
    const registry = ko.observable({});                                    // providers/reactComponentRegistry.js
    const getComponent = (name) => registry()[name] || null;               // utils/lookupReactComponent.js
    const stats = { renders: 0, disposeCallbacks: 0, unmounts: 0 };
    const Price = (props) => { stats.renders++; return preact.h("span", null, `$${props.price}`); };
    ko.bindingHandlers.react = makeBinding(getComponent, stats);
    const vm = { price: ko.observable(10) };
    const host = mount(ko, `<div data-bind="react: { component: 'Price', params: { price: price() } }"></div>`, vm);
    const beforeRegistration = JSON.stringify(host.textContent);
    const current = registry(); current.Price = Price; registry(current);  // the registry's own update pattern (§19.4)
    for (const p of [11, 12, 13]) vm.price(p);
    const text = host.textContent;
    const { renders, disposeCallbacks } = stats;
    ko.removeNode(host);
    out(`  ${label.padEnd(17)} before registration ${beforeRegistration.padEnd(17)} registered + 3 price updates → "${text}", ${renders} renders, ${disposeCallbacks} dispose callback(s) → ${stats.unmounts} unmount call(s) on removal`);
  }
  delete ko.bindingHandlers.react;
  out("  → preact.h(null, props) is a TEXT vnode, so until the React client registers the component the slot shows [object Object].");
  out("    Using one function as init AND update registers one more dispose callback per update (each closure lives until removal).");
}

out("\n--- §19.3 a component that reads a Knockout observable while rendering: Preact vs React 18 ---");
{
  const ko = loadKnockout("3.5.0-beta");
  const preact = require("preact");
  const React = require("react");
  const { createRoot } = require("react-dom/client");
  globalThis.IS_REACT_ACT_ENVIRONMENT = false;                             // render the way a browser does: no act()
  const currency = ko.observable("$");
  const Price = (props) => `${currency()}${props.price}`;                  // reads a KO observable during render
  for (const lib of ["Preact 10 (renders synchronously)", "React 18 createRoot (renders later)"]) {
    const isPreact = lib.startsWith("Preact");
    let updates = 0;
    ko.bindingHandlers.slot = {
      init(el) {
        const root = isPreact ? null : createRoot(el);
        ko.utils.domData.set(el, "root", root);
        ko.utils.domNodeDisposal.addDisposeCallback(el, () => (isPreact ? preact.render(null, el) : root.unmount()));
        return { controlsDescendantBindings: true };
      },
      update(el, valueAccessor) {
        updates++;
        const { price } = ko.unwrap(valueAccessor());
        if (isPreact) preact.render(preact.h(Price, { price }), el);
        else ko.utils.domData.get(el, "root").render(React.createElement(Price, { price }));
      },
    };
    const host = mount(ko, '<div data-bind="slot: { price: price() }"></div>', { price: ko.observable(10) });
    await tick(20);
    const before = updates;
    currency("€");
    await tick(20);
    out(`  ${lib.padEnd(36)} currency("€") → DOM "${host.textContent}", binding re-ran ${updates - before}×, currency has ${currency.getSubscriptionsCount()} subscriber(s)`);
    ko.removeNode(host);
    await tick(20);
    currency("$");
  }
  delete ko.bindingHandlers.slot;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  out("  → Preact renders inside the binding's computed, so Knockout records the component's reads as dependencies of the binding; React 18");
  out("    renders after the computed has finished, so nothing is recorded and the price goes stale. Pass values in as params, or use §19.1.");
}

out("\n--- §19.4 the registry's update pattern: mutate the object, write the same reference back ---");
{
  const ko = loadKnockout("3.5.0-beta");
  const components = ko.observable({});
  let notifications = 0;
  components.subscribe(() => notifications++);
  const current = components(); current.Price = () => null; components(current);        // same reference, as the cart does
  const React = require("react");
  const { createRoot } = require("react-dom/client");
  let renders = 0;
  let setComponents;
  function Registry() { const [c, set] = React.useState({}); setComponents = set; renders++; return React.createElement("i", null, Object.keys(c).join(",") || "(none)"); }
  const el = document.createElement("div");
  const root = createRoot(el);
  React.act(() => root.render(React.createElement(Registry)));
  const before = renders;
  React.act(() => setComponents((c) => { c.Price = () => null; return c; }));            // the literal translation
  const mutated = { renders: renders - before, text: el.textContent };
  React.act(() => setComponents((c) => ({ ...c, StockBadge: () => null })));              // a new object
  out(`  Knockout observable, same object written back → subscribers notified ${notifications}× (only primitives are compared for equality)`);
  out(`  React useState, mutate + return the same object → ${mutated.renders} re-render(s), DOM "${mutated.text}"; then a new object → DOM "${el.textContent}"`);
  React.act(() => root.unmount());
  out("  → the Knockout code works because objects always notify; translated literally to React it silently does nothing (Object.is bail-out).");
}
rmSync(work, { recursive: true, force: true });
