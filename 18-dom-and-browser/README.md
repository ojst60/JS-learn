# 18. The DOM and the Browser

**What you will learn:** how a browser loads and runs JavaScript, what the DOM is, how to select, read, change, create, and remove elements, how events work (bubbling, delegation, the event object), forms and validation, timers and animation frames, the main browser APIs (`fetch`, storage, URL, observers), rendering performance, DevTools, and the security rules that keep user input from becoming an attack.

**Prerequisites:** topics 01–17. Everything until now ran in Node. This topic runs in a browser.

**Files in this folder:**

| File | Purpose |
|------|---------|
| `index.html` | The demo page. Open it in a browser. |
| `app.js` | The demo script loaded by `index.html`. Every section of these notes has a live example in it. |
| `index.js` | A tiny Node static server: `node 18-dom-and-browser/index.js` then open the printed URL. (Opening `index.html` directly from disk also works for most of the demo.) |
| `exercises.html` + `exercises.js` | Exercise page and script. |
| `deep/browser-lab.js` | The expert lab (§17–§25): runs every expert experiment in a real headless Chromium. It borrows Playwright from topic 25, so run `cd 25-e2e-playwright && npm install && npx playwright install chromium` once, then `node 18-dom-and-browser/deep/browser-lab.js`. |

**How this topic is organised:** §1–§16 are the foundations, with their own cheat sheet and exercises. §17–§26 are the expert layer: exact event dispatch (phases, propagation control, listener options, trusted events, shadow DOM retargeting), task/microtask/rendering order, layout thrashing and yielding measured, HTML parsing quirks, XSS sinks with the Sanitizer API and Trusted Types, attributes versus properties, custom element lifecycles, and `inert`. Every output quoted there was produced by `deep/browser-lab.js` in Chromium 158.

---

## 1. How the browser runs JavaScript

A web page is three languages: **HTML** (structure), **CSS** (presentation), **JavaScript** (behaviour). The browser:

1. Downloads the HTML and **parses** it top to bottom into a tree of objects: the **DOM** (Document Object Model).
2. When it meets a `<script>`, it (by default) **stops parsing**, downloads and runs the script, then continues.
3. Once parsing is done it fires `DOMContentLoaded`. When images, styles, and other resources have also loaded, it fires `load`.
4. It renders the page and then sits in an event loop (topic 13), running your handlers in response to clicks, keys, timers, and network responses.

### Including scripts

```html
<script src="app.js"></script>                 <!-- classic: blocks parsing; put at the END of <body> -->
<script defer src="app.js"></script>           <!-- downloads in parallel, runs after parsing, in order. Best default. -->
<script async src="analytics.js"></script>     <!-- downloads in parallel, runs ASAP (order not guaranteed). For independent scripts. -->
<script type="module" src="app.js"></script>   <!-- ES module: deferred automatically, strict mode, own scope, can import -->
<script>console.log("inline");</script>        <!-- inline code -->
```

Use `defer` (or `type="module"`) in `<head>`. Then the DOM is fully built when your script runs, and you don't need to wait for `DOMContentLoaded`.

Inline event attributes (`<button onclick="doThing()">`) work but mix behaviour into markup and need globals. Use `addEventListener` from your script instead.

### Globals

In the browser, `window` is the global object (`globalThis === window`). `document` is the page. Top-level `var` and function declarations in classic scripts become properties of `window`; `let`/`const` don't. Module scripts have their own scope and nothing leaks.

---

## 2. The DOM tree

The DOM is a tree of **nodes**. The important types:

- **Document**: the root (`document`).
- **Element**: a tag (`<div>`, `<p>`). Has attributes, children, styles. The type you work with most.
- **Text**: the text inside elements. Whitespace between tags is also text nodes.
- **Comment**: `<!-- -->`.

```html
<body>
  <h1 id="title">Hello</h1>
  <ul class="list">
    <li>One</li>
    <li>Two</li>
  </ul>
</body>
```

```
body
├── (text: whitespace)
├── h1#title
│   └── (text: "Hello")
├── (text)
└── ul.list
    ├── li → (text: "One")
    └── li → (text: "Two")
```

Every element knows its `parentElement`, `children` (elements only), `childNodes` (all nodes including text), `firstElementChild`, `lastElementChild`, `nextElementSibling`, `previousElementSibling`. Use the `...Element...` versions to skip whitespace text nodes.

In DevTools, the **Elements** panel shows this tree live. Right-click any part of a page → Inspect.

---

## 3. Selecting elements

```js
document.getElementById("title");                 // one element by id, or null. Fastest.
document.querySelector("h1");                     // FIRST element matching a CSS selector, or null
document.querySelector(".list li:last-child");    // any CSS selector works
document.querySelectorAll("li");                  // ALL matches as a static NodeList (empty if none)
element.querySelector(".child");                  // search within an element

document.getElementsByClassName("list");          // live HTMLCollection (older)
document.getElementsByTagName("li");              // live HTMLCollection (older)

element.closest(".card");                         // nearest ancestor (or self) matching the selector
element.matches(".active");                       // does this element match the selector?
element.contains(other);                          // is `other` inside this element?
```

**`querySelector`/`querySelectorAll` are the ones to use.** They take any CSS selector you know.

### NodeList vs HTMLCollection vs Array

- `querySelectorAll` returns a **static NodeList**: a snapshot. Has `forEach`, `length`, index access, and is iterable (`for...of`, spread), but no `map`/`filter`.
- `getElementsBy*` return a **live HTMLCollection**: it updates as the DOM changes. Can bite you when you remove elements while looping.
- Convert either to an array for full array methods: `[...nodeList]` or `Array.from(nodeList)`.

```js
[...document.querySelectorAll("li")].map(li => li.textContent);
```

### Null checks

`querySelector` returns `null` when nothing matches, and `null.textContent` throws. If an element might be missing, check: `const el = document.querySelector("#x"); if (el) { ... }` or use `el?.textContent`.

---

## 4. Reading and changing content

```js
el.textContent;              // all text inside, including hidden; no HTML parsing. SAFE for untrusted strings.
el.textContent = "New text"; // replaces everything inside with a text node
el.innerText;                // "rendered" text (respects CSS visibility, triggers layout). Slower. Rarely needed.
el.innerHTML;                // the HTML markup inside as a string
el.innerHTML = "<b>bold</b>";// parses and replaces. DANGEROUS with untrusted input (§13).
el.outerHTML;                // the element itself plus contents
input.value;                 // current value of an input/textarea/select (a property, not the attribute)
```

**Rule:** to insert text that came from a user, an API, or a URL, use `textContent`. Use `innerHTML` only with markup you wrote yourself.

```js
// WRONG: if name is "<img src=x onerror=alert(1)>", that runs
el.innerHTML = `Hello ${name}`;
// RIGHT
el.textContent = `Hello ${name}`;
// RIGHT if you need markup: build it
const strong = document.createElement("strong");
strong.textContent = name;
el.append("Hello ", strong);
```

