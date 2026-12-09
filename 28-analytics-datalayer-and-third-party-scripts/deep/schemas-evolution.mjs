// README §18: evolving event schemas without breaking producers or consumers, and TypeBox 0.34 → 1.x.
// Run: node deep/schemas-evolution.mjs   (from the topic folder)
import { Type } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import * as TB1 from "typebox";
import * as TB1Value from "typebox/value";
import { AddToCart } from "../src/schemas.js";

const out = (...a) => console.log(...a);

// ---------------------------------------------------------------- §18.1 classify a change
// Compares two object schemas (plain JSON Schema, which is what TypeBox produces) and says who breaks.
function classify(before, after) {
  const findings = [];
  const req = (s) => new Set(s.required ?? []);
  const [rb, ra] = [req(before), req(after)];
  const literals = (s) => (s?.anyOf ?? []).map((x) => x.const).filter((x) => x !== undefined);
  for (const key of new Set([...Object.keys(before.properties), ...Object.keys(after.properties)])) {
    const b = before.properties[key], a = after.properties[key];
    if (!b && a) findings.push([key, ra.has(key) ? "added, REQUIRED" : "added, optional", ra.has(key) ? "BREAKS existing producers (their events now fail validation)" : before.additionalProperties === false ? "compatible for old producers; but a validator still on the OLD schema rejects events that carry it" : "compatible: old events still valid, consumers may ignore it"]);
    else if (b && !a) findings.push([key, "removed", after.additionalProperties === false ? "BREAKS producers still sending it (unknown property) and consumers reading it" : "BREAKS consumers reading it"]);
    else if (b.type !== a.type) findings.push([key, `type ${b.type ?? "union"} → ${a.type ?? "union"}`, "BREAKS both sides"]);
    else if (literals(b).length || literals(a).length) {
      const gone = literals(b).filter((x) => !literals(a).includes(x)), added = literals(a).filter((x) => !literals(b).includes(x));
      if (gone.length) findings.push([key, `enum lost ${gone.join(", ")}`, "BREAKS producers sending the removed values"]);
      if (added.length) findings.push([key, `enum gained ${added.join(", ")}`, "breaks CONSUMERS that switch over every value (dashboards, exhaustive code)"]);
    }
    else if (b.const !== undefined && a.const !== undefined && b.const !== a.const) findings.push([key, `constant ${b.const} → ${a.const}`, key === "schemaVersion" ? "every producer must migrate: that is what a version bump announces" : "BREAKS both sides"]);
    else if (rb.has(key) !== ra.has(key)) findings.push([key, ra.has(key) ? "optional → required" : "required → optional", ra.has(key) ? "BREAKS producers that omit it" : "breaks consumers that assumed it is always present"]);
    else if (JSON.stringify(b) !== JSON.stringify(a)) findings.push([key, `constraints ${JSON.stringify(b).slice(0, 40)} → ${JSON.stringify(a).slice(0, 40)}`, "tighter limits break producers; looser ones can break consumers"]);
  }
  return findings;
}

out("--- §18.1 classifying a schema change ---");
const v3 = Type.Object({
  ...Object.fromEntries(Object.entries(AddToCart.properties).filter(([k]) => k !== "source")),
  schemaVersion: Type.Literal(3),
  currency: Type.Union([Type.Literal("USD"), Type.Literal("EUR"), Type.Literal("CAD"), Type.Literal("SEK")]),
  source: Type.Union([Type.Literal("product"), Type.Literal("catalog")]),
  listId: Type.String({ minLength: 1 }),
  experiment: Type.Optional(Type.String()),
}, { additionalProperties: false });
for (const [field, change, effect] of classify(AddToCart, v3)) out(`  ${field.padEnd(14)} ${change.padEnd(42)} ${effect}`);

out("\n--- §18.2 an old producer meets the new schema, and a migration ---");
const oldEvent = { event: "addToCart", schemaVersion: 2, timestamp: 1795000000000, sessionId: "session-0001", pageType: "product", sku: "123456789", price: 80, currency: "USD", quantity: 1, source: "recommendations" };
out(`  a producer still sending today's addToCart (schemaVersion 2): valid against the current schema = ${Value.Check(AddToCart, oldEvent)}`);
const errors = [...Value.Errors(v3, oldEvent)].map((e) => `${e.path} ${e.message}`);
out(`  the same event checked against v3: ${errors.length} errors: ${errors.join(" · ")}`);
const migrate = (e) => (e.schemaVersion === 2 ? { ...e, schemaVersion: 3, source: e.source === "recommendations" ? "catalog" : e.source, listId: e.listId ?? "unknown" } : e);
const migrated = migrate(oldEvent);
out(`  after an upgrade step in the data layer middleware: valid against v3 = ${Value.Check(v3, migrated)} (source "recommendations" → "catalog", listId defaulted)`);
const newEvent = { ...migrated, experiment: "free-delivery-banner" };
out(`  a v3 producer's event with the new optional "experiment" field, checked by a collector still on v2: valid = ${Value.Check(AddToCart, { ...oldEvent, experiment: "free-delivery-banner" })} (${[...Value.Errors(AddToCart, { ...oldEvent, experiment: "x" })].map((e) => `${e.path} ${e.message}`).join(" · ")})`);
void newEvent;
out("→ migrate at the edge (middleware, or the collector) instead of loosening the schema: the schema stays the contract, versions say which one.");

out("\n--- §18.3 TypeBox 0.34 (@sinclair/typebox) and TypeBox 1.x (package \"typebox\") ---");
{
  const T = TB1.Type ?? TB1;
  const V = TB1Value.Value ?? TB1Value;
  const old = Type.Object({ price: Type.Number({ minimum: 0 }), currency: Type.Union([Type.Literal("USD"), Type.Literal("EUR")]) }, { additionalProperties: false });
  const neu = T.Object({ price: T.Number({ minimum: 0 }), currency: T.Union([T.Literal("USD"), T.Literal("EUR")]) }, { additionalProperties: false });
  const bad = { price: -1, currency: "JPY", extra: true };
  const e034 = [...Value.Errors(old, bad)];
  const e1 = [...V.Errors(neu, bad)];
  out(`  0.34 errors (${e034.length}): ${e034.map((e) => `${e.path} "${e.message}"`).join(" · ")}`);
  out(`  1.x errors (${e1.length}):  ${e1.map((e) => `${e.instancePath ?? e.path ?? ""} "${e.message}"`).join(" · ")}`);
  out(`  error object keys: 0.34 [${Object.keys(e034[0]).join(", ")}] vs 1.x [${Object.keys(e1[0]).join(", ")}]`);
  out(`  Check agrees: 0.34 ${Value.Check(old, bad)} / 1.x ${V.Check(neu, bad)}; valid input: ${Value.Check(old, { price: 1, currency: "USD" })} / ${V.Check(neu, { price: 1, currency: "USD" })}`);
  const fmt034 = Type.String({ format: "email" });
  const fmt1 = T.String({ format: "email" });
  out(`  format "email" (no format registered): 0.34 accepts a@b.co ${Value.Check(fmt034, "a@b.co")}, "nope" ${Value.Check(fmt034, "nope")} · 1.x accepts a@b.co ${V.Check(fmt1, "a@b.co")}, "nope" ${V.Check(fmt1, "nope")}`);
  out("→ for these schemas validity is the same (but 1.x checks `format` out of the box, where 0.34 fails every unregistered format), while error paths, messages and counts change: dashboards and alerts keyed on validation");
  out("  messages (the failed-event thresholds) must be re-baselined when the data layer upgrades. 1.x is also published as ESM only.");
}
