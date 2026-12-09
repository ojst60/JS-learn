// §10 Performance as analytics events: Core Web Vitals via PerformanceObserver (the web-vitals library does
// this properly, with attribution; this is the mechanism).
const thresholds = { LCP: [2500, 4000], CLS: [0.1, 0.25], INP: [200, 500], TTFB: [800, 1800] };
export const rate = (name, value) => (value <= thresholds[name][0] ? "good" : value <= thresholds[name][1] ? "needs-improvement" : "poor");

export function observeVitals(win, report) {
  const PO = win.PerformanceObserver;
  if (!PO) return () => {};
  const observers = [];
  const observe = (type, cb) => { try { const o = new PO(list => cb(list.getEntries())); o.observe({ type, buffered: true }); observers.push(o); } catch { /* unsupported type */ } };

  let lcp = 0;
  observe("largest-contentful-paint", entries => { lcp = entries.at(-1).startTime; });          // the LAST candidate before interaction is the LCP
  let cls = 0;
  observe("layout-shift", entries => { for (const e of entries) if (!e.hadRecentInput) cls += e.value; });
  const nav = win.performance?.getEntriesByType?.("navigation")[0];
  if (nav) report({ name: "TTFB", value: nav.responseStart, rating: rate("TTFB", nav.responseStart) });

  // Report LCP/CLS when the page is hidden (they are only final then)
  const onHide = () => {
    if (win.document.visibilityState !== "hidden") return;
    if (lcp) report({ name: "LCP", value: Math.round(lcp), rating: rate("LCP", lcp) });
    report({ name: "CLS", value: Math.round(cls * 1000) / 1000, rating: rate("CLS", cls) });
    win.document.removeEventListener("visibilitychange", onHide);
  };
  win.document.addEventListener("visibilitychange", onHide);
  return () => { observers.forEach(o => o.disconnect()); win.document.removeEventListener("visibilitychange", onHide); };
}
