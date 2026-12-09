// =====================================================================
// Checks in Node + jsdom: schema validation, the data layer pipeline, consent gating, GTM queue
// behaviour, script loading, the bridge, transport, hashing. Run: node check.js
// =====================================================================
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { JSDOM } from "jsdom";
import * as A from "./src/index.js";

const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://shop.example.com/product/123456", pretendToBeVisual: true });
const { window } = dom;
let passed = 0;
const ok = label => { passed++; console.log(`✔ ${label}`); };

const defaults = () => ({ schemaVersion: 2, timestamp: 1_700_000_000_000, sessionId: "sess-12345678", pageType: "product" });
const customer = { loggedIn: true, customerId: 42, hashedEmail: "a".repeat(64) };
const pageView = { page: "/product/123456", title: "Poetry book", viewport: { width: 1280, height: 800 }, customerData: customer };

// §3 Validation: good event passes, each kind of mistake is named
{
  const sink = A.createMemorySink();
  const errors = [];
  const dl = A.createDataLayer({ schemas: A.schemas, sink, defaults, onError: e => errors.push(e) });

  assert.equal(dl.push("pageView", pageView).ok, true);
  assert.equal(sink.events[0].event, "pageView");
  assert.equal(sink.events[0].schemaVersion, 2, "defaults applied");

  // The production bug: null markers in string fields
  const r1 = dl.push("pageView", { ...pageView, customerData: { loggedIn: true, hashedGivenName: null, hashedFamilyName: null } });
  assert.equal(r1.ok, false);
  assert.ok(r1.error instanceof A.DataLayerError);
  assert.deepEqual(r1.error.validationErrors.map(e => e.path), ["/customerData/hashedGivenName", "/customerData/hashedFamilyName"]);
  assert.match(r1.error.message, /hashedGivenName.*Expected string/);

  // Same situation modelled correctly: unknown → key ABSENT → passes
  assert.equal(dl.push("pageView", { ...pageView, customerData: { loggedIn: true } }).ok, true);
  // undefined values are stripped before validation, so `hashedEmail: undefined` also passes
  assert.equal(dl.push("pageView", { ...pageView, customerData: { loggedIn: true, hashedEmail: undefined } }).ok, true);

  const r2 = dl.push("productView", { sku: "12", price: -1, currency: "JPY", inStock: "yes", extra: 1 });
  assert.equal(r2.ok, false);
  const paths = r2.error.validationErrors.map(e => e.path).sort();
  assert.deepEqual(paths, ["/currency", "/extra", "/inStock", "/price", "/sku"], "union, additionalProperties (reported at the extra key's path), boolean, minimum, pattern");
  assert.equal(dl.push("nope", {}).ok, false, "unknown event");
  assert.equal(dl.stats.sent, 3);
  assert.equal(dl.stats.failed, 3);
  assert.equal(errors.length, 3, "onError called per failure");
  ok("validation: good events pass, bad ones fail with paths; null vs absent modelled correctly");
}

// §3 Schema defaults
{
  const sink = A.createMemorySink();
  const dl = A.createDataLayer({ schemas: A.schemas, sink, defaults });
  dl.push("addToCart", { sku: "123456", price: 20, currency: "USD", source: "product" });
  assert.equal(sink.events[0].quantity, 1, "TypeBox default applied");
  assert.equal(dl.push("addToCart", { sku: "123456", price: 20, currency: "USD", source: "product", quantity: 11 }).ok, false, "maximum 10");
  ok("schema defaults and bounds");
}

