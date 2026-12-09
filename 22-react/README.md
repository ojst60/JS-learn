# 22. React

**What you will learn:** how React turns components and state into a UI, JSX, props and PropTypes, state and events, effects and cleanup, refs, context, reducers, custom hooks, the rendering model and when to optimize, error boundaries, portals, code splitting, routing with react-router, data fetching, server-side rendering and hydration, styling, accessibility, React with TypeScript, and how to read legacy class components. This topic is built around the patterns real codebases actually use (React 17/18, function components with hooks, PropTypes, CSS modules, react-router 6, SSR with Express).

**Prerequisites:** topics 01–21.

**Files:**

| File | Purpose |
|------|---------|
| `src/components/*.jsx` | one component per concept; every example in these notes lives here |
| `src/hooks/*.js` | `useFetch`, `useDebounce`, `useLocalStorage` |
| `src/typed/TypedCounter.tsx` | TypeScript components |
| `src/App.jsx`, `src/main.jsx`, `index.html` | the browser demo |
| `src/exercises.jsx` | your exercises, rendered on the demo page |
| `build.js` | esbuild bundling (dev and `--prod`) |
| `ssr-check.js` | renders components to HTML strings in Node and asserts on them |
| `behaviour-check.js` | a real DOM (jsdom) + real events: clicks, typing, effects, portals, routing |
| `index.js` | runs build + both checks + type-check + the expert lab |
| `deep/lab.jsx`, `deep/run-lab.mjs` | the expert lab (§25–§33): bundled with esbuild and run in jsdom with React's development build |

**How this topic is organised:** §1–§24 are the foundations, with their own cheat sheet and exercises. §25–§34 are the expert layer: StrictMode double invocation, batching and `flushSync`, exact effect order, identity (keys and components defined inside components), memoization measured, transitions and deferred values, streaming SSR and hydration, the Profiler and `useSyncExternalStore`, and how to think about state.

**Setup, once:**

```
cd 22-react
npm install
node index.js        # build, 14 SSR assertions, 11 behaviour scenarios, tsc
npm run serve        # then open the URL and poke at everything with DevTools open
```

---

## 1. What React is

React is a library for building user interfaces out of **components**: functions that take **props** and return a description of UI (**JSX**). You describe *what* the UI should look like for a given state; React works out *how* to update the DOM. That is the whole idea: **UI = f(state)**.

Three concepts carry everything:

1. **Components** compose. A page is a tree of components, each responsible for one piece.
2. **State** is data that changes over time. When state changes, React re-renders the component (calls the function again) and updates only the DOM that differs.
3. **One-way data flow.** Data goes down the tree as props; events go up as callbacks. There is no two-way binding.

React itself (`react`) is renderer-agnostic. `react-dom` renders to the browser DOM, `react-dom/server` to HTML strings, React Native to mobile views. **Preact** is a 4 KB reimplementation of the same API (many performance-sensitive sites use it, with `preact/compat` aliasing `react`). **Next.js** is a framework around React that adds routing, SSR, and bundling.

---

## 2. Setup and tooling

JSX is not JavaScript; a compiler turns `<div>` into function calls. Options: Babel (`@babel/preset-react`, what your Webpack builds use), esbuild (this topic), SWC, Vite, or `tsc` with `"jsx": "react-jsx"`.

Two JSX **runtimes**:

- **Classic**: `<div/>` → `React.createElement("div")`, so every file needs `import React from "react"`. Older code.
- **Automatic** (React 17+): `<div/>` → `_jsx("div")` imported automatically from `react/jsx-runtime`. No React import needed. Configure with `jsx: "automatic"` (esbuild), `runtime: "automatic"` (Babel), `"jsx": "react-jsx"` (tsc).

Mounting:

```jsx
import { createRoot } from "react-dom/client";
createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
```

`createRoot` is React 18; the React 17 form was `ReactDOM.render(<App/>, el)` and you'll see it in older repos. **StrictMode** (development only) renders every component twice and runs effects twice (mount → unmount → mount) to expose impure render logic and missing cleanups. It changes nothing in production.

**Development vs production builds:** `process.env.NODE_ENV` selects them. Development has PropTypes checks, warnings, and readable errors (1 MB here); production is minified with checks stripped (~150 KB). Run `npm run build:prod` to compare. Shipping a dev build is a classic mistake.

**React DevTools** (browser extension): inspect the component tree, props, state, hooks, and profile renders.

---

## 3. JSX

JSX is syntax for `createElement` calls. The rules:

```jsx
const el = (
  <section className="card" id={id} style={{ color: "red", fontSize: 14 }}>   {/* attributes are camelCase props; style is an object */}
    <h2>{title.toUpperCase()}</h2>                   {/* any expression inside { } */}
    {subtitle && <p>{subtitle}</p>}                  {/* conditional: && (careful with 0), or ternary */}
    {items.length === 0 ? <Empty /> : <List items={items} />}
    <ul>
      {items.map(item => <li key={item.id}>{item.name}</li>)}   {/* lists need keys */}
    </ul>
    <label htmlFor="q">Search</label>                {/* for → htmlFor, class → className, tabindex → tabIndex */}
    <input id="q" onChange={handleChange} />         {/* events: onClick, onChange, onSubmit… camelCase, pass a function */}
    <>fragment: groups children without a wrapper element</>
  </section>
);
```

- A component returns **one** root element (or a fragment `<>…</>`, or an array, or `null` to render nothing).
- Tags must be closed: `<img />`, `<br />`.
- Component names are **capitalized** (`<Greeting />`); lowercase means a DOM tag.
- `{}` takes expressions, not statements: no `if`, no `for`. Use `&&`, `? :`, `.map`, or compute above the `return`.
- **Gotcha:** `{count && <Badge/>}` renders `0` when count is 0. Write `{count > 0 && …}`.
- Booleans, `null`, `undefined` render nothing; strings and numbers render as text; arrays render their items.
- Text is escaped automatically: `{userInput}` is safe. `dangerouslySetInnerHTML={{ __html: html }}` is not; it's the `innerHTML` of React (each use needs sanitized input, see `xss-filters`).
- Comments inside JSX: `{/* like this */}`.

