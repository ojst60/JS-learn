// =====================================================================
// 28. EXERCISES. Node-runnable stubs: import from ./src/index.js and add assertions as you go.
// Run: node exercises.js        Full descriptions in README.md §14.
// =====================================================================
import assert from "node:assert/strict";
import * as A from "./src/index.js";
void assert; void A;

// ===================== BEGINNER =====================
// 1. Write a `search` event schema (query: non-empty string ≤ 100 chars, resultsCount: integer ≥ 0, filters: array of strings)
//    and prove 3 valid and 3 invalid payloads through createDataLayer.
// 2. Add `referrer` validation to pageView: must be a URL or absent. Try `Type.String({ format: "uri" })`: TypeBox needs a
//    format registered (FormatRegistry.Set). Register one with the URL constructor.
// 3. Print the JSON Schema for addToCart (JSON.stringify(A.AddToCart, null, 2)) and explain each keyword to yourself.
// 4. Write `describeErrors(err)` that turns DataLayerError.validationErrors into one human sentence per field.
// 5. Simulate the GTM queue: push 3 events, "load" the container, push 2 more; assert the order and that
//    window.dataLayer.length === 5.
// 6. Consent: start with storage containing a decided state; prove no banner is needed (status decided) and that
//    marketing events are dropped while analytics ones pass.

// ===================== INTERMEDIATE =====================
// 7. Middleware: `enrich` adds `page` from win.location and `userAgent` from navigator; `dedupe` drops an identical
//    event pushed twice within 500ms (compare JSON without timestamp).
// 8. Versioning: add schemaVersion 3 for pageView that renames `title` to `pageTitle`; write a migration middleware
//    that upgrades v2 payloads and validate against v3.
// 9. Transport: add exponential backoff with a max of 3 attempts per batch and a dead-letter array; test with a fake
//    fetch that fails twice then succeeds.
// 10. Bridge: support a `namespace` so two bridges on one page don't hear each other's CustomEvents; test it.
// 11. loadScript: add `defer`-like ordering: loadScripts([a, b]) resolves when both are loaded but executes in order
//     (hint: set async=false). Prove order with a fake document that records insertion.
// 12. Identity: cross-app session — the cookie's Domain attribute. Explain in a comment how `Domain=.example.com`
//     lets catalog.example.com and cart.example.com share `sid`, and what SameSite=Lax allows.
// 13. Hashing: prove that an email with trailing whitespace, uppercase, and a plus-alias (ada+x@example.com) produce
//     the hashes you expect; decide and document whether plus-aliases should normalize.
// 14. Web vitals: fake a PerformanceObserver that emits two LCP entries and three layout shifts (one with
//     hadRecentInput); assert the reported LCP is the last entry and CLS ignores the input-caused shift.

// ===================== ADVANCED =====================
// 15. Failed-event monitoring: wrap createDataLayer so that if failures exceed 5% of pushes over the last 100
//     events, it calls `alert(reason)` once (like a failed-event threshold alert). Test the threshold.
// 16. Schema registry: load every schema from a folder of JSON files (write two), validate that each has $id,
//     additionalProperties: false and required `event`, and fail fast otherwise.
// 17. Playwright: in topic 25's app, add a data layer push on todo creation and write a spec that asserts
//     `await page.evaluate(() => window.dataLayer)` contains a valid event (your PLAYWRIGHT-DATALAYER-TICKETS pattern).
// 18. Sandboxed container: create a widget page that runs in an iframe with sandbox="allow-scripts" (opaque origin),
//     and make the bridge accept it via event.source identity instead of origin; document the trade-off.
// 19. Consent Mode: model Google's consent signals (ad_storage, analytics_storage) as a mapping from your categories
//     and push a `consent` update to the GTM array before any other event.
// 20. TypeScript: convert schemas.js to schemas.ts and export `type PageView = Static<typeof PageView>`; write a
//     typed `push<E extends keyof Schemas>(event: E, payload: Omit<Static<Schemas[E]>, keyof Base>)`.
// 21. Privacy review: list every field across the schemas and classify it (PII / pseudonymous / technical); propose
//     the retention period and who may access each class. This is the document your data team asks for.

console.log("28 exercises: see comments; add assertions below each as you implement them");
