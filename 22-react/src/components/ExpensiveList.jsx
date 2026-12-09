import { memo, useCallback, useMemo, useState } from "react";

export const renderCounts = { Row: 0 };     // exposed for the checks

// §11 memo: skip re-rendering when props are shallowly equal
const Row = memo(function Row({ item, onSelect }) {
  renderCounts.Row++;
  return (
    <li>
      <button onClick={() => onSelect(item.id)}>{item.name}</button>
    </li>
  );
});

function slowFilter(items, query) {
  const start = performance.now();
  while (performance.now() - start < 2) { /* simulate expensive work */ }
  return items.filter(i => i.name.toLowerCase().includes(query.toLowerCase()));
}

// Hoisted: a default `items = [...]` in the parameter list would be a NEW array every render,
// which changes useMemo's dependencies every time and defeats the memoization.
const defaultItems = Array.from({ length: 30 }, (_, i) => ({ id: i, name: `Item ${i}` }));

export function ExpensiveList({ items = defaultItems }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);

  const filtered = useMemo(() => slowFilter(items, query), [items, query]);   // recomputed only when inputs change
  const onSelect = useCallback(id => setSelected(id), []);                      // stable function identity for memo(Row)

  return (
    <div>
      <input aria-label="filter" value={query} onChange={e => setQuery(e.target.value)} placeholder="filter" />
      <p>{`selected: ${selected ?? "none"} · showing ${filtered.length}`}</p>
      <ul className="columns">
        {filtered.map(i => <Row key={i.id} item={i} onSelect={onSelect} />)}
      </ul>
    </div>
  );
}