---

## 4. Components and props

```jsx
function Greeting({ name, excited = false, children }) {     // props object, destructured, with a default
  return <p>Hello, {name}{excited ? "!" : "."} {children}</p>;
}
<Greeting name="Ada" excited>welcome</Greeting>              // excited={true} implied; children = "welcome"
```

- Props are **read-only**. A component never mutates its props; it asks the parent to change via a callback.
- `children` is whatever is between the tags: text, elements, functions, anything.
- Default values: destructuring defaults (`excited = false`). The older `Component.defaultProps = {}` works on class components and is **deprecated for function components** (warning in 18.3, removed in 19). Older codebases still use it; migrate when you touch them.
- **Composition over configuration**: pass components as props or children (`<Modal footer={<Buttons/>}>`) rather than adding boolean flags.
- One component per file, `index.jsx` inside a folder named after the component, is a common convention.

### PropTypes

Runtime checks of props in development builds, from the `prop-types` package. A `console.error` is logged on mismatch; nothing happens in production.

```jsx
import PropTypes from "prop-types";
Greeting.propTypes = {
  name: PropTypes.string.isRequired,
  excited: PropTypes.bool,
  children: PropTypes.node,                              // anything renderable
  onSelect: PropTypes.func,
  user: PropTypes.shape({ id: PropTypes.number.isRequired, email: PropTypes.string }),
  items: PropTypes.arrayOf(PropTypes.string),
  size: PropTypes.oneOf(["s", "m", "l"]),
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  element: PropTypes.element,                            // a React element specifically
  anything: PropTypes.any,
};
```

653 of your files use them. In TypeScript files, an interface does the job at compile time and PropTypes become redundant (§20). Both coexist during migrations.

---

## 5. State and events

### `useState`

```jsx
const [count, setCount] = useState(0);            // [current value, setter]; argument is the initial value
const [user, setUser] = useState(() => expensiveInit());   // lazy initializer: runs once
setCount(5);                                      // replace
setCount(c => c + 1);                             // functional update: based on the latest value
```

Mental model: **each render is a snapshot**. `count` is a constant within one render. `setCount` does not change it; it schedules a new render where `count` has the new value. Consequences:

- Logging `count` right after `setCount` shows the old value.
- Two `setCount(count + 1)` in one handler add 1, not 2 (same snapshot). Use the functional form.
- Updates inside event handlers are **batched** (one render for many setters), including inside promises and timeouts since React 18.
- State must be treated as **immutable**: replace objects/arrays (`setItems([...items, x])`, `setUser({ ...user, name })`), never mutate (`items.push(x)` does not trigger a render and corrupts snapshots).

### Derived state and lifting state up

Don't store what you can compute: `const total = items.reduce(...)` in render, not a `total` state kept in sync by hand. If two components need the same state, move it to their closest common parent and pass it down ("lifting state up"); a child that needs to change it receives a callback.

### Events

```jsx
<button onClick={() => setOpen(true)}>…</button>
<button onClick={handleClick}>…</button>            // pass the function, don't call it: onClick={handleClick()} is a bug
<form onSubmit={e => { e.preventDefault(); submit(); }}>
<input onChange={e => setText(e.target.value)} />   // onChange fires on EVERY keystroke (unlike the DOM's change event)
```

React events are `SyntheticEvent` wrappers with the same API as DOM events (`preventDefault`, `stopPropagation`, `target`, `key`). They are attached once at the root and delegated.

### Forms: controlled vs uncontrolled

- **Controlled**: React state is the source of truth. `value={text}` + `onChange`. Every keystroke renders. Needed for validation-as-you-type, formatting, disabling submit.
- **Uncontrolled**: the DOM holds the value; read it with a ref or `FormData` on submit. Less code for simple forms.

Checkboxes use `checked`/`onChange`; selects use `value` on the `<select>`; textareas use `value`. A `value` without `onChange` makes a read-only field (and a warning); use `defaultValue` for an uncontrolled initial value.

---

## 6. Effects

`useEffect(setup, deps)` runs `setup` **after** the component has rendered and the DOM is updated. Use it to synchronize with things outside React: timers, subscriptions, network requests, the document title, third-party widgets, analytics.

```jsx
useEffect(() => {
  const id = setInterval(tick, 1000);          // setup
  return () => clearInterval(id);              // cleanup: before the next setup, and on unmount
}, [tick]);                                    // dependencies: re-run when any of these change
```

Dependency array semantics:

| `deps` | Runs |
|--------|------|
| omitted | after every render |
| `[]` | after the first render only (and cleanup on unmount) |
| `[a, b]` | after the first render and whenever `a` or `b` changed (`Object.is`) |

**Every value from the component scope that the effect reads must be in the array.** The `react-hooks/exhaustive-deps` ESLint rule enforces this. Lying to it causes stale closures (the effect sees old values).

Patterns:

```jsx
// Fetch with cancellation (see hooks/useFetch.js)
useEffect(() => {
  const controller = new AbortController();
  fetch(url, { signal: controller.signal }).then(…).catch(e => { if (e.name !== "AbortError") setError(e); });
  return () => controller.abort();             // prevents setting state for a stale request (race condition)
}, [url]);

// Subscribe / unsubscribe
useEffect(() => { el.addEventListener("scroll", onScroll); return () => el.removeEventListener("scroll", onScroll); }, [onScroll]);

// Sync document title
useEffect(() => { document.title = `${count} items`; }, [count]);
```

