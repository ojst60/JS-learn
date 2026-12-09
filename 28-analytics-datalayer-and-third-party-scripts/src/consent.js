// §5 Consent: no analytics or marketing tags before the user has decided. State is persisted so the
// banner isn't shown on every page, and listeners (the data layer, tag loaders) react to changes.
const CATEGORIES = ["analytics", "marketing"];

export function createConsent({ storage, key = "consent-v1", now = () => Date.now() } = {}) {
  const listeners = new Set();
  let state = load();

  function load() {
    try {
      const raw = storage?.getItem(key);
      return raw ? JSON.parse(raw) : { status: "unknown", analytics: false, marketing: false, updatedAt: null };
    } catch {
      return { status: "unknown", analytics: false, marketing: false, updatedAt: null };
    }
  }
  function save(next) {
    state = { ...next, updatedAt: now() };
    try { storage?.setItem(key, JSON.stringify(state)); } catch { /* private mode / quota: keep in memory */ }
    listeners.forEach(fn => fn(state));
  }

  return {
    get state() { return state; },
    isGranted(category) {
      if (!CATEGORIES.includes(category)) throw new Error(`unknown consent category ${category}`);
      return state.status === "decided" && state[category] === true;
    },
    acceptAll() { save({ status: "decided", analytics: true, marketing: true }); },
    rejectAll() { save({ status: "decided", analytics: false, marketing: false }); },
    set(choices) { save({ status: "decided", analytics: !!choices.analytics, marketing: !!choices.marketing }); },
    reset() { save({ status: "unknown", analytics: false, marketing: false }); },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

// Middleware for the data layer: drop events that need a category the user hasn't granted,
// but let "essential" events through. Mark events with `consentCategory`; default analytics.
export function consentMiddleware(consent) {
  return (event) => {
    const category = event.consentCategory ?? "analytics";
    delete event.consentCategory;
    if (category === "essential") return event;
    return consent.isGranted(category) ? event : null;
  };
}
