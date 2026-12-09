// README §15–§16: binding errors and how to read them, controlling descendant bindings, the html binding as an XSS
// sink with and without jQuery (in real Chromium), and what changes between the Knockout versions legacy apps commonly pin.
// Run: node deep/bindings-versions.mjs   (from the topic folder)
import { join } from "node:path";
import { attempt, loadKnockout, mount, topicDir } from "./lib/ko-env.mjs";
import { startStaticServer, withChromium } from "./lib/browser.mjs";

const out = (...a) => console.log(...a);
const ko = loadKnockout("3.5.3");

out("--- §15.1 binding errors, verbatim ---");
{
  const host = mount(ko, '<p data-bind="text: title"></p>', { title: "Cart" });
  out(`  applyBindings twice on one element → ${attempt(() => ko.applyBindings({}, host))}`);
  const broken = document.createElement("div");
  broken.innerHTML = '<p data-bind="text: subtotl"></p>';
  document.body.append(broken);
  out(`  a typo in a binding → ${attempt(() => ko.applyBindings({ subtotal: 10 }, broken), 260)}`);
  out(`  ko.dataFor(element) / ko.contextFor(element).$root: ${JSON.stringify(ko.dataFor(host.firstChild))} / ${JSON.stringify(ko.contextFor(host.firstChild).$root)}`);
}

out("\n--- §15.2 a custom binding that renders its own children ---");
for (const controls of [false, true]) {
  const k = loadKnockout("3.5.3");                          // the handler is simply re-registered for each run
  k.bindingHandlers.island = {
    init(element) {
      element.innerHTML = '<span data-bind="text: secret"></span>'; // markup produced by another framework
      return controls ? { controlsDescendantBindings: true } : undefined;
    },
  };
  const host = document.createElement("div");
  host.innerHTML = '<div data-bind="island: true"></div>';
  document.body.append(host);
  const result = attempt(() => { k.applyBindings({ secret: "Knockout bound the island's markup" }, host); return host.textContent || "(empty)"; });
  out(`  controlsDescendantBindings ${String(controls).padEnd(5)} → ${result}`);
}
out("  → without it, Knockout walks into children it did not create and binds them against the parent's data. Islands, widgets and");
out("    templates rendered by other code should return { controlsDescendantBindings: true }: check.js §9's bridge does, the cart's does not (§19.2).");

out("\n--- §15.3 the html binding is an XSS sink, and jQuery makes it worse (real Chromium) ---");
await withChromium(async (browser) => {
  const scripts = (withJQuery) => `${withJQuery ? '<script src="/jq.js"></script>' : ""}<script src="/ko.js"></script><script src="/purify.js"></script>`;
  const body = '<div id="a" data-bind="html: review"></div><div id="b" data-bind="html: safe"></div><button id="c" data-bind="click: onClick">ok</button>';
  const server = await startStaticServer({
    routes: {
      "/ko.js": { file: join(topicDir, "node_modules/knockout/build/output/knockout-latest.js") },
      "/jq.js": { file: join(topicDir, "node_modules/jquery/dist/jquery.js") },               // 1.11.3, as vendored by the cart
      "/jq351.js": { file: join(topicDir, "node_modules/jquery351/dist/jquery.js") },         // 3.5.1, as pinned by the shared layout
      "/purify.js": { file: join(topicDir, "node_modules/dompurify/dist/purify.min.js") },
      "/plain": { type: "text/html", body: `<!doctype html>${scripts(false)}${body}` },
      "/jquery": { type: "text/html", body: `<!doctype html>${scripts(true)}${body}` },
      "/jquery351": { type: "text/html", body: `<!doctype html>${scripts(true).replace("/jq.js", "/jq351.js")}${body}` },
    },
  });
  try {
    for (const path of ["/plain", "/jquery", "/jquery351"]) {
      const page = await browser.newPage();
      await page.goto(server.url + path);
      const result = await page.evaluate(async () => {
        const review = 'Great fit! <img src="x" onerror="window.attrHandler++"><script>window.scriptTag++<\/script>';
        window.attrHandler = 0;
        window.scriptTag = 0;
        let event;
        ko.applyBindings({ review, safe: DOMPurify.sanitize(review), onClick: (data, e) => { event = e; } });
        document.getElementById("c").click();
        await new Promise((r) => setTimeout(r, 200));
        return {
          attrHandler: window.attrHandler,
          scriptTag: window.scriptTag,
          sanitized: document.getElementById("b").innerHTML,
          event: event.originalEvent ? `a jQuery event (native one in .originalEvent: ${event.originalEvent.constructor.name})` : `the native ${event.constructor.name}`,
        };
      });
      const label = { "/plain": "Knockout alone            ", "/jquery": "jQuery 1.11.3 on the page ", "/jquery351": "jQuery 3.5.1 on the page  " }[path];
      out(`  ${label} html: review → onerror attribute ran ${result.attrHandler}×, <script> ran ${result.scriptTag}×; click handlers receive ${result.event}`);
      if (path === "/plain") out(`  ${" ".repeat(26)} html: DOMPurify.sanitize(review) → DOM ${result.sanitized}`);
      await page.close();
    }
  } finally {
    await server.close();
  }
});
out("  → text bindings escape; html bindings insert markup as-is. Without jQuery, Knockout parses the string itself and <script> stays inert");
out("    (event-handler attributes still run). With jQuery on the page Knockout hands the string to jQuery's .html(), which executes");
out("    <script> too. Sanitise anything that is not your own markup before it reaches an html binding.");

