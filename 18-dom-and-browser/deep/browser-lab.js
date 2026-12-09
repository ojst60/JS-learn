// =====================================================================
// 18. DOM AND BROWSER — expert lab: every experiment runs in a real Chromium via Playwright.
// Run:  node 18-dom-and-browser/deep/browser-lab.js
// Requires topic 25's dependencies (it borrows Playwright and its Chromium):
//   cd 25-e2e-playwright && npm install && npx playwright install chromium
// =====================================================================
"use strict";
const path = require("node:path");
const { createRequire } = require("node:module");

let chromium;
try {
  ({ chromium } = createRequire(path.join(__dirname, "..", "..", "25-e2e-playwright", "package.json"))("@playwright/test"));
} catch {
  console.log("Playwright not found. Run:  cd 25-e2e-playwright && npm install && npx playwright install chromium");
  process.exit(1);
}

const section = (title) => console.log(`\n=== ${title} ===`);

(async () => {
  const browser = await chromium.launch();
  try {
  let page = await browser.newPage();
  console.log("browser:", "Chromium", browser.version());

  // -------------------------------------------------------------------
  section("§17 event dispatch order");
  await page.setContent(`<div id="parent"><button id="target">go</button></div>`);
  console.log(await page.evaluate(() => {
    const log = [];
    const t = document.getElementById("target"), p = document.getElementById("parent");
    const add = (node, name, capture) => node.addEventListener("click", (e) => log.push(`${name} ${capture ? "capture" : "bubble"} (phase ${e.eventPhase})`), { capture });
    add(window, "window", false); add(window, "window", true);
    add(document, "document", false); add(document, "document", true);
    add(p, "parent", false); add(p, "parent", true);
    add(t, "target", false);  // registered BEFORE the target's capture listener
    add(t, "target", true);
    t.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    return log;
  }));
  console.log(await page.evaluate(() => {
    const out = {};
    const t = document.getElementById("target"), p = document.getElementById("parent");
    const fresh = () => { const b = document.createElement("button"); p.replaceChildren(b); return b; };
    let b = fresh(); const seen1 = [];
    b.addEventListener("click", (e) => { seen1.push("first"); e.stopPropagation(); });
    b.addEventListener("click", () => seen1.push("second on same element"));
    p.addEventListener("click", () => seen1.push("parent"), { once: true });
    b.click(); out["stopPropagation"] = seen1.join(", ");
    b = fresh(); const seen2 = [];
    b.addEventListener("click", (e) => { seen2.push("first"); e.stopImmediatePropagation(); });
    b.addEventListener("click", () => seen2.push("second on same element"));
    b.click(); out["stopImmediatePropagation"] = seen2.join(", ") || "(none)";
    b = fresh(); let onceCount = 0;
    b.addEventListener("click", () => onceCount++, { once: true });
    b.click(); b.click(); out["once: calls after two clicks"] = onceCount;
    b = fresh(); const ac = new AbortController(); let viaSignal = 0;
    b.addEventListener("click", () => viaSignal++, { signal: ac.signal });
    b.click(); ac.abort(); b.click(); out["signal: calls (abort after first)"] = viaSignal;
    b = fresh(); let passivePrevented;
    b.addEventListener("click", (e) => { e.preventDefault(); passivePrevented = e.defaultPrevented; }, { passive: true });
    b.click(); out["preventDefault inside a passive listener → defaultPrevented"] = passivePrevented;
    b = fresh(); let trusted;
    b.addEventListener("click", (e) => { trusted = e.isTrusted; });
    b.dispatchEvent(new MouseEvent("click")); out["isTrusted for dispatchEvent"] = trusted;
    return out;
  }));
  await page.setContent(`<div id="wrap"><button id="real">real click</button></div>`);
  await page.evaluate(() => { window.__trusted = null; document.getElementById("real").addEventListener("click", (e) => { window.__trusted = e.isTrusted; }); });
  await page.click("#real");
  console.log("isTrusted for a real (Playwright-driven) click:", await page.evaluate(() => window.__trusted));

  // Shadow DOM retargeting and composed events
  console.log(await page.evaluate(() => {
    const host = document.createElement("div"); host.id = "host"; document.body.append(host);
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<button id="inner">inside shadow</button>`;
    const inner = root.getElementById("inner");
    const out = {};
    document.addEventListener("click", (e) => { out["document sees target"] = e.target.id; out["composedPath (first 3)"] = e.composedPath().slice(0, 3).map((n) => n.id || n.nodeName); }, { once: true });
    inner.click();
    let escaped = false;
    document.addEventListener("private-event", () => { escaped = true; });
    inner.dispatchEvent(new CustomEvent("private-event", { bubbles: true, composed: false }));
    out["composed:false event reached document"] = escaped;
    inner.dispatchEvent(new CustomEvent("private-event", { bubbles: true, composed: true }));
    out["composed:true event reached document"] = escaped;
    return out;
  }));

  // -------------------------------------------------------------------
  section("§18 task, microtask and rendering order");
  console.log(await page.evaluate(() => new Promise((resolve) => {
    const order = [];
    const box = document.createElement("div"); document.body.append(box);
    new MutationObserver(() => order.push("MutationObserver (microtask)")).observe(box, { attributes: true });
    new ResizeObserver(() => order.push("ResizeObserver (after layout, before paint)")).observe(box);
    const ch = new MessageChannel(); ch.port1.onmessage = () => order.push("MessageChannel (task)");
    setTimeout(() => order.push("setTimeout 0 (task)"), 0);
    requestAnimationFrame(() => order.push("requestAnimationFrame (before next paint)"));
    ch.port2.postMessage(null);
    Promise.resolve().then(() => order.push("promise (microtask)"));
    box.setAttribute("data-x", "1");
    queueMicrotask(() => order.push("queueMicrotask (microtask)"));
    order.push("synchronous code");
    setTimeout(() => resolve(order), 100);
  })));

  // -------------------------------------------------------------------
  section("§19 layout thrashing and long tasks");
  console.log(await page.evaluate(() => {
    const boxes = Array.from({ length: 1000 }, () => { const d = document.createElement("div"); d.style.height = "10px"; document.body.append(d); return d; });
    const measure = (fn) => { const t0 = performance.now(); fn(); return +(performance.now() - t0).toFixed(1); };
    const interleaved = measure(() => { for (const b of boxes) { const h = b.offsetHeight; b.style.height = h + 1 + "px"; } });
    const batched = measure(() => { const hs = boxes.map((b) => b.offsetHeight); boxes.forEach((b, i) => { b.style.height = hs[i] + 1 + "px"; }); });
    boxes.forEach((b) => b.remove());
    return { "1000 × (read offsetHeight, then write style) interleaved ms": interleaved, "1000 reads, then 1000 writes ms": batched };
  }));
  // Responsiveness: how long does a pending task (standing in for a click handler) wait behind 250 ms of work?
  console.log(await page.evaluate(async () => {
    const busy = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };
    // Two probes queued as the work starts: an ordinary setTimeout task, and a 'user-blocking' task (input priority)
    const waitBehind = async (work) => {
      const t0 = performance.now(); let normal = null, urgent = null;
      setTimeout(() => { normal = performance.now() - t0; }, 0);
      scheduler.postTask(() => { urgent = performance.now() - t0; }, { priority: "user-blocking" });
      await work();
      await new Promise((r) => setTimeout(r, 20));
      return { "setTimeout probe ran after (ms)": +normal.toFixed(1), "user-blocking probe ran after (ms)": +urgent.toFixed(1) };
    };
    const chunks = (yieldFn) => async () => { for (let i = 0; i < 25; i++) { busy(10); await yieldFn(); } };
    return {
      "one 250 ms block": await waitBehind(async () => busy(250)),
      "25 × 10 ms, await Promise.resolve() between chunks": await waitBehind(chunks(() => Promise.resolve())),
      "25 × 10 ms, await setTimeout 0 between chunks": await waitBehind(chunks(() => new Promise((r) => setTimeout(r, 0)))),
      "25 × 10 ms, await scheduler.yield() between chunks": await waitBehind(chunks(() => scheduler.yield())),
    };
  }));

  // -------------------------------------------------------------------
  section("§20 parsing quirks and XSS sinks");
  console.log(await page.evaluate(() => {
    const d = document.createElement("div");
    const out = {};
    d.innerHTML = "<table><tr><td>x</td></tr></table>"; out["<table><tr>… becomes"] = d.innerHTML;
    d.innerHTML = "<p>a<div>b</div>c</p>"; out["<p>a<div>b</div>c</p> becomes"] = d.innerHTML;
    d.innerHTML = "<script>window.__scriptRan = true<\/script>"; out["<script> via innerHTML executed"] = window.__scriptRan === true;
    const t = document.createElement("template"); t.innerHTML = "<img src=x>"; out["<template> content is a DocumentFragment"] = t.content.constructor.name;
    out["textContent escapes on serialisation"] = (() => { const s = document.createElement("span"); s.textContent = "<b>&"; return s.innerHTML; })();
    return out;
  }));
  console.log(await page.evaluate(() => new Promise((resolve) => {
    window.__xss = 0;
    const a = document.createElement("div"); document.body.append(a);
    a.innerHTML = `<img src="data:," onerror="window.__xss++">`;
    const b = document.createElement("div"); document.body.append(b);
    b.setHTML(`<img src="data:," onerror="window.__xss += 100"><b>kept</b><script>window.__xss += 1000<\/script>`);
    setTimeout(() => resolve({ "innerHTML with <img onerror> ran the handler": window.__xss >= 1, "setHTML (Sanitizer API) output": b.innerHTML, "__xss after both": window.__xss }), 200);
  })));

  // Trusted Types enforced by CSP (a separate page: enforcement then applies to everything in that document,
  // including Playwright's own setContent, which is how the first version of this lab broke)
  const ttPage = await browser.newPage();
  await ttPage.setContent(`<!doctype html><meta http-equiv="Content-Security-Policy" content="require-trusted-types-for 'script'; trusted-types app-policy"><div id="out"></div>`);
  console.log(await ttPage.evaluate(() => {
    const out = {};
    const el = document.getElementById("out");
    try { el.innerHTML = "<b>plain string</b>"; out["innerHTML = string"] = "allowed"; } catch (e) { out["innerHTML = string"] = `${e.name}: ${e.message.slice(0, 70)}…`; }
    const policy = trustedTypes.createPolicy("app-policy", { createHTML: (s) => s.replace(/</g, "&lt;") });
    el.innerHTML = policy.createHTML("<b>through the policy</b>");
    out["innerHTML = TrustedHTML"] = el.innerHTML;
    try { trustedTypes.createPolicy("evil-policy", { createHTML: (s) => s }); out["unlisted policy name"] = "created"; } catch (e) { out["unlisted policy name"] = e.name; }
    el.textContent = "<b>textContent is not a sink</b>"; out["textContent still works"] = el.textContent.length > 0;
    return out;
  }));
  await ttPage.close();

  // -------------------------------------------------------------------
  section("§21 attributes vs properties");
  await page.setContent(`<base href="https://shop.example.com/products/"><input id="name" value="initial"><input id="cb" type="checkbox" checked><a id="link" href="item?id=7">x</a><button id="btn" disabled="false">b</button><div id="d" data-user-id="42" data-is-admin=""></div>`);
  await page.fill("#name", "typed by user");
  await page.click("#cb");
  console.log(await page.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    return {
      "input.value (property: live)": $("name").value,
      "input.getAttribute('value') (initial)": $("name").getAttribute("value"),
      "input.defaultValue": $("name").defaultValue,
      "checkbox.checked / hasAttribute('checked')": `${$("cb").checked} / ${$("cb").hasAttribute("checked")}`,
      "a.href (resolved)": $("link").href,
      "a.getAttribute('href')": $("link").getAttribute("href"),
      "disabled=\"false\" → button.disabled": $("btn").disabled,
      "dataset (camelCase)": JSON.stringify($("d").dataset),
      "className vs classList": (() => { $("d").className = "a b"; $("d").classList.add("c"); return $("d").getAttribute("class"); })(),
    };
  }));

  // -------------------------------------------------------------------
  section("§22 custom elements lifecycle");
  await page.setContent(`<user-badge name="Ada" role="admin"></user-badge>`);
  console.log(await page.evaluate(() => {
    const log = [];
    const before = document.querySelector("user-badge");
    log.push(`before define: ${before.constructor.name}, :defined → ${before.matches(":defined")}`);
    customElements.define("user-badge", class extends HTMLElement {
      static observedAttributes = ["name"];
      constructor() { super(); log.push("constructor"); }
      connectedCallback() { log.push("connectedCallback"); this.textContent = `@${this.getAttribute("name")}`; }
      disconnectedCallback() { log.push("disconnectedCallback"); }
      attributeChangedCallback(attr, oldV, newV) { log.push(`attributeChangedCallback(${attr}: ${oldV} → ${newV})`); }
    });
    log.push(`after define (upgraded in place): same node ${document.querySelector("user-badge") === before}, :defined → ${before.matches(":defined")}`);
    before.setAttribute("role", "user");
    before.setAttribute("name", "Grace");
    before.remove();
    const created = document.createElement("user-badge");
    log.push(`createElement → ${created.isConnected ? "connected" : "not connected yet"}`);
    document.body.append(created);
    return log;
  }));

  // -------------------------------------------------------------------
  section("§23 inert and focus");
  await page.setContent(`<button id="outside">outside</button><div id="modalBg" inert><button id="behind">behind the modal</button></div>`);
  console.log(await page.evaluate(() => {
    document.getElementById("behind").focus();
    const afterFocus = document.activeElement.id || document.activeElement.nodeName;
    document.getElementById("outside").focus();
    const outsideFocus = document.activeElement.id;
    return { "focus() on a button inside [inert] → activeElement": afterFocus, "focus() on a normal button → activeElement": outsideFocus };
  }));
  console.log("Playwright's actionability check on an inert element:", await page.click("#behind", { timeout: 1000 }).then(() => "clicked").catch((e) => e.message.split("\n").find((l) => /inert|not visible|intercept|Timeout/i.test(l))?.trim().slice(0, 100) ?? "refused"));
  } finally {
    await browser.close();
  }
})().catch((err) => { console.error(err); process.exitCode = 1; });
