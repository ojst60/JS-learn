// README §13–§14: how observableArray changes reach the DOM (diffs, node reuse, cost in jsdom and in Chromium), deferred
// updates, and the subscription leaks that make long-lived Knockout pages slow down over a session.
// Run: node deep/arrays-memory.mjs   (from the topic folder)
import { join } from "node:path";
import { loadKnockout, mount, require, tick, topicDir } from "./lib/ko-env.mjs";
import { startStaticServer, withChromium } from "./lib/browser.mjs";

const out = (...a) => console.log(...a);
const ko = loadKnockout("3.5.3");
out(`Knockout ${ko.version}`);

out("\n--- §13.1 what an observableArray reports ---");
{
  const items = ko.observableArray(["a", "b", "c"]);
  const seen = [];
  items.subscribe((changes) => seen.push(changes.map((c) => `${c.status} ${JSON.stringify(c.value)}@${c.index}${c.moved !== undefined ? ` (moved ${c.status === "added" ? "from" : "to"} ${c.moved})` : ""}`).join(", ")), null, "arrayChange");
  items.push("d");
  items.unshift("z");
  items.splice(2, 1);
  items.reverse();
  items(["x"]);
  ["push d", "unshift z", "splice(2, 1)", "reverse()", 'replace with ["x"]'].forEach((op, i) => out(`  ${op.padEnd(20)} → ${seen[i]}`));
}

out("\n--- §13.2 foreach reuses DOM nodes for the same OBJECTS (jsdom, then the same code in Chromium) ---");
// This function runs twice: here under jsdom, and serialised into a real Chromium page. It must not close over anything.
function foreachScenario(ko) {
  const makeItems = (n) => Array.from({ length: n }, (_, i) => ({ id: i, name: `item ${i}` }));
  const vm = { items: ko.observableArray(makeItems(1000)) };
  const host = document.createElement("div");
  host.innerHTML = '<ul data-bind="foreach: items"><li data-bind="text: name"></li></ul>';
  document.body.append(host);
  ko.applyBindings(vm, host);
  const nodes = () => [...host.querySelectorAll("li")];
  const ops = {
    push: () => vm.items.push({ id: 1000, name: "item 1000" }),
    reverse: () => vm.items.reverse(),
    slice: () => vm.items(vm.items().slice()),
    copies: () => vm.items(vm.items().map((x) => ({ ...x }))),
    fresh: () => vm.items(makeItems(1001)),
  };
  const results = {};
  for (const [name, fn] of Object.entries(ops)) {
    const before = new Set(nodes());
    const t0 = performance.now();
    fn();
    const ms = performance.now() - t0;
    const after = nodes();
    const reused = after.filter((n) => before.has(n)).length;
    results[name] = { count: after.length, reused, ms };
  }
  ko.cleanNode(host);
  host.remove();
  return results;
}
{
  const jsdomResults = foreachScenario(ko);
  const chromiumResults = await withChromium(async (browser) => {
    const server = await startStaticServer({
      routes: {
        "/ko.js": { file: join(topicDir, "node_modules/knockout/build/output/knockout-latest.js") },
        "/": { type: "text/html", body: '<!doctype html><script src="/ko.js"></script>' },
      },
    });
    try {
      const page = await browser.newPage();
      await page.goto(server.url + "/");
      return await page.evaluate(`(${foreachScenario.toString()})(ko)`);
    } finally {
      await server.close();
    }
  });
  const labels = {
    push: "push one item",
    reverse: "reverse() (same objects, new order)",
    slice: "items(items().slice()) (same objects, new array)",
    copies: "items(items().map(x => ({ ...x }))) (copies)",
    fresh: "items(fresh array from the server, 1,001 new objects)",
  };
  out(`  ${"operation".padEnd(54)} <li>  reused   new   jsdom ms  Chromium ms`);
  let allSame = true;
  for (const [name, label] of Object.entries(labels)) {
    const j = jsdomResults[name];
    const c = chromiumResults?.[name];
    const same = !c || (c.reused === j.reused && c.count === j.count) ? "" : "  (node counts differ!)";
    if (same) allSame = false;
    out(`  ${label.padEnd(54)} ${String(j.count).padStart(4)}  ${String(j.reused).padStart(6)}  ${String(j.count - j.reused).padStart(4)}  ${j.ms.toFixed(1).padStart(9)}  ${c ? c.ms.toFixed(1).padStart(11) : "          —"}${same}`);
  }
  if (chromiumResults) out(allSame ? "  (node counts were identical in both environments)" : "  (node counts DIFFER between jsdom and Chromium: see the marked rows)");
  // the diff alone: is the reverse slow because of Knockout's algorithm, or because of the DOM?
  const list = Array.from({ length: 1001 }, (_, i) => ({ id: i }));
  const diffMs = (next) => { const t0 = performance.now(); ko.utils.compareArrays(list, next, { sparse: true }); return (performance.now() - t0).toFixed(1); };
  out(`  ko.utils.compareArrays alone on 1,001 items: reverse ${diffMs([...list].reverse())} ms, all-new copies ${diffMs(list.map((x) => ({ ...x })))} ms`);
  out("  → foreach diffs by object identity: refreshing a list with new objects (a typical API refetch) re-renders every row, even if nothing changed.");
  out("    Update existing objects (observables inside them) or merge by id (knockout-mapping does this with a key) to keep the DOM.");
  out("    Timings: the diff itself is cheap; jsdom's slow node moves make reverse() look expensive. Measure performance in a real browser.");
}

