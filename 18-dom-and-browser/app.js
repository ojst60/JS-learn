"use strict";
// =====================================================================
// 18. DOM AND BROWSER — demo script (runs in the browser, loaded by index.html)
// Open index.html, or run `node 18-dom-and-browser/index.js` and open the URL.
// Section numbers match README.md.
// =====================================================================

// A small logger that writes both to the console and to the page.
const logEl = document.getElementById("log");
function log(...args) {
  console.log(...args);
  const line = document.createElement("div");
  line.textContent = args.map(a => (typeof a === "string" ? a : JSON.stringify(a))).join(" ");
  logEl.prepend(line);
}

// Because this script is loaded with `defer`, the DOM is complete here.
log("§1 script running; document.readyState =", document.readyState);   // "interactive"
document.addEventListener("DOMContentLoaded", () => log("§1 DOMContentLoaded fired"));
window.addEventListener("load", () => log("§1 load fired (all resources)"));
log("§1 globalThis === window:", globalThis === window);


// ---------------------------------------------------------------------
// §3 Selecting
// ---------------------------------------------------------------------
const title = document.getElementById("title");
const firstCard = document.querySelector(".card");
const cards = document.querySelectorAll(".card");          // static NodeList
const liveCards = document.getElementsByClassName("card"); // live HTMLCollection
log("§3 h1:", title.textContent, "| first card:", firstCard.dataset.name, "| cards:", cards.length);
log("§3 NodeList has forEach:", typeof cards.forEach, "| has map:", typeof cards.map);   // function undefined
log("§3 closest section:", firstCard.closest("section").id, "| matches .card:", firstCard.matches(".card"));
log("§3 missing element:", document.querySelector("#nope"));   // null


// ---------------------------------------------------------------------
// §4–5 Content, attributes, dataset, classes, styles
// ---------------------------------------------------------------------
const status = document.getElementById("status");
status.textContent = "Ready";                 // safe text
status.classList.add("ok");

const total = [...cards].reduce((sum, c) => sum + Number(c.dataset.price), 0);
document.getElementById("total").textContent = `$${total.toFixed(2)}`;
const priciest = [...cards].sort((a, b) => b.dataset.price - a.dataset.price)[0];
priciest.classList.add("selected");
priciest.dataset.selected = "true";
log("§5 priciest:", priciest.dataset.name, "| attribute written:", priciest.getAttribute("data-selected"));
log("§5 computed card display:", getComputedStyle(firstCard).display, "| inline style:", JSON.stringify(firstCard.style.display));
log("§5 live HTMLCollection length now:", liveCards.length, "(same, nothing added yet)");

// textContent vs innerHTML with untrusted input
const untrusted = '<img src=x onerror="alert(1)">';
const safeSpan = document.createElement("span");
safeSpan.textContent = untrusted;
log("§4 textContent keeps it as text:", safeSpan.innerHTML);   // &lt;img ... (escaped)

// Theme toggle: classes, not inline styles
const themeBtn = document.getElementById("theme-btn");
function applyTheme(dark) {
  document.body.classList.toggle("dark", dark);
  themeBtn.textContent = dark ? "Light" : "Dark";
}
themeBtn.addEventListener("click", () => {
  const dark = !document.body.classList.contains("dark");
  applyTheme(dark);
  storage.set("theme", dark ? "dark" : "light");
});


// ---------------------------------------------------------------------
// §6 Create, insert, remove (with <template> and DocumentFragment)
// ---------------------------------------------------------------------
const list = document.getElementById("list");
const tpl = document.getElementById("item-tpl");
let nextId = 1;

function makeItem(text) {
  const node = tpl.content.cloneNode(true);       // DocumentFragment with one <li>
  const li = node.querySelector("li");
  li.dataset.id = String(nextId++);
  li.querySelector(".text").textContent = text;   // safe
  return li;
}

const frag = document.createDocumentFragment();
for (const text of ["Learn the DOM", "Handle events", "Build a form"]) frag.append(makeItem(text));
list.append(frag);                                 // one insertion
log("§6 rendered", list.children.length, "items via fragment");