**You might not need an effect.** Transforming data for rendering → compute in render (or `useMemo`). Responding to a user event → do it in the handler. Resetting state when a prop changes → use a `key` on the component. Effects are for external systems, not for "run code when X changes" in general.

`useLayoutEffect` runs synchronously after DOM mutation and before paint: for measuring layout. Rare.

Async effects: the setup function cannot be `async` (it must return the cleanup, not a promise). Define an inner async function and call it, or use `.then`.

---

## 7. Refs

`useRef(initial)` returns `{ current }`, which persists across renders and **does not trigger a render when changed**.

Two uses:

1. **DOM access**: `<input ref={inputRef} />` then `inputRef.current.focus()`. Available after mount (in effects and handlers, not during render).
2. **Mutable instance values**: timer ids, previous values, "has mounted" flags, anything you need to keep but not display.

`forwardRef` lets a parent pass a ref to a child's inner DOM node; `useImperativeHandle` exposes a custom handle (`{ focus, clear }`) instead of the raw node. In React 19, `ref` is a normal prop and `forwardRef` is no longer needed.

Callback refs (`ref={el => …}`) run when the node mounts/unmounts; useful for measuring.

---

## 8. Context

Context passes a value to all descendants without props at every level. For "global-ish" data: theme, locale, current user, feature flags, a store.

```jsx
const ThemeContext = createContext(null);
function ThemeProvider({ children }) {
  const [theme, setTheme] = useState("light");
  const value = useMemo(() => ({ theme, toggle: () => setTheme(t => t === "light" ? "dark" : "light") }), [theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}
```

- **Every consumer re-renders when the provider's value changes.** Memoize the value object, split frequently-changing values into separate contexts, or keep heavy state in a store (Redux, topic 23).
- Wrap `useContext` in a custom hook with a missing-provider check. 87 of your files use context; the hook wrapper is the pattern worth copying.
- Context is not a state manager; it's a transport. Pair it with `useReducer` for small apps; use Redux/Zustand for large ones.

---

## 9. `useReducer`

For state with several related fields and well-defined transitions.

```jsx
function reducer(state, action) {
  switch (action.type) {
    case "add":    return { ...state, items: [...state.items, action.item] };
    case "remove": return { ...state, items: state.items.filter(i => i.id !== action.id) };
    default:       throw new Error(`Unknown action ${action.type}`);
  }
}
const [state, dispatch] = useReducer(reducer, initialState);
dispatch({ type: "add", item });
```

The reducer is a **pure function**, testable with no React (see `ssr-check.js`). Actions are plain objects, ideally a discriminated union in TypeScript. This is Redux's model in miniature; topic 23 scales it up.

---

## 10. Custom hooks and the rules of hooks

A custom hook is a function whose name starts with `use` and that calls other hooks. It extracts stateful logic for reuse: `useFetch`, `useDebounce`, `useLocalStorage`, `useMediaQuery`, `useOnClickOutside`, `usePrevious`. A hook shares **logic**, not state: each component calling it gets its own state.

**Rules of hooks** (enforced by `eslint-plugin-react-hooks`):

1. Call hooks only at the **top level** of a component or custom hook. Not inside conditions, loops, or nested functions, so the call order is identical every render (React identifies hooks by order).
2. Call hooks only from **React functions**: components or other hooks.

Stable identities matter: a hook option like `fetchImpl` must not be a new function every render, or an effect that depends on it loops. Define defaults outside, or wrap in `useCallback`.

---

## 11. Rendering and performance

### How rendering works

1. **Trigger**: initial mount, or a state change (`setState`, `dispatch`, context change, parent re-render).
2. **Render**: React calls the component function (and its children, recursively). This must be pure: no side effects.
3. **Commit**: React diffs the new element tree against the previous one ("reconciliation") and applies the minimal DOM changes. Then effects run.

**A component re-renders when its state changes, its context changes, or its parent re-renders.** Props changing is a consequence of the parent re-rendering, not the cause. Re-rendering is cheap by default; the DOM is only touched where output differs.

### When and how to optimize

Measure first (React DevTools Profiler). Then:

- **`memo(Component)`**: skip re-rendering when props are shallowly equal. Only helps if props actually stay equal, which needs stable callbacks and objects.
- **`useCallback(fn, deps)`**: a function with stable identity across renders, so `memo` children and effect dependencies don't see a "new" function every time.
- **`useMemo(() => compute(), deps)`**: cache an expensive computation or an object/array identity.
- **Keys**: a changed `key` remounts a component (resets state). Stable keys keep list items' state attached to the right data.
- **Code splitting**: `lazy(() => import("./Big"))` + `<Suspense fallback>` loads a component's chunk on first render. Route-level splitting is the standard win. With SSR, `@loadable/component` (29 of your files) handles the server side; `lazy` alone can't.
- **Virtualize** long lists (react-window / TanStack Virtual).
- Keep state **as local as possible**; a keystroke in a search box should not re-render the whole page.

Premature `useMemo`/`useCallback` everywhere adds cost and noise. Use them where a profiler shows a problem or where identity matters for correctness (effect deps, memoized children). React 19's compiler automates much of this.

**Gotcha:** default parameter values like `items = []` or `onSelect = () => {}` create a new value each render and silently defeat `memo`/`useMemo`. Hoist constants outside the component (see `ExpensiveList.jsx`).

### Reconciliation details that matter

- Elements of a different type at the same position are torn down and recreated (state lost).
- Same type, same position: updated in place, state kept.
- In lists, `key` tells React which item is which across renders. Index keys break when items reorder, insert, or delete.

---

## 12. Error boundaries

