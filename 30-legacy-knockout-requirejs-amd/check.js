// =====================================================================
// Knockout itself, in Node + jsdom: observables, computeds, arrays, bindings, components, custom bindings,
// knockout-mapping, and the Knockout ↔ React bridge. Run: node check.js
// =====================================================================
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { tick } from "./setup-dom.js"; // jsdom globals first

const require = createRequire(import.meta.url);
const ko = require("knockout");
ko.mapping = require("knockout-mapping");
const React = require("react");
const { createRoot } = require("react-dom/client");
let passed = 0;
const ok = (label) => { passed++; console.log(`✔ ${label}`); };
const mount = (html, viewModel) => {
  const host = document.createElement("div");
  host.innerHTML = html;
  document.body.append(host);
  ko.applyBindings(viewModel, host);
  return host;
};
const unmount = (host) => { ko.cleanNode(host); host.remove(); };

// §3 Observables
{
  const name = ko.observable("Ada");
  assert.equal(name(), "Ada", "read by CALLING it");
  name("Grace"); // write by calling with an argument
  const log = [];
  const sub = name.subscribe((v) => log.push(v));
  name("Linus");
  name("Linus"); // same primitive value: no notification (equalityComparer)
  assert.deepEqual(log, ["Linus"]);
  sub.dispose();
  name("Nobody");
  assert.deepEqual(log, ["Linus"], "disposed subscriptions stop");

  const always = ko.observable(1).extend({ notify: "always" });
  let n = 0;
  always.subscribe(() => n++);
  always(1);
  assert.equal(n, 1, "notify: 'always' notifies even for equal values");

  assert.equal(ko.isObservable(name), true);
  assert.equal(ko.unwrap(name), "Nobody");
  assert.equal(ko.unwrap("plain"), "plain", "unwrap is safe on non-observables");
  assert.equal(name.peek(), "Nobody", "peek reads WITHOUT registering a dependency");
  ok("observables: call to read/write, subscribe/dispose, equality, notify always, unwrap/peek");
}

// §3 Computed and pureComputed
{
  const first = ko.observable("Ada");
  const last = ko.observable("Lovelace");
  let evaluations = 0;
  const full = ko.computed(() => { evaluations++; return `${first()} ${last()}`; });
  assert.equal(full(), "Ada Lovelace");
  assert.equal(evaluations, 1, "a computed evaluates immediately");
  first("A.");
  assert.equal(evaluations, 2, "and re-evaluates when a dependency changes, even with no subscribers");

  let pureEvaluations = 0;
  const pure = ko.pureComputed(() => { pureEvaluations++; return first().length; });
  assert.equal(pureEvaluations, 0, "a pureComputed is lazy");
  assert.equal(pure(), 2);
  first("Ad");
  first("Ada");
  assert.equal(pureEvaluations, 1, "while 'sleeping' (no subscribers) it does not re-evaluate on changes");
  assert.equal(pure(), 3);
  assert.equal(pureEvaluations, 2, "it re-evaluates on the next read instead");
  const s = pure.subscribe(() => {});
  first("Grace");
  assert.equal(pureEvaluations, 3, "with a subscriber it is 'awake' and evaluates eagerly");
  s.dispose();

  const price = ko.observable(10);
  const priceText = ko.pureComputed({
    read: () => `$${price().toFixed(2)}`,
    write: (text) => price(Number(text.replace("$", ""))), // writable computed: two-way formatting
  });
  priceText("$12.5");
  assert.equal(price(), 12.5);

  const a = ko.observable(1);
  const b = ko.observable(2);
  const onlyA = ko.computed(() => a() + b.peek()); // peek: b is NOT a dependency
  let notified = 0;
  onlyA.subscribe(() => notified++);
  b(3);
  assert.equal(notified, 0);
  a(2);
  assert.equal(notified, 1);
  assert.deepEqual(onlyA.getDependencies?.().length ?? 1, 1);
  full.dispose(); onlyA.dispose();
  ok("computed vs pureComputed (eager vs lazy/sleeping), writable computed, peek breaks dependencies");
}