out("\n--- §16 the Knockout builds that matter (three the repos resolve, plus 3.5.3) ---");
{
  const versions = ["3.4.0", "3.5.0-beta", "3.5.1", "3.5.3"];
  const header = ["feature", ...versions];
  const rows = [
    ["ko.when", (k) => typeof k.when === "function"],
    ["let / using bindings", (k) => Boolean(k.bindingHandlers.let && k.bindingHandlers.using)],
    ["ko.bindingEvent (childrenComplete / descendantsComplete)", (k) => typeof k.bindingEvent === "object"],
    ["ko.options.createChildContextWithAs (its default)", (k) => ("createChildContextWithAs" in k.options ? String(k.options.createChildContextWithAs) : "absent")],
  ];
  out(`  ${header[0].padEnd(58)}${versions.map((v) => v.padEnd(12)).join("")}`);
  for (const [label, test] of rows) out(`  ${label.padEnd(58)}${versions.map((v) => String(test(loadKnockout(v))).padEnd(12)).join("")}`);
  const whoIsData = (extra) => versions.map((v) => {
    const k = loadKnockout(v);
    const host = mount(k, `<div data-bind="foreach: { data: items, as: 'item'${extra} }"><span data-bind="text: $data === $root ? 'parent' : ($data === item ? 'item' : 'other')"></span></div>`, { items: [{ name: "book" }] });
    return host.textContent.trim();
  });
  out(`  ${"$data inside foreach: { data: items, as: 'item' }".padEnd(58)}${whoIsData("").map((x) => x.padEnd(12)).join("")}`);
  out(`  ${"  … the same with noChildContext: true".padEnd(58)}${whoIsData(", noChildContext: true").map((x) => x.padEnd(12)).join("")}`);
  const destroyedItem = (hide) => versions.map((v) => {
    const k = loadKnockout(v);
    const previous = k.options.foreachHidesDestroyed;
    if (hide) k.options.foreachHidesDestroyed = true;
    const host = mount(k, `<ul data-bind="foreach: items"><li data-bind="text: name"></li></ul>`, { items: k.observableArray([{ name: "kept" }, { name: "gone", _destroy: true }]) });
    k.options.foreachHidesDestroyed = previous;
    return host.querySelectorAll("li").length === 1 ? "hidden" : "shown";
  });
  out(`  ${"foreach: an item with _destroy: true is".padEnd(58)}${destroyedItem(false).map((x) => x.padEnd(12)).join("")}`);
  out(`  ${"  … with ko.options.foreachHidesDestroyed = true".padEnd(58)}${destroyedItem(true).map((x) => x.padEnd(12)).join("")}`);
  out("  → `as` changed meaning between these builds: on 3.5.0-beta it only adds the alias and $data stays the parent's (the beta's");
  out("    createChildContextWithAs option, default false); 3.4.0 and 3.5.1+ create a child context where $data is the item, and 3.5.1+");
  out("    accept noChildContext: true to get the beta's behaviour back. 3.5 also stopped hiding _destroy'd items in foreach (one global");
  out("    option restores it). README §16 shows how builds spread across an estate.");
}
