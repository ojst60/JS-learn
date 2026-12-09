// README §12: inside Knockout 3.5.3's dependency tracking. Which observables a computed subscribes to, how many
// subscriptions exist while a pureComputed sleeps or wakes, glitches in a diamond, and bindings as computeds.
// Run: node deep/tracking.mjs   (from 30-legacy-knockout-requirejs-amd)
import assert from "node:assert/strict";
import { loadKnockout, mount, out, section, unmount } from "./lib/ko-env.mjs";

const ko = loadKnockout("3.5.3");
out(`Knockout ${ko.version}`);

section("§12.1 dependencies are re-collected on every evaluation");
{
  const showDetails = ko.observable(false);
  const name = ko.observable("Poetry book");
  const format = ko.observable("paperback");
  const price = ko.observable(12);
  const names = new Map([[showDetails, "showDetails"], [name, "name"], [format, "format"], [price, "price"]]);
  let evaluations = 0;
  const label = ko.computed(() => {
    evaluations++;
    return showDetails() ? `${name()} (${format()}) $${price()}` : name(); // format/price are read only on one branch
  });
  const deps = () => label.getDependencies().map((d) => names.get(d)).join(", ");
  out(`collapsed: ${label.getDependenciesCount()} dependencies [${deps()}], evaluations ${evaluations}`);
  format("hardcover");
  out(`format("hardcover") while collapsed: evaluations ${evaluations} (format is not a dependency right now)`);
  assert.equal(evaluations, 1);
  showDetails(true);
  out(`expanded:  ${label.getDependenciesCount()} dependencies [${deps()}], evaluations ${evaluations}`);
  format("ebook");
  out(`format("ebook") while expanded: evaluations ${evaluations} → "${label()}"`);
  assert.equal(label.getDependenciesCount(), 4);
  assert.equal(evaluations, 3);

  // reads that do NOT register: peek() and anything inside ko.ignoreDependencies
  const a = ko.observable(1);
  const b = ko.observable(2);
  const c = ko.observable(3);
  const sum = ko.computed(() => a() + b.peek() + ko.ignoreDependencies(() => c()));
  out(`a() + b.peek() + ko.ignoreDependencies(() => c()): ${sum.getDependenciesCount()} dependency (only a)`);
  assert.equal(sum.getDependenciesCount(), 1);
  label.dispose();
  sum.dispose();
}

section("§12.2 who holds a subscription: ko.computed vs ko.pureComputed");
{
  const source = ko.observable(1);
  const rows = [];
  const record = (step) => rows.push(`${step.padEnd(46)} source.getSubscriptionsCount() = ${source.getSubscriptionsCount()}`);
  const eager = ko.computed(() => source() * 2);
  record("ko.computed created (no subscribers of its own)");
  eager.dispose();
  record("ko.computed disposed");

  let pureEvaluations = 0;
  const pure = ko.pureComputed(() => { pureEvaluations++; return source() * 3; });
  record("ko.pureComputed created");
  pure(); pure(); pure();
  record(`pureComputed read 3 times (evaluations: ${pureEvaluations})`);
  assert.equal(pureEvaluations, 1, "a sleeping pureComputed caches while its dependencies are unchanged");
  source(2);
  record("source changed while asleep (nothing runs)");
  assert.equal(pureEvaluations, 1);
  const subscription = pure.subscribe(() => {});
  record(`someone subscribes to the pureComputed (awake, evaluations: ${pureEvaluations})`);
  subscription.dispose();
  record("that subscription disposed (asleep again)");
  out(rows.join("\n"));
  assert.equal(source.getSubscriptionsCount(), 0);
  // isActive() is NOT "awake": it means "has dependencies", true for a sleeping pureComputed too
  out(`pure.isActive() while asleep: ${pure.isActive()} (it means "could ever change", not "is subscribed")`);
}

