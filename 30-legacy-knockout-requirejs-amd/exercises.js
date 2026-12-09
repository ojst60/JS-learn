// =====================================================================
// 30. EXERCISES. Node-runnable stubs: `import "./setup-dom.js"` first, then require knockout as check.js does.
// Run: node exercises.js        Descriptions in README.md §11; expert exercises in §21.
// =====================================================================
import "./setup-dom.js";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const ko = require("knockout");
void ko;

// ===================== BEGINNER =====================
// 1. Make a view model with firstName/lastName observables and a fullName pureComputed; prove fullName updates,
//    then make fullName WRITABLE so writing "Ada Lovelace" sets both parts.
// 2. Bind a template with text/value/visible/click for a quantity stepper (-/+ buttons, min 1, max 10); test it
//    with ko.utils.triggerEvent and .click() like check.js.
// 3. observableArray: add 5 items, remove by predicate, sort with sorted(), and record arrayChange notifications.
//    Explain in a comment the difference between items.sort() and items.sorted().
// 4. Write the same stepper as a component registered with ko.components.register and used as <qty-stepper params="...">.
// 5. Read src/amd/components/removeItem/removeItem.js and list: its AMD dependencies, what
//    `params` contains, every observable, every pubSub topic published or subscribed. Write it as a comment.
// 6. Translate the removeItem component in src/amd into an ESM + React function component (no Knockout). Which
//    concepts map to what? (observable → useState, computed → useMemo/derived, click binding → onClick, dispose → effect cleanup)

// ===================== INTERMEDIATE =====================
// 7. Write a custom binding `fadeVisible` (init sets display from the value, update toggles a class and sets
//    display after a timeout); add a dispose callback that clears the timer. Test the timer is cleared on removal.
// 8. Dependency bugs: write a computed that writes to an observable it also reads; observe what Knockout does
//    (it does NOT loop forever: find out why by reading about ko.computed and `isSleeping`/re-entrancy).
// 9. The real pubSub (cart) has no unsubscribe. Write a test that creates and destroys 100 removeItem components
//    with the original design and counts live subscribers; then with the fixed design in src/amd/pubSub.js.
// 10. Add a `json!` dependency to itemList (a config with maxQuantity) and show it both in the dev loader and
//     inlined in the optimizer bundle (amd-demo.js prints module ids).
// 11. Write a `shim` config for a non-AMD library: create src/amd/lib/legacyGlobal.js that sets window.Legacy = {...}
//     and load it with requirejs.config({ shim: { legacyGlobal: { exports: "Legacy" } } }).
// 12. Mock with contexts: in amd-demo.js, add a second mock (pubSub spy) in the "with-mock" context and assert
//     the component publishes "cart:item:removed" with the right id.
// 13. Templates: use the `template` binding with a named <script type="text/html"> template and `foreach`;
//     then the same with `data` and `if`. Compare with components.
// 14. knockout-mapping: map the cart JSON with `key` for items and `ignore` for a computed field; update twice and
//     prove item identity is preserved; then show what happens WITHOUT `key`.

// ===================== ADVANCED =====================
// 15. Strangler fig: in the AMD app, replace the itemList's total line with a React component through the
//     `react` binding (check.js §9) while the list stays in Knockout. Verify both update after a removal.
// 16. Reverse bridge: make the React Price component dispatch an "price:clicked" event through the event bus that a
//     Knockout view model subscribes to and reflects in the DOM.
// 17. Performance: build an observableArray of 2,000 items bound with foreach; measure replacing the whole array
//     vs. splicing a change; then add `deferred: true` via ko.options.deferUpdates = true and measure again.
// 18. Memory: create and remove 500 components with subscriptions; use --expose-gc and process.memoryUsage() to
//     show leaked vs. disposed handlers (hint: a subscription stored on the view model and disposed in dispose()).
// 19. Write a RequireJS → ESM migration script: for every src/amd/*.js, turn define([...], function (...) {}) into
//     import statements and an export default. Handle text! by importing ?raw or reading the file at build time.
//     (This is how a legacy client gets moved to webpack/Vite incrementally.)
// 20. Testing in the real stack: read the Karma docs and a Karma + RequireJS example config; write
//     a one-page explanation of how Karma + Jasmine + RequireJS + Squire load and run a spec, and what the
//     Jest/Testing Library equivalent of each piece is.

console.log("30 exercises: see comments; add code below each as you implement them");