// §5 Consent gating: queue until decided, flush in order, drop when rejected
{
  const storage = new Map();
  const consent = A.createConsent({ storage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) }, now: () => 1 });
  const sink = A.createMemorySink();
  const dl = A.createDataLayer({ schemas: A.schemas, sink, defaults, middleware: [A.consentMiddleware(consent)] });
  dl.setReady(consent.state.status === "decided");
  consent.onChange(s => dl.setReady(s.status === "decided"));

  assert.equal(dl.push("pageView", pageView).queued, true, "held while consent is unknown");
  dl.push("productView", { sku: "123456", price: 20, currency: "USD", inStock: true });
  assert.equal(dl.stats.pending, 2);
  assert.equal(sink.events.length, 0);

  consent.acceptAll();
  assert.equal(sink.events.map(e => e.event).join(","), "pageView,productView", "flushed in order");
  assert.equal(JSON.parse(storage.get("consent-v1")).analytics, true, "persisted");

  consent.rejectAll();
  assert.equal(dl.push("pageView", pageView).dropped, true, "analytics denied → dropped, not queued");
  assert.equal(dl.push("pageView", { ...pageView, consentCategory: "essential" }).ok, true, "essential events bypass consent");
  assert.throws(() => consent.isGranted("ads"), /unknown consent category/);

  // Queued, THEN rejected: the decision must apply to what was pushed before it
  const storage2 = new Map();
  const consent2 = A.createConsent({ storage: { getItem: k => storage2.get(k) ?? null, setItem: (k, v) => storage2.set(k, v) } });
  const sink2 = A.createMemorySink();
  const dl2 = A.createDataLayer({ schemas: A.schemas, sink: sink2, defaults, middleware: [A.consentMiddleware(consent2)] });
  dl2.setReady(false);
  consent2.onChange(s => dl2.setReady(s.status === "decided"));
  dl2.push("pageView", pageView);
  assert.equal(dl2.push("pageView", { ...pageView, consentCategory: "essential" }).ok, true, "essential delivered even while undecided");
  assert.equal(dl2.stats.pending, 1);
  consent2.rejectAll();
  assert.equal(dl2.stats.pending, 0);
  assert.equal(sink2.events.length, 1, "the queued analytics event was dropped on rejection; only the essential one was sent");
  assert.equal(dl2.stats.dropped, 1);
  ok("consent: queue → flush on accept, drop on reject (also for already-queued events), essential passes");
}

// §4 GTM queue-then-replace
{
  const win = {};
  const sink = A.createGtmSink(win);
  sink.push({ event: "early-1" });
  sink.push({ event: "early-2" });
  const processed = [];
  A.simulateTagManagerLoad(win, { onEvent: e => processed.push(e.event) });
  assert.deepEqual(processed, ["early-1", "early-2"], "queued events drained when the container loads");
  sink.push({ event: "late" });
  assert.deepEqual(processed, ["early-1", "early-2", "late"], "later pushes are processed immediately");
  assert.equal(win.dataLayer.length, 3, "the array still holds everything");
  assert.match(A.gtmSnippet("GTM-ABC123"), /googletagmanager\.com\/gtm\.js\?id=GTM-ABC123/);
  ok("GTM sink: pushes before and after the container loads");
}

// §6 loadScript: dedupe, success, failure, timeout (jsdom does not fetch; we fire the events)
{
  A.resetScriptCache();
  const doc = window.document;
  const p1 = A.loadScript(doc, "https://vendor.example.com/tag.js", { attrs: { "data-vendor": "x" }, integrity: "sha384-abc" });
  const p2 = A.loadScript(doc, "https://vendor.example.com/tag.js");
  assert.equal(p1, p2, "same src → same promise, one <script>");
  const el = doc.querySelector('script[src="https://vendor.example.com/tag.js"]');
  assert.ok(el && el.async && el.getAttribute("data-vendor") === "x" && el.integrity === "sha384-abc" && el.crossOrigin === "anonymous");
  el.dispatchEvent(new window.Event("load"));
  assert.equal(await p1, el);

  const pFail = A.loadScript(doc, "https://vendor.example.com/missing.js");
  doc.querySelector('script[src$="missing.js"]').dispatchEvent(new window.Event("error"));
  await assert.rejects(pFail, /failed to load/);

  const pSlow = A.loadScript(doc, "https://vendor.example.com/slow.js", { timeoutMs: 10 });
  await assert.rejects(pSlow, /timeout/);
  assert.equal(doc.querySelector('script[src$="slow.js"]'), null, "timed-out script tag removed");
  ok("loadScript: dedupe, SRI attributes, load, error, timeout");
}