A thrown error during render unmounts the whole tree by default. An **error boundary** catches errors in its subtree and renders a fallback. It must be a **class component** implementing `static getDerivedStateFromError` (what to render) and/or `componentDidCatch` (side effects: report to New Relic/Sentry).

Boundaries catch render errors, lifecycle errors, and errors in constructors of children. They do **not** catch errors in event handlers (use try/catch), async code, SSR, or the boundary itself. Place them around routes, widgets, and anything third-party so one failure doesn't blank the page. Give them a `reset` path.

---

## 13. Portals

`createPortal(children, domNode)` renders children into a different DOM container while keeping them in the React tree. Modals, tooltips, dropdowns, toasts: anything that must escape `overflow: hidden` or stacking contexts. React events bubble through the React tree, so a click inside a portal still reaches the parent component's handlers (not the DOM ancestors'). Remember keyboard handling (Escape), focus management, and `aria-modal`.

---

## 14. Reading class components (legacy)

38 of your files still use classes. You need to read them and occasionally convert them.

```jsx
class Clock extends React.Component {
  state = { now: new Date() };                                     // state object (merged on setState)
  componentDidMount() { this.id = setInterval(() => this.setState({ now: new Date() }), 1000); }   // ≈ useEffect setup with []
  componentDidUpdate(prevProps) { if (prevProps.tz !== this.props.tz) this.refresh(); }               // ≈ effect with [tz]
  componentWillUnmount() { clearInterval(this.id); }                 // ≈ effect cleanup
  handleClick = () => this.setState(s => ({ count: s.count + 1 })); // arrow field to keep `this` (topic 11 §7.6)
  render() { return <time onClick={this.handleClick}>{this.state.now.toLocaleTimeString()}</time>; }
}
```

- `this.props`, `this.state`, `this.setState(partial | fn)` (merges shallowly; async).
- `static getDerivedStateFromProps`, `shouldComponentUpdate` (≈ `memo`), `PureComponent` (shallow prop/state compare).
- Older code-sharing patterns: **higher-order components** (`withRouter(Component)`, `connect(mapState)(Component)`) and **render props** (`<Mouse render={pos => …} />`). Hooks replaced both; you'll meet them in Redux `connect` (96 files) and old router code.
- Deprecated lifecycles (`componentWillMount`, `componentWillReceiveProps`) are warnings; don't add new ones.

Convert when you touch them: `state` → `useState`/`useReducer`, lifecycles → effects, `this.handle = () =>` → inner functions, HOCs → hooks (`useSelector`, `useParams`).

---

## 15. Routing with react-router (v6)

```jsx
import { BrowserRouter, Routes, Route, Link, NavLink, Outlet, useParams, useNavigate, useLocation, useSearchParams } from "react-router-dom";

<BrowserRouter>                                       // uses the History API; the server must serve index.html for every path
  <Routes>
    <Route path="/" element={<Layout />}>             // nested: Layout renders <Outlet /> where children go
      <Route index element={<Home />} />
      <Route path="users" element={<Users />} />
      <Route path="users/:id" element={<User />} />   // params: useParams().id
      <Route path="*" element={<NotFound />} />
    </Route>
  </Routes>
</BrowserRouter>
```

- `Link`/`NavLink` render `<a>` with client-side navigation (NavLink adds an `active` class). `useNavigate()` navigates programmatically. `useLocation()` gives the current URL. `useSearchParams()` reads/writes the query string.
- Routers: `BrowserRouter` (apps), `HashRouter` (static hosting without server config; the demo uses it), `MemoryRouter` (tests), `StaticRouter` (SSR; `ssr-check.js` uses it).
- v6.4+ "data routers" (`createBrowserRouter`, loaders, actions) and v7 are the newer API; the component API above is what most of your code uses. Code-split per route with `lazy`.

---

## 16. Data fetching

The hand-rolled pattern (`useFetch`): state machine `idle → loading → success | error`, effect with `AbortController` cleanup, render by status. Model the statuses explicitly (a discriminated union) rather than juggling `loading`/`error`/`data` booleans that can contradict each other.

Problems the naive pattern leaves you with: no caching, no deduplication, no retries, refetching on every mount, waterfalls. Libraries solve these: **TanStack Query** (React Query) and **SWR** manage caching, background refresh, and status for you; Redux Toolkit Query does the same inside Redux (topic 23). Frameworks (Next.js, Remix) fetch on the server. For now, understand the primitive; adopt a library in real apps.

---

## 17. Server-side rendering and hydration

Many apps render on the server (Express, topic 26) for faster first paint and SEO, then **hydrate** on the client.

```jsx
// server
import { renderToString } from "react-dom/server";
const html = renderToString(<StaticRouter location={req.url}><App /></StaticRouter>);
res.send(`<!doctype html><div id="root">${html}</div><script>window.__STATE__=${serialize(state)}</script><script src="/client.js"></script>`);

// client
import { hydrateRoot } from "react-dom/client";
hydrateRoot(document.getElementById("root"), <BrowserRouter><App /></BrowserRouter>);
```

Rules:

- **The first client render must produce the same markup as the server.** Mismatches (dates, random numbers, `window`-dependent branches, `typeof window !== "undefined"` logic) produce hydration warnings and broken UI. Render the server-safe version first, then update in an effect.
- Effects do not run on the server (proved in `ssr-check.js`). Data must be fetched before rendering and passed in (via props, context, or a serialized store), then reused on the client instead of refetched.
- Adjacent text expressions (`{count} items`) are rendered on the server as `0<!-- --> items`: the comment separates text nodes so hydration can match them. Harmless in the browser, but it bites anything that inspects the HTML string (tests, scrapers, email templates). Use one template literal (`{`${count} items`}`) when the exact markup matters; this file's components do.
- Serialize initial state safely: a naive `JSON.stringify` into a `<script>` is an XSS vector (`</script>` in data). Use `serialize-javascript`/`jsesc` or escape `<`.
- Code splitting on the server needs `@loadable/component` + `@loadable/server` to know which chunks to include; `React.lazy` suspends on the server. `renderToPipeableStream` (React 18) streams HTML and supports Suspense boundaries.
- Next.js packages all of this (routing, data loading, hydration, streaming) with conventions; the mechanics are the same.