function addItem(text) {
  const clean = text.trim();
  if (!clean) return;
  list.append(makeItem(clean));
  list.dispatchEvent(new CustomEvent("item:added", { bubbles: true, detail: { text: clean } }));
}
const newItem = document.getElementById("new-item");
document.getElementById("add-btn").addEventListener("click", () => { addItem(newItem.value); newItem.value = ""; });
newItem.addEventListener("keydown", e => { if (e.key === "Enter") { addItem(newItem.value); newItem.value = ""; } });
document.addEventListener("item:added", e => log("§7.6 custom event item:added:", e.detail.text));


// ---------------------------------------------------------------------
// §7.4 Event delegation: ONE listener handles ✕ / ↑ / ↓ for all items, including future ones
// ---------------------------------------------------------------------
list.addEventListener("click", e => {
  const btn = e.target.closest("button");
  const li = e.target.closest("li");
  if (!btn || !li || !list.contains(li)) return;
  if (btn.classList.contains("del")) { li.remove(); log("§7.4 removed item", li.dataset.id); }
  if (btn.classList.contains("up") && li.previousElementSibling) li.previousElementSibling.before(li);
  if (btn.classList.contains("down") && li.nextElementSibling) li.nextElementSibling.after(li);
});


// ---------------------------------------------------------------------
// §7 Events: counter, once, bubbling/capturing, input vs change, keyboard
// ---------------------------------------------------------------------
let count = storage.get("count", 0);
const counterEl = document.getElementById("counter");
counterEl.textContent = count;
document.getElementById("counter-btn").addEventListener("click", e => {
  count++;
  counterEl.textContent = count;
  storage.set("count", count);
  log("§7 click: target =", e.target.tagName, "| currentTarget =", e.currentTarget.tagName);   // SPAN or BUTTON | BUTTON
});
document.getElementById("once-btn").addEventListener("click", () => log("§7 once: this handler ran (and is now removed)"), { once: true });

// Bubbling and capturing order
for (const id of ["outer", "middle", "inner"]) {
  const el = document.getElementById(id);
  el.addEventListener("click", e => log(`§7.3 CAPTURE ${e.currentTarget.id} (target ${e.target.id})`), { capture: true });
  el.addEventListener("click", e => {
    log(`§7.3 BUBBLE  ${e.currentTarget.id}`);
    if (id === "middle" && e.shiftKey) { e.stopPropagation(); log("§7.3 stopPropagation at middle (shift held)"); }
  });
}

// input (live) vs change (commit)
const nameInput = document.getElementById("name-input");
const greeting = document.getElementById("greeting");
nameInput.addEventListener("input", () => {
  greeting.textContent = `Hello, ${nameInput.value.trim() || "stranger"}!`;
});
nameInput.addEventListener("change", () => log("§7.5 change (committed):", nameInput.value));
nameInput.addEventListener("keydown", e => {
  if (e.key === "Enter") { addItem(nameInput.value); nameInput.value = ""; greeting.textContent = ""; }
  if (e.key === "Escape") { nameInput.value = ""; greeting.textContent = ""; }
});
document.addEventListener("keydown", e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); nameInput.focus(); log("§7.8 Ctrl/Cmd+K focused the input"); }
});

// Removing a listener needs the same reference; AbortController is the modern way
const ac = new AbortController();
window.addEventListener("resize", () => log("§7.1 resize", window.innerWidth), { signal: ac.signal });
setTimeout(() => { ac.abort(); log("§7.1 resize listener removed after 10s"); }, 10_000);


// ---------------------------------------------------------------------
// §8 Forms
// ---------------------------------------------------------------------
const form = document.getElementById("signup");
const formOut = document.getElementById("form-out");
form.addEventListener("submit", e => {
  e.preventDefault();                                       // no reload
  const { password, confirm } = form.elements;
  confirm.setCustomValidity(password.value === confirm.value ? "" : "Passwords must match");
  if (!form.checkValidity()) {                              // novalidate on the form → we trigger the UI
    form.reportValidity();
    log("§8 invalid:", [...form.elements].filter(el => el.name && !el.validity.valid).map(el => `${el.name}: ${el.validationMessage}`));
    return;
  }
  const data = Object.fromEntries(new FormData(form));      // strings; unchecked checkbox absent
  data.age = form.elements.age.valueAsNumber;
  data.terms = form.elements.terms.checked;
  delete data.password; delete data.confirm;
  formOut.textContent = JSON.stringify(data, null, 2);
  log("§8 submitted", data);
});