// §3 rateLimit / deferred
{
  const q = ko.observable("").extend({ rateLimit: { timeout: 20, method: "notifyWhenChangesStop" } });
  const seen = [];
  q.subscribe((v) => seen.push(v));
  q("a"); q("ab"); q("abc");
  assert.deepEqual(seen, [], "not yet: notifications are coalesced");
  await tick(40);
  assert.deepEqual(seen, ["abc"], "one notification with the final value (debounce for search boxes)");

  const d = ko.observable(0).extend({ deferred: true });
  const dseen = [];
  d.subscribe((v) => dseen.push(v));
  d(1); d(2);
  assert.deepEqual(dseen, []);
  ko.tasks.runEarly(); // flush Knockout's microtask queue synchronously (tests do this)
  assert.deepEqual(dseen, [2], "deferred: one notification per tick with the latest value");
  ok("extenders: rateLimit coalesces, deferred batches; ko.tasks.runEarly flushes");
}

// §3 observableArray
{
  const items = ko.observableArray([{ id: 1 }, { id: 2 }]);
  const changes = [];
  items.subscribe((c) => changes.push(...c.map((x) => `${x.status}:${x.value.id}@${x.index}`)), null, "arrayChange");
  items.push({ id: 3 });
  items.remove((x) => x.id === 1);
  assert.deepEqual(changes, ["added:3@2", "deleted:1@0"], "arrayChange subscriptions describe the diff (what foreach uses)");
  assert.equal(items().length, 2);
  assert.equal(items.indexOf(items()[0]), 0);
  items.unshift({ id: 0 });
  assert.deepEqual(items.sorted((a, b) => b.id - a.id).map((x) => x.id), [3, 2, 0], "sorted() returns a new array, does not mutate");
  assert.deepEqual(ko.toJS(items).map((x) => x.id), [0, 2, 3]);
  const vm = { name: ko.observable("Cart"), items, total: ko.pureComputed(() => items().length) };
  assert.equal(ko.toJSON(vm), '{"name":"Cart","items":[{"id":0},{"id":2},{"id":3}],"total":3}', "toJSON unwraps everything, computeds included");
  items.removeAll();
  assert.equal(items().length, 0);
  ok("observableArray: mutation methods, arrayChange diffs, sorted, toJS/toJSON");
}

