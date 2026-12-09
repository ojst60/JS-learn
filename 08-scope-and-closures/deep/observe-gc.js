// Run by index.js with: node --expose-gc observe-gc.js
// FinalizationRegistry and WeakRef let you OBSERVE collection (for diagnostics, never for program logic).
const collected = [];
const registry = new FinalizationRegistry((label) => collected.push(label));

let listenerHolder = { handlers: [] };
function subscribe(target, label) {
  const payload = { label, data: new Array(10_000).fill(label) };
  const handler = () => payload.data.length;           // closure keeps payload alive
  target.handlers.push(handler);
  registry.register(payload, label);
  return () => { target.handlers = target.handlers.filter((h) => h !== handler); };
}

const unsubscribeA = subscribe(listenerHolder, "A (unsubscribed)");
subscribe(listenerHolder, "B (never unsubscribed)");
unsubscribeA();

const weak = new WeakRef({ label: "C (only weakly held)" });
registry.register(weak.deref(), "C (only weakly held)");

setTimeout(() => {
  global.gc();
  setTimeout(() => {
    console.log(JSON.stringify({
      collected,
      weakRefStillAlive: weak.deref() !== undefined,
      handlersStillRegistered: listenerHolder.handlers.length,
    }));
  }, 50);
}, 10);