// ---------------------------------------------------------------------
// §9 requestAnimationFrame
// ---------------------------------------------------------------------
const box = document.getElementById("anim-box");
let running = true, rafId, start;
function step(ts) {
  start ??= ts;
  const t = (ts - start) / 1000;                            // seconds
  const x = (Math.sin(t * 2) + 1) / 2 * 300;                // 0..300px
  box.style.transform = `translateX(${x}px)`;               // composite-only property
  if (running) rafId = requestAnimationFrame(step);
}
rafId = requestAnimationFrame(step);
document.getElementById("anim-toggle").addEventListener("click", e => {
  running = !running;
  e.currentTarget.textContent = running ? "Pause" : "Resume";
  if (running) rafId = requestAnimationFrame(step); else cancelAnimationFrame(rafId);
});


// ---------------------------------------------------------------------
// §10 fetch, storage, URL, IntersectionObserver
// ---------------------------------------------------------------------
const fetchOut = document.getElementById("fetch-out");
async function loadUsers(url) {
  fetchOut.textContent = "Loading…";
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const users = await res.json();
    const table = document.createElement("table");
    const head = table.createTHead().insertRow();
    for (const h of ["id", "name", "role"]) { const th = document.createElement("th"); th.textContent = h; head.append(th); }
    const body = table.createTBody();
    for (const u of users) {
      const row = body.insertRow();
      for (const key of ["id", "name", "role"]) row.insertCell().textContent = u[key];   // safe
    }
    fetchOut.replaceChildren(table);
    log("§10 fetched", users.length, "users");
  } catch (err) {
    fetchOut.textContent = `Failed: ${err.message}`;
    log("§10 fetch failed:", err.message, "(file:// pages can't fetch; run index.js and use http://)");
  }
}
document.getElementById("fetch-btn").addEventListener("click", () => loadUsers("./data.json"));
document.getElementById("fetch-404-btn").addEventListener("click", () => loadUsers("./missing.json"));

// Storage helper: strings only, may throw, so wrap it
function storage() {}
storage.get = (key, fallback) => {
  try { const raw = localStorage.getItem(key); return raw === null ? fallback : JSON.parse(raw); }
  catch { return fallback; }
};
storage.set = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { log("storage failed:", err.name); } };
const visits = storage.get("visits", 0) + 1;
storage.set("visits", visits);
document.getElementById("visits").textContent = visits;
applyTheme(storage.get("theme", "light") === "dark");
document.getElementById("clear-storage").addEventListener("click", () => { localStorage.clear(); location.reload(); });
window.addEventListener("storage", e => log("§10 storage changed in another tab:", e.key, e.newValue));

// URL
const url = new URL(location.href);
document.getElementById("url-info").textContent = `${url.protocol}//${url.host}${url.pathname} ?q=${url.searchParams.get("q") ?? "(none)"}`;

// IntersectionObserver on a sentinel at the bottom of §10
new IntersectionObserver(entries => {
  for (const en of entries) if (en.isIntersecting) log("§10 sentinel visible (scrolled to bottom of §10)");
}).observe(document.getElementById("sentinel"));

// matchMedia
const mq = matchMedia("(prefers-color-scheme: dark)");
log("§10 OS prefers dark:", mq.matches);
mq.addEventListener("change", e => log("§10 OS color scheme changed, dark =", e.matches));

// visibility
document.addEventListener("visibilitychange", () => log("§10 visibility:", document.visibilityState));


// ---------------------------------------------------------------------
// §11 Layout thrashing demo (measured)
// ---------------------------------------------------------------------
(function layoutDemo() {
  const n = 200;
  const container = document.createElement("div");
  container.className = "hidden";
  document.body.append(container);
  const boxes = Array.from({ length: n }, () => { const d = document.createElement("div"); d.style.height = "1px"; container.append(d); return d; });
  container.classList.remove("hidden");

  let t = performance.now();
  for (const b of boxes) { b.style.width = `${b.offsetWidth + 1}px`; }           // read → write → read → write… forces layout each time
  const thrash = performance.now() - t;

  t = performance.now();
  const widths = boxes.map(b => b.offsetWidth);                                   // all reads
  boxes.forEach((b, i) => { b.style.width = `${widths[i] + 1}px`; });            // then all writes
  const batched = performance.now() - t;

  container.remove();
  log(`§11 layout thrash: ${thrash.toFixed(1)}ms vs read-then-write: ${batched.toFixed(1)}ms for ${n} boxes`);
})();

