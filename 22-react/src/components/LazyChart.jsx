import { lazy, Suspense, useState } from "react";

// §11 Code splitting: lazy() takes a function returning a dynamic import.
// Suspense shows the fallback while the chunk loads.
const Chart = lazy(() => import("./Chart.jsx"));

export function LazyDemo() {
  const [show, setShow] = useState(false);
  return (
    <div>
      <button onClick={() => setShow(true)}>load chart</button>
      {show && (
        <Suspense fallback={<p>Loading chart…</p>}>
          <Chart values={[3, 7, 2, 9, 5]} />
        </Suspense>
      )}
    </div>
  );
}
