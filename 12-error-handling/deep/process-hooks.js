// Run by index.js with: node process-hooks.js
// Order of process-level error hooks, and the 'error' event rule for EventEmitters.
const order = [];
process.on("uncaughtExceptionMonitor", (err, origin) => order.push(`uncaughtExceptionMonitor (${origin})`));
process.on("uncaughtException", (err, origin) => {
  order.push(`uncaughtException (${origin}): ${err.message}`);
  if (err.message === "second") {
    console.log(JSON.stringify(order));
    process.exitCode = 0;
  }
});
process.on("warning", (w) => order.push(`warning: ${w.name}`));

const { EventEmitter } = require("node:events");
const emitter = new EventEmitter();
try { emitter.emit("error", new Error("no listener")); } catch (e) { order.push(`emit('error') without a listener THROWS: ${e.message}`); }
emitter.on("error", (e) => order.push(`with a listener it is just an event: ${e.message}`));
emitter.emit("error", new Error("handled"));

process.emitWarning("custom warning", "DeprecationWarning");
setTimeout(() => { throw new Error("first"); }, 5);
setTimeout(() => { Promise.reject(new Error("second")); }, 20);
