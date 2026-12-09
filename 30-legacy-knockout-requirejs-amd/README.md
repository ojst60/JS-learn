# 30. Reading Legacy Front-Ends: Knockout.js, RequireJS/AMD, Grunt, and the Knockout ↔ React Bridge

**What you will learn:** how to read, test, fix and gradually replace the oldest code you are likely to meet: the `ko-client` of a legacy shopping-cart app (hundreds of JS files plus HTML templates and SCSS). That stack is **Knockout 3.5** (MVVM with observables and `data-bind` attributes), **RequireJS/AMD** modules with loader plugins (`text!`, `es6!`), a **Grunt** build driving the **r.js optimizer**, **Karma + Jasmine + Squire** tests, and a **bridge** that lets React components render inside Knockout templates and Knockout events reach the React/Redux client. Everything here runs under Node with jsdom, including the AMD loader and the optimizer, so you can see the mechanisms instead of guessing.

**Prerequisites:** topics 01–29, especially 11 (`this`, prototypes), 13 (promises), 14 (modules), 18 (DOM), 22/23 (React, Redux).

**Files:**

| Path                                          | Purpose                                                                          |
| --------------------------------------------- | -------------------------------------------------------------------------------- |
| `setup-dom.js`                                | jsdom globals so Knockout and React DOM run in Node (import this first)          |
| `check.js`                                    | 9 scenario checks: observables → computeds → arrays → bindings → components → custom bindings → mapping → React bridge |
| `src/amd/`                                    | a legacy-style app: AMD modules, `text!` templates, a loader plugin, pubSub, a service, components, a custom binding |
| `src/amd/app.js`                              | the entry module, like the cart's `Shop.Cart.UI`                           |
| `src/amd/plugins/json.js`                     | a 30-line RequireJS loader plugin with optimizer support, to demystify `text!`    |
| `tests/mocks/cartService.js`                   | a mock module swapped in through a second RequireJS context (what Squire does)   |
| `amd-demo.js`                                 | 5 checks: loader config, pubSub, the app end to end, mocking, the r.js optimizer  |
| `dist/cart.bundle.js`                          | produced by the optimizer when you run the demo                                   |
| `exercises.js`                                | 20 exercises, beginner to advanced                                                |
| `deep/lib/ko-env.mjs`, `deep/lib/browser.mjs` | lab helpers: jsdom, four Knockout builds side by side (3.4.0, 3.5.0-beta, 3.5.1, 3.5.3), Chromium from topic 25, a tiny static server that can fail, delay or serve a route |
| `deep/tracking.mjs`                           | §12: dependency re-collection, computed vs pureComputed subscriptions, diamond glitches, bindings as computeds, notification order |
| `deep/arrays-memory.mjs`                      | §13–§14: `arrayChange` edit scripts, `foreach` node reuse in jsdom and Chromium, deferred updates, subscription leaks (including jQuery removal) |
| `deep/bindings-versions.mjs`                  | §15–§16: binding errors, descendant bindings, the `html` binding with and without jQuery (Chromium), differences between the four Knockout builds |
| `deep/amd-deep.mjs`                           | §17: circular dependencies, anonymous `define`, path fallbacks, errbacks and `undef`, timeouts, shims, Squire (Chromium) |
| `deep/migration.mjs`                          | §18–§19: an AMD → ESM codemod, webpack vs esbuild on `define()`, a `useSyncExternalStore` bridge, a model of a typical legacy Preact binding |

**Setup, once:**

```
cd 30-legacy-knockout-requirejs-amd
npm install
node index.js
```

