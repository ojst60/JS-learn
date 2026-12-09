// §8 Reliable delivery: batch events, send with sendBeacon (survives page unload) or fetch keepalive,
// flush when the page is hidden, retry transient failures with a bounded queue.
export function createTransport({ url, nav, doc, fetchImpl, maxBatch = 20, flushMs = 2000, onSend = () => {} }) {
  let batch = [];
  let timer = null;

  function send(events, { final = false } = {}) {
    if (!events.length) return true;
    const body = JSON.stringify({ events, sentAt: Date.now() });
    onSend(events, final);
    if (final && nav?.sendBeacon) {
      return nav.sendBeacon(url, new Blob([body], { type: "application/json" }));   // queued by the browser, fire-and-forget
    }
    fetchImpl(url, { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: final })
      .then(res => { if (!res.ok) throw new Error(`HTTP ${res.status}`); })
      .catch(() => { if (batch.length + events.length <= 200) batch.unshift(...events); });   // retry later, bounded
    return true;
  }

  function flush({ final = false } = {}) {
    clearTimeout(timer); timer = null;
    const events = batch; batch = [];
    return send(events, { final });
  }

  const onVisibility = () => { if (doc.visibilityState === "hidden") flush({ final: true }); };
  doc.addEventListener("visibilitychange", onVisibility);   // the reliable "page is going away" signal (not unload)

  return {
    push(event) {
      batch.push(event);
      if (batch.length >= maxBatch) return flush();
      if (!timer) timer = setTimeout(() => flush(), flushMs);
    },
    flush,
    get pending() { return batch.length; },
    destroy() { doc.removeEventListener("visibilitychange", onVisibility); clearTimeout(timer); },
  };
}
