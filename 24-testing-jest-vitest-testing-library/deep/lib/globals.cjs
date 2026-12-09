const names = ["fetch", "Request", "Response", "Headers", "FormData", "TextEncoder", "TextDecoder", "structuredClone", "ReadableStream", "BroadcastChannel", "MessageChannel", "setImmediate", "AbortController", "Blob", "crypto", "IntersectionObserver", "ResizeObserver", "matchMedia", "Buffer"];
function describeGlobals() {
  const present = {};
  for (const n of names) present[n] = typeof globalThis[n] !== "undefined";
  present["crypto.randomUUID"] = typeof globalThis.crypto?.randomUUID === "function";
  present["AbortSignal.timeout"] = typeof globalThis.AbortSignal?.timeout === "function";
  const realm = {};
  try { realm["Buffer instanceof Uint8Array"] = Buffer.from("x") instanceof Uint8Array; } catch { realm["Buffer instanceof Uint8Array"] = "no Buffer"; }
  try { require("node:fs").readFileSync("/definitely/not/here"); } catch (e) { realm["fs error instanceof Error"] = e instanceof Error; realm["fs error is an Error by tag"] = Object.prototype.toString.call(e) === "[object Error]"; }
  try { JSON.parse("{"); } catch (e) { realm["JSON.parse error instanceof SyntaxError"] = e instanceof SyntaxError; }
  realm["[] instanceof Array"] = [] instanceof Array;
  realm["require('node:util').types.isDate(new Date())"] = require("node:util").types.isDate(new Date());
  return { present, realm };
}
module.exports = { describeGlobals };