`insertAdjacentHTML(position, html)` inserts markup at `"beforebegin" | "afterbegin" | "beforeend" | "afterend"` without re-parsing existing children. Same security caveat as `innerHTML`.

---

## 5. Attributes, properties, classes, styles

### Attributes vs properties

HTML attributes are what's written in the markup. DOM properties are the live JS values. For most things they mirror each other (`id`, `href`, `src`), but some differ:

```js
input.getAttribute("value");   // the INITIAL value written in HTML
input.value;                   // the CURRENT value (what the user typed)
checkbox.checked;              // boolean (property); the attribute is just presence
a.getAttribute("href");        // "/page" as written
a.href;                        // "https://site.com/page" resolved
```

```js
el.getAttribute("data-id");
el.setAttribute("aria-label", "Close");
el.removeAttribute("disabled");
el.hasAttribute("hidden");
el.toggleAttribute("disabled", shouldDisable);
el.attributes;                  // all of them
```

Use properties when they exist (`el.id`, `el.hidden`, `input.disabled`); use `get/setAttribute` for custom or `aria-*` attributes.

### `data-*` attributes and `dataset`

```html
<div id="card" data-user-id="42" data-role="admin"></div>
```

```js
card.dataset.userId;        // "42"   (data-user-id → userId, camelCased; always a string)
card.dataset.role = "guest";// writes data-role="guest"
delete card.dataset.role;
```

The standard way to attach small bits of data to elements.

### Classes

```js
el.className;                     // "a b c" as a string (overwriting it is clumsy)
el.classList.add("active", "big");
el.classList.remove("active");
el.classList.toggle("open");      // add if missing, remove if present; returns the new state
el.classList.toggle("open", force);   // force true/false
el.classList.contains("active");
el.classList.replace("old", "new");
```

**Prefer toggling classes over setting styles directly.** Keep appearance in CSS; let JS switch classes.

### Styles

```js
el.style.backgroundColor = "red";     // inline style; CSS property names camelCased
el.style.setProperty("--accent", "#0af");   // CSS custom property
el.style.fontSize = "";               // remove an inline style
el.style.cssText = "color: red; margin: 0";
getComputedStyle(el).width;           // the final computed value as a string ("120px"), read-only
el.hidden = true;                     // like display: none (the `hidden` attribute)
```

`el.style` only reflects **inline** styles. To know what the element actually looks like, use `getComputedStyle`.

### Geometry

```js
el.getBoundingClientRect();   // { x, y, width, height, top, right, bottom, left } relative to viewport
el.offsetWidth / offsetHeight;   // layout size including borders
el.clientWidth / clientHeight;   // inner size excluding borders/scrollbars
el.scrollTop / scrollHeight;     // scroll position / total scrollable height
window.innerWidth / innerHeight; // viewport size
window.scrollY;                  // page scroll
el.scrollIntoView({ behavior: "smooth" });
```

Reading these forces the browser to compute layout (§11).

---

## 6. Creating, inserting, removing

```js
const li = document.createElement("li");
li.textContent = "Three";
li.className = "item";
li.dataset.id = "3";

list.append(li);               // add at end (accepts multiple nodes and strings)
list.prepend(li);              // add at start
other.before(li);              // insert as previous sibling of `other`
other.after(li);               // next sibling
other.replaceWith(li);
li.remove();                   // remove from DOM

// Older equivalents you'll still see
list.appendChild(li);
list.insertBefore(li, list.firstChild);
list.removeChild(li);
list.replaceChild(newNode, oldNode);

const copy = li.cloneNode(true);   // deep clone (true) or shallow (false). Event listeners are NOT cloned.
document.createTextNode("text");
```

### Batch inserts with DocumentFragment

Each insertion into the live DOM can trigger layout. Build in a fragment, insert once.

```js
const frag = document.createDocumentFragment();
for (const item of items) {
  const li = document.createElement("li");
  li.textContent = item;
  frag.append(li);
}
list.append(frag);     // one insertion; the fragment itself disappears, only its children are added
```

### `<template>`

Inert markup in HTML you can clone:

```html
<template id="card-tpl">
  <div class="card"><h3></h3><p></p></div>
</template>
```

```js
const tpl = document.getElementById("card-tpl");
const card = tpl.content.cloneNode(true);
card.querySelector("h3").textContent = title;
container.append(card);
```

### Rendering a list from data: two approaches

```js
// A. innerHTML (fast, concise; ONLY with escaped/trusted text)
list.innerHTML = items.map(i => `<li>${escapeHtml(i)}</li>`).join("");

// B. createElement (safe by construction, more code)
list.replaceChildren(...items.map(i => {
  const li = document.createElement("li");
  li.textContent = i;
  return li;
}));
```

`replaceChildren(...nodes)` clears and sets children in one call.

---

## 7. Events

An **event** is something that happened: a click, a key press, a form submission, a resource loading. You **listen** for events on elements and run a **handler**.

### 7.1 `addEventListener`

```js
button.addEventListener("click", (event) => {
  console.log("clicked", event.target);
});

button.addEventListener("click", handler, {
  once: true,       // remove after first call
  passive: true,    // promise not to call preventDefault (lets the browser scroll immediately; use for scroll/touch)
  capture: true,    // run during the capture phase (§7.3)
  signal: abortController.signal,   // remove when aborted
});

button.removeEventListener("click", handler);   // must be the SAME function reference
```

Multiple listeners can be attached to the same event; they run in registration order. Anonymous functions can't be removed (no reference); name them, or use `once`/`signal`.

`element.onclick = fn` is the older single-handler property. It works but only holds one handler. Prefer `addEventListener`.

### 7.2 The event object

Every handler receives an `Event` (or subclass: `MouseEvent`, `KeyboardEvent`, `InputEvent`, `SubmitEvent`…).

| Property / method | Meaning |
|-------------------|---------|
| `type` | `"click"`, `"keydown"`, … |
| `target` | the element where the event **originated** (e.g. the `<span>` inside the button you clicked) |
| `currentTarget` | the element the listener is **attached to** (same as `this` in a non-arrow handler) |
| `preventDefault()` | cancel the browser's default action (following a link, submitting a form, typing a character) |
| `stopPropagation()` | stop the event from bubbling further |
| `stopImmediatePropagation()` | also stop other listeners on the same element |
| `defaultPrevented` | whether `preventDefault` was called |
| `timeStamp` | when it happened |
| Mouse: `clientX/Y`, `pageX/Y`, `button`, `ctrlKey/shiftKey/altKey/metaKey` | |
| Keyboard: `key` (`"a"`, `"Enter"`, `"ArrowUp"`), `code` (physical key: `"KeyA"`), `repeat` | |
| Input: `data`, `inputType` | |

