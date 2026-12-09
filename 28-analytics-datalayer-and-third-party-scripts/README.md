# 28. Analytics: Data Layers, Event Schemas, Consent, Tag Managers and Third-Party Scripts

**What you will learn:** how a web analytics pipeline is built on the client: a validating data layer, event schemas with TypeBox, consent gating, the tag-manager queue pattern (GTM), direct SDKs (Mixpanel), loading third-party scripts safely (async, SRI, sandboxed containers), an event bridge for widgets and iframes, reliable transport with `sendBeacon`, identity without personal data (hashing, session cookies), performance as events (Core Web Vitals), testing and monitoring analytics, and the governance around it. A real production incident (page views lost to a schema mismatch) is used as the central case study.

**Prerequisites:** topics 01–27 (18 for browser APIs, 21 for TypeBox-style typing, 25 for testing in a browser).

**Files:**

| Path | Purpose |
|------|---------|
| `src/schemas.js` | TypeBox schemas: envelope, customer data, pageView, productView, addToCart, webVital |
| `src/datalayer.js` | the pipeline: defaults → hold while undecided → middleware → strip undefined → validate → sink; `DataLayerError` |
| `src/gtm.js` | GTM sink, the official snippet, a simulated container load (queue-then-replace) |
| `src/consent.js` | consent state with persistence and a data-layer middleware |
| `src/scripts.js` | `loadScript` (async, dedupe, timeout, SRI) and a sandboxed-iframe container |
| `src/bridge.js` | CustomEvent + postMessage bridge with origin allow-list |
| `src/transport.js` | batching, `sendBeacon` on hide, retry queue |
| `src/identity.js` | SHA-256 hashing of normalized identifiers, hashed customer object, session cookie |
| `src/vitals.js` | LCP/CLS/TTFB via PerformanceObserver with ratings |
| `check.js` | 9 scenario checks in Node + jsdom |
| `src/demo.js`, `public/` | a browser demo with a consent banner, buttons, a widget iframe, a fake vendor script |
| `deep/browser-lab.mjs` | expert lab in real Chromium (topic 25's Playwright): beacon and keepalive limits, what survives leaving a page, the back/forward cache, Web Vitals entries, SRI, CSP, sandboxed iframes, third-party main-thread cost (§16, §20, §21) |
| `deep/identity-privacy.mjs` | how fast hashed identifiers can be guessed, and what a keyed hash changes (§17) |
| `deep/schemas-evolution.mjs` | classifying schema changes, migrating old events, TypeBox 0.34 vs 1.x (§18) |
| `deep/delivery-semantics.mjs` | duplicates and idempotency, ordering, retry storms, sampling (§19, §22) |

**Setup, once:**

```
cd 28-analytics-datalayer-and-third-party-scripts
npm install
node index.js        # build + 9 checks + 4 expert labs (the browser lab needs topic 25's npm install for Chromium)
npm run serve        # open the URL; watch the log, window.dataLayer, the Network tab (beacon on tab switch)
```

`package.json` also installs TypeBox 1.x (the package `typebox`, successor of `@sinclair/typebox` 0.34 that many projects use) for §18.3.

**How this topic is organised:** §1–§15 are the foundations, with exercises in `exercises.js`. §16–§24 are the expert layer: delivery limits measured in a real browser, why hashed identifiers are guessable, evolving schemas without breaking anyone, at-least-once delivery and its duplicates, what Core Web Vitals are made of, isolating third-party code, and sampling without lying. Measured in Chromium 158 with Node 24.

---

## 1. What analytics code is for, and why it goes wrong

Product, marketing, and data teams need to know what users do: pages viewed, products seen, items added, searches, errors, performance. That knowledge comes from **events** the front-end emits. The events feed dashboards, experiments, attribution, personalization, and alerts. Bad events (missing, malformed, duplicated, misnamed) are worse than none: decisions get made on wrong numbers and nobody notices for months.

Analytics code fails in characteristic ways:

- **Schema drift**: one app sends `price` as a string, another as a number; a field is renamed in one place.
- **Nulls as meaning**: `hashedGivenName: null` meant "we failed to load it" to one team and "invalid" to the validator (the incident below).
- **Timing**: events fire before the vendor script loads, or after the page has unloaded.
- **Consent**: tracking before the user agreed (illegal in many jurisdictions).
- **Vendor failures**: a third-party script errors or hangs and takes the page with it.
- **Identity leaks**: raw emails in events, session ids reset on every page.
- **Silence**: failures are swallowed; nobody is alerted when 30% of events stop validating.

The pattern that addresses all of these is a **data layer**: one in-page module that every event passes through, which validates, enriches, gates, and delivers.

---

## 2. The data layer pipeline

```
app code ──push(event, payload)──▶ defaults ─▶ [consent undecided? hold] ─▶ middleware ─▶ strip undefined ─▶ validate ─▶ sink
                                                                              (enrich, consent, dedupe)          │ fail → onError(DataLayerError)
                                                                                                                 ▼
                                                                               window.dataLayer (GTM) · Mixpanel SDK · HTTP collector
```

`src/datalayer.js` is a complete implementation in 70 lines:

- **Defaults** supply the envelope every event shares (schema version, timestamp, session id, page type) so callers only pass what's specific. TypeBox's `Value.Default` fills schema-level defaults (`quantity: 1`).
- **Middleware** `(event, name) => event | null` enrich (page URL, user agent), gate (consent), transform (migrate versions) or drop. Order matters, as with Express.
- **Strip `undefined`** so "we don't know" becomes an **absent key**, which optional schema fields accept, instead of a present-but-undefined value that `JSON.stringify` drops anyway and some validators reject.
- **Hold while undecided**: before the user decides, events wait in memory (`setReady(false)`); when a decision arrives they are released **in order through the middleware**, so acceptance delivers them and rejection drops them. Events marked `consentCategory: "essential"` (errors, security) never wait. The hold comes *before* middleware deliberately: the first version of this file ran the consent middleware first, which dropped every undecided event before it could be queued. `check.js` now covers "queued, then rejected".
- **Validation** against the event's schema. Invalid events are **not delivered**; a `DataLayerError` with `validationErrors: [{ path, message, value }]` goes to `onError`, which should log to your monitoring (New Relic, for example) so the failure is visible and fixable.
- **Sink**: the vendor-specific last step. Swapping GTM for Mixpanel or a first-party collector changes one object, not the app.

An event-tracking bridge package typically wraps exactly this flow so consumer apps call one function.

---

## 3. Event schemas

### Designing events

- **Name events as past-tense facts** in a fixed vocabulary: `pageView`, `productView`, `addToCart`, `searchSubmitted`. Not `clickButton7`.
- **One envelope** (`event`, `schemaVersion`, `timestamp`, `sessionId`, `pageType`) plus event-specific fields.
- **Types are strict**: `price` is a number in minor units or a fixed decimal, `currency` an enum, `sku` matches a pattern, `quantity` an integer with bounds.
- **Optional means absent**: if a value may be unknown, make the field optional and omit it. **Do not use `null` as a status marker.** If "failed to load" is meaningful, model it explicitly (`customerDataStatus: "unavailable"`).
- **`additionalProperties: false`** catches typos (`curency`) at the source.
- **Version** the schema (`schemaVersion`) and migrate old producers with middleware rather than loosening the schema.
- **No PII**: hashed identifiers only; never raw emails, names, addresses, card data, free-text that may contain them.

### TypeBox

```js
import { Type } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

const AddToCart = Type.Object({
  event: Type.Literal("addToCart"),
  sku: Type.String({ pattern: "^[0-9]{6,12}$" }),
  price: Type.Number({ minimum: 0 }),
  currency: Type.Union([Type.Literal("USD"), Type.Literal("EUR")]),
  quantity: Type.Integer({ minimum: 1, maximum: 10, default: 1 }),
  note: Type.Optional(Type.String()),
}, { additionalProperties: false });

Value.Check(AddToCart, data);                 // boolean
[...Value.Errors(AddToCart, data)];           // [{ path: "/price", message: "Expected number", value }]
Value.Default(AddToCart, data);               // fills defaults
Value.Clean(AddToCart, data);                 // strips unknown properties (a common validate step: Clean then Check)
type AddToCart = Static<typeof AddToCart>;     // TypeScript: the type, derived
```

TypeBox schemas **are JSON Schema** objects, so the same definitions validate in Node, in the browser, in other languages, and document the contract for the data team (a shared schemas repository is such a registry). Alternatives: zod (TypeScript-first, no JSON Schema by default), ajv (JSON Schema validator), valibot.

### The case study

The case study: the `pageContext` schema declared `hashedGivenName: "string"` while `hashedEmail` allowed `["string", "null"]`. When the adtags API call failed (or was skipped because `customerId` was missing), the reducer set **all** hashed fields to `null` as a "request failed" marker; a page-load hook pushed them anyway; validation rejected the whole `pageContext` event, so page views were lost for every affected customer. Three errors compounded: data fields overloaded as status (topic 23 §4), inconsistent nullability across sibling fields, and a consumer that didn't check status before using the data. `check.js` reproduces the rejection with the exact paths and shows the schema-compatible model: unknown → absent.

---

## 4. Tag managers and the queue pattern

A **tag manager** (Google Tag Manager, Tealium, Adobe Launch) is a container script that marketing teams configure to fire **tags** (vendor pixels, conversion trackers) in response to data-layer events, without code deploys. Your front-end's job is to push well-formed events to `window.dataLayer`; GTM does the rest.

The mechanism (`src/gtm.js`):

```js
window.dataLayer = window.dataLayer || [];                 // a plain array exists immediately
window.dataLayer.push({ event: "pageView", ... });          // works before GTM loads: the array just grows
// when gtm.js loads it reads the array, then replaces push with a processing version
```

**Queue-then-replace** means application code never waits for the vendor, and nothing is lost if the vendor is slow or blocked. `simulateTagManagerLoad` in the checks shows both phases. The GTM snippet injects `gtm.js` asynchronously after the first `<script>`; custom `dataLayer` names (`&l=name`) allow several containers.

Pitfalls: GTM's own events (`gtm.js`, `gtm.dom`, `gtm.load`) share the array; pushing before the snippet runs is fine, pushing non-plain values (Dates, functions) breaks tags; GTM **preview mode** shows what each push triggered.

### Direct SDKs (Mixpanel)

Some tools are used directly: `mixpanel.init(token)`, `mixpanel.track("Added to cart", props)`, `mixpanel.identify(hashedId)`, `mixpanel.people.set(...)`. Same discipline: one sink that maps your validated events to the SDK's calls, so the vocabulary stays yours. A wrapper package usually owns this, and a failed-event threshold alert monitors how many events the SDK rejects.

---

## 5. Consent and privacy

Laws (GDPR/ePrivacy in the UK/EU, CCPA in California, others) require **consent before non-essential tracking** and honouring withdrawal. Practically:

- A **consent manager** (CMP) collects choices by category (necessary, analytics, marketing/advertising) and persists them (cookie or storage; `createConsent`).
- **No tag fires before consent**, including loading vendor scripts: gate script loading on `consent.isGranted("marketing")`.
- Events emitted before the decision are **queued**, then flushed or dropped (`consentMiddleware`). Essential events (errors, security) bypass.
- Changes propagate: `onChange` listeners re-evaluate; Google's **Consent Mode** maps categories to `ad_storage`/`analytics_storage` signals pushed to the data layer before anything else (exercise 19).
- **Data minimization**: collect what you'll use; hash identifiers (§9); set retention; document every field (exercise 21).
- `Do Not Track`/Global Privacy Control headers are signals you may be required to respect.

The consent package (the CMP integration) is the gate; the data layer must never bypass it.

---

## 6. Third-party scripts

Every third-party script is code you didn't write running with your page's privileges: it can read cookies, the DOM, forms, and storage, and it can slow or break the page. Rules (`src/scripts.js`):

- **Load asynchronously** (`async`), after your own code, ideally after consent. Never `document.write`.
- **Deduplicate** loads (one promise per URL) and **time out** (a hung script must not hang your init).
- **Handle failure**: `onerror` → log, degrade gracefully. Ad blockers block many analytics domains; the page must work regardless.
- **Subresource Integrity** (`integrity="sha384-…"` + `crossorigin="anonymous"`) for scripts with fixed content: the browser refuses a tampered file. Vendors that change files in place can't be pinned; that's a risk to weigh.
- **Content Security Policy** `script-src` allow-list limits where scripts may load from (topic 18 §13).
- **Sandboxed containers**: run vendor code in an `<iframe sandbox="allow-scripts">` on a separate (opaque) origin; it gets no cookies, storage, or DOM of yours and talks only via `postMessage`. This is the idea behind your `secure-script-container`, which also constrains what the vendor can send back.
- **Measure the cost**: third-party JS is often the largest slice of a page's bytes and main-thread time; the Performance panel and `PerformanceObserver` "longtask"/"resource" entries attribute it. Set a budget.

---

## 7. The event bridge

Apps embed widgets (recommendations, chat, reviews), micro-frontends, and iframes from other teams. None of them should know which analytics vendor is in use. A **bridge** (`src/bridge.js`) offers two transports:

- **Same document**: `document.dispatchEvent(new CustomEvent("analytics", { detail: { event, payload } }))`. Any code on the page can emit; the bridge listens once and forwards to the data layer.
- **Iframes**: `parent.postMessage({ type: "analytics", event, payload }, targetOrigin)`. The bridge checks **`event.origin` against an allow-list** before trusting anything (topic 18 §10), then validates shape. Sandboxed frames have origin `"null"`; identify them by `event.source` instead (exercise 18).

Decoupling pays off twice: vendors can be swapped without touching widgets, and widgets can be tested by asserting on the bridge's output.

---

## 8. Reliable delivery

Events emitted as the user leaves (last click, unload) are the easiest to lose. `src/transport.js`:

- **Batch** events and send every few seconds or every N events (fewer requests, smaller overhead).
- On **`visibilitychange` → hidden**, flush with `navigator.sendBeacon(url, blob)`: the browser queues it and completes it even after the page is gone; it's limited (small payloads, POST only, no custom headers beyond the Blob type) and returns `false` if the queue is full. `fetch(url, { keepalive: true })` is the alternative with headers. Do not rely on `unload`/`beforeunload`; mobile browsers skip them.
- **Retry** transient failures with a bounded queue (never unbounded memory), **dedupe** with event ids on the server side, and accept that analytics is best-effort: never block the UI or throw into app code because a beacon failed.
- First-party collectors (an analytics API plus a stream copier) receive these batches, validate again, and forward to warehouses.

---

## 9. Identity without personal data

- **Hash** stable identifiers with SHA-256 after **normalizing** (trim, lowercase): `sha256Hex(" Ada@Example.com ")` equals the hash of `"ada@example.com"`, so joins across systems work. Hashing is pseudonymization, not anonymization (a known email can be looked up); treat hashes as personal data under GDPR, but they keep raw PII out of vendor systems. `src/identity.js` matches Node's `createHash` in the checks.
- **Customer ids** from your identity provider; **logged-in state** as a boolean; everything else absent when unknown.
- **Session id**: a random UUID in a cookie with a sliding expiry (30 minutes of inactivity), `Path=/` and, across subdomains, `Domain=.example.com`, so a journey across catalog, product, cart and order apps is one session. `SameSite=Lax` keeps it out of cross-site requests.
- **Device/visitor ids** persist longer (first-party cookie or storage) and need consent in most regimes.
- Never put identifiers in URLs (they leak via referrers and logs).

---

## 10. Performance as analytics

Core Web Vitals (LCP, CLS, INP) and TTFB are user-experience metrics that correlate with conversion; collecting them from real users ("RUM") shows what synthetic tests miss. `src/vitals.js` wires `PerformanceObserver` for `largest-contentful-paint` (take the last candidate), `layout-shift` (sum entries without recent input), and navigation timing, rates them against the published thresholds, and reports when the page is hidden (the metrics are only final then). The `web-vitals` library does this with correct attribution and INP; use it in production, understand the mechanism here. Custom `performance.mark`/`measure` timings (time to first product image, search response time) become events the same way.

---

## 11. Testing and debugging analytics

- **Unit**: schemas (valid/invalid tables), the pipeline (defaults, middleware order, consent queue), the bridge (origin checks), transport (batching, flush on hide, retry) — `check.js` does all of this in jsdom with no network.
- **Component/integration**: render a component, click, assert the memory sink received the right event (Testing Library, topic 24, with a `createMemorySink()` injected).
- **End-to-end**: Playwright `page.evaluate(() => window.dataLayer)` after an interaction, validated against the schema in the test (your `PLAYWRIGHT-DATALAYER-TICKETS` work is exactly this), plus `page.route` on the collector URL to assert what was sent, and `page.waitForRequest` for beacons.
- **Debugging in the browser**: `window.dataLayer` in the console, GTM Preview/Tag Assistant, Mixpanel Live View, the Network tab filtered by the collector domain, `monitorEvents(document, "analytics")` for the bridge, the Application panel for consent cookies.
- **Monitoring in production**: count `DataLayerError`s per event name and alert on thresholds (your failed-event thresholds doc), dashboard event volumes per page type to catch drops after deploys, validate again server-side and quarantine invalid events (dead-letter) rather than discard silently.

---

## 12. Governance

Analytics outlives any one app. Keep **one schema registry** (a repo of JSON Schemas, versioned, reviewed by the data team), **one vocabulary** (event names, page types, enums), **one bridge** for producers, and **documentation per field** (meaning, type, PII class, retention, owner). Changes go through review like API changes, because downstream dashboards and models depend on them. A shared schemas repo with reviewed change documents is this process in action.

---

## 13. Common mistakes

- `null` as "unknown" in typed fields; inconsistent nullability between sibling fields.
- Validating with one schema in the app and a different one in the collector.
- Pushing before the data layer exists (`window.dataLayer.push` with no `||= []`).
- Loading vendor scripts synchronously, without timeouts, or before consent.
- Trusting `postMessage` data without checking `origin`.
- Flushing on `unload` instead of `visibilitychange`; `fetch` without `keepalive` for exit events.
- Raw emails or names in events; identifiers in URLs.
- Session ids that reset per page or per app.
- Swallowing validation failures; no alerting on failure rates.
- Testing analytics by looking at a dashboard the next day instead of asserting events in tests.
- Letting every component call the vendor SDK directly.
- Treating schema changes as trivial.

---

## 14. Cheat sheet

```
Pipeline:  push(name, payload) → defaults → [!ready → queue] → middleware(event) | null → strip undefined → Value.Errors(schema) → sink.push
Schemas:   Type.Object({...}, { additionalProperties: false })  Type.Optional (absent, not null)  Type.Literal/Union for enums
           Type.String({ pattern })  Type.Number({ minimum })  Type.Integer({ minimum, maximum, default })
           Value.Check  [...Value.Errors]  Value.Default  Value.Clean   Static<typeof S> (TS)
GTM:       window.dataLayer = window.dataLayer || []; dataLayer.push({ event, ... })   queue-then-replace   gtm.js?id=GTM-X&l=name
Consent:   categories analytics|marketing; status unknown|decided; persist; onChange → dl.setReady; queue → flush/drop; essential bypass
Scripts:   async · dedupe · timeout · onerror · integrity + crossorigin · CSP script-src · sandbox="allow-scripts" iframe + postMessage
Bridge:    CustomEvent("analytics", { detail: { event, payload } })   postMessage({ type: "analytics", ... }) + origin allow-list
Transport: batch → fetch; on visibilitychange hidden → navigator.sendBeacon(url, Blob json) or fetch keepalive; bounded retry
Identity:  sha256(normalize(email))  hashed fields absent when unknown  session cookie: random id, sliding Max-Age, Path=/, Domain=.site, SameSite=Lax
Vitals:    PerformanceObserver largest-contentful-paint (last) · layout-shift (no recent input) · navigation.responseStart; report on hidden
Test:      memory sink + schema tables (unit) · Testing Library click → sink (component) · Playwright page.evaluate(window.dataLayer) (e2e)
Monitor:   DataLayerError rate per event → alert; volume dashboards; server-side re-validation + dead-letter
```

---

## 15. Exercises

Stubs and hints in `exercises.js`. Beginner: a `search` schema, URL format registration, read the JSON Schema, human-readable errors, GTM queue order, consent from storage. Intermediate: enrich/dedupe middleware, schema versioning with a migration, backoff and dead-letter, bridge namespaces, ordered script loading, cross-subdomain session cookies, hashing edge cases, fake PerformanceObserver tests. Advanced: failed-event threshold alerting, a schema registry loader, a Playwright data-layer spec in topic 25's app, an opaque-origin sandboxed widget, Consent Mode signals, a TypeScript port with `Static` types, and a privacy classification of every field.

---

# Expert layer

Every output below is printed by the labs in `deep/` (runner steps 3–6). Timings are one run on one machine.

## 16. Delivery, measured in a real browser

### 16.1 How much can leave

```
sendBeacon(65536 bytes) → true
sendBeacon(65537 bytes) → false
two 40,000-byte beacons from one document, back to back → true, false
fetch(..., { keepalive: true }) with 65536 bytes → sent
fetch(..., { keepalive: true }) with 65537 bytes → TypeError: Failed to fetch
collector received: beacon=65536 (65536 B), quota=1 (40000 B), keepalive=65536 (65536 B)
```

Beacons and keepalive fetches share one budget: **64 KiB of request bodies in flight per document**. A single beacon of 65,537 bytes is refused (`sendBeacon` returns `false`, nothing is sent), and a second 40 KB beacon fails while the first is still in flight. Consequences for a transport like `src/transport.js`: keep exit batches small (send most events earlier, during the session), check `sendBeacon`'s return value and fall back to `fetch(..., { keepalive: true })` in smaller pieces, and never put a growing event history into one exit beacon. The first version of this lab tested the sizes one after another in one page and got `false` for everything after the first beacon, which is the shared quota at work.

### 16.2 What survives leaving the page

Each navigation registers its requests in `pagehide` (plus one `sendBeacon` in `unload`), then navigates away:

```
localhost, no added latency:
  sendBeacon       sent in pagehide → arrived in 10 of 10 navigations
  fetch-keepalive  sent in pagehide → arrived in 10 of 10 navigations
  plain-fetch      sent in pagehide → arrived in 10 of 10 navigations
  image-pixel      sent in pagehide → arrived in 10 of 10 navigations
  fetchLater       sent in pagehide → arrived in 10 of 10 navigations
  sendBeacon sent in unload   → arrived in 0 of 10 navigations
emulated latency 300 ms (Chrome DevTools network emulation):
  sendBeacon       sent in pagehide → arrived in 10 of 10 navigations
  fetch-keepalive  sent in pagehide → arrived in 10 of 10 navigations
  plain-fetch      sent in pagehide → arrived in 10 of 10 navigations
  image-pixel      sent in pagehide → arrived in 10 of 10 navigations
  fetchLater       sent in pagehide → arrived in 10 of 10 navigations
  sendBeacon sent in unload   → arrived in 0 of 10 navigations
```

In Chromium on this machine even a plain `fetch` started in `pagehide` usually reached the server (9 or 10 of 10 across runs). That is not a guarantee: when a document goes away the Fetch standard **terminates its non-keepalive fetches**, so whatever had not left the device yet is dropped, and real phones on real networks lose far more than localhost does. `sendBeacon`, `fetch` with `keepalive: true` and, in Chromium, `fetchLater()` are the requests the browser does **not** abort when the page goes away. None of them is guaranteed to arrive (the network can still fail), but they are the ones built for this job. `fetchLater()` is the newest: you register the request early and the browser sends it when the page goes away (or after an `activateAfter` timeout), so nothing depends on an exit event firing; feature-detect it (`typeof fetchLater === "function"`) and fall back to `sendBeacon`. Use `pagehide`/`visibilitychange` to trigger a flush, never `unload`: the beacon sent from `unload` arrived **0 of 10** times, for the reason in §16.3.

### 16.3 The back/forward cache

```
(Playwright starts Chromium with --disable-back-forward-cache; this test uses a second browser without that flag)
without an unload listener                               → allowsFeature("unload") false; restored from bfcache: false; notRestoredReasons: ["masked"]
with an unload listener (default policy)                 → allowsFeature("unload") false; restored from bfcache: false; notRestoredReasons: ["masked"]
unload listener, page sends Permissions-Policy: unload=* → allowsFeature("unload") true; restored from bfcache: false; notRestoredReasons: ["masked"]
```

The back/forward cache keeps a page alive in memory when the user navigates away, so "Back" restores it instantly; `pageshow` then fires with `event.persisted === true` and **no new page view happens unless your code reports one** (listen for `pageshow` with `persisted` and count it). In the Chromium 158 these labs run, `unload` is switched off by default through Permissions Policy: `allowsFeature("unload")` is `false`, listeners never run, and the console reports "Permissions policy violation: unload is not allowed in this document". A page has to opt back in with the `Permissions-Policy: unload=*` header (third row). So analytics flushed in `unload` silently sends nothing in Chrome; other browsers still run `unload`, but it is unreliable on mobile and can keep a page out of the bfcache. This lab could not observe the cache at all: Playwright disables it by default, and even without that flag the headless browser never restored a page and reported its reasons only as `"masked"`. Test bfcache behaviour in a real browser (DevTools → Application → Back/forward cache has a "Test" button that lists blocking reasons).

---

## 17. Hashed identifiers are guessable

```
Node SHA-256 on one CPU core: about 1,479,280 hashes per second
every UK mobile number (07 + 9 digits = 1,000,000,000 values): 13 minutes on ONE CPU core (GPUs and many cores are far faster)
event field hashedEmail = 868490aeec224d21… → recovered "grace.hopper@outlook.com" after 1,023 guesses in 0.7 ms
attacker without the key: sha256(guess) === hmac value? false
same key, same input → same value (still joinable inside your systems): true
```

A hash of an email or phone number is deterministic, and the inputs come from small, guessable spaces: every UK mobile number fits in minutes on one core, and an email built from a name and a common domain fell on the 1,023rd guess of a 7,680-entry guess list in under a millisecond (real attackers use breached lists of hundreds of millions of addresses). The normalisation that makes hashes joinable across your systems (§9) makes them joinable for anyone. So:

- Treat `hashedEmail` and friends as **personal data**: they go only where consent and contracts allow, and are subject to deletion requests.
- Where you need an internal pseudonymous key, use a **keyed hash** (HMAC with a secret "pepper") computed **server-side**: without the key, guesses do not match. A pepper in client JavaScript is public, and the hash is then as weak as before.
- Ad platforms that ask for SHA-256 of an email for matching receive exactly what the guess list above recovered: that is personal-data sharing, not anonymisation.

---

## 18. Evolving event schemas

### 18.1 Who breaks when a schema changes

```
schemaVersion  constant 2 → 3                             every producer must migrate: that is what a version bump announces
currency       enum gained SEK                            breaks CONSUMERS that switch over every value (dashboards, exhaustive code)
source         enum lost recommendations                  BREAKS producers sending the removed values
listId         added, REQUIRED                            BREAKS existing producers (their events now fail validation)
experiment     added, optional                            compatible for old producers; but a validator still on the OLD schema rejects events that carry it
```

`deep/schemas-evolution.mjs` compares the current `addToCart` schema with a proposed v3 and classifies each change. The rule of thumb: **adding an optional field is the only change that breaks no producer.** With closed schemas (`additionalProperties: false`, as here) it still breaks every validator that is on the old schema, as the next section shows: roll validators and collectors out first, or have them strip unknown properties (`Value.Clean`). Adding a required field or removing an enum value breaks producers (their events start failing validation, the incident pattern of §3). Removing a field breaks consumers. Adding an enum value is backwards compatible for producers but can break consumers that handle every known value, including dashboards with a fixed list of categories.

### 18.2 Migrate, don't loosen

```
a producer still sending today's addToCart (schemaVersion 2): valid against the current schema = true
the same event checked against v3: 4 errors: /listId Expected required property · /schemaVersion Expected 3 · /source Expected union value · /listId Expected string
after an upgrade step in the data layer middleware: valid against v3 = true (source "recommendations" → "catalog", listId defaulted)
a v3 producer's event with the new optional "experiment" field, checked by a collector still on v2: valid = false (/experiment Unexpected property)
```

Many apps ship on different schedules, so old producers keep sending old events for weeks. Rather than loosening the new schema until old events pass (which removes its value as a contract), upgrade old events in one place, in data layer middleware or at the collector, keyed by `schemaVersion`. Then retire the migration once no old versions arrive.

### 18.3 TypeBox 0.34 and TypeBox 1.x

```
0.34 errors (3): /extra "Unexpected property" · /price "Expected number to be greater or equal to 0" · /currency "Expected union value"
1.x errors (6):  /extra "schema is false" ·  "must not have additional properties" · /price "must be >= 0" · /currency "must be equal to constant" · /currency "must be equal to constant" · /currency "must match a schema in anyOf"
error object keys: 0.34 [type, schema, path, value, message, errors] vs 1.x [keyword, schemaPath, instancePath, params, message]
Check agrees: 0.34 false / 1.x false; valid input: true / true
format "email" (no format registered): 0.34 accepts a@b.co false, "nope" false · 1.x accepts a@b.co true, "nope" false
```

Many projects use `@sinclair/typebox` 0.34. Its successor is published as **`typebox`** 1.x (ESM only). For these schemas validity is the same (but 1.x checks `format` keywords out of the box, where 0.34 fails every value whose format is not registered with `FormatRegistry`: see the `format "email"` line), while the error objects change shape (`path` → `instancePath`, `keyword`, `params`) and wording, and one bad union value now yields several errors. Anything that groups or alerts on validation messages (the failed-event thresholds, `DataLayerError.validationErrors`) needs re-baselining in the same release that upgrades the validator.

---

## 19. Delivery semantics

```
no deduplication                : 100 events, 14 requests (10 batches + retries) → stored 140, unique 100
dedupe by event id on the server: 100 events, 14 requests (10 batches + retries) → stored 100, unique 100

an illustration, not a measurement: suppose arrivals 1,2,3,7,8,4,5,6,9,10 → sorted by per-session seq: 1,2,3,4,5,6,7,8,9,10

peak requests in any 100 ms window: fixed backoff 1000, full jitter 119
```

- **Retries make delivery at-least-once.** The lab's collector stored every batch but dropped the connection on every third request, as happens when a phone loses signal after uploading. The client cannot tell "not received" from "received, acknowledgement lost", so it retries, and 40 of 100 events were stored twice. A **client-generated event id** plus **server-side dedupe** makes the effect exactly-once.
- **Order is not guaranteed** once retries and batching are involved; a per-session sequence number restores it. Device timestamps cannot: clocks are wrong and two events share a millisecond.
- **Jitter prevents retry storms.** After an outage, 1,000 clients with the same backoff schedule retried in the same 100 ms; with full jitter (a random delay up to the backoff), the peak fell to 119.

---

## 20. What Core Web Vitals are made of

```
PerformanceObserver.supportedEntryTypes: element, event, first-input, interaction-contentful-paint, largest-contentful-paint, layout-shift,
  long-animation-frame, longtask, mark, measure, navigation, paint, resource, soft-navigation, visibility-state
largest-contentful-paint candidates: [{"t":28,"el":"hero","size":29008}]
layout-shift entries: [{"value":0.0241,"hadRecentInput":false}] → sum of shifts without recent input (one shift, so it equals CLS here): 0.0241
event timing entries over 16 ms: ["pointerover 272ms","pointerenter 272ms","pointerenter 272ms","pointerenter 272ms","pointerenter 272ms","mouseover 272ms","pointerdown 272ms (interaction 9778)","mousedown 272ms","pointerup 272ms (interaction 9778)","mouseup 272ms","click 272ms (interaction 9778)","pointerover 272ms"]
→ the worst interaction took 272 ms: "needs improvement" (good is up to 200 ms, poor above 500 ms); one slow click handler is enough
```

- **LCP** is the latest `largest-contentful-paint` candidate before the user interacts: each entry names the element (`hero`) and its painted area. Report the last one when the page is hidden.
- **CLS** sums `layout-shift` entries without recent input (in session windows): a banner inserted above the content 300 ms after load cost 0.0241 here.
- **INP** comes from **Event Timing** entries: the `pointerdown`, `pointerup` and `click` of one tap (or the `keydown` and `keyup` of one key press) share a non-zero `interactionId`, while the other events of the gesture (`pointerover`, `mousedown`, `mouseup` and so on) carry 0; an interaction's latency is the longest duration among its entries, and the duration runs from input to the next paint, so 250 ms of work in one click handler produced a 264 ms interaction. Breaking long handlers up (topic 18 §19.2 on yielding) is how you fix it.
- Chromium also exposes `long-animation-frame` (which scripts made a frame long), `element` timing for chosen elements, and `soft-navigation` for single-page apps, all useful for attribution. The `web-vitals` library implements the official definitions (windows, bfcache restores, prerendering) on top of these entries.

---

## 21. Isolating third-party code

```
correct integrity              → load event, vendorLoaded=true
integrity of a different file  → error event, vendorLoaded=false; console: Failed to find a valid digest in the 'integrity' attribute for resource 'http://localhost:…/vendor.js?29' with computed SHA-384 integrity '…'
page with Content-Security-Policy: script-src 'self' → inline script ran: false; /vendor.js ran: true
  console: Executing inline script violates the following Content Security Policy directive 'script-src 'self''. Either the 'unsafe-inline' keyword, a hash ('sha256-…') …
  console: Loading the script 'http://127.0.0.1:1/x.js' violates the following Content Security Policy directive: "script-src 'self'" …
sandbox="allow-scripts" iframe: message origin "null"; inside it document.cookie → SecurityError: Failed to read the 'cookie' property from 'Document': The document is sandboxed …
  localStorage → SecurityError: Failed to read the 'localStorage' property from 'Window': The document is sandboxed …
  parent.document → SecurityError: Failed to read a named property 'document' from 'Window': Blocked a frame with origin …
a vendor script with 300 ms of synchronous work at load: a 10 ms heartbeat on the page stalled for 302 ms
```

- **SRI** turned a modified vendor file into a failed load (`error` event, no code run). It only works for files with fixed content: version-pinned URLs.
- **CSP** `script-src 'self'` blocked an inline snippet and a script from another origin, and the console names the directive. Tag managers inject scripts from many origins and often inline code, so adopting CSP means an allow-list plus nonces (topic 26 §21.7), negotiated with the marketing team.
- **A sandboxed iframe** (no `allow-same-origin`) runs on an opaque origin: its messages arrive with `origin === "null"`, and it cannot read your cookies, storage or DOM. That is a general technique for running code you do not trust at all; identify such frames by `event.source`, never by origin. A sandboxed script container can work differently: its frame is served from a **separate domain** with `sandbox="allow-scripts allow-same-origin allow-forms"`, so it keeps its own real origin, cookies and storage, and isolation comes from being cross-origin. The handshake posts a `MessagePort` to exactly that origin (`postMessage(null, "https://" + containerDomain, [port])`), and the receivers accept messages only from allow-listed origins: there, checking the origin is correct.
- **Main-thread cost:** a vendor script with 300 ms of synchronous work froze the page for 302 ms. Every interaction in that window waits, which shows up as INP (§20). Load vendors after consent and after your own critical work, and measure their long animation frames.

---

## 22. Sampling without lying

```
true session funnel (of sessions with addToCart, how many also purchased) (all 200,000 sessions): 40.30%
10% of SESSIONS (hash of session id): 39.19%, 95% Wilson interval 36.96–41.48% from 1,786 cart sessions
10% of EVENTS (independently per event): 3.92%
(the plain RATIO purchases ÷ addToCarts survives per-event sampling: 41.71%; only questions about one session's journey break)
```

High-volume events (scroll, impressions, vitals) are often sampled. Sample **whole sessions or users**, deterministically (a hash of the session id, so every app and page agrees on who is in the sample). Sampling events independently keeps aggregate ratios roughly right but destroys journeys: a funnel needs both events of one session, which survive together only 1% of the time at a 10% rate, so the funnel read 3.9% instead of 40%. Report sampled metrics with intervals: 1,786 sessions give ±2 points, which decides whether a "drop" is real.

---

## 23. Expert cheat sheet

```
quota       64 KiB of beacon + keepalive bodies in flight per document · sendBeacon returns false → fall back, split, send earlier
leaving     pagehide/visibilitychange, never unload (off by default in Chrome) · sendBeacon, fetch keepalive, fetchLater are not aborted (best effort) · bfcache: count pageshow(persisted)
identity    sha256(email/phone) is guessable (minutes for all UK mobiles) · personal data · HMAC with a server-side secret for internal keys
schemas     add optional = safe for producers, but closed schemas: upgrade validators first · add required / remove enum value = breaks producers · remove field = breaks consumers · new enum value = consumers
            migrate old versions in middleware/collector · TypeBox 1.x: package "typebox", ESM, ajv-style errors (re-baseline alerts)
delivery    retries = at-least-once → event ids + server dedupe · per-session seq numbers for order · full jitter on backoff
vitals      LCP = last largest-contentful-paint · CLS = layout-shift without input · INP ≈ worst interaction (one highest ignored per 50 interactions; good ≤200, poor >500 ms)
            long-animation-frame for attribution · web-vitals library for the official definitions
3rd party   SRI (pinned files) · CSP allow-list + nonces · sandbox iframe without allow-same-origin: opaque origin "null", no cookies/storage/DOM (or a cross-origin container instead) · measure main-thread cost
sampling    by session or user, deterministic hash · never per event for funnels · report intervals (Wilson)
```

---

## 24. Expert exercises

22. **Quota-aware transport.** Change `src/transport.js` so exit flushes never exceed the keepalive quota: split batches, check `sendBeacon`'s result, fall back to keepalive fetch, and add a jsdom check plus a Chromium check (extend `deep/browser-lab.mjs`) that a 200 KB backlog still arrives.
23. **bfcache-aware page views.** Report a page view when a page is restored from the back/forward cache (`pageshow` with `persisted`), without double counting normal loads; verify in a real browser with DevTools' bfcache tester and document the result.
24. **Pseudonymisation service.** Write a tiny Express endpoint (topic 26) that returns an HMAC of a normalised email with a key from an environment variable, rotate the key with a versioned prefix, and show that the client never sees the key.
25. **Schema compatibility gate.** Turn `classify()` into a CI check that compares a schema file with the last released version and fails on breaking changes unless the `schemaVersion` constant was bumped and a migration exists.
26. **TypeBox 1.x upgrade.** Port `src/schemas.js` and `src/datalayer.js` to the `typebox` package, keep `check.js` green, and write the mapping from old to new error formats for the monitoring team.
27. **Exactly-once collector.** Extend the lab's collector with an idempotency store that expires ids after 24 hours, and prove with a crash-and-retry test that no event is stored twice and none is lost.
28. **INP hunt.** Add the `web-vitals` library to the demo page, make one interaction slow on purpose, find it with `long-animation-frame` entries, fix it by yielding, and show the INP before and after.
29. **Vendor in a box.** Move the fake vendor from `public/` into a sandboxed iframe that receives only allow-listed events by `postMessage`, and prove it cannot read `document.cookie` or block the main thread.
30. **Sampling plan.** For a page sending 50 events per session, design deterministic session sampling for impressions only, compute the interval width for the funnel your product team cares about at 1%, 5% and 10% sampling, and recommend a rate.
31. **Incident replay.** Recreate the `pageContext` null-hash incident end to end: an old producer, a schema change, failing validations, an alert on the failure rate, a middleware migration, and a post-incident write-up that uses §18's classification.

---

## Further reading

- MDN `Navigator.sendBeacon` and `keepalive`: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/sendBeacon , https://developer.mozilla.org/en-US/docs/Web/API/RequestInit#keepalive
- Back/forward cache: https://web.dev/articles/bfcache
- Interaction to Next Paint: https://web.dev/articles/inp
- Event Timing API: https://w3c.github.io/event-timing/
- Long Animation Frames API: https://developer.chrome.com/docs/web-platform/long-animation-frames
- AWS Architecture Blog, "Exponential Backoff And Jitter": https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/
- TypeBox: https://github.com/sinclairzx81/typebox

## Further reading (foundations)

- Google Tag Manager data layer: https://developers.google.com/tag-platform/tag-manager/datalayer
- TypeBox: https://github.com/sinclairzx81/typebox
- web-vitals library: https://github.com/GoogleChrome/web-vitals
- MDN `Navigator.sendBeacon`: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/sendBeacon
- MDN Subresource Integrity: https://developer.mozilla.org/en-US/docs/Web/Security/Subresource_Integrity
- MDN iframe sandbox: https://developer.mozilla.org/en-US/docs/Web/HTML/Element/iframe#sandbox
- ICO guidance on cookies and similar technologies: https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guide-to-pecr/cookies-and-similar-technologies/
- Google Consent Mode: https://developers.google.com/tag-platform/security/guides/consent
