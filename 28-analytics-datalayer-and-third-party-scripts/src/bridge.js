// §7 An event-tracking bridge: application code and embedded widgets never talk to vendors directly.
// They emit DOM CustomEvents (same document) or postMessage (iframes); the bridge validates the origin
// and shape and forwards to the data layer. This is what an event-tracking bridge package does.
export function createBridge({ win, dataLayer, eventName = "analytics", allowedOrigins = [] }) {
  const onCustomEvent = e => {
    const { event, payload } = e.detail ?? {};
    if (typeof event === "string") dataLayer.push(event, payload ?? {});
  };
  const onMessage = e => {
    if (!allowedOrigins.includes(e.origin)) return;                 // ALWAYS check origin first
    const data = e.data;
    if (!data || data.type !== "analytics" || typeof data.event !== "string") return;
    dataLayer.push(data.event, data.payload ?? {});
  };
  win.document.addEventListener(eventName, onCustomEvent);
  win.addEventListener("message", onMessage);
  return {
    // Helper for app code: emit without knowing about the bridge
    emit(event, payload) { win.document.dispatchEvent(new win.CustomEvent(eventName, { detail: { event, payload } })); },
    destroy() { win.document.removeEventListener(eventName, onCustomEvent); win.removeEventListener("message", onMessage); },
  };
}
