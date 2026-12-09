// README §16, §20, §21: analytics behaviour that only a real browser shows. Chromium comes from topic 25's Playwright.
// A local server plays the site and the collector. Run: node deep/browser-lab.mjs   (from the topic folder)
import http from "node:http";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(join(here, "..", "..", "25-e2e-playwright", "package.json"))("@playwright/test");
const out = (...a) => console.log(...a);
const received = [];
const vendor = 'window.vendorLoaded = true; console.log("vendor script ran");';
const sri = (text) => `sha384-${createHash("sha384").update(text).digest("base64")}`;
const pages = {
  "/": "<!doctype html><title>home</title><p>home</p>",
  "/next": "<!doctype html><title>next</title><p>next page</p>",
  "/vendor.js": vendor,
  "/slow-vendor.js": 'const end = performance.now() + 300; while (performance.now() < end) {} window.slowVendorDone = true;',
};
const server = http.createServer((req, res) => {
  if (req.url.startsWith("/collect")) {
    let size = 0;
    req.on("data", (c) => (size += c.length));
    req.on("end", () => { received.push({ path: req.url, bytes: size, type: req.headers["content-type"] ?? "-" }); res.writeHead(204).end(); });
    return;
  }
  if (req.url.startsWith("/csp")) {
    res.writeHead(200, { "content-type": "text/html", "content-security-policy": "script-src 'self'" });
    return res.end('<!doctype html><script>window.inlineRan = true</script><script src="/vendor.js"></script><script src="http://127.0.0.1:1/x.js"></script>');
  }
  const body = pages[req.url.split("?")[0]];
  if (body === undefined) return res.writeHead(404).end();
  const optIn = req.url.includes("unload-opt-in") ? { "permissions-policy": "unload=*" } : {};    // §16.3: re-enable unload for this page
  res.writeHead(200, { "content-type": req.url.endsWith(".js") ? "text/javascript" : "text/html", ...optIn }).end(body);
});
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
const browser = await chromium.launch();
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const consoleLines = [];
  page.on("console", (m) => consoleLines.push(m.text()));
  await page.goto(`${base}/`);

  out(`Chromium ${browser.version()}`);
  out("\n--- §16.1 how much can leave in a beacon or a keepalive fetch ---");
  // Each case runs in a FRESH document: the keepalive quota (64 KiB in flight) is shared by everything one document sends.
  const fresh = async (fn, arg) => { const p = await context.newPage(); await p.goto(`${base}/`); const r = await p.evaluate(fn, arg); await p.waitForTimeout(150); await p.close(); return r; };
  const collect = `${base}/collect`;
  for (const n of [65_536, 65_537]) out(`  sendBeacon(${n} bytes) → ${await fresh(({ collect, n }) => navigator.sendBeacon(`${collect}?beacon=${n}`, new Blob(["x".repeat(n)], { type: "text/plain" })), { collect, n })}`);
  out(`  two 40,000-byte beacons from one document, back to back → ${await fresh((collect) => [navigator.sendBeacon(`${collect}?quota=1`, new Blob(["x".repeat(40_000)])), navigator.sendBeacon(`${collect}?quota=2`, new Blob(["x".repeat(40_000)]))].join(", "), collect)}`);
  for (const n of [65_536, 65_537]) {
    out(`  fetch(..., { keepalive: true }) with ${n} bytes → ${await fresh(async ({ collect, n }) => { try { await fetch(`${collect}?keepalive=${n}`, { method: "POST", body: "x".repeat(n), keepalive: true }); return "sent"; } catch (e) { return `${e.name}: ${e.message}`; } }, { collect, n })}`);
  }
  out(`  collector received: ${received.filter((r) => /beacon|quota|keepalive/.test(r.path)).map((r) => `${r.path.replace("/collect?", "")} (${r.bytes} B)`).join(", ")}`);

  out("\n--- §16.2 what survives leaving the page (10 navigations per network condition) ---");
  const TRIALS = 10;
  for (const latency of [0, 300]) {
  received.length = 0;
  for (let trial = 0; trial < TRIALS; trial++) {
    const p = await context.newPage();
    await p.goto(`${base}/`);
    if (latency) { const cdp = await context.newCDPSession(p); await cdp.send("Network.enable"); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency, downloadThroughput: -1, uploadThroughput: -1 }); }
    await p.evaluate(({ collect, trial }) => {
      addEventListener("pagehide", () => {
        navigator.sendBeacon(`${collect}?how=sendBeacon&t=${trial}`, JSON.stringify({ e: "exit" }));
        fetch(`${collect}?how=fetch-keepalive&t=${trial}`, { method: "POST", body: "{}", keepalive: true });
        fetch(`${collect}?how=plain-fetch&t=${trial}`, { method: "POST", body: "{}" });
        new Image().src = `${collect}?how=image-pixel&t=${trial}`;
        if (typeof fetchLater === "function") fetchLater(`${collect}?how=fetchLater&t=${trial}`, { method: "POST", body: "{}" });
      });
      addEventListener("unload", () => navigator.sendBeacon(`${collect}?how=beacon-in-unload&t=${trial}`, "{}"));
    }, { collect: `${base}/collect`, trial });
    await p.goto(`${base}/next`);
    await p.close();
  }
  await page.waitForTimeout(latency + 800);
  out(`  ${latency ? `emulated latency ${latency} ms (Chrome DevTools network emulation)` : "localhost, no added latency"}:`);
  for (const how of ["sendBeacon", "fetch-keepalive", "plain-fetch", "image-pixel", "fetchLater", "beacon-in-unload"]) {
    const n = new Set(received.filter((r) => r.path.includes(`how=${how}&`)).map((r) => r.path)).size;
    const when = how === "beacon-in-unload" ? "sendBeacon sent in unload  " : `${how.padEnd(16)} sent in pagehide`;
    out(`    ${when.padEnd(27)} → arrived in ${n} of ${TRIALS} navigations`);
  }
  }

  out("\n--- §16.3 the back/forward cache and unload handlers ---");
  out("  (Playwright starts Chromium with --disable-back-forward-cache; this test uses a second browser without that flag)");
  const bfBrowser = await chromium.launch({ ignoreDefaultArgs: ["--disable-back-forward-cache"] });
  try {
    const bfContext = await bfBrowser.newContext();
    for (const [withUnload, optIn] of [[false, false], [true, false], [true, true]]) {
      const p = await bfContext.newPage();
      await p.goto(`${base}/?bfcache=${withUnload}${optIn ? "&unload-opt-in" : ""}`);
      const allowed = await p.evaluate(() => (document.permissionsPolicy ?? document.featurePolicy)?.allowsFeature("unload"));
      await p.evaluate((u) => {
        addEventListener("pageshow", (e) => { sessionStorage.setItem("persisted", String(e.persisted)); });
        if (u) addEventListener("unload", () => {});
      }, withUnload);
      await p.goto(`${base}/next`);
      await p.goBack();
      await p.waitForTimeout(300);
      const r = await p.evaluate(() => {
        const nav = performance.getEntriesByType("navigation")[0];
        return { persisted: sessionStorage.getItem("persisted"), type: nav?.type, reasons: nav?.notRestoredReasons?.reasons?.map((x) => x.reason) ?? null };
      });
      const label = !withUnload ? "without an unload listener" : optIn ? "unload listener, page sends Permissions-Policy: unload=*" : "with an unload listener (default policy)";
      out(`  ${label.padEnd(56)} → allowsFeature("unload") ${allowed}; restored from bfcache: ${r.persisted === "true"}; notRestoredReasons: ${JSON.stringify(r.reasons)}`);
      await p.close();
    }
  } finally { await bfBrowser.close(); }

  out("\n--- §20 Core Web Vitals entries in Chromium ---");
  const vitalsPage = await context.newPage();
  await vitalsPage.goto(`${base}/`);
  out(`  PerformanceObserver.supportedEntryTypes: ${(await vitalsPage.evaluate(() => PerformanceObserver.supportedEntryTypes)).join(", ")}`);
  await vitalsPage.setContent(`<!doctype html><body style="margin:0;font:16px sans-serif">
    <h1 id="hero" style="font-size:64px;margin:0">Field guide, $80</h1><p id="content">Product description</p>
    <button id="buy" onclick="const end = performance.now() + 250; while (performance.now() < end) {}; this.textContent = 'Added'">Add to cart</button>
    <script>
      window.metrics = { lcp: [], shifts: [], events: [] };
      new PerformanceObserver((l) => l.getEntries().forEach((e) => metrics.lcp.push({ t: Math.round(e.startTime), el: e.element?.id ?? e.element?.tagName, size: e.size }))).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => metrics.shifts.push({ value: +e.value.toFixed(4), hadRecentInput: e.hadRecentInput }))).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => metrics.events.push({ name: e.name, duration: e.duration, interactionId: e.interactionId }))).observe({ type: "event", buffered: true, durationThreshold: 16 });
      setTimeout(() => { const b = document.createElement("div"); b.style.height = "120px"; b.textContent = "Late cookie banner"; document.body.prepend(b); }, 300);
    </script></body>`);
  await vitalsPage.waitForTimeout(600);
  await vitalsPage.click("#buy");
  await vitalsPage.waitForTimeout(300);
  const m = await vitalsPage.evaluate(() => window.metrics);
  out(`  largest-contentful-paint candidates: ${JSON.stringify(m.lcp)}`);
  out(`  layout-shift entries: ${JSON.stringify(m.shifts)} → sum of shifts without recent input (one shift, so it equals CLS here): ${m.shifts.filter((s) => !s.hadRecentInput).reduce((s, x) => s + x.value, 0).toFixed(4)}`);
  const interactions = m.events.filter((e) => e.interactionId);
  out(`  event timing entries over 16 ms: ${JSON.stringify(m.events.map((e) => `${e.name} ${e.duration}ms${e.interactionId ? ` (interaction ${e.interactionId})` : ""}`))}`);
  const worstInteraction = Math.max(...interactions.map((e) => e.duration));
  const rating = worstInteraction <= 200 ? "good" : worstInteraction <= 500 ? "needs improvement" : "poor";
  out(`  → the worst interaction took ${worstInteraction} ms: "${rating}" (good is up to 200 ms, poor above 500 ms); one slow click handler is enough`);
  await vitalsPage.close();

  out("\n--- §21 third-party scripts: integrity, CSP, sandboxing, main-thread cost ---");
  const tp = await context.newPage();
  const tpConsole = [];
  tp.on("console", (msg) => tpConsole.push(msg.text()));
  await tp.goto(`${base}/`);
  for (const [label, integrity] of [["correct integrity", sri(vendor)], ["integrity of a different file", sri(vendor + " ")]]) {
    tpConsole.length = 0;
    const loaded = await tp.evaluate(({ src, integrity }) => new Promise((resolve) => {
      window.vendorLoaded = false;
      const s = document.createElement("script");
      s.src = src; s.integrity = integrity; s.crossOrigin = "anonymous";
      s.onload = () => resolve(`load event, vendorLoaded=${window.vendorLoaded}`);
      s.onerror = () => resolve(`error event, vendorLoaded=${window.vendorLoaded}`);
      document.head.append(s);
    }), { src: `${base}/vendor.js?${label.length}`, integrity });
    await tp.waitForTimeout(100);
    out(`  ${label.padEnd(30)} → ${loaded}${tpConsole.find((l) => /integrity/i.test(l)) ? `; console: ${tpConsole.find((l) => /integrity/i.test(l)).slice(0, 150)}` : ""}`);
  }
  tpConsole.length = 0;
  await tp.goto(`${base}/csp`);
  await tp.waitForTimeout(200);
  const csp = await tp.evaluate(() => ({ inline: window.inlineRan === true, sameOrigin: window.vendorLoaded === true }));
  out(`  page with Content-Security-Policy: script-src 'self' → inline script ran: ${csp.inline}; /vendor.js ran: ${csp.sameOrigin}`);
  tpConsole.filter((l) => /Content Security Policy/.test(l)).slice(0, 2).forEach((l) => out(`    console: ${l.slice(0, 170)}`));

  await tp.goto(`${base}/`);
  await tp.evaluate(() => { document.cookie = "sid=secret-session; path=/"; localStorage.setItem("profile", "private"); });
  const sandbox = await tp.evaluate(() => new Promise((resolve) => {
    addEventListener("message", (e) => resolve({ origin: e.origin, data: e.data }), { once: true });
    const f = document.createElement("iframe");
    f.sandbox = "allow-scripts";
    f.srcdoc = `<script>
      const tryIt = (fn) => { try { return String(fn()); } catch (e) { return e.name + ": " + e.message.slice(0, 80); } };
      parent.postMessage({ cookie: tryIt(() => document.cookie), storage: tryIt(() => localStorage.getItem("profile")), parentDom: tryIt(() => parent.document.title), origin: location.origin }, "*");
    <\/script>`;
    document.body.append(f);
  }));
  out(`  sandbox="allow-scripts" iframe: message origin ${JSON.stringify(sandbox.origin)}; inside it document.cookie → ${sandbox.data.cookie}`);
  out(`    localStorage → ${sandbox.data.storage}`);
  out(`    parent.document → ${sandbox.data.parentDom}`);

  const cost = await tp.evaluate((src) => new Promise((resolve) => {
    let last = performance.now(), worst = 0;
    const probe = setInterval(() => { const now = performance.now(); worst = Math.max(worst, now - last); last = now; }, 10);
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => setTimeout(() => { clearInterval(probe); resolve(Math.round(worst)); }, 100);
    document.head.append(s);
  }), `${base}/slow-vendor.js`);
  out(`  a vendor script with 300 ms of synchronous work at load: a 10 ms heartbeat on the page stalled for ${cost} ms (event handlers queue behind it in the same way)`);
} finally {
  await browser.close();
  server.close();
}
