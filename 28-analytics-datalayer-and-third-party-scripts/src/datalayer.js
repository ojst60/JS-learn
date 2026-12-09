// §2 A validating data layer: the single place application code reports what happened. It applies
// defaults, holds events while consent is undecided, runs middleware (enrichment, consent gating),
// validates against the event's schema, and hands the event to a "sink" (GTM's window.dataLayer, Mixpanel,
// a test array). Invalid events are NOT sent; they are reported with readable errors so they get fixed
// instead of silently poisoning data.
//
//   push(name, payload) → defaults → [not ready? queue] → middleware → strip undefined → validate → sink
//
// Middleware runs AFTER the queue on purpose: a consent decision made later must apply to events that were
// pushed earlier. (The first version ran middleware first; the consent check then dropped every undecided
// event before it could be queued. check.js caught it.)
import { Value } from "@sinclair/typebox/value";

export class DataLayerError extends Error {
  constructor(eventName, validationErrors) {
    super(`Event "${eventName}" is not valid: ${validationErrors.map(e => `${e.path || "/"} ${e.message}`).join("; ")}`);
    this.name = "DataLayerError";
    this.eventName = eventName;
    this.validationErrors = validationErrors;          // [{ path, message, value }] — consumers log this
  }
}

export function createDataLayer({ schemas, sink, defaults = () => ({}), middleware = [], onError = () => {} }) {
  const stats = { pushed: 0, sent: 0, failed: 0, queued: 0, dropped: 0 };
  const queue = [];
  let ready = true;                                     // false while waiting for consent

  function validate(eventName, event) {
    const schema = schemas[eventName];
    if (!schema) return [{ path: "/event", message: `Unknown event "${eventName}"`, value: eventName }];
    return [...Value.Errors(schema, event)].map(e => ({ path: e.path, message: e.message, value: e.value }));
  }

  function process(eventName, event) {
    // middleware: each may enrich, drop (return null) or replace the event
    for (const mw of middleware) {
      event = mw(event, eventName);
      if (event === null) { stats.dropped++; return { ok: false, dropped: true }; }
    }
    // strip undefined so "unknown" is ABSENT rather than present-with-undefined (absent passes Optional; undefined does not survive JSON anyway)
    event = Object.fromEntries(Object.entries(event).filter(([, v]) => v !== undefined));
    const errors = validate(eventName, event);
    if (errors.length) {
      stats.failed++;
      const err = new DataLayerError(eventName, errors);
      onError(err, event);
      return { ok: false, error: err };
    }
    sink.push(event);
    stats.sent++;
    return { ok: true, event };
  }

  return {
    push(eventName, payload = {}) {
      stats.pushed++;
      const schema = schemas[eventName];
      // defaults: app-level (timestamp, session, page type) then schema-level (TypeBox `default`)
      let event = { ...defaults(eventName), ...payload, event: eventName };
      if (schema) event = Value.Default(schema, event);
      // hold until the consent decision; essential events (errors, security) never wait
      if (!ready && event.consentCategory !== "essential") {
        queue.push([eventName, event]);
        stats.queued++;
        return { ok: true, queued: true };
      }
      return process(eventName, event);
    },
    setReady(value) {
      ready = value;
      if (ready) while (queue.length) process(...queue.shift());   // flush in order, through middleware, so a rejection drops them
    },
    clearQueue() { queue.length = 0; },
    get stats() { return { ...stats, pending: queue.length }; },
    validate,
  };
}

// A sink for tests and for inspecting what WOULD be sent
export function createMemorySink() {
  const events = [];
  return { events, push: e => events.push(e) };
}