// §4 Bindings
{
  const vm = {
    title: ko.observable("Cart"),
    qty: ko.observable(2),
    search: ko.observable(""),
    gift: ko.observable(false),
    size: ko.observable("M"),
    sizes: ["S", "M", "L"],
    items: ko.observableArray([{ name: "Novel", tags: ["new"] }, { name: "Atlas", tags: [] }]),
    clicks: 0,
    onClick(data, event) { vm.clicks++; vm.lastEventType = event.type; return false; },
    address: ko.observable({ city: ko.observable("London") }),
  };
  const host = mount(
    `
    <h1 data-bind="text: title, attr: { title: title }, css: { 'is-long': title().length > 5 }, style: { color: gift() ? 'red' : 'black' }"></h1>
    <input class="qty" type="number" data-bind="value: qty">
    <input class="search" type="text" data-bind="textInput: search">
    <input class="gift" type="checkbox" data-bind="checked: gift">
    <select class="size" data-bind="options: sizes, value: size"></select>
    <p class="hidden" data-bind="visible: gift">Gift options</p>
    <button class="btn" data-bind="click: onClick, enable: qty() > 0">Add</button>
    <ul data-bind="foreach: items">
      <li data-bind="attr: { 'data-index': $index(), 'data-parent': $parent.title() }">
        <span data-bind="text: name"></span>
        <!-- ko foreach: tags --><em data-bind="text: $data + ' of ' + $parent.name"></em><!-- /ko -->
      </li>
    </ul>
    <!-- ko with: address --><span class="city" data-bind="text: city"></span><!-- /ko -->
    <!-- ko if: gift --><span class="gift-note">wrapped</span><!-- /ko -->
    <!-- ko ifnot: gift --><span class="no-gift">plain</span><!-- /ko -->
    <div class="html" data-bind="html: '<b>' + title() + '</b>'"></div>
  `,
    vm,
  );
  const $ = (sel) => host.querySelector(sel);
  assert.equal($("h1").textContent, "Cart");
  assert.equal($("h1").getAttribute("title"), "Cart");
  assert.equal($("h1").classList.contains("is-long"), false);
  assert.equal($(".qty").value, "2");
  assert.equal($(".hidden").style.display, "none", "visible: false → display none");
  assert.equal($(".btn").disabled, false);
  assert.equal(host.querySelectorAll("li").length, 2);
  assert.equal($("li").getAttribute("data-parent"), "Cart", "$parent reaches the outer context");
  assert.equal($("li em").textContent, "new of Novel", "$data in a nested foreach, $parent is the item");
  assert.equal($(".city").textContent, "London", "with: changes the context");
  assert.equal($(".gift-note"), null);
  assert.equal($(".no-gift").textContent, "plain");
  assert.equal($(".html b").textContent, "Cart");

  // `text` (like `html`) REPLACES the element's children: the first version of this test put text: name on
  // the <li> and the nested foreach silently disappeared. Content bindings and child markup do not mix.
  const probe = mount(`<p data-bind="text: 'replaced'"><b>child markup</b></p>`, {});
  assert.equal(probe.querySelector("b"), null, "text binding wiped the child element");
  unmount(probe);

  // view model → DOM
  vm.title("Shopping cart");
  assert.equal($("h1").textContent, "Shopping cart");
  assert.equal($("h1").classList.contains("is-long"), true);
  vm.items.push({ name: "Map", tags: ["sale", "new"] });
  assert.equal(host.querySelectorAll("li").length, 3);
  assert.equal(host.querySelectorAll("li")[2].querySelectorAll("em").length, 2);

  // foreach diffs by OBJECT IDENTITY: new objects with equal data recreate every row (and their components)
  const firstLi = $("li");
  vm.items(vm.items().map((x) => ({ ...x })));
  assert.notEqual($("li"), firstLi, "fresh objects → rows recreated");
  const secondLi = $("li");
  vm.items(vm.items().slice());
  assert.equal($("li"), secondLi, "same objects in a new array → rows kept");

  // DOM → view model
  $(".qty").value = "5";
  ko.utils.triggerEvent($(".qty"), "change"); // `value` updates on change (blur), not on every keystroke
  assert.equal(vm.qty(), "5", "value: ALWAYS a string, even for type=number (the first version of this test expected 5; parse with an extender or writable computed)");
  $(".search").value = "novel";
  ko.utils.triggerEvent($(".search"), "input"); // `textInput` updates on every keystroke
  assert.equal(vm.search(), "novel");
  $(".gift").click();
  assert.equal(vm.gift(), true);
  assert.equal($(".hidden").style.display, "", "visible: true");
  assert.equal($("h1").style.color, "red");
  assert.notEqual($(".gift-note"), null, "if: re-rendered its contents");
  assert.equal($(".no-gift"), null);
  $(".size").value = "L";
  ko.utils.triggerEvent($(".size"), "change");
  assert.equal(vm.size(), "L");
  $(".btn").click();
  assert.equal(vm.clicks, 1);
  assert.equal(vm.lastEventType, "click", "handlers receive (data, event)");
  vm.qty(0);
  assert.equal($(".btn").disabled, true, "enable binding");

  unmount(host);
  ok("bindings: text/attr/css/style/value/textInput/checked/options/visible/enable/click/foreach/with/if/ifnot/html, $parent/$index/$data, both directions");
}

