// §6 Loading third-party scripts deliberately: async, deduplicated, with a timeout and a promise,
// optional Subresource Integrity, and a sandboxed-iframe variant for scripts you don't trust with your DOM.
const inflight = new Map();

export function loadScript(doc, src, { attrs = {}, timeoutMs = 10_000, integrity, crossOrigin } = {}) {
  if (inflight.has(src)) return inflight.get(src);        // dedupe: many callers, one network request
  const promise = new Promise((resolve, reject) => {
    const script = doc.createElement("script");
    script.src = src;
    script.async = true;                                    // never block HTML parsing for analytics
    if (integrity) { script.integrity = integrity; script.crossOrigin = crossOrigin ?? "anonymous"; }   // SRI: refuse a tampered file
    for (const [k, v] of Object.entries(attrs)) script.setAttribute(k, v);
    const timer = setTimeout(() => { script.remove(); inflight.delete(src); reject(new Error(`timeout loading ${src}`)); }, timeoutMs);
    script.onload = () => { clearTimeout(timer); resolve(script); };
    script.onerror = () => { clearTimeout(timer); inflight.delete(src); reject(new Error(`failed to load ${src}`)); };
    (doc.head || doc.documentElement).append(script);
  });
  inflight.set(src, promise);
  return promise;
}

export function resetScriptCache() { inflight.clear(); }

// A "sandboxed script container": run vendor code inside a sandboxed iframe on a different origin so it cannot
// read your cookies, DOM, or storage. Communication happens only through postMessage with origin checks.
export function createSandboxedContainer(doc, { src, allowedOrigin, onMessage }) {
  const iframe = doc.createElement("iframe");
  iframe.src = src;
  iframe.setAttribute("sandbox", "allow-scripts");          // scripts yes; same-origin NO → opaque origin, no cookies/storage access
  iframe.setAttribute("title", "third-party container");
  iframe.style.display = "none";
  const handler = event => {
    if (event.source !== iframe.contentWindow) return;      // only our iframe
    if (allowedOrigin !== "null" && event.origin !== allowedOrigin) return;   // sandboxed frames report origin "null"
    onMessage(event.data);
  };
  doc.defaultView.addEventListener("message", handler);
  doc.body.append(iframe);
  return {
    post(message) { iframe.contentWindow.postMessage(message, "*"); },   // "*" is acceptable TO an opaque-origin frame; never FROM it with secrets
    destroy() { doc.defaultView.removeEventListener("message", handler); iframe.remove(); },
  };
}
