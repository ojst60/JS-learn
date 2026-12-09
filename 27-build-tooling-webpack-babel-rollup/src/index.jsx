import { lazy, Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";                                    // CSS as a module: style-loader (dev) or an extracted .css file (prod)
import { Banner } from "@components/Banner.jsx";          // alias → src/components
import { describeUser, Counter } from "./legacy.js";
import { formatPrice } from "./lib/index.js";             // the library source, also built separately by Rollup

const Chart = lazy(() => import(/* webpackChunkName: "chart" */ "./components/Chart.jsx"));   // magic comment names the chunk

const counter = new Counter();

function App() {
  const [show, setShow] = useState(false);
  const [clicks, setClicks] = useState(0);
  return (
    <main>
      <h1>Build tooling demo</h1>
      <p>Build id: <code>{__BUILD_ID__}</code> · mode: <code>{process.env.NODE_ENV}</code></p>
      <Banner />
      <p>{formatPrice(129900)} · {JSON.stringify(describeUser({ name: "Ada", address: { city: "London" }, tags: ["x", "y"] }))}</p>
      <p><button onClick={() => setClicks(counter.increment())}>Clicked {clicks}</button></p>
      <p><button onClick={() => setShow(true)}>Load chart chunk</button></p>
      {show && <Suspense fallback={<p>Loading chunk…</p>}><Chart values={[3, 7, 2, 9]} /></Suspense>}
      <p><small>Open the Network tab: the chart chunk is a separate request; the vendors chunk holds React.</small></p>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