// §5 Components
{
  let disposed = 0;
  ko.components.register("my-counter", {
    viewModel: function (params) {
      this.count = ko.observable(ko.unwrap(params.start) || 0);
      this.label = params.label; // may be an observable from the parent: keep it, do not unwrap
      this.increment = () => this.count(this.count() + 1);
      this.dispose = () => disposed++;
    },
    template: `<button class="inc" data-bind="click: increment"><span data-bind="text: label"></span>: <b data-bind="text: count"></b></button>`,
  });
  ko.components.register("sync-counter", {
    viewModel: { createViewModel: (params, componentInfo) => ({ count: ko.observable(params.start), tag: componentInfo.element.tagName.toLowerCase() }) },
    template: `<i data-bind="text: tag + ':' + count()"></i>`,
    synchronous: true,
  });

  const vm = { show: ko.observable(true), label: ko.observable("Qty"), start: 5 };
  const host = mount(
    `<!-- ko if: show --><my-counter params="start: start, label: label"></my-counter><!-- /ko -->
     <sync-counter params="start: 1"></sync-counter>
     <div class="via-binding" data-bind="component: { name: 'sync-counter', params: { start: 2 } }"></div>`,
    vm,
  );
  const renderedImmediately = { async: host.querySelector("my-counter b") !== null, sync: host.querySelector("sync-counter i") !== null };
  await tick();
  assert.equal(host.querySelector("my-counter b").textContent, "5");
  console.log(`  rendered before the task queue ran? custom element (async): ${renderedImmediately.async} · synchronous: true, first use: ${renderedImmediately.sync}`);
  assert.equal(host.querySelector("sync-counter i").textContent, "sync-counter:1", "createViewModel receives componentInfo.element");
  assert.equal(host.querySelector(".via-binding i").textContent, "div:2", "the component binding renders the same component");
  host.querySelector(".inc").click();
  host.querySelector(".inc").click();
  assert.equal(host.querySelector("my-counter b").textContent, "7");
  vm.label("Quantity");
  assert.equal(host.querySelector("my-counter span").textContent, "Quantity", "params observables flow through");
  vm.show(false);
  assert.equal(host.querySelector("my-counter"), null);
  assert.equal(disposed, 1, "dispose() ran when `if` removed the component");

  // second use of a synchronous component IS synchronous (definition now cached)
  const host2 = mount(`<sync-counter params="start: 9"></sync-counter>`, {});
  const secondUseSync = host2.querySelector("i")?.textContent === "sync-counter:9";
  console.log(`  synchronous: true, second use rendered synchronously: ${secondUseSync}`);
  assert.equal(secondUseSync, true);
  unmount(host2);
  unmount(host);
  ko.components.unregister("my-counter");
  ko.components.unregister("sync-counter");
  ok("components: register, params (observables kept), createViewModel, custom element vs component binding, async vs synchronous, dispose");
}

