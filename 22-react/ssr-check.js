// =====================================================================
// Server-side render checks: proves components render the right markup
// from props, with no browser. This is exactly what an SSR server does
// (topic 26) and the simplest way to unit-test pure rendering.
// Run: node ssr-check.js   (after node build.js)
// =====================================================================
import assert from "node:assert/strict";
import { format } from "node:util";

const React = (await import("react")).default;
const { renderToString } = await import("react-dom/server");
const { StaticRouter } = await import("react-router-dom/server.js");   // Node ESM needs the extension here
const mod = await import("./dist/components.cjs");
const C = mod.default ?? mod;
const h = React.createElement;

let passed = 0;
function check(label, html, ...needles) {
  for (const n of needles) assert.ok(html.includes(n), `${label}: expected to find ${JSON.stringify(n)} in\n${html}`);
  passed++;
  console.log(`✔ ${label}`);
}

// Props → markup
check("Greeting renders props and children",
  renderToString(h(C.Greeting, { name: "Ada", excited: true }, "welcome")),
  "Hello, ", "Ada", "!", 'class="extra"', "welcome");
check("Greeting default prop", renderToString(h(C.Greeting, { name: "Linus" })), "Linus", ".");

// PropTypes warn in development (captured from console.error)
{
  const errors = [];
  const original = console.error;
  console.error = (...args) => errors.push(format(...args));   // React logs with %s placeholders; format() expands them
  renderToString(h(C.Greeting, { name: 42 }));
  console.error = original;
  assert.ok(errors.some(e => e.includes("Failed prop type") && e.includes("name")), "expected a PropTypes warning");
  passed++;
  console.log("✔ PropTypes warning emitted for name={42}");
}

// Initial state renders
check("Counter initial", renderToString(h(C.Counter, { initial: 7 })), ">7<", "odd");
check("TodoList initial", renderToString(h(C.TodoList, { initialTodos: [{ id: 1, text: "Read", done: true }] })), "Read", "0 left", 'class="done"');
check("Cart initial", renderToString(h(C.Cart)), "Total: $0.00");

// Reducer is a pure function: test it with no React at all
{
  let s = C.initialCart;
  s = C.cartReducer(s, { type: "add", item: { sku: "A", name: "Novel", price: 20 } });
  s = C.cartReducer(s, { type: "add", item: { sku: "A", name: "Novel", price: 20 } });
  s = C.cartReducer(s, { type: "discount", percent: 10 });
  assert.equal(s.items[0].qty, 2);
  assert.equal(C.cartTotal(s), 36);
  assert.throws(() => C.cartReducer(s, { type: "nope" }), /Unknown action/);
  passed++;
  console.log("✔ cartReducer pure logic");
}

// Context
check("Context value reaches consumer",
  renderToString(h(C.ThemeProvider, { initial: "dark" }, h(C.ThemedBox))),
  'data-theme="dark"', "dark");
assert.throws(() => renderToString(h(C.ThemedBox)), /inside <ThemeProvider>/);
passed++;
console.log("✔ useTheme throws without provider");

// Memo list
check("ExpensiveList renders rows", renderToString(h(C.ExpensiveList)), "Item 0", "showing 30");

// Router on the server: StaticRouter with a fixed location
check("Route /users/42", renderToString(h(StaticRouter, { location: "/users/42" }, h(C.AppRoutes))), "User 42");
check("Route 404", renderToString(h(StaticRouter, { location: "/nope" }, h(C.AppRoutes))), "Not found");

// TypeScript component compiled by esbuild
check("TypedCounter", renderToString(h(C.TypedCounter, { label: "Typed", initial: 5 })), "Typed", 'value="5"');
check("Generic List", renderToString(h(C.List, { items: ["a", "b"], keyOf: s => s, renderItem: s => h("em", null, s) })), "<em>a</em>", "<em>b</em>");

// Effects do NOT run during SSR
{
  C.effectLog.mounted = 0;
  renderToString(h(C.Clock));
  assert.equal(C.effectLog.mounted, 0);
  passed++;
  console.log("✔ useEffect does not run on the server");
}

console.log(`\nSSR checks passed: ${passed}`);