// §7 Bridge: CustomEvent and postMessage with origin allow-list
{
  const sink = A.createMemorySink();
  const dl = A.createDataLayer({ schemas: A.schemas, sink, defaults });
  const bridge = A.createBridge({ win: window, dataLayer: dl, allowedOrigins: ["https://widgets.example.com"] });
  bridge.emit("productView", { sku: "123456", price: 20, currency: "USD", inStock: true });
  assert.equal(sink.events.at(-1).event, "productView", "CustomEvent reached the data layer");

  const payload = { type: "analytics", event: "addToCart", payload: { sku: "123456", price: 20, currency: "USD", source: "recommendations" } };
  window.dispatchEvent(new window.MessageEvent("message", { data: payload, origin: "https://evil.example.com" }));
  assert.equal(sink.events.length, 1, "message from an unlisted origin ignored");
  window.dispatchEvent(new window.MessageEvent("message", { data: payload, origin: "https://widgets.example.com" }));
  assert.equal(sink.events.at(-1).event, "addToCart", "allowed origin forwarded");
  window.dispatchEvent(new window.MessageEvent("message", { data: { type: "other" }, origin: "https://widgets.example.com" }));
  assert.equal(sink.events.length, 2, "wrong shape ignored");
  bridge.destroy();
  ok("bridge: CustomEvent + postMessage with origin checks");
}

// §8 Transport: batching, flush on hide via sendBeacon, retry on failure
{
  const sent = [];
  const beacons = [];
  const fetchImpl = async (url, init) => { sent.push(JSON.parse(init.body).events.length); return { ok: true }; };
  const nav = { sendBeacon: (url, blob) => { beacons.push(blob); return true; } };
  const t = A.createTransport({ url: "/collect", nav, doc: window.document, fetchImpl, maxBatch: 3, flushMs: 10 });
  t.push({ e: 1 }); t.push({ e: 2 });
  assert.equal(t.pending, 2);
  t.push({ e: 3 });
  assert.deepEqual(sent, [3], "batch size reached → sent");
  t.push({ e: 4 });
  await new Promise(r => setTimeout(r, 25));
  assert.deepEqual(sent, [3, 1], "timer flushed the remainder");

  t.push({ e: 5 });
  Object.defineProperty(window.document, "visibilityState", { value: "hidden", configurable: true });
  window.document.dispatchEvent(new window.Event("visibilitychange"));
  assert.equal(beacons.length, 1, "hidden → sendBeacon");
  assert.equal(beacons[0].type, "application/json");
  Object.defineProperty(window.document, "visibilityState", { value: "visible", configurable: true });

  const failing = A.createTransport({ url: "/collect", nav, doc: window.document, fetchImpl: async () => ({ ok: false, status: 503 }), maxBatch: 1 });
  failing.push({ e: 6 });
  await new Promise(r => setTimeout(r, 5));
  assert.equal(failing.pending, 1, "failed send is re-queued for a later attempt");
  t.destroy(); failing.destroy();
  ok("transport: batching, timer flush, sendBeacon on hide, retry queue");
}

// §9 Identity: hashing matches Node's crypto; normalization; absent-not-null; session cookie
{
  const expected = createHash("sha256").update("ada@example.com").digest("hex");
  assert.equal(await A.sha256Hex(" Ada@Example.com "), expected, "normalized then hashed, matches node:crypto");
  const c = await A.hashedCustomer({ customerId: 7, email: "ADA@example.com", firstName: undefined });
  assert.deepEqual(Object.keys(c).sort(), ["customerId", "hashedEmail", "loggedIn"], "unknown fields are absent, never null");
  assert.ok(A.Sha256Hex.pattern && new RegExp(A.Sha256Hex.pattern).test(c.hashedEmail));
  const anon = await A.hashedCustomer({});
  assert.deepEqual(anon, { loggedIn: false });

  let n = 0;
  const sid1 = A.getOrCreateSessionId(window.document, { randomId: () => `id-${++n}` });
  const sid2 = A.getOrCreateSessionId(window.document, { randomId: () => `id-${++n}` });
  assert.equal(sid1, sid2, "second call reuses the cookie");
  assert.match(window.document.cookie, /sid=id-1/);
  ok("identity: SHA-256 of normalized input, absent unknowns, sticky session id");
}

// §10 Vitals rating thresholds
{
  assert.equal(A.rate("LCP", 2000), "good");
  assert.equal(A.rate("LCP", 3000), "needs-improvement");
  assert.equal(A.rate("CLS", 0.3), "poor");
  const reported = [];
  const stop = A.observeVitals(window, v => reported.push(v));
  stop();
  ok("vitals: thresholds and observer wiring (jsdom has no paint entries, so none reported here)");
}

console.log(`\nChecks passed: ${passed}`);