// §6 Custom bindings
{
  const disposeLog = [];
  ko.bindingHandlers.highlight = {
    init(element, valueAccessor, allBindings, viewModel, bindingContext) {
      element.dataset.initial = String(ko.unwrap(valueAccessor()));
      element.dataset.other = allBindings.get("text") ?? "none"; // read a sibling binding's value
      element.dataset.depth = String(bindingContext.$parents.length);
      ko.utils.domNodeDisposal.addDisposeCallback(element, () => disposeLog.push(element.className)); // cleanup when the node is removed by Knockout
    },
    update(element, valueAccessor) {
      element.classList.toggle("on", Boolean(ko.unwrap(valueAccessor()))); // re-runs when the observable changes
    },
  };
  // A binding that OWNS its descendants (like `foreach`, `with`, `template`, and the cart's react binding)
  ko.bindingHandlers.shout = {
    init(element, valueAccessor, allBindings, viewModel, bindingContext) {
      const inner = document.createElement("strong");
      element.append(inner);
      const child = bindingContext.createChildContext(() => ({ loud: String(ko.unwrap(valueAccessor())).toUpperCase() }));
      ko.applyBindingsToDescendants(child, element); // we bind our own children with our own context
      return { controlsDescendantBindings: true }; // tell Knockout not to bind them again
    },
  };
  const vm = { active: ko.observable(false), show: ko.observable(true), word: ko.observable("hello") };
  const host = mount(
    `<!-- ko if: show --><p class="target" data-bind="highlight: active, text: 'label'"></p><!-- /ko -->
     <div class="shout" data-bind="shout: word"><span data-bind="text: loud"></span></div>`,
    vm,
  );
  const p = host.querySelector(".target");
  assert.equal(p.dataset.initial, "false");
  assert.equal(p.dataset.other, "label");
  assert.equal(p.classList.contains("on"), false);
  vm.active(true);
  assert.equal(p.classList.contains("on"), true, "update ran again");
  assert.equal(host.querySelector(".shout strong").textContent, "", "the strong we appended has no data-bind, so it is untouched");
  assert.equal(host.querySelector(".shout span").textContent, "HELLO", "the span was bound with OUR child context ($data.loud)");
  assert.equal(ko.dataFor(host.querySelector(".shout span")).loud, "HELLO", "ko.dataFor reveals the context Knockout bound a node with");
  vm.show(false);
  assert.deepEqual(disposeLog, ["target on"], "dispose callback fired when `if` removed the node (className still includes the toggled class)");

  // ko.applyBindingsToNode: build bindings programmatically (the cart's elementBindingBuilder does this)
  const el = document.createElement("button");
  host.append(el);
  const bindings = { text: ko.observable("Built"), css: { fancy: true }, event: { click: () => (el.dataset.clicked = "yes") } };
  ko.applyBindingsToNode(el, bindings, ko.contextFor(host) ?? {});
  el.click();
  assert.equal(el.textContent, "Built");
  assert.equal(el.classList.contains("fancy"), true);
  assert.equal(el.dataset.clicked, "yes");
  unmount(host);
  delete ko.bindingHandlers.highlight;
  delete ko.bindingHandlers.shout;
  ok("custom bindings: init/update, allBindings, bindingContext, dispose callbacks, controlsDescendantBindings, applyBindingsToNode");
}

// §7 knockout-mapping
{
  const data = { name: "Cart", items: [{ id: 1, qty: 2 }, { id: 2, qty: 1 }], address: { city: "London" } };
  const vm = ko.mapping.fromJS(data, { items: { key: (item) => ko.unwrap(item.id) } }); // key: preserve identity on updates
  assert.equal(ko.isObservable(vm.name), true);
  assert.equal(vm.items()[0].qty(), 2, "deep: array elements become objects with observable properties");
  assert.equal(vm.address.city(), "London");
  const firstItem = vm.items()[0];
  ko.mapping.fromJS({ ...data, items: [{ id: 1, qty: 5 }, { id: 3, qty: 1 }] }, vm); // update in place
  assert.equal(vm.items()[0], firstItem, "same object for id 1 thanks to key");
  assert.equal(firstItem.qty(), 5);
  assert.deepEqual(vm.items().map((i) => i.id()), [1, 3]);
  assert.deepEqual(ko.mapping.toJS(vm).items, [{ id: 1, qty: 5 }, { id: 3, qty: 1 }], "toJS strips observables (and mapping metadata)");
  ok("knockout-mapping: fromJS deep observables, key-based updates, toJS");
}