section("§12.3 glitches: a diamond evaluates with half-updated inputs unless updates are deferred");
for (const mode of ["synchronous (default)", "ko.options.deferUpdates = true", "the same option, set AFTER they exist"]) {
  ko.options.deferUpdates = mode === "ko.options.deferUpdates = true";
  const a = ko.observable(1);
  const times10 = ko.computed(() => a() * 10);
  const plus1 = ko.computed(() => a() + 1);
  const seen = [];
  const both = ko.computed(() => { const v = `${times10()}/${plus1()}`; seen.push(v); return v; });
  if (mode.startsWith("the same option")) ko.options.deferUpdates = true; // too late: existing subscribables keep their mode
  a(2);
  ko.tasks.runEarly(); // flush the deferred queue (no-op in synchronous mode)
  out(`${mode.padEnd(38)} values the bottom computed saw: ${seen.join(" → ")}`);
  if (mode.startsWith("ko.options")) assert.deepEqual(seen, ["10/2", "20/3"]);
  else assert.deepEqual(seen, ["10/2", "20/2", "20/3"]);
  [times10, plus1, both].forEach((c) => c.dispose());
}
ko.options.deferUpdates = false;
{
  // the same diamond in the DOM: count how often a binding wrote to the element
  const writes = [];
  ko.bindingHandlers.recordText = { update(el, valueAccessor) { const v = ko.unwrap(valueAccessor()); writes.push(v); el.textContent = v; } };
  const a = ko.observable(1);
  const vm = { times10: ko.pureComputed(() => a() * 10), plus1: ko.pureComputed(() => a() + 1) };
  const host = mount(ko, `<p data-bind="recordText: times10() + '/' + plus1()"></p>`, vm);
  a(2);
  out(`text binding over the diamond, synchronous: DOM writes ${writes.join(" → ")} (the user's browser paints only the last, but every write cost work)`);
  assert.deepEqual(writes, ["10/2", "20/2", "20/3"]);
  unmount(ko, host);
  delete ko.bindingHandlers.recordText;
}

section("§12.4 every binding on an element is its own computed; init is not tracked");
{
  const counts = { initA: 0, updateA: 0, updateB: 0 };
  ko.bindingHandlers.probeA = {
    init(el, valueAccessor) { counts.initA++; ko.unwrap(valueAccessor()); }, // reads the observable inside init
    update(el, valueAccessor) { counts.updateA++; ko.unwrap(valueAccessor()); },
  };
  ko.bindingHandlers.probeB = { update(el, valueAccessor) { counts.updateB++; ko.unwrap(valueAccessor()); } };
  const vm = { a: ko.observable(1), b: ko.observable(1) };
  const host = mount(ko, `<p data-bind="probeA: a, probeB: b"></p>`, vm);
  const after = (label) => out(`${label.padEnd(18)} init(A) ${counts.initA}, update(A) ${counts.updateA}, update(B) ${counts.updateB}`);
  after("after binding");
  vm.b(2);
  after("after b(2)");
  vm.a(2);
  after("after a(2)");
  assert.deepEqual(counts, { initA: 1, updateA: 2, updateB: 2 });
  out(`a has ${vm.a.getSubscriptionsCount()} subscriber (probeA's update computed); reading it in init added none`);
  assert.equal(vm.a.getSubscriptionsCount(), 1);
  unmount(ko, host);
  out(`after ko.cleanNode: a has ${vm.a.getSubscriptionsCount()} subscribers`);
  delete ko.bindingHandlers.probeA;
  delete ko.bindingHandlers.probeB;
}

section("§12.5 notification order and beforeChange");
{
  const qty = ko.observable(1);
  const order = [];
  qty.subscribe((old) => order.push(`beforeChange sees ${old}`), null, "beforeChange");
  qty.subscribe((v) => order.push(`first subscriber sees ${v}`));
  const doubled = ko.computed(() => { const v = qty() * 2; order.push(`computed evaluates → ${v}`); return v; });
  qty.subscribe((v) => order.push(`last subscriber sees ${v}`));
  order.length = 0;
  qty(5);
  out(order.join("\n"));
  assert.deepEqual(order, ["beforeChange sees 1", "first subscriber sees 5", "computed evaluates → 10", "last subscriber sees 5"]);
  doubled.dispose();
}
out("\ntracking lab done");