---

## 18. Styling

- **CSS Modules**: `import styles from "./Card.module.css"; <div className={styles.card}>`. Class names are scoped per file by the bundler. Jest needs `identity-obj-proxy` to stub them (in your jest configs).
- `classnames` / `clsx` to compose: `className={cx("btn", { active, disabled })}`.
- Inline `style={{}}` for dynamic values only.
- Global CSS, Sass, Tailwind, CSS-in-JS (styled-components, Emotion): other ecosystems; same component principles.

---

## 19. Accessibility and forms

Semantic HTML first (`button` not `div onClick`), labels for inputs (`htmlFor`), `aria-*` where semantics aren't enough, keyboard support for everything clickable, visible focus, focus management in modals and route changes, `role="alert"`/`role="status"` for messages. `eslint-plugin-jsx-a11y` catches the common misses; `@axe-core/playwright` tests it end to end (topic 25). Testing Library queries by role and label (topic 24), which rewards accessible markup.

---

## 20. React with TypeScript

```tsx
interface ButtonProps {
  label: string;
  variant?: "primary" | "ghost";
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  children?: React.ReactNode;
}
export function Button({ label, variant = "primary", onClick, children }: ButtonProps) { … }

const [user, setUser] = useState<User | null>(null);          // explicit when the initial value doesn't reveal the type
const inputRef = useRef<HTMLInputElement>(null);               // DOM ref: null initial, readonly current
const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => setText(e.target.value);
const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); };
function List<T>({ items, render }: { items: T[]; render: (item: T) => React.ReactNode }) { … }   // generic component
type Action = { type: "add"; item: Item } | { type: "remove"; id: string };                        // reducer actions
```

- `React.FC<Props>` is seen in older code; plain function annotations are now preferred.
- `ComponentProps<"button">` gets a DOM element's prop types to extend.
- Event types: `MouseEvent`, `ChangeEvent`, `FormEvent`, `KeyboardEvent`, all generic over the element.
- `@types/react` and `@types/react-dom` provide the types. `"jsx": "react-jsx"` in tsconfig.

---

## 21. Preact and Next.js notes

**Preact** has the same component model and hooks (`preact/hooks`), a smaller bundle, and `preact/compat` to run React libraries. Differences you'll hit: `class` works as an attribute, `onInput` for live input events (React's `onChange`), no synthetic event system, `h()` instead of `createElement`. Preact-based apps alias `react` → `preact/compat` in their build configs.

**Next.js** adds file-based routing (`pages/` or `app/`), server rendering per route, data loading (`getServerSideProps` in pages router; async Server Components in app router), image/font optimization, and API routes. `"use client"` marks components that run in the browser. Everything in this topic applies inside it.

---

## 22. Common mistakes

- Mutating state (`items.push`) instead of replacing it.
- Calling the handler in JSX: `onClick={save()}`.
- Missing or wrong `key` (index keys with reordering).
- Effects with missing dependencies (stale closures) or with a new object/function dependency every render (infinite loops).
- `async` effect functions.
- Fetching in an effect without cancellation (state set after unmount / out-of-order responses).
- Deriving state into a second `useState` instead of computing it.
- Conditional hooks.
- Context value as a fresh object every render.
- `memo` on a component whose props change every render anyway.
- Default param objects/functions breaking memoization.
- Reading `window`/`document` during render in SSR apps.
- `dangerouslySetInnerHTML` with unsanitized input.
- Shipping the development build.

---

## 23. Cheat sheet

```
JSX:        {expr}  cond && <X/>  a ? <X/> : <Y/>  list.map(i => <Li key={i.id}/>)  className  htmlFor  style={{}}  <>…</>
Component:  function C({ a, b = 1, children }) { return <…/>; }   C.propTypes = { a: PropTypes.string.isRequired }
State:      const [v, setV] = useState(init | () => init);  setV(next | prev => next);  immutable updates; batching
Events:     onClick={fn}  onChange={e => setX(e.target.value)}  onSubmit={e => { e.preventDefault(); }}
Effects:    useEffect(() => { setup; return cleanup; }, [deps]);  [] once;  no deps = every render;  not async
Refs:       const r = useRef(null); <el ref={r}/>; r.current;  forwardRef;  useImperativeHandle
Context:    const Ctx = createContext(); <Ctx.Provider value>;  useContext(Ctx) (wrap in a useX hook)
Reducer:    const [s, dispatch] = useReducer(reducer, init);  dispatch({ type, … })
Perf:       memo(C)  useCallback(fn, deps)  useMemo(() => v, deps)  lazy(() => import())  <Suspense fallback>
Errors:     class extends Component { static getDerivedStateFromError; componentDidCatch }
Portal:     createPortal(children, node)
Router:     <BrowserRouter><Routes><Route path element><Route index/>…</Route></Routes></BrowserRouter>
            Link NavLink Outlet useParams useNavigate useLocation useSearchParams
SSR:        renderToString on server → hydrateRoot on client; identical first render; effects don't run on server
TS:         interface Props; useState<T>; useRef<HTMLElement>(null); React.ChangeEvent<HTMLInputElement>
Rules:      hooks at top level, in components/hooks only;  props read-only;  render is pure
```

---

## 24. Exercises