The same `npm install` brings what the expert labs need: Knockout builds under aliases (`ko340`, `ko350beta`, `ko351`), jQuery 1.11.3 (the copy the cart vendors) and 3.5.1 (`jquery351`, the shared layout's pin), Preact, DOMPurify, Squire, webpack and an AMD → ESM codemod. Runner steps 4–6 also use Chromium from topic 25 (`npm install` and `npx playwright install chromium` there); without it they skip their browser parts. §18.2 borrows esbuild from topic 27's `node_modules` and skips that line if it is missing.

**How this topic is organised:** §1–§11 are the foundations, with exercises in `exercises.js`. §12–§21 are the expert layer: Knockout's dependency tracking from the inside, what arrays cost in jsdom and in a real browser, the subscription leaks that slow long sessions, reading binding errors, the `html` binding as an XSS sink (and what jQuery changes), which Knockout builds a legacy estate can end up with (and which one production runs) and how they differ, RequireJS failure modes, leaving AMD, and a measured model of the cart's own Preact bridge. Measured with Node 24.21 and Chromium 158.

---

## 1. Why legacy code is a skill

Most professional JavaScript time is spent in code someone else wrote years ago with tools nobody would choose today. A legacy shopping-cart page is a textbook case: a Knockout client from the RequireJS era, a React client being grown next to it, and a Node server that stitches both into one page. You will be asked to fix a bug in a `data-bind`, add an analytics event to a view model, or move one more component from Knockout to React. None of that needs you to *write* a Knockout app from scratch; it needs you to read one fluently, know where behaviour comes from, and test changes safely.

This topic is organised the way you will meet the code: first the **module system** (how files find each other), then **Knockout** itself (how data becomes DOM), then the **patterns the cart uses** on top, then **testing**, then the **bridge** to React and how a migration proceeds.

---

## 2. RequireJS and AMD

### 2.1 The problem it solved

Before ES modules and bundlers, browser scripts shared one global scope and loaded in `<script>` order. **AMD** (Asynchronous Module Definition) gave each file a `define` wrapper with explicit dependencies, loaded on demand by a loader, **RequireJS**:

```js
define(["ko", "pubSub", "text!components/removeItem/removeItem.html"], function (ko, pubSub, template) {
  "use strict";
  function RemoveItemViewModel(params) { /* ... */ }
  return { viewModel: RemoveItemViewModel, template: template, synchronous: true }; // the module's value
});
```

- `define(deps, factory)`: the loader fetches each dependency (by **module id**, resolved against `baseUrl` and `paths`), evaluates them once, and calls the factory with their values. The return value is the module. `define(function () {...})` has no deps. Named defines `define("id", ...)` appear only in optimizer output.
- `require(["a", "b"], callback)` is the entry point (a server-rendered page typically ends with `require(['Shop.Cart.UI'], function (CartUI) { CartUI(document.getElementById('cartApp')) })`).
- Modules are **singletons per context**: ask for `pubSub` twice, get the same object (`amd-demo.js` asserts it).
- CommonJS-style sugar also exists: `define(function (require, exports, module) { var ko = require("ko"); })`.

### 2.2 Configuration

```js
requirejs.config({
  baseUrl: "client/js",
  paths: { ko: "../../node_modules/knockout/build/output/knockout-latest", text: "../../node_modules/text/text", cart: "./" },
  map: { "*": { knockout: "ko" } }, // any module asking for "knockout" receives "ko": one Knockout instance even if a library imports it by the other name
  shim: { preact: { exports: "preact" } }, // non-AMD scripts: tell the loader what global they create
  deps: ["ko", "koMapping"], callback: function (ko, mapping) { ko.mapping = mapping; }, // run after these load
});
```

The cart's `app.js` has exactly that `map` and `deps/callback` block, and `vscode-requirejs-config.js` adds `paths.cart = "./"` so that ids like `cart/utils/pubSub` resolve. `paths` entries have no `.js`; a value of `empty:` (used in the Grunt build) means "this dependency is provided by another `<script>` on the page", which is how `ko`, `jquery` and the SDKs are shared by the shared layout instead of being bundled into every app.

### 2.3 Loader plugins

`text!path.html` is a **plugin**: the module `text` has a `load(name, parentRequire, onload, config)` method that fetches the resource (XHR in browsers, `fs` under Node) and calls `onload(value)`. `src/amd/plugins/json.js` is a complete plugin in 30 lines, including the `write()` hook the optimizer calls to **inline** the resource into the bundle (`buildMap` filled during the build pass, `config.isBuild`). The real `requirejs-text` also strips BOMs and supports `!strip`. The cart also uses `es6!` from `requirejs-babel`, which transpiles ES module syntax with Babel 5 *in the browser* at load time: slow, dev-only, and the reason the optimizer config includes Babel plugins.

Lesson from building this: under the optimizer, plugins must complete **synchronously** (the first version used `fs.readFile` and r.js reported "Loader plugin did not call the load callback in the build").

### 2.4 The optimizer (r.js) and Grunt

`r.js -o` (or `requirejs.optimize(config)` from Node, or `grunt-contrib-requirejs`) starts at `name: "app"`, walks the dependency graph, and writes one file of **named** `define("id", ...)` calls in dependency order, with text resources inlined (`inlineText: true`) and plugins replaced by stubs (`stubModules: ["text"]`, no XHR at runtime). `amd-demo.js` runs it and lists the 11 modules in `dist/cart.bundle.js`, with `ko` left external (`empty:`) just like the Grunt task (`exclude: ["ko", "jquery"]`, `optimize: "uglify2"`, `preserveLicenseComments: false`). The page still needs a small loader (RequireJS or **almond**) to execute the named defines.

**Grunt** is a task runner configured by `Gruntfile.js` plus a folder of task configs (`grunt/`: `requirejs`, `babel`, `sass`, `postcss`, `cssmin`, `concat` to append a version, `uglify`, `copy`, `clean`, `watch`, `karma`, `protractor`, custom validation tasks). `grunt build` runs them in sequence; `grunt watch` rebuilds on change. Reading a Gruntfile: find `registerTask("build", [...])` and follow the list. Webpack replaced all of this for the React client (topic 27).

### 2.5 How the page boots

A typical legacy boot, rendered by the server: a `<script>` for Knockout from the shared-layout manifest, a `<script>` for the optimized cart bundle (`cart.<BUILD_NUMBER>.js`), then inline JS that **defines a module at render time** (`define('cart/appContext', function () { return { version, pageLinks, ... } })`) so server data enters the AMD graph as a dependency, sets `require.config({ baseUrl: "/" })`, and calls `require(['Shop.Cart.UI'], ...)`. The entry `app.js` typically triggers a jQuery page-load tracking event, configures the loader, then defines the app with ~40 dependencies: every component, binding, service and utility, because AMD only loads what something depends on.

---

## 3. Knockout: observables and dependency tracking

Knockout (2010, Steve Sanderson) is an **MVVM** library: a **view model** (plain object with observables) is bound to **views** (HTML with `data-bind` attributes) by **bindings**; changes flow both ways automatically. Three primitives:

```js
var name = ko.observable("Ada"); // a function that holds a value
name();                          // READ by calling it
name("Grace");                   // WRITE by calling it with an argument
var sub = name.subscribe(function (v) { /* runs after each change */ });
sub.dispose();                   // stop listening (components must do this, see §5)

var items = ko.observableArray([1, 2]); // an observable holding an array, with push/pop/splice/remove/removeAll/sorted/indexOf
items.push(3);                           // mutating methods notify; items() returns the underlying array

var total = ko.pureComputed(function () { return items().length * 2; }); // derived; dependencies tracked automatically
```

**Dependency tracking:** while a computed evaluates, every observable it *reads* registers as a dependency; when any of them changes, it re-evaluates. Reading with `.peek()` or inside `ko.ignoreDependencies` does not register. `check.js` proves the rules:

- `ko.computed` evaluates immediately and re-evaluates on every dependency change, even with no subscribers. `ko.pureComputed` is **lazy** and **sleeps** when nothing subscribes: it re-evaluates on the next read, not on each change; with a subscriber it wakes and behaves like a computed. Prefer `pureComputed` (no leaks, no wasted work).
- Writable computeds take `{ read, write }`: two-way formatting (`"$12.50"` ↔ `12.5`).
- Primitives: writing the **same value** does not notify (`equalityComparer`); `.extend({ notify: "always" })` changes that. Objects/arrays always notify.
- Extenders: `rateLimit: { timeout, method: "notifyWhenChangesStop" }` debounces (search boxes); `deferred: true` batches notifications per tick; `ko.options.deferUpdates = true` does it globally; `ko.tasks.runEarly()` flushes synchronously in tests.
- `ko.unwrap(x)` returns the value whether `x` is observable or not (used constantly in bindings and components: `ko.unwrap(params.index) || 0` in the cart's remove component). `ko.isObservable`, `ko.isComputed`, `ko.toJS(vm)` (deep unwrap to plain data), `ko.toJSON(vm)` (then stringify; computeds included).
- `observableArray.subscribe(fn, null, "arrayChange")` delivers diffs (`{ status: "added"|"deleted", value, index }`), which is what `foreach` consumes to patch the DOM minimally.

**The reading rule** you will apply hundreds of times: `x` is the observable, `x()` is the value. A template showing `[object Object]` or a comparison that is always false usually means a missing `()`. The reverse bug: `vm.total()` where `total` is a plain number throws "is not a function".

---

## 4. Bindings: how data becomes DOM

`ko.applyBindings(viewModel, rootElement)` walks the DOM once, parses each `data-bind="name: expression, name2: expression"` attribute (the expressions are JavaScript evaluated against a **binding context**), and sets up each binding. Applying twice to the same element throws (`check.js` and `amd-demo.js` both assert the message); `ko.cleanNode(el)` removes bindings before re-applying.

| Binding                               | Direction | What `check.js` showed                                                                                   |
| ------------------------------------- | --------- | -------------------------------------------------------------------------------------------------------- |
| `text`, `html`                        | VM → DOM  | set content; **replace all children** (a nested `foreach` inside a `text`-bound `<li>` silently vanished) |
| `attr`, `css`, `style`, `class`       | VM → DOM  | `attr: { 'data-id': item.id, 'aria-label': label }`, `css: { 'is-long': title().length > 5 }`              |
| `visible`/`hidden`, `enable`/`disable`| VM → DOM  | `display: none` toggled; `disabled` property                                                             |
| `value`                               | both      | updates on `change` (blur); **always a string**, even for `type=number` (parse with an extender)          |
| `textInput`                           | both      | updates on every `input` event                                                                           |
| `checked`                             | both      | checkbox → boolean, radio/array variants                                                                 |
| `options`, `selectedOptions`, `optionsText/Value` | both | `<select>` from an array                                                                        |
| `click`, `event: { keyup: fn }`, `submit`, `hasFocus` | DOM → VM | handlers get `(data, event)`; `return true` to allow default behaviour                      |
| `foreach`, `with`, `if`, `ifnot`, `let`, `using`, `template`, `component` | control flow | create **child binding contexts**; usable as comments `<!-- ko foreach: items -->…<!-- /ko -->` (containerless) |

**Binding context:** inside `foreach`, `$data` is the item (or the `as:` alias), `$index()` its observable index, `$parent` the outer view model, `$parents[n]`, `$root`, `$component` the nearest component view model, `$element` the DOM node, `$context`. `ko.dataFor(node)` / `ko.contextFor(node)` reveal what a node was bound with (invaluable in the browser console on a legacy page).

**Identity matters:** `foreach` diffs arrays by **object identity**. Replacing `items(cart.items)` with freshly parsed JSON recreates every row and every child component (the first version of `src/amd/components/itemList/itemList.js` did this and `amd-demo.js` counted three `dispose()` calls for one removal). Keep surviving objects (the fixed version), use `knockout-mapping` with a `key`, or mutate observables in place.

---

## 5. Components and custom bindings

### Components

```js
ko.components.register("remove-item", { viewModel: RemoveItemViewModel, template: template, synchronous: true });
// use as a custom element or a binding:
<remove-item params="item: item"></remove-item>
<div data-bind="component: { name: 'remove-item', params: { item: item } }"></div>
```

- The view model is constructed with `params`, an object of the expressions in `params="..."`, **unwrapped by you**: pass observables through when you want live updates (`check.js`: a `label` observable changes inside the component).
- `viewModel: { createViewModel(params, componentInfo) }` gives access to `componentInfo.element` and `templateNodes`.
- Rendering is **asynchronous by default** (through Knockout's task queue): after `applyBindings`, a custom element has no content until the queue runs (`check.js` printed `false` for the async component and `true` for `synchronous: true`). Tests must `await` a tick or call `ko.tasks.runEarly()`. The cart registers every component with `synchronous: true` to avoid flicker and ordering surprises.
- `dispose()` on the view model runs when Knockout removes the component's element (an `if` turning false, a `foreach` row deleted). **Unsubscribe there**: the cart's remove component subscribes to `pubSub` in its constructor and the original `pubSub` has no unsubscribe, so each instance leaks a handler for the life of the page (`src/amd/pubSub.js` adds unsubscribe; exercise 9 measures the leak).
- Templates come from `text!` in AMD, from a `<template>`/`<script type="text/html">` element by id, or inline strings. Components can also be loaded by AMD id (`template: { require: "text!..." }`).

### Custom bindings

```js
ko.bindingHandlers.i18nText = {
  init: function (element, valueAccessor, allBindings, viewModel, bindingContext) { /* once per element */ },
  update: function (element, valueAccessor) { element.textContent = table[ko.unwrap(valueAccessor())]; }, // re-runs when observables it reads change
};
```

`update` is itself a computed: reading `locale()` inside it makes every bound element re-render on language switch (`amd-demo.js` flips to French). `allBindings.get("text")` reads sibling bindings; `bindingContext` gives `$parents` etc.; `ko.utils.domNodeDisposal.addDisposeCallback(element, fn)` cleans up when Knockout removes the node (timers, third-party widgets, React roots); returning `{ controlsDescendantBindings: true }` from `init` and calling `ko.applyBindingsToDescendants(childContext, element)` lets a binding own its children (`with`, `foreach` and `template` do this, and so does `check.js`'s `react` binding; the cart's own binding does not, §19.2); `ko.applyBindingsToNode(el, { text: ..., css: ..., event: ... })` applies a bindings object built in code, which is what the cart's `elementBindingBuilder` constructs with its `withBinding`/`withCssRule`/`withEvent` chain. The cart's `customBindings/` folder wraps jQuery plugins (`select2`), focus trapping, lazy selects, locale text, and React.

### knockout-mapping

`ko.mapping.fromJS(json)` turns a nested object into nested observables (arrays of objects become arrays of view models); `fromJS(json, options, existingVm)` updates in place; `{ key: item => ko.unwrap(item.id) }` preserves identity across updates (`check.js`: the same object survives, its `qty()` changes); `ignore`, `include`, `copy`, `create` customise; `ko.mapping.toJS` strips observables and mapping metadata. The cart loads it as `koMapping` and attaches it to `ko.mapping` in the loader callback.

---

## 6. Patterns in the cart's Knockout client

- **Constructor functions with `.bind(this)` or `var self = this`**: pre-arrow-function `this` management (topic 11). Every method is assigned in the constructor, so each instance has its own copies.
- **pubSub** (`utils/pubSub.js`): a global event bus with topics like `cart:update`, `cart:item:remove` and an optional namespace (an item id) so a message reaches one subscriber. Decouples components but hides control flow: to find who handles an event, grep for the topic string.
- **Services** (`services/cartSdkService`, `translationService`, `identityService`): promise-returning wrappers around SDKs; components call them and publish results.
- **Adaptors/mappers**: shape API responses into what templates expect (`cartToGroupedCartAdaptor`).
- **jQuery in view models**: `this.getDOMElement = () => $('.cart-item-remove[data-id="' + id + '"]')` for animations. A smell (view models should not query the DOM), but common; the animation waits for `animationEnd` before removing.
- **Promise polyfill** as a dependency (`"promise"`), `es5-shim` in Karma: the code targeted old browsers.
- **Translations** through a service and the `i18nText` binding; locale files under `client/js/locales/`.
- **Analytics** through a facade module publishing to the data layer bridge (`dataLayerBridge.spec.js` is the one spec we read: it waits for `window.shop.cart.dataLayer.isReadyPromise`).
- **Feature flags** via a features module loaded as an external (`empty:`) module.

Reading checklist for any legacy component: (1) the `define` list tells you its collaborators; (2) the constructor tells you its state (observables) and side effects (subscriptions, timers); (3) the template tells you what the user sees and which handlers run; (4) grep for the component's custom-element name to find where it is used and what `params` it receives; (5) grep for pubSub topics to find the other end of each conversation.

---

## 7. Testing legacy code

A test suite of this era typically runs **Karma** (a test runner that launches real browsers) with **Jasmine** (`describe/it/expect`, `jasmine.createSpy`, `beforeEach(done)`), the **RequireJS** Karma adapter (specs are AMD modules too; `client/spec-loader.js` lists them), **Squire** (creates an isolated RequireJS context and `injector.mock("cart/utils/window", mockWindow)` before `injector.require([...])`), `es5-shim`, coverage reporters, and a CI reporter. Protractor was the browser E2E tool of the time.

`amd-demo.js` reproduces the essential trick without Squire: `requirejs.config({ context: "with-mock", paths: { "services/cartService": "../../tests/mocks/cartService" } })` creates a **second module registry** in which the service id resolves to the mock, loads the component there, binds its template in jsdom, clicks, and asserts the mock was called. Jest's equivalent is `jest.mock("module-id")` (topic 24); the idea is identical: substitute a dependency *by module id* before the code under test loads it.

For Knockout specifically: construct view models directly and assert on observables (fast, no DOM); for bindings, mount a template into jsdom, `ko.applyBindings`, drive with `element.click()` / `ko.utils.triggerEvent(el, "change")`, `await` a tick for components, and `ko.cleanNode` in teardown (`check.js` is a library of these patterns). Remember `value` fires on `change`, `textInput` on `input`, `checked` on `click`.

---

## 8. The Knockout ↔ React bridge (strangler fig)

The cart is being migrated to React without a rewrite: new features are React, old ones stay Knockout until touched, and both run on one page. Two mechanisms, both reproduced in `check.js` §9 with React 18 and a tidied-up binding. The cart's real binding renders through **Preact** (`preact.render`); §19.2 models it exactly and measures where it differs:

**React inside Knockout.** A common legacy pattern is a custom binding `react` that uses one function as both `init` and `update`. It unwraps `{ component: 'Price', params: {...} }`, looks the component **name** up in a registry, calls `preact.render(preact.h(Component, params), element)`, and registers a dispose callback that renders `null` into the element when Knockout removes it. `params` are passed through as they are, so a template that wants live values unwraps them itself (`price: price()`), and those reads become dependencies of the binding. The registry is an **observable** filled by the React client: `useShareWithKnockout(name, Component)` emits `registerReactComponent` on `window.shop.eventBus` on mount and `unregisterReactComponent` on unmount. Because the binding reads the registry observable, a template bound *before* React registered re-renders when the component arrives. `check.js` §9 verifies that contract with a tidier binding (separate `init`/`update`, `controlsDescendantBindings`, `ko.toJS` on params, React 18 roots): late registration renders, observable params flow into props, and an `if` removing the slot unmounts the root. Templates say `data-bind="react: { component: 'Price', params: { price: price(), position: $index(), id: item.id() } }"`.

**Knockout events into React/Redux.** The Knockout client publishes `cart:update:knockout` on the shared event bus after a cart change; a React hook (`useCartUpdateEvent`) subscribes in `useEffect`, adapts the payload (`cartUpdateHandler`), dispatches to the store (`updateData`, `updateStockInfo`), and removes the listener in the cleanup. `check.js` models the add/remove listener contract.

**Migration mapping** when you move a piece across:

| Knockout                               | React / Redux (topics 22–23)                                      |
| -------------------------------------- | ----------------------------------------------------------------- |
| `ko.observable` in a view model        | `useState`, or a store slice if shared                            |
| `ko.pureComputed`                      | derived value in render, `useMemo`, or a `reselect` selector      |
| `ko.observableArray` + `foreach`       | array state + `items.map(item => <Row key={item.id} />)`          |
| `subscribe` / `dispose`                | `useEffect` with cleanup                                          |
| `data-bind` attributes                 | JSX props and event handlers                                      |
| component `params`                     | props                                                             |
| component `dispose()`                  | effect cleanup / unmount                                          |
| custom binding wrapping a DOM library  | a hook with `useRef` + effect                                     |
| `with`/`if`/`template`                 | conditional rendering, composition                                |
| pubSub topics                          | store actions, context, or an explicit event bus during migration |
| `text!` templates                      | JSX in the component file                                         |
| AMD `define`/`require`                 | ESM `import`/`export` bundled by webpack                          |
| Grunt + r.js                           | webpack/Vite (topic 27)                                           |
| Karma + Jasmine + Squire               | Jest/Vitest + Testing Library + `jest.mock` (topic 24)            |
| Protractor                             | Playwright (topic 25)                                             |

Migration order that works: leaf components first (a price, a tag), then rows, then lists, then the page shell; keep the event bus until the last Knockout consumer is gone; add tests on the React side before deleting the Knockout side.

---

## 9. Common mistakes in legacy Knockout code

- Missing `()` when reading an observable, or calling `()` on a plain value.
- `text`/`html` bindings on elements that also contain bound children.
- Replacing arrays with fresh objects (`foreach` recreates everything); mutating `items()` directly (no notification; use the array methods).
- Expecting `value` to give numbers; expecting `value` to update per keystroke (that is `textInput`).
- Subscriptions and pubSub handlers never disposed; timers never cleared in custom bindings.
- `ko.computed` with side effects writing to its own dependencies.
- `applyBindings` twice; binding to a root that includes already-bound nodes.
- Forgetting components are asynchronous (tests asserting before the task queue ran).
- `$parent` chains (`$parents[2]`) coupling templates to DOM nesting; use `$root` or pass params.
- jQuery DOM queries in view models that break when markup changes.
- AMD: a dependency listed but the factory parameter order off by one (every module shifts); a missing `paths` entry (404 for `foo.js`); `map` not applied and two Knockout instances loaded (bindings registered on the wrong one).
- Optimizer: async loader plugins; forgetting `empty:` and bundling a library the page already loads.

---

## 10. Cheat sheet

```
Observables:  x = ko.observable(v) · x() read · x(v) write · x.subscribe(fn).dispose() · x.peek() · ko.unwrap(x) · .extend({ notify:'always' | rateLimit:{timeout,method} | deferred:true })
Computed:     ko.computed(fn) eager · ko.pureComputed(fn) lazy/sleeping · {read, write} · ko.ignoreDependencies · ko.tasks.runEarly()
Arrays:       ko.observableArray([]) · push/pop/unshift/shift/splice/remove(pred)/removeAll/replace/indexOf/sorted/reversed · subscribe(fn,null,'arrayChange')
Data:         ko.toJS · ko.toJSON · ko.isObservable · ko.mapping.fromJS(json, {key}, vm) · ko.mapping.toJS
Bindings:     text html attr css style visible hidden enable disable value textInput checked options click event submit hasFocus
              foreach with if ifnot let using template component · <!-- ko name: expr --> … <!-- /ko -->
Context:      $data $index() $parent $parents $root $component $element · ko.dataFor(node) · ko.contextFor(node)
Apply:        ko.applyBindings(vm, root) once · ko.cleanNode(root) · ko.applyBindingsToNode(el, bindings, ctx) · ko.applyBindingsToDescendants(ctx, el)
Components:   ko.components.register(name, { viewModel | {createViewModel}, template, synchronous }) · <name params="a: 1"> · dispose()
Custom:       ko.bindingHandlers.x = { init(el, valueAccessor, allBindings, vm, ctx), update(...) } · addDisposeCallback · controlsDescendantBindings
AMD:          define([ids], factory) · require([ids], cb) · requirejs.config({ baseUrl, paths, map, shim, deps, callback }) · plugins text! json! es6!
              r.js: name · out · paths 'empty:' · inlineText · stubModules · optimize · contexts for mocking (Squire)
Bridge:       cart: one fn as init+update → preact.render(h(registry()[name], params), el) + dispose render(null) · tidier (check.js): init
              cleanup + controlsDescendantBindings, update renders · eventBus registerReactComponent / cart:update:knockout
```

---

## 11. Exercises

Stubs in `exercises.js`. Beginner: observables and a writable full name, a quantity stepper with bindings and as a component, arrays and `sorted`, reading a real cart component, translating a component to React. Intermediate: a `fadeVisible` binding with cleanup, computed re-entrancy, measuring the pubSub leak, a `json!` dependency through the optimizer, `shim` for a global library, mocking via contexts, `template` binding, mapping keys. Advanced: strangler-fig replacement of the total line with React inside the AMD app, a reverse bridge event, foreach performance with and without deferred updates, memory measurement of disposed vs leaked handlers, an AMD → ESM migration script, and a write-up of the Karma/Jasmine/Squire pipeline versus Jest.

---

# Expert layer

Everything quoted below is output from the labs in `deep/`, run with Node 24.21, Knockout 3.5.3 unless a section names another build (§16 compares four builds; §19.2–§19.4 use the 3.5.0-beta the cart's tests run), and Chromium 158 (from topic 25) where a section says so. `node index.js` runs them all as steps 3–7; run one with `node deep/<lab>.mjs`. Timings move by a few percent between runs; counts never do.

---

## 12. Dependency tracking from the inside

`deep/tracking.mjs`. §3 gave the rules. This section shows the machinery, because every "why did this re-render?" or "why didn't this update?" question in a Knockout codebase is answered here.

### 12.1 Dependencies are re-collected on every evaluation

While a computed evaluates, Knockout keeps a *current frame*, and every observable read during that evaluation registers itself in it: a read reuses the computed's existing subscription to that observable or creates one. When the evaluation ends, subscriptions to observables that were not read this time are disposed. So a computed's dependencies are whatever it read **last time**, not everything its source code mentions:

```
collapsed: 2 dependencies [showDetails, name], evaluations 1
format("hardcover") while collapsed: evaluations 1 (format is not a dependency right now)
expanded:  4 dependencies [showDetails, name, format, price], evaluations 2
format("ebook") while expanded: evaluations 3 → "Poetry book (ebook) $12"
a() + b.peek() + ko.ignoreDependencies(() => c()): 1 dependency (only a)
```

- Branches cost nothing: `format` and `price` were not dependencies while the details were collapsed, so changing `format` did not re-run anything. The same mechanism explains a computed that "stops updating" after an early `return` or a short-circuit such as `ready() && total()`: while `ready()` is false, `total` is not a dependency.
- `getDependencies()` and `getDependenciesCount()` (used here on 3.5.3) answer "what does this computed listen to right now?" in the console.
- `peek()` and `ko.ignoreDependencies(fn)` read without subscribing. Use them for values that must not trigger a re-run (a configuration flag, a value you only log).

### 12.2 Who holds a subscription

```
ko.computed created (no subscribers of its own) source.getSubscriptionsCount() = 1
ko.computed disposed                           source.getSubscriptionsCount() = 0
ko.pureComputed created                        source.getSubscriptionsCount() = 0
pureComputed read 3 times (evaluations: 1)     source.getSubscriptionsCount() = 0
source changed while asleep (nothing runs)     source.getSubscriptionsCount() = 0
someone subscribes to the pureComputed (awake, evaluations: 2) source.getSubscriptionsCount() = 1
that subscription disposed (asleep again)      source.getSubscriptionsCount() = 0
pure.isActive() while asleep: true (it means "could ever change", not "is subscribed")
```

A `ko.computed` subscribes to its sources the moment it is created and keeps those subscriptions until someone calls `dispose()`, even if nothing ever reads it. The source holds a reference to the computed, so a computed created by a view model lives as long as the longest-lived observable it reads (§14 measures what that does to a page). A `pureComputed` holds subscriptions only while it has subscribers of its own. Asleep, it re-evaluates on read only when a dependency changed (three reads, one evaluation). `isActive()` does not tell you whether it is awake.

### 12.3 Glitches in a diamond

`a` feeds two computeds that both feed a third:

```
synchronous (default)                  values the bottom computed saw: 10/2 → 20/2 → 20/3
ko.options.deferUpdates = true         values the bottom computed saw: 10/2 → 20/3
the same option, set AFTER they exist  values the bottom computed saw: 10/2 → 20/2 → 20/3
text binding over the diamond, synchronous: DOM writes 10/2 → 20/2 → 20/3 (the user's browser paints only the last, but every write cost work)
```

Knockout propagates synchronously and depth-first. `a(2)` notifies `times10`, which re-evaluates and immediately notifies the bottom computed, which runs while `plus1` still holds the old value. `20/2` never corresponds to any real state. The DOM ends correct, but anything with a side effect in that chain (an analytics event, an HTTP request, a `subscribe` that writes somewhere else) fires once for the inconsistent value. With deferred updates, notifications are queued and the bottom computed evaluates once with consistent inputs.

The third row is the trap: the option is read when each observable or computed is **created**. Set it once at start-up, before any view model is built; set later, it changes nothing for what already exists. Before switching it on in a legacy client, search the code for `deferUpdates`, `deferred: true` and `rateLimit` to see what already depends on the current behaviour.

### 12.4 Each binding is its own computed

```
after binding      init(A) 1, update(A) 1, update(B) 1
after b(2)         init(A) 1, update(A) 1, update(B) 2
after a(2)         init(A) 1, update(A) 2, update(B) 2
a has 1 subscriber (probeA's update computed); reading it in init added none
after ko.cleanNode: a has 0 subscribers
```

Two bindings sit on one element, and changing `b` re-ran only `probeB`'s `update`. Each binding's `update` runs inside its own computed, which is disposed with the node. `init` runs once with dependency tracking switched off, so an observable read in `init` is a value, not a subscription. §19.2 depends on this: the cart uses one function for both, so the `init` call renders but only the `update` call subscribes.

### 12.5 Notification order and `beforeChange`

```
beforeChange sees 1
first subscriber sees 5
computed evaluates → 10
last subscriber sees 5
```

Subscribers run in the order they subscribed, and a computed is just another subscriber: it was created between the two `subscribe` calls, so it runs between them. Code that relies on "my subscriber runs after that computed has updated" is relying on creation order. `subscribe(fn, null, "beforeChange")` receives the old value before the write. Combined with a normal subscriber it gives you old → new pairs, which is what an analytics event such as "quantity changed from 1 to 5" needs.

---

## 13. Arrays at scale

`deep/arrays-memory.mjs`.

### 13.1 What an observableArray reports

```
push d               → added "d"@3
unshift z            → added "z"@0
splice(2, 1)         → deleted "b"@2
reverse()            → added "d"@0 (moved from 3), deleted "z"@0 (moved to 3), added "c"@1 (moved from 2), deleted "c"@2 (moved to 1), added "z"@3 (moved from 0), deleted "d"@3 (moved to 0)
replace with ["x"]   → added "x"@0, deleted "d"@0, deleted "c"@1, deleted "a"@2, deleted "z"@3
```

`arrayChange` subscribers receive an edit script. For `push`, `unshift`, `pop`, `shift` and `splice`, Knockout builds it directly from the call's arguments; for `reverse`, `sort` and writing a whole new array, it diffs the old and new arrays with `ko.utils.compareArrays`. Either way it contains `added` and `deleted` entries with indexes, plus `moved` when the same value is on both sides: on an `added` entry `moved` is the old index, and on a `deleted` entry it is the new one. `foreach` consumes exactly this. `moved` entries move existing DOM nodes, `added` entries render new ones, and `deleted` entries are disposed and removed. Values are compared with `===`, so for objects the question is always "is it the **same object**?" (`a` is not reported at all: the diff keeps it as the unchanged part and moves the others around it).

### 13.2 Node reuse, and why jsdom timings lie

The same function runs under jsdom and then, serialised, in a Chromium page with the same Knockout build:

```
operation                                              <li>  reused   new   jsdom ms  Chromium ms
push one item                                          1001    1000     1        1.2          0.5
reverse() (same objects, new order)                    1001    1001     0      196.3          4.7
items(items().slice()) (same objects, new array)       1001    1001     0        0.8          2.1
items(items().map(x => ({ ...x }))) (copies)           1001       0  1001       86.5          8.2
items(fresh array from the server, 1,001 new objects)  1001       0  1001      108.0          6.5
(node counts were identical in both environments)
ko.utils.compareArrays alone on 1,001 items: reverse 2.8 ms, all-new copies 1.0 ms
```

- **The node counts are what matter, and they are identical in both environments.** For the same objects, nodes are kept: moved for `reverse()`, untouched for `slice()`. New objects mean every row is disposed and rebuilt, even though the data is identical. An API refetch that replaces the array with freshly parsed JSON is the last row. Each row's bindings and components are torn down and created again (their `dispose()`, constructors and custom-binding `init` all run again), and anything the old nodes held, such as focus, is lost. Merge by id instead: `ko.mapping.fromJS(data, { key }, vm)` as in `check.js` §7, or update the observables inside the existing objects.
- **The timings are not.** In jsdom, `reverse()` (moving 1,001 nodes) is the slowest row at 196.3 ms, slower than rebuilding everything. In Chromium it takes 4.7 ms, and rebuilding from copies takes 8.2 ms. The diff itself takes 2.8 ms. jsdom implements the DOM in JavaScript and node moves are its slow path: it is right about *what* happens and wrong about *how long* it takes. The Chromium column is also only part of the cost. It covers script and DOM mutation, not the style recalculation, layout and paint that follow, which grow when 1,001 nodes are new.
- React (topic 22, §28) matches rows by `key`, so a refetch with the same ids keeps its DOM. Knockout matches by object identity. Moving a list to React removes the refetch-rebuilds-everything problem; while the list stays in Knockout, you have to merge.

### 13.3 Deferred updates and batching

```
deferUpdates = false 100 push() calls → 100 notifications synchronously, 100 after the task queue ran
deferUpdates = true  100 push() calls →   0 notifications synchronously, 1 after the task queue ran
deferUpdates = false one push(...100 items) →   1 notification (each mutating method call notifies once)
```

Each mutating method call notifies once. A loop of 100 `push` calls is 100 notifications and 100 `foreach` updates. One `push(...items)`, or writing a whole new array once, is a single notification. With deferred updates the loop also collapses to one notification, delivered when the task queue runs. The price of deferral is that the DOM is stale until then: tests need `ko.tasks.runEarly()` or an awaited tick, and code that measures or focuses an element right after changing data must wait as well.

---

## 14. Memory: subscriptions that outlive their DOM

`deep/arrays-memory.mjs`. Each scenario renders 500 component rows that read one app-wide observable (think of the cart count), then removes them:

```
500 × leaky rows rendered:  500 subscriptions on the app-wide observable; after ko.removeNode(host)                   500
500 × tidy  rows rendered:  500 subscriptions on the app-wide observable; after ko.removeNode(host)                     0
500 × pure  rows rendered:  500 subscriptions on the app-wide observable; after ko.removeNode(host)                     0
500 × tidy  rows rendered:  500 subscriptions on the app-wide observable; after host.remove() (plain DOM removal)     500
500 × tidy  rows rendered:  500 subscriptions on the app-wide observable; after $(host).remove() (jQuery 1.11.3)      500
```

- **What Knockout releases.** `ko.removeNode`, `ko.cleanNode` and Knockout's own removals (an `if` turning false, a `foreach` row deleted, a component swapped) run the node's dispose callbacks. Each binding's computed is disposed and components get `dispose()`. That releases what Knockout created.
- **What it does not.** It does not release what *your* view model created. The leaky rows create a `ko.computed` in the constructor and never dispose it, so all 500 stay subscribed to the app-wide observable. Each subscription keeps its computed alive for the life of the page, and with it everything the computed's function references; in typical view models that includes the view model itself (`self.x()` inside the function, or `ko.computed(fn, this)`). The same applies to `subscribe()` handles, pubSub handlers (§5) and timers.
- **The fixes.** Either give the view model a `dispose()` that disposes everything its constructor created (tidy), or use a `pureComputed`, which goes to sleep when the binding that read it is disposed (pure).
- **Removal Knockout does not see.** `host.remove()` and jQuery 1.11.3's `$(host).remove()` left 500 of 500 even for the tidy rows, because no dispose callback ever ran. Knockout calls `jQuery.cleanData` when *it* removes a node, but jQuery's removal never calls back into Knockout. The cart uses jQuery in view models for animations (§6), so make sure every removal path ends in Knockout: remove the item from the observable array, or call `ko.removeNode`.

To find leaks on a real page, repeat one interaction several times, such as opening and closing a dialog. Then compare heap snapshots in Chrome DevTools' Memory panel: detached DOM trees that keep growing are the usual sign. In the console, `getSubscriptionsCount()` on a long-lived observable before and after the interaction gives the same answer in one number.

---

## 15. Binding failures, ownership and the `html` sink

`deep/bindings-versions.mjs`.

### 15.1 Reading binding errors

```
applyBindings twice on one element → Error: You cannot apply bindings multiple times to the same element.
a typo in a binding → ReferenceError: Unable to process binding "text: function(){return subtotl }" / Message: subtotl is not defined
ko.dataFor(element) / ko.contextFor(element).$root: {"title":"Cart"} / {"title":"Cart"}
```

Knockout compiles each `data-bind` attribute into one function per binding (`text: function(){return subtotl }`), evaluated with the binding context's properties in scope. The message has two parts: "Unable to process binding" names the binding and shows the compiled expression, and "Message:" is the original error. To debug one, select the element in DevTools and run `ko.contextFor($0)` in the console: `$data`, `$parent`, `$parents` and `$root` show what the expression actually had in scope, and `ko.dataFor($0)` gives the view model directly.

### 15.2 Who owns the children

```
controlsDescendantBindings false → Knockout bound the island's markup
controlsDescendantBindings true  → (empty)
```

Knockout applies an element's bindings first, then walks its descendants. If a binding renders markup in `init` (another framework, a jQuery plugin, a template engine), Knockout then walks that markup and binds any `data-bind` it finds against the **outer** context. Here it filled in `secret` from the page's view model. Returning `{ controlsDescendantBindings: true }` from `init` tells Knockout the subtree is not its business. The cart's `react` binding does not return it (§19.2). Its Preact output carries no `data-bind` attributes, so today the cost is only an extra walk. Markup with `data-bind` in its first render, such as a component built by copying an old template, would be bound by Knockout as well.

### 15.3 The `html` binding, with and without jQuery

The same page is served three times in Chromium: with Knockout alone, and with jQuery 1.11.3 or 3.5.1 loaded first:

```
Knockout alone             html: review → onerror attribute ran 1×, <script> ran 0×; click handlers receive the native PointerEvent
                           html: DOMPurify.sanitize(review) → DOM Great fit! <img src="x">
jQuery 1.11.3 on the page  html: review → onerror attribute ran 1×, <script> ran 1×; click handlers receive a jQuery event (native one in .originalEvent: PointerEvent)
jQuery 3.5.1 on the page   html: review → onerror attribute ran 1×, <script> ran 1×; click handlers receive a jQuery event (native one in .originalEvent: PointerEvent)
```

- `text` sets text content and is safe for any string. `html` parses the string as markup.
- Without jQuery, Knockout parses the string itself. `<script>` elements created that way never run, but event-handler attributes (`onerror`, `onload` and the rest) do, so "it has no script tags" is not a defence.
- With jQuery on the page, Knockout hands the string to `jQuery(node).html(…)`. Knockout looks for `window.jQuery` when it loads and again on `applyBindings`. For strings containing `<script>`, both jQuery 1.11.3 and 3.5.1 leave the `innerHTML` shortcut and evaluate the scripts, which is why the `<script>` ran once. jQuery also changes event bindings: handlers receive a jQuery event, with the native one in `.originalEvent`.
- DOMPurify removed the handler and the script: `Great fit! <img src="x">`.

**In a legacy client:**

- **Sinks:** every `html:` binding is one (messages, totals and promotional panels are typical places). A translation binding that writes with `ko.utils.setHtml`, like a typical `i18nText`, takes the same code path, so it is a sink too.
- **jQuery on the page:** the RequireJS build marks `jquery` as `empty:`, meaning the page provides it. When a server renders only the `knockout` entry of a shared-layout manifest, the surrounding layout decides which jQuery the page has; check `jQuery.fn.jquery` in the console. Old clients often vendor their own copies too (1.11.3 and 1.7.2 are common). Both tested versions execute `<script>` in an `html` binding.

Each of these sinks is safe exactly as long as its value never contains unsanitised content from users, APIs or CMS editors. Auditing them means tracing every value back to its source (exercise 25).

---

## 16. The Knockout builds a legacy estate ends up with

A long-lived estate rarely runs one Knockout. Three builds that commonly appear, plus the current release 3.5.3 for reference, loaded side by side in one process:

```
feature                                                   3.4.0       3.5.0-beta  3.5.1       3.5.3
ko.when                                                   false       true        true        true
let / using bindings                                      false       true        true        true
ko.bindingEvent (childrenComplete / descendantsComplete)  false       true        true        true
ko.options.createChildContextWithAs (its default)         absent      false       absent      absent
$data inside foreach: { data: items, as: 'item' }         item        parent      item        item
  … the same with noChildContext: true                    item        parent      parent      parent
foreach: an item with _destroy: true is                   hidden      shown       shown       shown
  … with ko.options.foreachHidesDestroyed = true          hidden      hidden      hidden      hidden
```

A realistic example of how they spread:

| Where | Knockout |
| --- | --- |
| older apps | 3.4.0 in their lockfiles; their production pages load Knockout from a shared layout package (below) |
| a UI library | declares `^3.5.1` (lockfile 3.5.1), but its RequireJS build and Karma tests map `ko` to a vendored `js/libs/knockout.3.4.1.js`, so its code is built and tested on 3.4.1 |
| the cart app's tests | 3.5.0-beta, forced by Yarn `resolutions` (for example when `knockout.mapping` asks for `^3.1.0`), so even a request for `3.4.0` resolves to the beta |
| the live cart page | Knockout from the shared layout package, which pins 3.4.0 (and `jquery` 3.5.1) after a move to 3.5 caused integration problems |

What that means in practice:

- **Tests and production differ.** Karma tests that load `node_modules/knockout/build/output/knockout-latest.js` run the beta, while the live page runs the shared layout's 3.4.0. So a template or view model that uses anything 3.5-only (`ko.when`, `let`/`using`, `ko.bindingEvent`, `foreach … as` with the beta's `$data`) can pass the tests and fail in production. Search the client for 3.5-only APIs, `as:`, `destroy()` and `_destroy` to learn whether the gap is a current bug or only a trap for new code. Confirm the production version on the live page in the console: `ko.version` if Knockout is a global there, otherwise `require("ko").version` (if the modules ask for it by the id `ko`).
- **`foreach … as`.** On the beta, `as` keeps `$data` as the parent. 3.4.0 and 3.5.1+ make it the item, and on 3.5.1+ `noChildContext: true` gives the beta's behaviour. `foreach` templates without `as` behave the same on every build. The trap is a *new* template that uses `as` and `$data`: the tests (beta) and production (3.4.0) would disagree about it. The release notes explain the history: 3.5.0-beta made `as` skip the child context, and 3.5.0-rc2 restored the old default, removed the global `createChildContextWithAs` option and added the per-binding `noChildContext`.
- **`_destroy` items.** 3.5 stopped hiding items marked `_destroy: true` (which `observableArray.destroy()` sets); the 3.5.0-beta notes give the reason as speed for single known operations such as `push`. Before upgrading, check whether any code calls `destroy()`/`destroyAll()` or sets `_destroy`. For code that does, `ko.options.foreachHidesDestroyed = true` restores the old behaviour.
- **3.5-only APIs.** `ko.when`, `let`/`using` and `ko.bindingEvent` exist on every 3.5 build tested and not on 3.4.0. In an estate like the example, every Knockout that runs in production is a 3.4 build except the test build, so code that leans on them only works in the tests.

---

## 17. RequireJS failure modes

`deep/amd-deep.mjs`. §17.1 runs RequireJS 2.3.8 under Node. The rest runs in Chromium against a small server that can fail the first request for a file, delay it, or serve it.

### 17.1 Circular dependencies

```
a ↔ b with plain factories: a.partner = {"name":"b","aAtDefineTime":"undefined"} → b's factory received a = undefined
c ↔ d with the "exports" dependency: c.partner() = "d", d.partner() = "c" (both read the other LATER, not at define time)
```

In a cycle, RequireJS has to call one factory before the other has finished, so the module still waiting is passed as `undefined`. There is no error and no warning; the bug surfaces later as "cannot read properties of undefined". There are two fixes:

- Depend on the special `exports` module and attach to it instead of returning a value. Both sides then hold the same object, which is filled in by the time anyone calls into it (`c ↔ d` above).
- The RequireJS documentation's alternative: list `require` as a dependency and call `require("a")` inside a function, at call time.

ES modules handle cycles with live bindings instead (topic 14, §3.3 and §3.7).

### 17.2 Anonymous modules and plain script tags

```
§17.2 <script src="anon.js"> next to require.js → uncaught: Mismatched anonymous define() module: function () { return { anonymous: true }; }
       the same file loaded through require(["js/anon"]) → {"anonymous":true}
```

An anonymous `define(factory)` gets its id from the request that loaded the file. Loaded by a plain `<script>` tag, there was no request, so RequireJS throws. In practice this comes from a UMD library, which calls `define` whenever it sees `define.amd`, added to an AMD page by a script tag. That includes a script injected by a tag manager or a third-party snippet. There are two fixes:

- Load the library through `require` (with a `paths` entry if it lives elsewhere).
- Load it before `require.js`, so the UMD wrapper falls back to a global.

### 17.3 Surviving load failures

```
§17.3 paths: { lib: [unreachable CDN, "fallback-copy"] } → {"from":"the local fallback copy"}
       flaky module, first attempt → errback scripterror (Script error for "flaky"…); requests for flaky.js: 1
       require again WITHOUT undef → errback scripterror again; requests for flaky.js: 1 (the failure is cached)
       require.undef("flaky"), then require again → {"loaded":"on the second attempt"}; requests for flaky.js: 2
       a module slower than waitSeconds: 1 → errback timeout: Load timeout for modules: slow
```

- **Fallbacks:** a `paths` entry can be an array, so a page can try a CDN and fall back to a local copy.
- **Errbacks:** an errback (`require(deps, ok, err)`) receives `err.requireType` (`scripterror`, `timeout` and others) and `err.requireModules`.
- **Retries:** after a failure the module id is marked as failed in that context. A second `require` fails again **without making a request** (still 1 request), and only `require.undef(id)` clears it so a retry can fetch the file (2 requests, then success).
- **Timeouts:** `waitSeconds` (7 by default in `require.js`; 0 disables it) turns a hung request into an errback of type `timeout`.

### 17.4 Shims

```
§17.4 a global script without a shim → module value undefined; with shim { exports: "legacyFormat" } → formats 12.5 as $12.50
```

A non-AMD script loaded as a module runs, but defines no module, so its value is `undefined`. `shim` tells RequireJS which global to export (and, with `deps`, what must load first). Legacy clients often shim Preact this way: `shim: { preact: { exports: "preact" } }` in the Grunt RequireJS config.

### 17.5 Mocking with Squire

```
§17.5 Squire: injector.mock("service", fake).require(["widget"]) → "widget shows: a FAKE response"
       a second injector without mocks → "widget shows: REAL network call"; the app's own require(["widget"]) → "widget shows: REAL network call"
```

Squire creates a new RequireJS context per injector, maps the mocked ids to the fakes there, and loads the module under test fresh in that context. A second injector without mocks and the page's own context both still get the real module, so mocks do not leak between tests or into the app. Karma suites of that era use it (`squirejs` ^0.2.1). It plays the role `jest.mock` plays in topic 24, with module ids instead of file paths.

---

## 18. Leaving AMD

`deep/migration.mjs`.

### 18.1 A codemod

```
pubSub.js                45 → 38 lines; comments 7 → 0; export default {
services/cartService.js   33 → 49 lines; comments 2 → 0; import pubSub from "pubSub"; · export default {
same behaviour? AMD module via RequireJS → [3]; converted ES module via import → [3]
```

`@buxlabs/amd-to-es6` rewrites `define([deps], function (a, b) { … return x; })` into imports and `export default x`. Behaviour is the same (the same publish/subscribe test gives `[3]` on both), but every comment was dropped: 7 → 0 in `pubSub.js`. That is by design; its changelog lists "remove: comments support" in 0.13.0. Run a codemod on a branch, put the documentation back by hand, and review the diff line by line. The output also keeps bare module ids (`import pubSub from "pubSub"`), which resolve only with a bundler alias that mirrors the RequireJS `paths` (topic 27, §10); the lab rewrote it to `./pubSub.mjs`.

### 18.2 What bundlers do with `define()`

```
webpack 5 (understands AMD natively): build errors false; running it → ES module entry → AMD pubSub delivered 42
esbuild (no AMD support): bundle contains define( untouched: true; running it → ReferenceError: define is not defined
```

The lab's entry is an ES module that imports the AMD `pubSub`. webpack recognises AMD `define`/`require` (and CommonJS) natively, so AMD and ES modules can live in one bundle while a migration is half done. esbuild leaves `define(...)` untouched, and the bundle threw `ReferenceError: define is not defined` when it ran. With an ESM-first bundler, convert the modules first.

---

## 19. One page, two frameworks

`deep/migration.mjs`.

### 19.1 Sharing state with `useSyncExternalStore`

```
with addDisposeCallback(root.unmount): KO update → DOM "2 in cart", React renders 1, subscriptions on the observable 1
  after ko.removeNode(host): subscriptions 0, a later update still renders the detached badge 0 time(s)
WITHOUT a dispose callback         : KO update → DOM "2 in cart", React renders 1, subscriptions on the observable 1
  after ko.removeNode(host): subscriptions 1, a later update still renders the detached badge 1 time(s)
```

The adapter is two functions. `subscribe` wraps `observable.subscribe` and returns its `dispose`, and `getSnapshot` returns `observable()`. React then re-renders the island whenever the Knockout state changes, without tearing. The island's root must be unmounted when Knockout disposes its node. Without the dispose callback, the subscription stayed (1) and the detached badge rendered again on every later update. That leak grows with every mount.

### 19.2 A typical legacy binding, measured

The lab models a common legacy `react` binding: one function as `init` and `update`, the same registry lookup, `preact.render(preact.h(Component, params), element)`, and a dispose callback per call. It runs that model next to a tidier binding, on the beta build legacy test suites often resolve:

```
legacy binding    before registration "[object Object]" registered + 3 price updates → "$13", 4 renders, 6 dispose callback(s) → 6 unmount call(s) on removal
tidier binding    before registration ""                registered + 3 price updates → "$13", 4 renders, 1 dispose callback(s) → 1 unmount call(s) on removal
```

```js
// the tidier binding: same registry, same params, same Preact
ko.bindingHandlers.react = {
  init(element) {                              // once per element
    ko.utils.domNodeDisposal.addDisposeCallback(element, () => preact.render(null, element));
    return { controlsDescendantBindings: true };
  },
  update(element, valueAccessor) {             // on every change
    const { component, params = {} } = ko.unwrap(valueAccessor());
    const Component = lookupReactComponent(component);
    preact.render(Component ? preact.h(Component, params) : null, element);
  },
};
```

1. **`[object Object]` before registration.** Until the React client has registered `Price`, `lookupReactComponent` returns `null`, and Preact treats a vnode whose type is `null` as a text node and prints its props. A one-off check against `preact@10.21.0`, the lowest version the cart's `^10.21.0` allows, gave the same text as 10.29.8. Whether users see it depends on whether the Knockout template binds before the React client registers. Rendering `null` instead removes the question.
2. **Dispose callbacks pile up.** Knockout calls the function as `init` and immediately again as `update`, so the first bind registers two dispose callbacks, and every later update adds another. After registration and three price updates there were 6, so removal called `preact.render(null, element)` 6 times. Each callback is a closure kept until the element goes away, so a long-lived slot whose params change often keeps accumulating them.
3. **No `controlsDescendantBindings`** (§15.2).

The tidier binding keeps the contract and fixes all three: one dispose callback, empty until registered, and its children are its own.

### 19.3 Reads during render: Preact vs React 18

```
Preact 10 (renders synchronously)    currency("€") → DOM "€10", binding re-ran 1×, currency has 1 subscriber(s)
React 18 createRoot (renders later)  currency("€") → DOM "$10", binding re-ran 0×, currency has 0 subscriber(s)
```

On the beta build again: Preact renders synchronously, *inside* the binding's `update` computed. Every Knockout observable a component reads while rendering is therefore recorded as a dependency of the binding. Code can rely on this without anyone noticing: in the model the price followed `currency` although `currency` is not a param. React 18's `createRoot().render()` schedules the render instead. By the time the component runs, the computed has finished and nothing is recorded, so the price stayed `$10`. Moving the cart's binding from Preact to React would silently drop those implicit dependencies. Make them explicit: pass the value as a param (`params: { currency: currency() }`), or subscribe from React with `useSyncExternalStore` (§19.1).

### 19.4 The registry's update pattern

```
Knockout observable, same object written back → subscribers notified 1× (only primitives are compared for equality)
React useState, mutate + return the same object → 0 re-render(s), DOM "(none)"; then a new object → DOM "Price,StockBadge"
```

On the beta build: the registry adds a component by mutating the current object and writing the same reference back. That works in Knockout, because its default equality check treats only primitives as equal, so any object write notifies. The literal React translation does nothing. React compares with `Object.is`, sees the same object and bails out (0 re-renders, DOM `(none)`). The mutation only shows up when an unrelated update happens to render, which is why the DOM then lists both `Price` and `StockBadge`. When porting Knockout code to React, every "mutate, then write back" must become "copy, then write".

---

## 20. Expert cheat sheet

```
Tracking   deps = what the LAST evaluation read · getDependencies()/getDependenciesCount() · peek() · ko.ignoreDependencies(fn)
           ko.computed holds its subscriptions until dispose() · pureComputed subscribes only while it has subscribers · isActive() ≠ awake
           diamonds glitch when synchronous (10/2 → 20/2 → 20/3) · ko.options.deferUpdates = true at START-UP (existing ones ignore it)
           each binding = its own computed; init is untracked · subscribers run in subscription order · "beforeChange" gives the old value
Arrays     arrayChange: added/deleted + moved (old index on added, new index on deleted), compared with === · foreach keeps nodes for
           the same objects only · a refetch rebuilds every row: merge by key · one push(...items) = one notification
           jsdom timings mislead: measure in a browser (reverse 196.3 ms jsdom vs 4.7 ms Chromium)
Memory     ko.removeNode/cleanNode → dispose callbacks · element.remove() and $(el).remove() skip them · dispose() what the VM created
           leak check: getSubscriptionsCount() on long-lived observables before/after · DevTools heap snapshots
Bindings   "Unable to process binding … Message: …" · ko.contextFor($0) / ko.dataFor($0) · controlsDescendantBindings for foreign markup
           html: and i18nText: attributes run without jQuery; <script> runs too with jQuery 1.11.3/3.5.1 · DOMPurify.sanitize · jQuery handlers get jQuery events
Versions   production: 3.4.0 (shared layout pin; cart page and other apps) · 3.4.1 vendored in a content UI library · cart TESTS: 3.5.0-beta
           (Yarn resolutions) → 3.5-only code passes tests, fails live · confirm with ko.version or require("ko").version
           beta: `as` keeps $data = parent · 3.5+: _destroy items shown (foreachHidesDestroyed) · ko.when/let/using/bindingEvent: 3.5+
RequireJS  cycles → undefined (use "exports" or a lazy require) · anonymous define via <script> → mismatch · paths: [cdn, local]
           errback err.requireType scripterror | timeout · failures are cached: require.undef(id) before retrying · waitSeconds 7
           shim { exports } for globals · Squire = one fresh context per injector (no leaks between tests)
Migration  amd-to-es6 drops comments (by design since 0.13.0) · webpack bundles AMD + ESM, esbuild does not
           useSyncExternalStore(subscribe → dispose, getSnapshot → obs()) + unmount on KO disposal
           cart binding: h(null) → "[object Object]", +1 dispose callback per update · Preact records render-time reads, React 18 does not
           KO "mutate + write the same object" notifies; React useState bails out (Object.is)
```

---

## 21. Expert exercises

21. **Glitch audit.** Find (or write) a computed in a legacy client that reads two values derived from the same source, rebuild that shape as a diamond in jsdom, and show whether it can glitch. Then write up whether switching on deferred updates for the whole client would be safe, and which tests would need `ko.tasks.runEarly()`.
22. **Subscription census.** Write a helper that walks a view model, finds every observable (`ko.isObservable`), and reports `getSubscriptionsCount()` for each. Run it before and after mounting and removing a component 50 times, and make it fail when any count only grows.
23. **Merge, don't replace.** Write `mergeById(observableArray, freshItems, update)` that keeps existing objects, updates their observables, inserts new ones and removes missing ones with one notification. Prove with §13.2's node counting that a refetch reuses every row, and measure it in Chromium.
24. **Leak test.** Mount and remove 100 components that subscribe through `src/amd/pubSub.js`. Assert zero handlers after `ko.removeNode` and show the test failing with `$(el).remove()`. Then write the rule your team should follow for animations that remove rows.
25. **`html` sink audit.** Trace each of the cart's 10 `html:` bindings, and the `i18nText` binding, to its source (translation file, API, server-formatted string) and classify it as trusted or not. For any that is not, write a `safeHtml` binding that runs DOMPurify, plus a Chromium test proving a payload with `<script>` and `onerror` does nothing with jQuery 3.5.1 present.
26. **Align tests with production.** In the §16 example the tests run 3.5.0-beta while the page runs the shared layout's 3.4.0. Write the checklist for running the Karma suite on 3.4.0 (and, later, for moving everything to 3.5.3):
    - the version table's changes,
    - grep patterns that find affected templates,
    - how to run the Karma suite against 3.5.3 through Yarn `resolutions`,
    - how to confirm which Knockout production actually runs.
27. **RequireJS resilience.** Give `src/amd/app.js` a CDN-with-fallback `paths` entry and an errback that retries once after `require.undef`. Simulate the failure with the lab server's `failFirst` option and assert the app still boots with exactly two requests.
28. **A codemod that keeps comments.** Wrap `@buxlabs/amd-to-es6` so leading comments from the original file are re-attached to the converted imports and exports (parse both with a parser that keeps comments). Test it on every file in `src/amd` and show that behaviour and comment counts survive.
29. **Fix the bridge.** Write the tidier `react` binding as a patch against the §19.2 model binding. Add a jsdom test proving four things:
    - nothing renders before registration,
    - one dispose callback remains after 10 updates,
    - Knockout leaves the children alone,
    - every Knockout value the component reads arrives as a param.
30. **Strangle one component.** Pick one leaf component in the cart, such as the urgency tag, and write its React version reading the Knockout state it needs through `useSyncExternalStore`. Mount it through the tidier binding, and list every pubSub topic and observable that must keep working for the Knockout side until the last consumer moves.

---

## Further reading

- Knockout 3.5.0-beta release notes (`as` without a child context, `foreach` showing destroyed items): https://github.com/knockout/knockout/releases/tag/v3.5.0-beta
- Knockout 3.5.0-rc2 release notes (`noChildContext`, the `as` default restored): https://github.com/knockout/knockout/releases/tag/v3.5.0-rc2
- Knockout, computed dependency tracking: https://knockoutjs.com/documentation/computed-dependency-tracking.html
- Knockout, pure computed observables: https://knockoutjs.com/documentation/computed-pure.html
- Knockout, deferred updates: https://knockoutjs.com/documentation/deferred-updates.html
- Knockout, custom bindings that control descendant bindings: https://knockoutjs.com/documentation/custom-bindings-controlling-descendant-bindings.html
- Knockout, custom disposal logic: https://knockoutjs.com/documentation/custom-bindings-disposal.html
- RequireJS common errors (mismatched anonymous define, timeouts, script errors): https://requirejs.org/docs/errors.html
- RequireJS API (errbacks, `paths` fallbacks, `require.undef`, circular dependencies): https://requirejs.org/docs/api.html
- jQuery `.html()` (its note on scripts in HTML strings): https://api.jquery.com/html/
- DOMPurify: https://github.com/cure53/DOMPurify
- React `useSyncExternalStore`: https://react.dev/reference/react/useSyncExternalStore
- Preact API reference (`render`, `h`): https://preactjs.com/guide/v10/api-reference/
- webpack module methods, AMD section: https://webpack.js.org/api/module-methods/#amd
- @buxlabs/amd-to-es6: https://github.com/buxlabs/amd-to-es6

## Further reading (foundations)

- Knockout documentation: https://knockoutjs.com/documentation/introduction.html
- Knockout component docs: https://knockoutjs.com/documentation/component-overview.html
- RequireJS API: https://requirejs.org/docs/api.html · optimizer: https://requirejs.org/docs/optimization.html
- AMD spec: https://github.com/amdjs/amdjs-api/blob/master/AMD.md
- requirejs/text plugin: https://github.com/requirejs/text
- knockout-mapping: https://github.com/crissdev/knockout-mapping
- Squire.js (AMD mocking): https://github.com/iammerrick/Squire.js
- Strangler fig pattern (Fowler): https://martinfowler.com/bliki/StranglerFigApplication.html