// ---------------------------------------------------------------------
// §10b Production patterns: crypto, performance, dataLayer, postMessage, sendBeacon
// ---------------------------------------------------------------------
(async function productionPatterns() {
  // Unique IDs and hashing
  log("§10b randomUUID:", crypto.randomUUID());
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  log("§10b random bytes:", [...bytes].join(","));
  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text.trim().toLowerCase());
    const digest = await crypto.subtle.digest("SHA-256", data);
    return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
  }
  try {
    log("§10b sha256('Ada@Example.com') =", (await sha256Hex(" Ada@Example.com ")).slice(0, 16) + "…");
  } catch (err) {
    log("§10b crypto.subtle needs a secure context (https or localhost):", err.name);
  }

  // Performance marks, measures, and observers
  performance.mark("demo-start");
  await new Promise(r => setTimeout(r, 15));
  performance.mark("demo-end");
  const measure = performance.measure("demo", "demo-start", "demo-end");
  log("§10b performance.measure demo:", measure.duration.toFixed(1), "ms");
  const nav = performance.getEntriesByType("navigation")[0];
  if (nav) log("§10b navigation: DOMContentLoaded at", Math.round(nav.domContentLoadedEventEnd), "ms, load at", Math.round(nav.loadEventEnd), "ms");
  try {
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) log(`§10b LCP candidate: ${Math.round(e.startTime)}ms (${e.element?.tagName ?? "?"})`);
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver(list => {
      const shift = list.getEntries().reduce((s, e) => s + (e.hadRecentInput ? 0 : e.value), 0);
      if (shift > 0) log("§10b layout shift (CLS contribution):", shift.toFixed(4));
    }).observe({ type: "layout-shift", buffered: true });
  } catch { log("§10b PerformanceObserver types not supported here"); }

  // GTM-style dataLayer: queue-then-replace
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: "pageView", page: location.pathname });   // queued before any SDK exists
  log("§10b dataLayer queued:", JSON.stringify(window.dataLayer));
  (function fakeSdkLoads() {
    const queue = window.dataLayer;
    const send = evt => log("§10b [sdk] sent:", JSON.stringify(evt));
    queue.forEach(send);                      // drain what was queued
    queue.push = evt => { send(evt); return Array.prototype.push.call(queue, evt); };   // future pushes send immediately
  })();
  window.dataLayer.push({ event: "click", id: "demo" });

  // postMessage to ourselves, with the origin check every receiver must have
  window.addEventListener("message", e => {
    if (e.origin !== location.origin) return;   // file:// pages have origin "null"; then this never matches, by design
    if (e.data?.type === "demo") log("§10b message received from same origin:", e.data.payload);
  });
  window.postMessage({ type: "demo", payload: "hello frame" }, location.origin === "null" ? "*" : location.origin);

  // sendBeacon / keepalive on hide (logged only; the URL is this server's 404)
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden") return;
    const payload = new Blob([JSON.stringify({ event: "pageHide", t: Date.now() })], { type: "application/json" });
    const queued = navigator.sendBeacon?.("./beacon", payload);
    console.log("§10b sendBeacon queued:", queued, "(check the Network tab; server replies 404, that's fine)");
  });
  log("§10b sendBeacon armed: switch tabs to trigger it; see the console");

  // Feature detection beats UA sniffing
  log("§10b supports IntersectionObserver:", "IntersectionObserver" in window, "| CSS :has():", CSS.supports("selector(:has(a))"));
  log("§10b userAgentData:", navigator.userAgentData ? JSON.stringify(navigator.userAgentData.brands?.map(b => b.brand)) : "(not available)");
})();

log("§12 try in the console: $0 (selected element), $('h1'), $$('.card'), console.dir($0)");
