// Browser demo wiring: consent banner → data layer → GTM-style sink + a fake tag manager that logs.
import * as A from "./index.js";

const log = (label, data) => {
  const li = document.createElement("li");
  li.textContent = `${label} ${data ? JSON.stringify(data) : ""}`;
  document.getElementById("log").prepend(li);
};

const consent = A.createConsent({ storage: localStorage });
const sessionId = A.getOrCreateSessionId(document);
const sink = A.createGtmSink(window);
const dl = A.createDataLayer({
  schemas: A.schemas,
  sink,
  defaults: () => ({ schemaVersion: 2, timestamp: Date.now(), sessionId, pageType: "product" }),
  middleware: [A.consentMiddleware(consent)],
  onError: err => log("❌ rejected:", { event: err.eventName, errors: err.validationErrors.map(e => `${e.path} ${e.message}`) }),
});
window.dl = dl;                                               // poke at it in the console: dl.stats, dl.push("pageView", {...})

// Consent UI
const banner = document.getElementById("consent");
const renderConsent = s => {
  banner.hidden = s.status === "decided";
  document.getElementById("consent-state").textContent = `consent: ${s.status}${s.status === "decided" ? ` (analytics ${s.analytics ? "on" : "off"})` : ""}`;
  dl.setReady(s.status === "decided");
};
renderConsent(consent.state);
consent.onChange(renderConsent);
document.getElementById("accept").onclick = () => consent.acceptAll();
document.getElementById("reject").onclick = () => consent.rejectAll();
document.getElementById("reset-consent").onclick = () => { consent.reset(); };

// The fake tag manager "loads" after 1.5s and drains whatever was queued on window.dataLayer
setTimeout(() => {
  A.simulateTagManagerLoad(window, { onEvent: e => log("📦 tag manager processed:", { event: e.event }) });
  log("tag manager loaded; queued events drained");
}, 1500);

// Page view with hashed customer data
(async () => {
  const customerData = await A.hashedCustomer({ customerId: 42, email: "Ada@Example.com", firstName: "Ada" });
  const r = dl.push("pageView", { page: location.pathname, title: document.title, referrer: document.referrer || undefined, viewport: { width: innerWidth, height: innerHeight }, customerData });
  log(r.queued ? "⏳ pageView queued until consent" : r.ok ? "✅ pageView sent" : "dropped", null);
})();

// Buttons
document.getElementById("product-view").onclick = () => log(dl.push("productView", { sku: "123456", price: 24.99, currency: "USD", inStock: true }).ok ? "✅ productView" : "⏳/❌ productView");
document.getElementById("add-to-cart").onclick = () => log(dl.push("addToCart", { sku: "123456", price: 24.99, currency: "USD", source: "product" }).ok ? "✅ addToCart (quantity defaulted to 1)" : "⏳/❌ addToCart");
document.getElementById("bad-event").onclick = () => dl.push("pageView", { page: "/x", title: "bad", viewport: { width: 0, height: 0 }, customerData: { loggedIn: true, hashedGivenName: null } });

// Bridge: a widget in an iframe posts analytics; app code emits CustomEvents
const bridge = A.createBridge({ win: window, dataLayer: dl, allowedOrigins: [location.origin] });
document.getElementById("emit-custom").onclick = () => bridge.emit("productView", { sku: "654321", price: 9.99, currency: "USD", inStock: false });

// Web vitals → events (reported when the tab is hidden)
A.observeVitals(window, v => { log("📈 web vital", v); dl.push("webVital", v); });

// Transport to a (non-existent) collector: watch the Network tab for the beacon when you switch tabs
const transport = A.createTransport({ url: "/collect", nav: navigator, doc: document, fetchImpl: (...a) => fetch(...a), maxBatch: 5, flushMs: 5000, onSend: (events, final) => log(final ? "📡 sendBeacon on hide" : "📡 fetch batch", { count: events.length }) });
const originalPush = sink.push.bind(sink);
sink.push = e => { originalPush(e); transport.push(e); };

// Third-party script loading with failure handling
document.getElementById("load-script").onclick = () =>
  A.loadScript(document, "/fake-vendor.js").then(() => log("✅ vendor script loaded", { vendorReady: window.__vendorReady })).catch(e => log("❌ " + e.message));
document.getElementById("load-missing").onclick = () =>
  A.loadScript(document, "/does-not-exist.js", { timeoutMs: 3000 }).catch(e => log("❌ " + e.message));

log("ready", { sessionId });