out("\n--- §13.3 deferred updates batch notifications ---");
for (const deferred of [false, true]) {
  const k = loadKnockout("3.5.3");
  k.options.deferUpdates = deferred;                           // read when each observable is created (§12.3)
  const items = k.observableArray([]);
  let notifications = 0;
  items.subscribe(() => notifications++);
  for (let i = 0; i < 100; i++) items.push(i);
  const sync = notifications;
  await tick();
  out(`  deferUpdates = ${String(deferred).padEnd(5)} 100 push() calls → ${String(sync).padStart(3)} notifications synchronously, ${notifications} after the task queue ran`);
  k.options.deferUpdates = false;
}
{
  const items = ko.observableArray([]);
  let notifications = 0;
  items.subscribe(() => notifications++);
  items.push(...Array.from({ length: 100 }, (_, i) => i));
  out(`  deferUpdates = false one push(...100 items) → ${String(notifications).padStart(3)} notification (each mutating method call notifies once)`);
}

out("\n--- §14 subscriptions that outlive their DOM ---");
{
  // Each scenario gets its own long-lived observable (think: an app-wide cart count) and its own component name.
  const viewModels = {
    leaky: (source) => function () { this.count = ko.computed(() => source()); }, // never disposed
    tidy: (source) => function () { this.count = ko.computed(() => source()); this.dispose = () => this.count.dispose(); },
    pure: (source) => function () { this.count = ko.pureComputed(() => source()); },
  };
  const $ = require("jquery"); // 1.11.3, a version old clients often vendor
  const remove = {
    "ko.removeNode(host)": (host) => ko.removeNode(host),
    "host.remove() (plain DOM removal)": (host) => host.remove(),
    "$(host).remove() (jQuery 1.11.3)": (host) => $(host).remove(),
  };
  const scenarios = [["leaky", "ko.removeNode(host)"], ["tidy", "ko.removeNode(host)"], ["pure", "ko.removeNode(host)"], ["tidy", "host.remove() (plain DOM removal)"], ["tidy", "$(host).remove() (jQuery 1.11.3)"]];
  for (const [i, [kind, how]] of scenarios.entries()) {
    const cartCount = ko.observable(0);
    const name = `${kind}-row-${i}`;
    ko.components.register(name, { viewModel: viewModels[kind](cartCount), template: '<span data-bind="text: count"></span>' });
    const host = document.createElement("div");
    host.innerHTML = Array.from({ length: 500 }, () => `<div data-bind="component: { name: '${name}' }"></div>`).join("");
    document.body.append(host);
    ko.applyBindings({}, host);
    await tick();
    const live = cartCount.getSubscriptionsCount();
    remove[how](host);
    await tick();
    out(`  500 × ${kind.padEnd(5)} rows rendered: ${String(live).padStart(4)} subscriptions on the app-wide observable; after ${how.padEnd(36)} ${String(cartCount.getSubscriptionsCount()).padStart(4)}`);
  }
  out("  → removal through Knockout runs disposal callbacks: bindings release their own subscriptions, components call dispose(). A ko.computed");
  out("    created in a view model is only released by dispose(); a pureComputed sleeps when nothing reads it. Removing nodes with");
  out("    element.remove(), jQuery's .remove() or any other DOM API Knockout does not see skips disposal, so every subscription stays.");
}