Each exercise is a component stub in `src/exercises.jsx`; they render at the bottom of the demo page (`npm run serve`). Keep `node index.js` green while you work. For exercise 20, also keep `npm run check:types` green.

### Beginner

1. **Hello.** `<Hello name>` renders "Hello, name!" with a default when `name` is missing. Add PropTypes; pass a number on purpose and read the console.
2. **Toggle.** A button switching between ON and OFF.
3. **TemperatureInput.** A controlled °C input showing °F live. Handle empty and non-numeric input.
4. **FruitList.** Render a list with proper keys and an empty-state message; add a button that removes the first item (watch keys matter).
5. **Accordion.** Sections where only one is open; clicking the open one closes it.
6. **Stopwatch.** Start/stop/reset with `useEffect` + `setInterval`; correct cleanup; prove no interval leaks after unmount.
7. **CharacterCount.** Textarea with remaining characters and a warning style past the limit.

### Intermediate

8. **SearchUsers.** `useFetch` + `useDebounce`: filter `./data.json` by name as you type, with loading and error states.
9. **ThemeSwitcher.** Use `ThemeProvider`; read the theme in a component three levels deep without prop drilling.
10. **Wizard.** Three-step form with `useReducer`: next/back/update/submit; summary at the end; disable "next" until the step is valid.
11. **AutoFocusForm.** On submit, focus the first invalid field with refs.
12. **Paginated.** `useMemo` for the current page, `useCallback` for handlers, a `memo` row; prove with a render counter that changing the page size doesn't re-render unchanged rows.
13. **SafeWidget.** A component that throws on its third click, wrapped in `ErrorBoundary` with retry; log the error via an `onError` prop.
14. **Tooltip.** Portal-rendered tooltip positioned next to its trigger on hover/focus, dismissed on Escape.
15. **Preferences.** `useLocalStorage`-backed name and colour; survive reload; handle corrupt storage.

### Advanced

16. **DataTable.** Sortable columns, memoized sort, `memo` rows, keyboard-accessible headers with `aria-sort`.
17. **useUndo + Sketch.** A hook returning `[state, set, undo, redo, canUndo, canRedo]`; a grid of cells you colour; undo/redo via buttons and Ctrl+Z.
18. **InfiniteList.** Load pages from a fake async source when a sentinel enters view (`IntersectionObserver` in an effect with cleanup); handle fast scrolling without duplicate loads.
19. **RoutedProducts.** `/products`, `/products/:id`, a 404, a `?q=` filter, and route-level `lazy` for the detail page.
20. **TypedCart.** Port `Cart` to `src/typed/TypedCart.tsx` with a discriminated `Action` union and typed reducer; export it; keep `tsc` green.
21. **LazyTabs.** Each tab's content is a `lazy` component with its own chunk; verify the chunk requests in the Network tab; add an error boundary for a failed chunk.
22. **External store.** A module-level store (`subscribe`, `getSnapshot`, `set`) consumed through `useSyncExternalStore`; two components stay in sync; compare with context in a comment.

---

# Expert layer

Every output below comes from `deep/run-lab.mjs` (step 5 of `node index.js`): React 18.3.1, development build, jsdom.

## 25. StrictMode runs things twice on purpose

```
effect: mount
effect: cleanup
effect: mount
renders in StrictMode (development): 2
renders without StrictMode: 1
```

In development, `<StrictMode>` **renders every component twice** and **mounts, unmounts and remounts** every effect once. It does this to surface bugs that only appear later in production: render functions with side effects (they would run twice), and effects without correct cleanup (a subscription made twice and cleaned up once leaks; a fetch without cancellation races). React 18 also needs effects to be resilient to remounting for features like preserving state when a tab is hidden. If something breaks under StrictMode, the bug is in your component, not in StrictMode. Production builds render once.

---

## 26. Batching and `flushSync`

| Situation | Renders |
|-----------|---------|
| two `setState` calls in one event handler | 1 |
| two `setState` calls after an `await` (or in a timeout, a promise, a native listener) | **1** (React 18 *automatic batching*; React 17 rendered twice here) |
| `flushSync(() => setA(3))` then `setB(3)` | 2: the DOM read right after `flushSync` already showed `3-2` |
| `setA(x => x + 1)` twice | composes to +2 (`3 → 5`) |

React 18 batches every state update made in the same tick into one render, wherever it comes from. `flushSync` forces the update inside it to render and commit **synchronously**, which you need only when code must read the updated DOM immediately (measuring a new element, scrolling to it, integrating with a non-React library). Use the **functional update** form (`setCount(c => c + 1)`) whenever the next state depends on the previous one: two plain `setCount(count + 1)` calls in one handler would both read the same stale `count` and add 1 in total.

---

## 27. The exact order of renders and effects

For a `Parent` rendering children `A` and `B`, each with a layout effect and an effect:

```
Parent render → A render → B render                          (render phase: top-down, pure, may be repeated or discarded)
A layout effect → B layout effect → Parent layout effect      (commit phase: DOM updated, before the browser paints)
A effect → B effect → Parent effect                           (after paint, asynchronously)
--- unmount ---
Parent layout cleanup → A layout cleanup → B layout cleanup
Parent effect cleanup → A effect cleanup → B effect cleanup
```