### 7.3 Bubbling and capturing

When you click a `<span>` inside a `<button>` inside a `<div>`, the event travels:

1. **Capture phase**: `window → document → html → body → div → button` (top-down). Listeners with `capture: true` run here.
2. **Target phase**: `span`.
3. **Bubble phase**: `span → button → div → body → html → document → window` (bottom-up). Normal listeners run here.

Almost all events bubble (`focus`, `blur`, `mouseenter`, `mouseleave`, `load`, `scroll` on elements don't). `event.target` stays the `span` throughout; `currentTarget` changes at each step.

### 7.4 Event delegation

Instead of attaching a listener to every item in a list (expensive, and new items wouldn't have one), attach **one** listener to the parent and check `event.target`.

```js
list.addEventListener("click", (e) => {
  const li = e.target.closest("li");        // the clicked li (or null if the click was between items)
  if (!li || !list.contains(li)) return;
  console.log("clicked item", li.dataset.id);
});
```

Works for items added later. Essential for dynamic lists, tables, and any large number of similar elements. Use `closest` because the actual `target` might be a child element inside the `li`.

### 7.5 Common events

| Category | Events |
|----------|--------|
| Mouse | `click`, `dblclick`, `mousedown`, `mouseup`, `mousemove`, `mouseenter`/`mouseleave` (no bubble), `mouseover`/`mouseout` (bubble), `contextmenu`, `wheel` |
| Pointer (mouse + touch + pen unified) | `pointerdown`, `pointerup`, `pointermove`, `pointerenter`, `pointerleave` |
| Keyboard | `keydown` (repeats while held), `keyup`, (`keypress` is deprecated) |
| Form | `input` (every change), `change` (on commit: blur for text, immediately for checkbox/select), `submit`, `reset`, `focus`/`blur` (no bubble), `focusin`/`focusout` (bubble), `invalid` |
| Document/window | `DOMContentLoaded`, `load`, `beforeunload`, `resize`, `scroll`, `visibilitychange`, `hashchange`, `popstate` |
| Clipboard / drag | `copy`, `paste`, `dragstart`, `dragover`, `drop` |
| Media | `play`, `pause`, `ended`, `timeupdate` |
| Animation | `animationend`, `transitionend` |

`input` vs `change`: use `input` for live reaction (search-as-you-type), `change` for "the user finished editing."

### 7.6 Custom events

```js
const evt = new CustomEvent("item:added", { detail: { id: 3 }, bubbles: true });
list.dispatchEvent(evt);

document.addEventListener("item:added", e => console.log(e.detail.id));
```

Lets components talk without direct references.

### 7.7 `this` and arrows in handlers

In a `function` handler, `this === event.currentTarget`. In an arrow, `this` is the enclosing scope. Use `event.currentTarget` explicitly and you never have to think about it.

### 7.8 Keyboard handling

```js
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
  if (e.key === "Escape") close();
  if ((e.ctrlKey || e.metaKey) && e.key === "k") { e.preventDefault(); openSearch(); }
});
```

Use `key` for what the key means, `code` for where it is on the keyboard (games).

---

## 8. Forms

```html
<form id="signup">
  <input name="email" type="email" required>
  <input name="age" type="number" min="18" max="120">
  <select name="plan"><option value="free">Free</option><option value="pro">Pro</option></select>
  <input name="terms" type="checkbox" required>
  <button type="submit">Sign up</button>
</form>
```

```js
const form = document.getElementById("signup");

form.addEventListener("submit", (e) => {
  e.preventDefault();                       // stop the page reload / navigation
  const data = new FormData(form);          // name → value pairs
  const values = Object.fromEntries(data);  // { email: "...", age: "...", plan: "pro", terms: "on" }
  // or individually:
  form.elements.email.value;                // by name
  form.elements.terms.checked;              // boolean
  form.elements.plan.value;                 // selected option's value
});
```

- Inputs give **strings**. Convert numbers with `Number(...)` or use `input.valueAsNumber` / `valueAsDate`.
- Unchecked checkboxes are **absent** from `FormData`.
- Radio groups: `form.elements.size.value` gives the checked one's value.
- `form.reset()` clears; `form.requestSubmit()` submits with validation (unlike `form.submit()`).

### Validation

HTML attributes (`required`, `min`, `max`, `minlength`, `maxlength`, `pattern`, `type=email`) give **built-in validation**. The browser blocks submit and shows a message.

```js
input.checkValidity();            // boolean
input.validity;                   // { valueMissing, typeMismatch, patternMismatch, tooShort, rangeUnderflow, ... }
input.validationMessage;          // the browser's message
input.setCustomValidity("Passwords must match");   // make it invalid with your message
input.setCustomValidity("");      // clear
form.reportValidity();            // show messages now
form.noValidate = true;           // disable built-in UI, do it yourself
```

CSS pseudo-classes `:valid`, `:invalid`, `:user-invalid` style the state.

Always validate on the server too. Client-side validation is for user experience, not security.

---

## 9. Timers and animation

`setTimeout`/`setInterval` work as in Node (topic 13). Background tabs throttle them to ≥1s.

For anything visual, use **`requestAnimationFrame`**: the browser calls your function right before the next repaint (~60 times/second, synced to the display).

```js
function step(timestamp) {         // timestamp in ms, like performance.now()
  box.style.transform = `translateX(${(timestamp / 10) % 300}px)`;
  if (running) requestAnimationFrame(step);
}
requestAnimationFrame(step);
cancelAnimationFrame(id);
```

Prefer CSS transitions/animations for simple effects; use rAF for computed, continuous, or physics-based motion. Never animate with `setInterval(…, 16)`.

`requestIdleCallback(fn)` runs low-priority work when the browser is idle.

---

## 10. Browser APIs

### `fetch` (browser side)

Same as topic 13, plus:

- **CORS**: the browser blocks reading responses from other origins unless the server sends `Access-Control-Allow-Origin`. The error is a `TypeError: Failed to fetch` and the details show only in the console. You can't bypass it from the client; the server must allow it.
- `credentials: "include"` to send cookies cross-origin.
- `response.body` is a `ReadableStream` for progressive reads.

### Web Storage

```js
localStorage.setItem("theme", "dark");      // persists across sessions, per origin, ~5 MB
localStorage.getItem("theme");              // "dark" or null
localStorage.removeItem("theme");
localStorage.clear();
localStorage.length; localStorage.key(0);

sessionStorage.setItem(...);                // same API, cleared when the tab closes
```

- **Strings only.** Store objects as JSON: `setItem("user", JSON.stringify(user))`, `JSON.parse(getItem("user") ?? "null")`.
- **Synchronous**: big reads/writes block the page.
- Never store secrets (any script on the page can read it).
- Can throw (quota exceeded, private mode, disabled). Wrap in `try`/`catch`.
- The `storage` event fires in **other** tabs when a value changes.

For large or structured data, use **IndexedDB** (async, transactional; the `idb` library makes it bearable).

### Cookies

`document.cookie = "name=value; path=/; max-age=3600; SameSite=Lax; Secure"`. Reading gives one `"a=1; b=2"` string to parse. Sent to the server with every request. `HttpOnly` cookies (set by the server) can't be read by JS, which is the point: session tokens belong there.

### URL and navigation

```js
location.href;                    // full URL; assigning navigates
location.pathname; location.search; location.hash; location.origin;
location.reload(); location.assign(url); location.replace(url);

const url = new URL(location.href);
url.searchParams.get("q");
url.searchParams.set("page", "2");
history.pushState({ page: 2 }, "", url);     // change URL without reload (SPAs); listen to "popstate" for back/forward
history.replaceState(...); history.back();
```

### Observers

```js
// Run when an element enters/leaves the viewport (lazy loading, infinite scroll, analytics)
const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) load(e.target);
}, { rootMargin: "200px" });
io.observe(img);

// Run when the DOM changes (watch for added nodes)
new MutationObserver(records => ...).observe(container, { childList: true, subtree: true });

// Run when an element's size changes
new ResizeObserver(entries => ...).observe(el);
```

### Other useful ones

- `navigator.clipboard.writeText(text)` / `readText()` (needs user gesture / permission).
- `matchMedia("(prefers-color-scheme: dark)").matches` and its `change` event.
- `navigator.onLine`, `online`/`offline` events.
- `document.visibilityState`, `visibilitychange`.
- `window.open`, `alert`/`confirm`/`prompt` (blocking, ugly; avoid in real apps).
- `Notification`, `geolocation`, `Web Workers`, `WebSocket`, `Canvas`, `Web Audio`, `Service Workers`: each a topic of its own.

### Patterns from production front-ends

These show up constantly in real e-commerce and analytics code . Each has a live example in `app.js` §10b.

**Sending data on page exit: `sendBeacon` and `keepalive`.** A normal `fetch` started during `unload` is cancelled when the page closes. `navigator.sendBeacon(url, data)` queues a small POST that the browser guarantees to attempt even after the page is gone. It returns `true`/`false` (queued or not), accepts a string, `Blob`, `FormData`, or `URLSearchParams`, and cannot set custom headers (use a `Blob` with `type: "application/json"`). `fetch(url, { method: "POST", body, keepalive: true })` is the modern equivalent that allows headers. Fire these from `visibilitychange` (when `document.visibilityState === "hidden"`), not `unload`, which mobile browsers often skip.

**Cross-frame messaging: `postMessage`.** Pages and iframes from different origins cannot touch each other's DOM, but they can send messages.

```js
// Sender (parent page → iframe, or iframe → parent via window.parent)
iframe.contentWindow.postMessage({ type: "resize", height: 400 }, "https://trusted.example.com");  // NEVER "*" with sensitive data

// Receiver
window.addEventListener("message", (event) => {
  if (event.origin !== "https://trusted.example.com") return;   // ALWAYS check origin first
  if (event.data?.type === "resize") iframe.style.height = `${event.data.height}px`;
  event.source.postMessage({ ok: true }, event.origin);           // reply to whoever sent it
});
```

Data is copied with the structured clone algorithm (same as `structuredClone`). `MessageChannel` gives a private two-way pipe. Sandboxed script containers (sandboxed iframes that host third-party scripts) are built on this.

**Cookies in depth.** `document.cookie` is a deceptive API: reading gives one `"a=1; b=2"` string, writing sets one cookie at a time.

```js
document.cookie = "theme=dark; Max-Age=31536000; Path=/; SameSite=Lax; Secure";
const read = name => document.cookie.split("; ").find(c => c.startsWith(name + "="))?.split("=")[1];
document.cookie = "theme=; Max-Age=0; Path=/";   // delete: same name/path, expire it
```

Attributes: `Max-Age` (seconds) or `Expires`; `Path`; `Domain` (`.example.com` shares across subdomains); `Secure` (HTTPS only); `SameSite=Lax|Strict|None` (None requires Secure; controls cross-site sending, the CSRF defence); `HttpOnly` can only be set by the server and makes the cookie **invisible to JavaScript**, which is where session tokens belong. Values must be URL-encoded (`encodeURIComponent`). Size limit about 4 KB each. Libraries like `js-cookie` wrap this. Consent-managed sites gate analytics cookies behind a consent state and must honour it before any tracking script runs.

**Unique IDs and hashing: `crypto`.** `crypto.randomUUID()` gives a v4 UUID. `crypto.getRandomValues(new Uint8Array(16))` gives secure random bytes (never `Math.random` for tokens). `crypto.subtle` does real cryptography asynchronously; hashing a normalized email for analytics matching is a common case:

```js
async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text.trim().toLowerCase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}
```

`crypto.subtle` is only available in secure contexts (HTTPS or localhost).

**Measuring performance: `performance` and web vitals.** `performance.mark("x")` and `performance.measure("name", "start", "end")` record custom timings visible in DevTools Performance. `PerformanceObserver` reports browser metrics as they happen: `largest-contentful-paint`, `layout-shift`, `event` (for INP), `navigation`, `resource`, `longtask`. The `web-vitals` library packages the Core Web Vitals (LCP, CLS, INP) with correct attribution. Send them with `sendBeacon`.

**Loading third-party scripts and the GTM `dataLayer`.** Tag managers and analytics SDKs are loaded by injecting a `<script>`:

```js
window.dataLayer = window.dataLayer || [];          // a plain array the tag manager watches
window.dataLayer.push({ event: "pageView", page: location.pathname });   // works before AND after GTM loads
const s = document.createElement("script");
s.src = "https://www.googletagmanager.com/gtm.js?id=GTM-XXXX";
s.async = true;
s.onload = () => console.log("loaded"); s.onerror = () => console.warn("blocked");
document.head.append(s);
```

The queue-then-replace pattern (push into an array; when the SDK loads it swaps `push` for a real sender and drains the queue) is how every analytics library avoids losing events. Topic 28 builds a full validated data layer.

**Legacy `XMLHttpRequest`.** You will still read it: `const xhr = new XMLHttpRequest(); xhr.open("GET", url); xhr.onload = () => JSON.parse(xhr.responseText); xhr.onerror = ...; xhr.send();`. Event-based, no promises, supports upload progress events, which `fetch` lacks. Wrap it in a promise if you must use it.

**`navigator.userAgent` and feature detection.** The UA string is unreliable (frozen in Chromium, spoofed by browsers for compatibility). Prefer detecting the feature you need (`"IntersectionObserver" in window`, `CSS.supports(...)`, `matchMedia`). `navigator.userAgentData` (Chromium) gives structured hints. Use UA parsing only for analytics breakdowns, never for behaviour.

---

## 11. Rendering performance

The browser renders in stages: **style** (compute CSS) → **layout** (positions/sizes, also called reflow) → **paint** → **composite**. DOM changes invalidate some or all of these.

Rules:

1. **Batch DOM writes.** Build with fragments/strings, insert once.
2. **Don't interleave reads and writes.** Reading `offsetHeight` after a write forces an immediate layout ("layout thrashing"). Read everything first, then write.
3. **Change classes, not many inline styles.**
4. **Animate `transform` and `opacity`** (composite-only), not `top`/`left`/`width` (layout).
5. **Debounce/throttle** `scroll`, `resize`, `mousemove`, `input` handlers (topic 08).
6. **Use `passive: true`** on scroll/touch listeners.
7. For big lists, **render only what's visible** (virtualization).

Frameworks (React, Vue, Svelte) exist largely to manage DOM updates efficiently and declaratively. Understanding the raw DOM makes you much better with them.

---

## 12. DevTools

Open with F12 / Cmd+Option+I / right-click → Inspect.

- **Elements**: live DOM tree; edit HTML/CSS in place; `$0` in the console is the selected element.
- **Console**: REPL in page context; `$("sel")` = `querySelector`, `$$("sel")` = `querySelectorAll`; `console.dir(el)` shows the object, `console.log(el)` shows the markup; `monitorEvents(el)` (Chrome) logs all events.
- **Sources**: set breakpoints, step through, watch variables, "Pause on exceptions". The `debugger;` statement pauses when DevTools is open.
- **Network**: every request, timing, headers, response; throttle to simulate slow connections; "Disable cache".
- **Application**: localStorage, sessionStorage, cookies, IndexedDB, service workers.
- **Performance / Lighthouse**: profiling and audits.

---

## 13. Security essentials

- **XSS (cross-site scripting)**: inserting untrusted text with `innerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, `setTimeout("string")`, or `javascript:` URLs lets an attacker run code in your users' browsers. **Use `textContent`**, build nodes, or sanitize with a library (DOMPurify).
- Escape when you must build HTML strings: `&` `<` `>` `"` `'` → entities.
- **Never trust `location`, `document.referrer`, form fields, or API responses** as safe HTML.
- Set a **Content Security Policy** header on the server to block inline scripts and unexpected origins.
- Don't put secrets in client-side code or storage. Everything in the browser is visible to the user.
- Validate on the server. The client is a suggestion.

---

## 14. Common mistakes

- Script runs before the DOM exists (no `defer`, script in `<head>`): `querySelector` returns `null`.
- Forgetting `e.preventDefault()` in a `submit` handler, so the page reloads.
- `innerHTML` with user data.
- Attaching listeners in a loop to many elements instead of delegating.
- Trying to `removeEventListener` with a different function reference (anonymous arrow).
- Reading `input.getAttribute("value")` instead of `input.value`.
- Treating `NodeList` like an array (`.map` doesn't exist).
- Looping over a live `HTMLCollection` while removing elements (indices shift).
- Storing objects in `localStorage` without `JSON.stringify` (`"[object Object]"`).
- Expecting `localStorage` to work in all contexts without `try`/`catch`.
- `mouseover` when `mouseenter` was meant (fires on every child).
- `change` when `input` was meant (or vice versa).
- Animating with `setInterval`.
- Layout thrashing in loops.
- CORS confusion: trying to "fix" it in client code.
- Forgetting that `this` in an arrow handler isn't the element.

---

## 15. Cheat sheet

```
Load:     <script defer src>  or  type="module";   DOMContentLoaded / load
Select:   getElementById  querySelector  querySelectorAll (static NodeList)  closest  matches
Content:  textContent (safe)  innerHTML (trusted only)  value
Attrs:    getAttribute/setAttribute/removeAttribute  dataset.fooBar  (data-foo-bar)
Classes:  classList.add/remove/toggle/contains/replace
Style:    el.style.prop  setProperty("--x")  getComputedStyle(el)  hidden
Create:   createElement  append/prepend/before/after/replaceWith/remove  cloneNode(true)
          DocumentFragment  <template>.content.cloneNode(true)  replaceChildren(...)
Events:   el.addEventListener(type, fn, { once, passive, capture, signal })  removeEventListener(type, sameFn)
          e.target (origin)  e.currentTarget (listener owner)  e.preventDefault()  e.stopPropagation()
          bubbling: target → ancestors;  delegation: parent listener + e.target.closest(sel)
          input (live) vs change (commit);  keydown e.key;  submit + preventDefault
          new CustomEvent(name, { detail, bubbles })  el.dispatchEvent(ev)
Forms:    new FormData(form)  Object.fromEntries(fd)  form.elements.name.value  checkValidity  setCustomValidity
Timing:   requestAnimationFrame(fn)  cancelAnimationFrame  setTimeout  performance.now()
Storage:  localStorage.setItem/getItem/removeItem (strings → JSON)  sessionStorage  try/catch
URL:      location.*  new URL(href).searchParams  history.pushState  popstate
Observe:  IntersectionObserver  MutationObserver  ResizeObserver
Perf:     batch writes;  read then write;  classes over styles;  transform/opacity;  debounce scroll/input
Security: never innerHTML untrusted text;  escape;  CSP;  no secrets client-side
```

---

## 16. Exercises

Open `exercises.html` in a browser (or run `node 18-dom-and-browser/index.js` and open the URL), and write your code in `exercises.js`. Check results in the page and in the DevTools console.

### Beginner

1. **Select and read.** Select the `<h1>`, the first `.card`, all `.card`s, and the element with `id="status"`. Log their `textContent`, the number of cards, and the `tagName` of the status element.
2. **Change content.** Change the `<h1>` text to include your name (safely). Set the status element's text to `"Ready"` and add the class `ok`.
3. **Attributes and data.** Read every card's `data-price`, compute the total, and write it into `#total`. Set `data-selected="true"` on the most expensive card and give it the class `selected`.
4. **Create elements.** From the `items` array in the script, build an `<li>` for each inside `#list`, using `createElement` and a `DocumentFragment`. Each `<li>` gets `data-id` and the item's text.
5. **Click handler.** Make `#counter-btn` increment a number displayed in `#counter` on each click. Use `once: true` on a second button `#once-btn` to prove it fires only once.
6. **Toggle.** Make `#theme-btn` toggle the class `dark` on `<body>` and change its own label between "Dark" and "Light".
7. **Input live.** As the user types in `#name-input`, show `"Hello, <name>!"` in `#greeting` (use `textContent`). Show `"Hello, stranger!"` when empty.

### Intermediate

8. **Delegation.** Add one `click` listener to `#list` that logs the `data-id` of whichever `<li>` was clicked, even for items added later. Add a button that appends a new item; verify clicking it works without adding a new listener.
9. **Remove and reorder.** Give each `<li>` a ✕ button (built with `createElement`) that removes its item. Add "move up"/"move down" buttons that reorder using `before`/`after`.
10. **Form.** Handle the `#signup` form's `submit`: prevent the reload, collect values with `FormData`, validate that `password` and `confirm` match using `setCustomValidity`, and render the result as a `<pre>` of JSON. Show the browser's built-in validation for the email field.
11. **Keyboard.** In `#name-input`, pressing Enter adds the name to `#list`; Escape clears the input; Ctrl/Cmd+K focuses the input from anywhere on the page.
12. **Bubbling demo.** Nest three boxes (`#outer`, `#middle`, `#inner`). Attach `click` listeners to each (bubble) and to each with `capture: true`. Log the order with `currentTarget.id` and the phase. Then call `stopPropagation` in `#middle` and observe.
13. **localStorage.** Persist the counter value and the theme choice across reloads. Wrap storage access in a helper with `try`/`catch`. Listen for the `storage` event and sync when another tab changes the value (open the page twice).
14. **Debounced search.** Filter the `#list` items as the user types in `#search`, with a 200ms debounce. Highlight the matching substring using `createElement("mark")` (not `innerHTML`).
15. **Fetch and render.** Fetch `./data.json` (served by `index.js`) and render the users into a table with `createElement`. Show a loading state, handle a 404 (change the URL to break it), and handle network failure (stop the server).

### Advanced

16. **Tabs component.** Write `createTabs(container)` that turns a `.tabs` element (buttons with `data-tab` + panels with `data-panel`) into working tabs: click to switch, arrow keys to move between tabs, `aria-selected` and `hidden` updated correctly, one delegated listener.
17. **Modal with focus trap.** Open a modal on button click, close on Escape / overlay click / close button, return focus to the opener, and trap Tab within the modal while open. Use `inert` on the background if available.
18. **Infinite scroll.** Use `IntersectionObserver` on a sentinel element at the end of `#list` to append 20 more items each time it comes into view, up to 200, then show "No more items".
19. **Sortable table.** Render the fetched users into a table whose headers sort by that column (click to toggle asc/desc), with `aria-sort`, stable sorting, and locale-aware string comparison.
20. **rAF animation.** Animate `#box` from left to right and back continuously with `requestAnimationFrame`, using `transform`, with pause/resume buttons and a speed slider. Confirm in DevTools Performance that no layout occurs per frame.
21. **Undo/redo.** Implement a tiny text editor on a `<textarea>` with undo/redo buttons and Ctrl+Z / Ctrl+Shift+Z, using two stacks and the `input` event, batching keystrokes within 500ms into one undo step.
22. **Mini reactive render.** Write `render(state)` that rebuilds `#app` from a state object, and a `setState(patch)` that updates state and re-renders. Then optimize: only touch DOM nodes whose data changed (diff by `data-id`). Measure with `performance.now()` for 1,000 items.
23. **XSS lab.** Create an input whose value is rendered three ways: `textContent`, `innerHTML`, and `innerHTML` after your own `escapeHtml`. Enter `<img src=x onerror="document.body.style.background='red'">` and observe which ones execute. Write the escaping function and explain each character it escapes.

---

# Expert layer

Run `node 18-dom-and-browser/deep/browser-lab.js` (setup in the files table above). Every output below comes from it, in headless Chromium 158.

## 17. Event dispatch, exactly

### 17.1 Phases

With capture and bubble listeners on `window`, `document`, a parent and the target, one click produced:

```
window capture (phase 1)      ← CAPTURING_PHASE, from the top down
document capture (phase 1)
parent capture (phase 1)
target capture (phase 2)      ← AT_TARGET: capture listeners first...
target bubble (phase 2)       ← ...then bubble listeners, even though the bubble listener was registered FIRST
parent bubble (phase 3)       ← BUBBLING_PHASE, from the bottom up
document bubble (phase 3)
window bubble (phase 3)
```

The at-target ordering is a 2021 change to the DOM standard (Chromium 89): before it, listeners on the target itself fired in registration order regardless of `capture`. Code that relied on the old order is rare but real. Events that do not bubble (`focus`, `blur`, `mouseenter`, `load` on elements) still have a capture phase, which is why `addEventListener("focus", fn, true)` on a container sees focus changes inside it (`focusin`/`focusout` are the bubbling alternatives).

### 17.2 Controlling propagation and listeners

| Call or option | Observed |
|----------------|----------|
| `e.stopPropagation()` | other listeners **on the same element** still run (`first, second on same element`); ancestors do not |
| `e.stopImmediatePropagation()` | nothing else runs, not even later listeners on the same element (`first`) |
| `{ once: true }` | removed after the first call (1 call for 2 clicks) |
| `{ signal }` | removed when the `AbortController` aborts (1 call): one `abort()` can remove dozens of listeners, the cleanest teardown for components |
| `{ passive: true }` | `preventDefault()` is **ignored** (`defaultPrevented` stays `false`); lets the browser scroll without waiting for your handler. Chrome makes `touchstart`/`touchmove`/`wheel` on `window`, `document` and `body` passive by default |
| `dispatchEvent(new MouseEvent(...))` | `isTrusted` is **`false`** |
| a real user (or Playwright) click | `isTrusted` is `true` |

`isTrusted` is how browsers decide whether an action was user-initiated: synthetic events cannot open pop-ups, start fullscreen, play audio with sound, or trigger file pickers. Do not rely on it for security in your own code (it only proves the event came from the browser's input pipeline in this page).

### 17.3 Shadow DOM retargeting

For a button inside an open shadow root on `#host`:

- A listener on `document` sees `e.target` as **`host`**, not the inner button: events are **retargeted** at each shadow boundary to keep the component's internals encapsulated.
- `e.composedPath()` still reveals the real path: `[ 'inner', '#document-fragment', 'host', … ]` (for closed shadow roots the internal nodes are omitted).
- A custom event with `composed: false` (the default for `new CustomEvent`) **stops at the shadow root** (`reached document: false`); with `composed: true` it crosses (`true`). Built-in UI events (`click`, `input`, `keydown`) are composed. Components that emit events for their users must set `bubbles: true, composed: true`.

---

## 18. Tasks, microtasks and rendering

Registered in one synchronous block, in Chromium:

```
synchronous code
promise (microtask)
MutationObserver (microtask)          ← MutationObserver callbacks are microtasks, batched per mutation burst
queueMicrotask (microtask)
setTimeout 0 (task)
MessageChannel (task)
requestAnimationFrame (before next paint)
ResizeObserver (after layout, before paint)
```

Microtasks drain completely after the current task (topic 13 §16). Tasks run one per event-loop turn. Then, **when the browser decides to render** (up to once per display frame, usually 16.7 ms at 60 Hz, and not at all in background tabs), it runs `requestAnimationFrame` callbacks, recalculates style, performs layout, delivers `ResizeObserver` and `IntersectionObserver` notifications, and paints. Hence:

- DOM changes made in one task are never painted half-done: the screen updates only between tasks.
- To animate, change styles in `requestAnimationFrame`; to measure after layout, read in a `ResizeObserver` or in the next frame.
- `MutationObserver` runs as a microtask, so it sees a batch of changes right after the code that made them, before any rendering.

---

## 19. Layout thrashing and responsiveness

### 19.1 Forced synchronous layout

Reading a geometry property (`offsetHeight`, `getBoundingClientRect()`, `scrollTop`, `getComputedStyle(...).width`) after writing a style forces the browser to perform **layout immediately** so the answer is correct. Doing that in a loop recalculates layout on every iteration:

| 1,000 elements | Time |
|----------------|------|
| read `offsetHeight`, then write `style.height`, interleaved | **156 ms** |
| all reads first, then all writes | **0.5 ms** |

About **300×** slower for the same result. Batch reads before writes (or use `requestAnimationFrame` to schedule writes, or a library like FastDOM), animate `transform` and `opacity` (which skip layout), and watch for the purple "Layout" blocks with a warning triangle in the DevTools Performance panel.

### 19.2 Yielding to the user

A pending "user action" was queued just as 250 ms of work started. When did it get to run?

| How the 250 ms of work was done | ordinary `setTimeout` task waited | `user-blocking` task waited |
|---------------------------------|-----------------------------------|-----------------------------|
| one 250 ms block | 250.3 ms | 250.3 ms |
| 25 × 10 ms chunks, `await Promise.resolve()` between | 251.4 ms | 251.4 ms |
| 25 × 10 ms chunks, `await new Promise(r => setTimeout(r, 0))` between | **10.1 ms** | **10 ms** |
| 25 × 10 ms chunks, `await scheduler.yield()` between | **250.2 ms** | **10.1 ms** |

Three lessons:

- **Awaiting a microtask does not yield.** `await Promise.resolve()` in a loop is still one long task as far as the browser is concerned.
- **`setTimeout(0)` yields to everything** (but in browsers nested timers are clamped to 4 ms, so many small chunks waste time).
- **`scheduler.yield()` yields to higher-priority work only.** Its continuation is prioritised ahead of ordinary tasks, so input events and `user-blocking` tasks get in (10 ms) while background tasks keep waiting (250 ms). That is the intended design: respond to the user quickly without letting low-priority timers interleave with your work. Chromium supports it; feature-detect and fall back to `setTimeout`.

Interaction to Next Paint (INP, a Core Web Vital, topic 28 §10) measures exactly this delay. Keep every task under 50 ms.

---

## 20. HTML parsing quirks

`innerHTML` runs the **HTML parser**, which repairs markup according to the HTML standard rather than keeping what you wrote:

| Assigned | Resulting DOM |
|----------|---------------|
| `<table><tr><td>x</td></tr></table>` | `<table><tbody><tr><td>x</td></tr></tbody></table>` (a `tbody` is inserted, so `table.firstChild` is not the row) |
| `<p>a<div>b</div>c</p>` | `<p>a</p><div>b</div>c<p></p>` (a `<p>` cannot contain a `<div>`: the paragraph is closed early and the stray `</p>` creates an empty one) |
| `<script>…</script>` | the script is inserted but **never executed** |
| `<template>` + content | `template.content` is an inert `DocumentFragment` (images do not load, scripts do not run) until cloned into the document |

Setting `textContent` stores text, and serialising escapes it (`<b>&` reads back as `&lt;b&gt;&amp;`). Build DOM with `createElement`/`textContent`/`append`, or with `<template>` cloning, and reserve HTML strings for trusted markup.

---

## 21. XSS sinks, the Sanitizer API and Trusted Types

### 21.1 `innerHTML` executes attacker code

`<script>` does not run via `innerHTML`, but **event-handler attributes do**: assigning `<img src="data:," onerror="...">` ran the handler (✔ `true`). So do `javascript:` URLs in `href`/`src`, `<iframe srcdoc>`, and SVG `onload`. The DOM **sinks** to treat as code execution: `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `setAttribute("on…")`, `href`/`src` with untrusted URLs, `eval`/`new Function`/`setTimeout(string)`.

### 21.2 The Sanitizer API

`element.setHTML(html)` parses and **sanitises** in one step: the same input with `onerror`, `<b>` and `<script>` became just `<b>kept</b>`, and the handler never ran (`__xss` stayed at the 1 from the `innerHTML` case). It is available in Chromium 158; for other browsers use DOMPurify (`el.innerHTML = DOMPurify.sanitize(html)`). `setHTMLUnsafe` is the explicit, non-sanitising counterpart for declarative shadow DOM.

### 21.3 Trusted Types

A Content Security Policy with `require-trusted-types-for 'script'` makes every dangerous sink **reject plain strings**:

| Action on a page with that CSP | Result |
|-------------------------------|--------|
| `el.innerHTML = "<b>plain string</b>"` | `TypeError: Failed to set the 'innerHTML' property on 'Element': This document requires 'TrustedHTML' assignment.` |
| `el.innerHTML = policy.createHTML(...)` with an allowed policy | works (this policy escaped `<`) |
| `trustedTypes.createPolicy("evil-policy", …)` when the CSP lists only `app-policy` | `TypeError` |
| `el.textContent = …` | always allowed (not a sink) |

Trusted Types turn XSS from "audit every line" into "audit the few policies". The enforcement applies to the whole document, including tools: the first version of the lab broke because Playwright's own `setContent` uses `document.write` and the policy then applied to it. Roll it out with `Content-Security-Policy-Report-Only` first to find violations.

---

## 22. Attributes versus properties

After a user typed into an input and clicked a pre-checked checkbox:

| Expression | Value | Meaning |
|-----------|-------|---------|
| `input.value` | `typed by user` | the **current** value (property) |
| `input.getAttribute("value")` / `input.defaultValue` | `initial` | the **initial** value from HTML; `form.reset()` restores it |
| `checkbox.checked` / `hasAttribute("checked")` | `false` / `true` | same split for checkboxes (`defaultChecked`) |
| `a.href` | `https://shop.example.com/products/item?id=7` | the property is **resolved** against the base URL |
| `a.getAttribute("href")` | `item?id=7` | the attribute is the raw text |
| `button.disabled` with `disabled="false"` | **`true`** | boolean attributes mean "present", whatever the value; remove the attribute or set the property to `false` |
| `dataset` for `data-user-id="42" data-is-admin=""` | `{"userId":"42","isAdmin":""}` | dash-case attributes become camelCase keys; values are always strings |
| `className = "a b"` then `classList.add("c")` | `class="a b c"` | both views of one attribute |

Rules: read and write **properties** for live state, **attributes** for initial configuration and for serialised HTML; never test boolean attributes by value; parse `dataset` values yourself.

---

## 23. Custom elements

Defining a custom element after the parser has already created `<user-badge name="Ada">` produced:

```
before define: HTMLElement, :defined → false          ← an "undefined" element, styleable with :not(:defined)
constructor                                            ← the existing node is UPGRADED in place
attributeChangedCallback(name: null → Ada)             ← for each observed attribute already present, before...
connectedCallback                                      ← ...connected, because the element is in the document
after define (upgraded in place): same node true, :defined → true
attributeChangedCallback(name: Ada → Grace)            ← only observedAttributes trigger it (changing "role" did not)
disconnectedCallback                                   ← on remove()
constructor                                            ← document.createElement runs the constructor immediately
createElement → not connected yet
connectedCallback                                      ← on append
```

Practical rules that follow: do not read attributes or children in the constructor (they may not be set yet), do setup in `connectedCallback` and teardown in `disconnectedCallback` (it can run many times as the element moves), declare `static observedAttributes`, and hide unstyled content with `:not(:defined)` to avoid a flash before definition.

---

## 24. `inert` and focus

`inert` on a container removes it from the user's reach: `focus()` on a button inside an inert container leaves `document.activeElement` on `BODY`, clicks are ignored, the content disappears from the accessibility tree, and Playwright's actionability check refused to click it (timeout). Use it for everything behind a modal (`<dialog>` opened with `showModal()` makes the rest of the page inert automatically), for off-screen panels, and for content still loading. It replaces hand-written focus traps and `aria-hidden` plus `tabindex="-1"` on every element.

---

## 25. Expert cheat sheet

```
dispatch     capture (window → target) → at target: capture then bubble listeners → bubble (target → window)
             stopPropagation: same-element listeners still run · stopImmediatePropagation: nothing else runs
             options: once · signal (AbortController teardown) · passive (preventDefault ignored) · capture
             isTrusted false for dispatchEvent · shadow DOM: target retargeted to host, composedPath() for the truth
             CustomEvent defaults composed:false → set bubbles + composed to leave a component
order        sync → microtasks (promise, MutationObserver, queueMicrotask) → tasks (setTimeout, MessageChannel)
             → render opportunity: rAF → style/layout → ResizeObserver/IntersectionObserver → paint
layout       read-after-write in a loop forces layout each time (156 ms vs 0.5 ms for 1,000 elements) → batch reads, then writes
yielding     await Promise.resolve() does NOT yield · setTimeout 0 yields to all · scheduler.yield() yields to user-blocking only
parsing      innerHTML repairs markup (tbody, p/div) · <script> via innerHTML never runs · <template> content is inert
XSS          <img onerror> via innerHTML DOES run · sinks: innerHTML outerHTML insertAdjacentHTML document.write on* href
             setHTML() sanitises (Chromium) / DOMPurify · Trusted Types via CSP: strings rejected, policies allow-listed
props/attrs  value/checked = live · defaultValue/defaultChecked/getAttribute = initial · href resolved vs raw
             disabled="false" is disabled · dataset camelCases, strings only
custom elem  upgrade in place · observed attributeChanged before connected · setup in connected, teardown in disconnected
inert        no focus, no clicks, hidden from a11y · showModal() makes the page inert
```

---

## 26. Expert exercises

18. **Event inspector.** Write a function that attaches capture and bubble listeners to every ancestor of an element and logs the full path, phase, `currentTarget`, `target` and `composedPath()` for any event type. Use it on a click inside a shadow root, a `focus`, a `focusin`, and a `keydown` with `stopPropagation` at the parent.
19. **Component events.** Build a `<star-rating>` custom element with a shadow root that emits a `rating-change` event usable from outside (`bubbles` and `composed`), reflects a `value` attribute to a property and back, and cleans up all listeners in `disconnectedCallback` with one `AbortController`.
20. **Thrash finder.** Write a 2,000-row table with a "resize all columns" feature implemented badly (interleaved reads and writes). Record a Performance profile, find the forced layouts, fix them by batching, and report the before/after numbers with `performance.now()`.
21. **Responsive long work.** Process 50,000 items in the browser (for example, filtering and highlighting search results) and keep typing in an input responsive: compare a single loop, chunks with `setTimeout`, chunks with `scheduler.yield()`, and a Web Worker, measuring input delay with `PerformanceObserver` `event` entries.
22. **Sanitiser comparison.** Feed 15 XSS payloads (event handlers, `javascript:` URLs, SVG, `srcdoc`, mutated markup) to `innerHTML`, `setHTML`, and DOMPurify, recording which execute. Then enable Trusted Types with a report-only CSP and list every violation report.
23. **Form state.** Build a form with text, checkbox, select and radio inputs whose "Reset" restores initial values and whose "Save" sends only changed fields, using `defaultValue`/`defaultChecked`/`defaultSelected` instead of a separate copy of the initial state.
24. **Accessible modal.** Implement a modal with `<dialog>` and `showModal()`, verify that the rest of the page is inert, that focus returns to the opener on close, and that `Escape` closes it. Then implement the same without `<dialog>` using `inert` manually, and compare.
25. **Upgrade timing.** Render 1,000 `<user-badge>` elements from server HTML, then load the component script with `type="module"` (deferred) and measure how long elements stay `:not(:defined)`. Add a CSS placeholder for undefined elements and an `customElements.whenDefined` hook that marks the page ready.

---

## Further reading

- DOM Standard, dispatching events: https://dom.spec.whatwg.org/#concept-event-dispatch
- HTML Standard, event loops and update the rendering: https://html.spec.whatwg.org/multipage/webappapis.html#update-the-rendering
- web.dev, "Avoid large, complex layouts and layout thrashing": https://web.dev/articles/avoid-large-complex-layouts-and-layout-thrashing
- Chrome for Developers, `scheduler.yield()`: https://developer.chrome.com/blog/use-scheduler-yield
- MDN Sanitizer API: https://developer.mozilla.org/en-US/docs/Web/API/HTML_Sanitizer_API · Trusted Types: https://developer.mozilla.org/en-US/docs/Web/API/Trusted_Types_API
- MDN Using custom elements: https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements

## Further reading (foundations)

- MDN DOM introduction: https://developer.mozilla.org/en-US/docs/Web/API/Document_Object_Model/Introduction
- MDN Event reference: https://developer.mozilla.org/en-US/docs/Web/Events
- MDN Introduction to events: https://developer.mozilla.org/en-US/docs/Learn/JavaScript/Building_blocks/Events
- MDN Client-side form validation: https://developer.mozilla.org/en-US/docs/Learn/Forms/Form_validation
- MDN Web Storage API: https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API
- javascript.info, Browser: Document, Events, Interfaces: https://javascript.info/ui
- OWASP XSS prevention: https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
- Chrome DevTools docs: https://developer.chrome.com/docs/devtools
