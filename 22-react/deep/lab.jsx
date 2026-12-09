// Expert lab for topic 22. Bundled by deep/run-lab.mjs and run in jsdom with React's development build.
import React, { StrictMode, Suspense, lazy, memo, useCallback, useEffect, useLayoutEffect, useMemo, useId, useState, useTransition, useDeferredValue, useSyncExternalStore, createContext, useContext, Profiler } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { renderToString, renderToPipeableStream } from "react-dom/server";
import { Writable } from "node:stream";

const act = React.act;
const container = () => { const d = document.createElement("div"); document.body.append(d); return d; };
async function mount(element) { const el = container(); const root = createRoot(el); await act(async () => root.render(element)); return { el, root }; }
const results = {};
const section = (name) => { results[name] = []; return (line) => results[name].push(line); };

export async function run() {
  // ---------------------------------------------------------------- §25 StrictMode double invocation
  {
    const log = section("§25 StrictMode");
    let renders = 0;
    function Probe() { renders++; useEffect(() => { log("effect: mount"); return () => log("effect: cleanup"); }, []); return null; }
    await mount(<StrictMode><Probe /></StrictMode>);
    log(`renders in StrictMode (development): ${renders}`);
    renders = 0;
    await mount(<Probe />);
    log(`renders without StrictMode: ${renders}`);
  }

  // ---------------------------------------------------------------- §26 batching and flushSync
  {
    const log = section("§26 batching");
    let renders = 0, setA, setB;
    function Two() { const [a, _setA] = useState(0); const [b, _setB] = useState(0); setA = _setA; setB = _setB; renders++; return <p>{a}-{b}</p>; }
    const { el } = await mount(<Two />);
    renders = 0;
    await act(async () => { setA(1); setB(1); });
    log(`two setStates in one handler → renders: ${renders}`);
    renders = 0;
    await act(async () => { await new Promise((r) => setTimeout(r, 1)); setA(2); setB(2); });
    log(`two setStates after an await (React 18 automatic batching) → renders: ${renders}`);
    renders = 0;
    await act(async () => { flushSync(() => setA(3)); log(`  DOM right after flushSync(setA): ${el.textContent}`); setB(3); });
    log(`flushSync forces a synchronous render → renders: ${renders}`);
    let seen;
    await act(async () => { setA((x) => x + 1); setA((x) => x + 1); setB(4); seen = "queued"; });
    log(`functional updates compose: two setA(x => x + 1) from 3 → ${el.textContent.split("-")[0]} (${seen})`);
  }

  // ---------------------------------------------------------------- §27 effect order
  {
    const log = section("§27 effect order");
    function Child({ name }) {
      useLayoutEffect(() => { log(`${name} layout effect`); return () => log(`${name} layout cleanup`); });
      useEffect(() => { log(`${name} effect`); return () => log(`${name} effect cleanup`); });
      log(`${name} render`);
      return null;
    }
    function Parent() {
      useLayoutEffect(() => { log("Parent layout effect"); return () => log("Parent layout cleanup"); });
      useEffect(() => { log("Parent effect"); return () => log("Parent effect cleanup"); });
      log("Parent render");
      return <><Child name="A" /><Child name="B" /></>;
    }
    const { root } = await mount(<Parent />);
    log("--- unmount ---");
    await act(async () => root.unmount());
  }

  // ---------------------------------------------------------------- §28 identity: keys and nested components
  {
    const log = section("§28 identity");
    function Row({ label }) { const [text, setText] = useState(""); return <li><span>{label}</span><input value={text} onChange={(e) => setText(e.target.value)} /></li>; }
    let setItems;
    function List({ useIndexKeys }) {
      const [items, _set] = useState(["apple", "banana", "cherry"]);
      setItems = _set;
      return <ul>{items.map((it, i) => <Row key={useIndexKeys ? i : it} label={it} />)}</ul>;
    }
    for (const useIndexKeys of [true, false]) {
      const { el } = await mount(<List useIndexKeys={useIndexKeys} />);
      const input = el.querySelectorAll("input")[0];
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      await act(async () => { setter.call(input, "typed into apple"); input.dispatchEvent(new window.Event("input", { bubbles: true })); });
      await act(async () => setItems((xs) => ["zucchini", ...xs]));
      const rows = [...el.querySelectorAll("li")].map((li) => `${li.querySelector("span").textContent}=${JSON.stringify(li.querySelector("input").value)}`);
      log(`${useIndexKeys ? "key={index}" : "key={item}"} after prepending: ${rows.join(", ")}`);
    }
    let resets = 0, bump;
    function Outer() {
      const [n, setN] = useState(0); bump = () => setN((x) => x + 1);
      function Inner() { const [local] = useState(() => { resets++; return "fresh"; }); return <i>{local}{n}</i>; }   // defined INSIDE: a new type every render
      return <Inner />;
    }
    await mount(<Outer />);
    await act(async () => bump()); await act(async () => bump());
    log(`component defined inside another: its state was initialised ${resets} times in 3 renders (remounted each time)`);
  }

  // ---------------------------------------------------------------- §29 memoization, measured
  {
    const log = section("§29 memoization");
    const counts = {};
    const track = (name) => { counts[name] = (counts[name] ?? 0) + 1; };
    const Plain = ({ label }) => { track("plain child"); return <span>{label}</span>; };
    const Memo = memo(({ label }) => { track("memo child, primitive prop"); return <span>{label}</span>; });
    const MemoObj = memo(({ style }) => { track("memo child, new object prop each render"); return <span style={style} />; });
    const MemoCb = memo(({ onClick }) => { track("memo child, useCallback prop"); return <button onClick={onClick} />; });
    let bump;
    function Parent() {
      const [n, setN] = useState(0); bump = () => setN((x) => x + 1);
      const onClick = useCallback(() => {}, []);
      return <div>{n}<Plain label="x" /><Memo label="x" /><MemoObj style={{ color: "red" }} /><MemoCb onClick={onClick} /></div>;
    }
    await mount(<Parent />);
    for (const k of Object.keys(counts)) counts[k] = 0;
    for (let i = 0; i < 5; i++) await act(async () => bump());
    for (const [k, v] of Object.entries(counts)) log(`${k}: re-rendered ${v} times in 5 parent updates`);

    const Ctx = createContext(null);
    const ctxCounts = { "reads context": 0, "does not read context": 0 };
    const Reader = memo(() => { useContext(Ctx); ctxCounts["reads context"]++; return null; });
    const NonReader = memo(() => { ctxCounts["does not read context"]++; return null; });
    let bumpCtx;
    function Provider() { const [n, setN] = useState(0); bumpCtx = () => setN((x) => x + 1); return <Ctx.Provider value={{ n }}><Reader /><NonReader /></Ctx.Provider>; }
    await mount(<Provider />);
    ctxCounts["reads context"] = 0; ctxCounts["does not read context"] = 0;
    for (let i = 0; i < 3; i++) await act(async () => bumpCtx());
    log(`context value changed 3 times: memo consumer re-rendered ${ctxCounts["reads context"]}×, memo non-consumer ${ctxCounts["does not read context"]}×`);
  }

  // ---------------------------------------------------------------- §30 transitions, deferred values, Suspense
  {
    const log = section("§30 concurrent features");
    let startUpdate, pendingSeen = [];
    function Search() {
      const [query, setQuery] = useState(""); const [results, setResults] = useState(""); const [isPending, startTransition] = useTransition();
      startUpdate = (q) => { setQuery(q); startTransition(() => setResults(`results for ${q}`)); };
      pendingSeen.push(`query=${JSON.stringify(query)} results=${JSON.stringify(results)} isPending=${isPending}`);
      return null;
    }
    await mount(<Search />);
    pendingSeen = [];
    await act(async () => startUpdate("fiction"));
    log("renders after typing 'fiction' with startTransition:"); pendingSeen.forEach((s) => log(`  ${s}`));
    let deferredSeen = [], setV;
    function Deferred() { const [v, _set] = useState("a"); setV = _set; const deferred = useDeferredValue(v); deferredSeen.push(`value=${v} deferred=${deferred}`); return null; }
    await mount(<Deferred />);
    deferredSeen = [];
    await act(async () => setV("b"));
    log(`useDeferredValue renders: ${deferredSeen.join(" → ")}`);
    let resolveChunk;
    const LazyPanel = lazy(() => new Promise((r) => { resolveChunk = () => r({ default: () => <b>panel loaded</b> }); }));
    const { el } = await mount(<Suspense fallback={<i>loading…</i>}><LazyPanel /></Suspense>);
    log(`Suspense before the chunk resolves: ${el.innerHTML}`);
    await act(async () => { resolveChunk(); await new Promise((r) => setTimeout(r, 0)); });
    log(`after it resolves: ${el.innerHTML}`);
  }

  // ---------------------------------------------------------------- §31 SSR: streaming, hydration, useId
  {
    const log = section("§31 SSR");
    let resolveData;
    const data = new Promise((r) => { resolveData = r; });
    let value;
    const SlowReviews = lazy(async () => { value = await data; return { default: () => <section>{value}</section> }; });
    const Page = () => <main><h1>Product</h1><Suspense fallback={<p>loading reviews…</p>}><SlowReviews /></Suspense></main>;
    const chunks = [];
    await new Promise((done) => {
      const sink = new Writable({ write(chunk, _e, cb) { chunks.push(chunk.toString()); cb(); }, final(cb) { cb(); done(); } });
      const { pipe } = renderToPipeableStream(<Page />, { onShellReady() { pipe(sink); setTimeout(() => resolveData("★★★★☆ 128 reviews"), 20); } });
    });
    log(`streamed in ${chunks.length} chunks`);
    log(`chunk 1 (the shell, sent immediately): ${chunks[0].slice(0, 120)}`);
    const later = chunks.slice(1).join("");
    log(`later chunk contains the reviews in a hidden div and an inline script that swaps them in: hidden=${/<div hidden id="S:0">/.test(later)}, script=${/\$RC\(/.test(later)}`);

    const IdField = () => { const id = useId(); return <label htmlFor={id}>Email<input id={id} /></label>; };
    const serverHtml = renderToString(<><IdField /><IdField /></>);
    const el = container(); el.innerHTML = serverHtml;
    const serverIds = [...el.querySelectorAll("input")].map((i) => i.id);
    const errors = [];
    const origError = console.error; console.error = (...a) => errors.push(String(a[0]));
    await act(async () => hydrateRoot(el, <><IdField /><IdField /></>));
    log(`useId: server ids ${JSON.stringify(serverIds)} preserved after hydration: ${JSON.stringify([...el.querySelectorAll("input")].map((i) => i.id))}, hydration errors: ${errors.length}`);

    const Clock = ({ t }) => <time>{t}</time>;
    const el2 = container(); el2.innerHTML = renderToString(<Clock t="server 10:00" />);
    errors.length = 0;
    await act(async () => hydrateRoot(el2, <Clock t="client 10:01" />, { onRecoverableError: (e) => errors.push(`onRecoverableError: ${e.message.split("\n")[0]}`) }));
    console.error = origError;
    log(`hydration mismatch (different text on client): ${errors.slice(0, 2).map((e) => e.slice(0, 110)).join(" | ")}`);
    log(`final DOM after recovery: ${el2.innerHTML}`);
  }

  // ---------------------------------------------------------------- §32 Profiler and useSyncExternalStore
  {
    const log = section("§32 Profiler and external stores");
    const samples = [];
    let bump;
    function Heavy({ n }) { let x = 0; for (let i = 0; i < 2e5; i++) x += i % 7; return <span>{n + (x > 0 ? 0 : 1)}</span>; }
    function App() { const [n, setN] = useState(0); bump = () => setN((v) => v + 1); return <Profiler id="heavy" onRender={(id, phase, actual, base) => samples.push(`${phase} actual=${actual.toFixed(2)}ms base=${base.toFixed(2)}ms`)}><Heavy n={n} /></Profiler>; }
    await mount(<App />);
    await act(async () => bump());
    samples.forEach((s) => log(s));

    function createStore(initial) { let state = initial; const listeners = new Set(); return { get: () => state, set: (next) => { state = next; listeners.forEach((l) => l()); }, subscribe: (l) => { listeners.add(l); return () => listeners.delete(l); } }; }
    const cartStore = createStore({ items: 0 });
    let renders = 0;
    function CartBadge() { const items = useSyncExternalStore(cartStore.subscribe, () => cartStore.get().items, () => 0); renders++; return <span>{items}</span>; }
    const { el } = await mount(<CartBadge />);
    await act(async () => cartStore.set({ items: 2 }));
    await act(async () => cartStore.set({ items: 2 }));
    log(`useSyncExternalStore: badge shows ${el.textContent}, rendered ${renders} times for 2 store updates (the second set had the same snapshot value)`);
    log(`server snapshot used for SSR: ${renderToString(<CartBadge />)}`);
  }
  return results;
}