- Effects run **children first** (a parent's effect can rely on its children having mounted, for example to measure them); all layout effects run before any passive effect.
- On unmount in React 18, cleanups ran **parent first** here, then children in order.
- `useLayoutEffect` runs synchronously after DOM mutation and **blocks paint**: use it only to measure layout or synchronously fix up the DOM to avoid a visible flicker. `useEffect` is the default; it does not block paint. On the server neither runs.
- The render phase must be **pure**: no subscriptions, no mutations of external state, no timers. React may call it several times (StrictMode, concurrent rendering, interrupted transitions).

---

## 28. Identity: keys and component types

### 28.1 Index keys move state to the wrong row

Each row holds its own `<input>` state. After typing into the `apple` row and prepending `zucchini`:

| Keys | Result |
|------|--------|
| `key={index}` | `zucchini="typed into apple", apple="", …`: the text **moved to the wrong item** |
| `key={item}` (stable id) | `zucchini="", apple="typed into apple", …`: correct |

React matches children by key. With index keys, the component at index 0 keeps its state but receives new props, so the state now belongs to `zucchini`. Use stable ids from your data. Index keys are only safe for lists that never reorder, insert or delete. Conversely, **changing a key on purpose** (`<Form key={userId} />`) is the clean way to reset a component's state when its identity changes.

### 28.2 Components defined inside components

A component declared inside another component's body is a **new function on every render**, so React sees a new component type and **remounts** it: its state was initialised **3 times in 3 renders**, inputs lose focus and typed text, effects re-run. Declare components at module level and pass data through props.

---

## 29. Memoization, measured

Five parent re-renders:

| Child | Re-renders |
|-------|-----------|
| plain child | 5 |
| `memo` child with a primitive prop | **0** |
| `memo` child given a new object literal (`style={{ … }}`) each render | 5: memo compared a new object and gave up |
| `memo` child given a `useCallback` function | **0** |

And a context provider whose value is `{ n }` (a new object each render), changed three times: the `memo` child that **reads** the context re-rendered **3** times, the `memo` child that does not read it **0** times.

Rules that follow:

- `memo` helps only when **all** props are referentially stable: primitives, or objects/functions stabilised with `useMemo`/`useCallback`, or values from state.
- `useCallback`/`useMemo` are worth their cost only when they feed a memoized child, an effect's dependency list, or an expensive computation; sprinkling them everywhere adds work and noise.
- **Every consumer of a context re-renders when its value changes**, regardless of `memo`. Keep context values stable (`useMemo` the value object), split fast-changing data (cursor position) from slow-changing data (theme, user) into separate contexts, or use a store with selectors (topic 23: `useSelector` re-renders only when the selected slice changes).
- Measure first (§32), optimise second. Most "slow React" is too much work in a render, or rendering thousands of rows (use virtualisation: `react-window`).

---

## 30. Transitions, deferred values and Suspense

- **`startTransition`** marks an update as non-urgent. Typing `fiction` produced two renders: first `query="fiction" results="" isPending=true` (the urgent update, the input stays responsive), then `results="results for fiction" isPending=false`. If more input arrives before the transition finishes, React abandons the stale transition render. Use it for filtering large lists, tab switches, and route changes; show `isPending` as a subtle loading state.
- **`useDeferredValue(value)`** gives a copy that lags behind during urgent updates: `value=b deferred=a → value=b deferred=b`. Render expensive children from the deferred value so typing never waits for them.
- **`Suspense` with `lazy`**: before the code chunk resolved the container held `<i>loading…</i>`; after, `<b>panel loaded</b>`. In React 18, Suspense covers lazy components and frameworks that integrate data fetching with it (Next.js, Relay, React Query's suspense mode); the `use(promise)` hook for arbitrary data arrives in React 19.

---

## 31. Server rendering: streaming, `useId`, hydration

### 31.1 Streaming with Suspense

`renderToPipeableStream` sent the page in **2 chunks**. The first, sent as soon as the shell was ready:

```html
<main><h1>Product</h1><!--$?--><template id="B:0"></template><p>loading reviews…</p><!--/$--></main>
```

The `<!--$?-->` comment and `<template id="B:0">` mark a pending Suspense boundary with its fallback. When the slow data resolved 20 ms later, the second chunk contained the real reviews in a `<div hidden id="S:0">` plus a small inline script (`$RC(…)`) that swaps them into place, **before any JavaScript bundle has loaded**. The browser shows the header and fallback immediately and the reviews when ready, on one HTTP response; `renderToString` would wait for everything (and cannot wait for Suspense at all). Topic 26 shows Express SSR with `renderToString`; streaming is the modern default (`onShellReady` → pipe, `onAllReady` for crawlers).

### 31.2 `useId`

Two `<IdField>`s rendered on the server got ids `[":R1:", ":R2:"]`, and after `hydrateRoot` the client kept exactly the same ids with **0** hydration errors. `useId` derives ids from the component's position in the tree, so server and client agree; `Math.random()` or a module-level counter would not.

### 31.3 Hydration mismatches

Hydrating server HTML `server 10:00` with a client render of `client 10:01` produced React's development warnings, `Warning: Text content did not match. Server: "%s" Client: "%s"` and `An error occurred during hydration. The server HTML was replaced with client content`, and the final DOM was the client's `<time>client 10:01</time>`. React 18 recovers by **throwing away the server HTML for that boundary** and rendering on the client: correct output, lost performance, and in production a silent cost. Causes: dates and times, random values, `typeof window` branches in render, locale-dependent formatting, browser extensions altering the DOM. Fix by rendering the same thing on both sides and moving client-only values into an effect, or `suppressHydrationWarning` for a single unavoidable text node (timestamps).

---

## 32. Measuring and external stores

### 32.1 The Profiler API

`<Profiler id="heavy" onRender={…}>` reported `mount actual=0.86ms base=0.78ms` and `update actual=0.24ms base=0.23ms` (timings vary run to run; the next run printed 0.85/0.76 and 0.21/0.20). `actualDuration` is the time spent rendering this commit (lower when memoization skips work), `baseDuration` an estimate of rendering the whole subtree without memoization. The React DevTools Profiler shows the same data per component with flame graphs and "why did this render?". Production builds strip profiling unless you use `react-dom/profiling`.

### 32.2 `useSyncExternalStore`

For state that lives outside React (a Redux store, a browser API, a WebSocket cache), `useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)` is the correct primitive: it prevents **tearing** (different components showing different versions of the store during a concurrent render) and supplies a server snapshot for SSR. A cart badge whose snapshot is `store.get().items` rendered **2** times across mount plus two store updates: once on mount, once for `items: 0 → 2`, and **not** for the second `set({ items: 2 })`, because React compares snapshots with `Object.is` and `2` equals `2` even though the state object is new. On the server it rendered `<span>0</span>` from `getServerSnapshot`. `getSnapshot` must return a cached value (the same reference when nothing changed), or React re-renders forever. `react-redux`'s `useSelector` is built on it.

---

## 33. Thinking about state at scale

- **Classify state**: *server state* (data owned by an API: use React Query/SWR/RTK Query for caching, deduplication, refetching), *URL state* (filters, pagination, selected tab: put it in the URL so links and back buttons work), *form state* (React Hook Form for large forms), *global client state* (theme, session, cart: context or a store), and *local UI state* (open/closed, hover: `useState`).
- **Derive, don't sync**: anything computable from props or other state should be computed during render (memoized if expensive), never copied into state and kept in sync with an effect. "Effects that set state from props" are the most common source of extra renders and stale UI.
- **Colocate**: keep state as low in the tree as it can live; lift it only as far as the nearest common parent.
- **Effects are for synchronising with external systems** (subscriptions, the DOM, network), not for reacting to state changes inside React: handle those in the event handler that caused them.

---

## 34. Expert cheat sheet

```
StrictMode   dev only: double render + mount/unmount/mount of effects → exposes impure renders and missing cleanup
batching     React 18: all updates in a tick → one render (even after await) · flushSync to render synchronously
             functional updates setX(x => x + 1) when the next state depends on the previous one
order        render: parent → children · layout effects: children → parent · effects: children → parent
             unmount cleanups: parent first here · useLayoutEffect blocks paint, only for measuring/DOM fix-ups
identity     key={index} moves state to the wrong row on insert/reorder → stable ids · change key to reset state
             components declared inside components remount every render (state initialised 3× in 3 renders)
memo         memo works only with stable props · new object/arrow props defeat it · useCallback/useMemo only where it pays
             every context consumer re-renders on a new value → stable value, split contexts, or selector stores
concurrent   startTransition: urgent render first, isPending, abandonable · useDeferredValue lags expensive children
             Suspense + lazy in React 18; use(promise) arrives in 19
SSR          renderToPipeableStream: shell first, Suspense content later via hidden div + $RC script
             useId stable across server/client · mismatches → client re-render of the boundary + dev warnings
measure      <Profiler onRender> actual vs base duration · React DevTools profiler · virtualise long lists
external     useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot) · cached snapshots · prevents tearing
state        server / URL / form / global / local · derive instead of sync · colocate · effects only for external systems
```

---

## 35. Expert exercises

25. **StrictMode audit.** Write a component with three StrictMode-only bugs (a render that pushes to a module array, an effect that subscribes without cleanup, a fetch effect without abort). Observe each under `<StrictMode>` in the lab, then fix them so StrictMode and non-StrictMode behave identically.
26. **Batching table.** Extend §26 with updates from a `setTimeout`, a native `addEventListener` handler, a `Promise.then`, a `MutationObserver` callback and inside `startTransition`. Record render counts in React 18 and explain each.
27. **Key bugs.** Build a sortable, filterable table with editable cells. Reproduce three bugs caused by index keys (state moving, focus jumping, animation glitches) and fix them; then use a changing `key` deliberately to reset a details panel when the selected row changes.
28. **Memo budget.** Profile a list of 2,000 rows that re-renders on every keystroke of a search box. Use the Profiler to measure, then apply in turn: `memo` with stable props, `useDeferredValue`, `startTransition`, and virtualisation. Report the commit times after each step.
29. **Context split.** Build an app context with `user`, `theme`, `cart` and a fast-changing `mousePosition`. Count re-renders of a deep, unrelated consumer, then split the context and use `useSyncExternalStore` for the mouse position to bring the count to zero.
30. **Streaming page.** Write an Express route (topic 26) that streams a product page with `renderToPipeableStream`, two Suspense boundaries with different delays, and inline state for hydration. Capture the chunks and show the browser rendering the shell first.
31. **Hydration hunt.** Introduce five different hydration mismatches (date, random id, `typeof window`, locale formatting, invalid nesting such as `<p><div>`) and record the warning for each. Fix each the right way.
32. **External store hook.** Write `useMediaQuery(query)` and `useOnlineStatus()` with `useSyncExternalStore`, including server snapshots, and test them in jsdom by mocking `matchMedia` and dispatching `online`/`offline` events.

---

## Further reading

- react.dev, "Keeping Components Pure", "You Might Not Need an Effect", "Synchronizing with Effects": https://react.dev/learn
- React 18 automatic batching and the new root API: https://react.dev/blog/2022/03/29/react-v18
- React working group, "New Suspense SSR architecture in React 18": https://github.com/reactwg/react-18/discussions/37
- `useSyncExternalStore`: https://react.dev/reference/react/useSyncExternalStore
- `<Profiler>`: https://react.dev/reference/react/Profiler

## Further reading (foundations)

- React docs (the new ones; read them cover to cover): https://react.dev/learn
- Thinking in React: https://react.dev/learn/thinking-in-react
- You Might Not Need an Effect: https://react.dev/learn/you-might-not-need-an-effect
- react-router docs: https://reactrouter.com/
- Preact differences: https://preactjs.com/guide/v10/differences-to-react
- Next.js docs: https://nextjs.org/docs
- Dan Abramov, "A Complete Guide to useEffect": https://overreacted.io/a-complete-guide-to-useeffect/