// §9 Knockout ↔ React: a `react` binding modelled on the cart's + global component registry + event bus
{
  // --- a cleaned-up version of a typical legacy bridge (react binding + component registry) on React 18 instead
  //     of Preact. README §19.2 models the cart's actual binding and shows what this version does differently.
  const eventBus = { listeners: {}, addListener(n, fn) { (this.listeners[n] ||= []).push(fn); return { remove: () => (this.listeners[n] = this.listeners[n].filter((f) => f !== fn)) }; }, emit(n, data) { (this.listeners[n] || []).forEach((fn) => fn(data)); } };
  const reactComponentRegistry = ko.observable({});
  eventBus.addListener("registerReactComponent", ({ componentName, component }) => reactComponentRegistry({ ...reactComponentRegistry(), [componentName]: component }));
  eventBus.addListener("unregisterReactComponent", ({ componentName }) => { const next = { ...reactComponentRegistry() }; delete next[componentName]; reactComponentRegistry(next); });

  let renders = 0;
  ko.bindingHandlers.react = {
    init(element) {
      const root = createRoot(element);
      ko.utils.domData.set(element, "reactRoot", root);
      ko.utils.domNodeDisposal.addDisposeCallback(element, () => root.unmount()); // Knockout removes the node → React unmounts
      return { controlsDescendantBindings: true };
    },
    update(element, valueAccessor) {
      const { component, params = {} } = ko.unwrap(valueAccessor());
      const Component = reactComponentRegistry()[component]; // reading the registry registers a dependency: late registration re-renders
      const props = ko.toJS(params); // unwrap observables (and depend on them)
      const root = ko.utils.domData.get(element, "reactRoot");
      renders++;
      root.render(Component ? React.createElement(Component, props) : null);
    },
  };

  // --- React side: a component "exposed" to Knockout (useShareWithKnockout emits on mount, removes on unmount)
  const Price = ({ price, position }) => React.createElement("span", { className: "react-price", "data-position": position }, `$${price.toFixed(2)}`);
  const expose = (componentName, component) => { eventBus.emit("registerReactComponent", { componentName, component }); return () => eventBus.emit("unregisterReactComponent", { componentName }); };

  // --- Knockout side: a template using the binding, before React has registered anything
  const vm = { price: ko.observable(12), show: ko.observable(true) };
  // applyBindings runs the binding's first update (root.render) synchronously, so the mount itself goes inside act()
  const host = await React.act(async () => mount(`<!-- ko if: show --><div class="slot" data-bind="react: { component: 'Price', params: { price: price, position: 0 } }"></div><!-- /ko -->`, vm));
  assert.equal(host.querySelector(".react-price"), null, "nothing rendered: 'Price' is not registered yet");

  const unexpose = await React.act(async () => expose("Price", Price)); // registry observable changes → binding update re-runs
  assert.equal(host.querySelector(".react-price").textContent, "$12.00", "registered later → rendered automatically");
  await React.act(async () => vm.price(30)); // observable param changes → update → root.render with new props
  assert.equal(host.querySelector(".react-price").textContent, "$30.00");
  const before = renders;
  await React.act(async () => vm.show(false)); // Knockout removes the node → dispose callback → root.unmount()
  assert.equal(host.querySelector(".slot"), null);
  assert.equal(renders, before, "no render after removal");
  unexpose();
  assert.deepEqual(Object.keys(reactComponentRegistry()), []);

  // --- the other direction: Knockout publishes, React (useCartUpdateEvent) listens and dispatches to its store
  const dispatched = [];
  const subscription = eventBus.addListener("cart:update:knockout", (data) => dispatched.push(data.items.length));
  eventBus.emit("cart:update:knockout", { items: [1, 2, 3] });
  subscription.remove();
  eventBus.emit("cart:update:knockout", { items: [] });
  assert.deepEqual(dispatched, [3], "listener removed on unmount, as the hook's cleanup does");

  await React.act(async () => unmount(host));
  delete ko.bindingHandlers.react;
  ok("Knockout ↔ React: react binding (createRoot/update/unmount), global component registry observable, event bus both ways");
}

console.log(`\nKnockout checks passed: ${passed}`);
