// Side effects (console, time): test with spies and injected clocks.
export function log(level, message) {
  const method = level === "error" ? "error" : level === "warn" ? "warn" : "log";
  console[method](`[${level}] ${message}`);
}

export function withTiming(fn, now = Date.now) {
  return (...args) => {
    const start = now();
    const result = fn(...args);
    return { result, ms: now() - start };
  };
}
