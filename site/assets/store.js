// Saved progress, the spaced-review schedule and learning statistics, shared by every page.
// Everything lives in localStorage under one key, so the learner can export it as one JSON file.
//
// Review schedule (a Leitner system): a missed item enters box 1 and is due again after 1 day. Each correct recall
// moves it up a box (due after 3, 7, 21, then 60 days); passing box 5 retires it. A miss sends it back to box 1.
// This is spaced retrieval: re-testing at growing intervals, which holds knowledge far longer than re-reading.
(function () {
  const KEY = "jslearn:v1";
  const DAY = 24 * 60 * 60 * 1000;
  const INTERVALS = [0, 1, 3, 7, 21, 60]; // days after an answer in box n
  let data;
  try { data = JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { data = {}; }
  data.__review ??= {};
  data.__attempts ??= {};
  const listeners = new Set();
  const persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private mode: nothing is kept */ }
    for (const fn of listeners) fn();
  };
  const now = () => Date.now();

  const Store = {
    get: (id) => data[id] ?? {},
    record(id, patch) { data[id] = { ...(data[id] ?? {}), ...patch, at: new Date().toISOString() }; persist(); },
    onChange(fn) { listeners.add(fn); },
    all: () => data,
    activityIds: () => Object.keys(data).filter((k) => !k.startsWith("__")),
    reset() { for (const k of Object.keys(data)) delete data[k]; data.__review = {}; data.__attempts = {}; persist(); },

    // ------------------------------------------------ attempts: every graded try, for accuracy statistics
    attempt(id, ok, kind) {
      (data.__attempts[id] ??= []).push({ ok: !!ok, kind, at: now() });
      persist();
    },
    attempts: (id) => data.__attempts[id] ?? [],

    // ------------------------------------------------ review queue
    // Called after every graded answer. `firstTime` answers only enqueue on a miss; queued items move up or down.
    schedule(id, ok, { kind, partial = false } = {}) {
      const item = data.__review[id];
      if (!item) {
        if (ok) return;                                 // first answer correct: nothing to review
        data.__review[id] = { id, kind, box: partial ? 2 : 1, lapses: 1, due: now() + INTERVALS[partial ? 2 : 1] * DAY, history: [{ at: now(), ok: false }] };
      } else {
        item.history.push({ at: now(), ok: !!ok });
        if (ok) {
          item.box += 1;
          if (item.box >= INTERVALS.length) { item.retired = true; item.due = Infinity; }
          else item.due = now() + INTERVALS[item.box] * DAY;
        } else {
          item.box = 1;
          item.lapses += 1;
          item.retired = false;
          item.due = now() + INTERVALS[1] * DAY;
        }
      }
      persist();
    },
    // The learner judged a near-miss as "mostly right": a fresh miss comes back after 3 days instead of 1.
    markPartial(id) {
      const item = data.__review[id];
      if (item && item.box === 1 && item.history.length === 1) { item.box = 2; item.due = now() + INTERVALS[2] * DAY; persist(); }
    },
    reviewItem: (id) => data.__review[id],
    reviewItems: () => Object.values(data.__review),
    dueItems: (at = now()) => Object.values(data.__review).filter((r) => !r.retired && r.due <= at),
    // For testing and for "study ahead": make every queued item due now.
    makeAllDue() { for (const r of Object.values(data.__review)) if (!r.retired) r.due = now(); persist(); },

    // ------------------------------------------------ statistics
    // First-try accuracy per section: did the first graded attempt of each activity succeed?
    sectionStats(topic) {
      const out = {};
      for (const [id, list] of Object.entries(data.__attempts)) {
        const [t, section] = id.split(":");
        if (t !== topic || !list.length) continue;
        const s = (out[section] ??= { tried: 0, firstTry: 0 });
        s.tried += 1;
        if (list[0].ok) s.firstTry += 1;
      }
      return out;
    },
  };
  window.JsStore = Store;
})();
