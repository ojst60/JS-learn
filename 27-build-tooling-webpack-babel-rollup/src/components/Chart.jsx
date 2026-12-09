// Loaded with import() → its own chunk, downloaded only when first rendered.
export default function Chart({ values }) {
  const max = Math.max(...values);
  return (
    <div style={{ display: "flex", gap: 4, alignItems: "flex-end", height: 60 }} aria-label="chart">
      {values.map((v, i) => <div key={i} style={{ width: 20, height: (v / max) * 60, background: "#0b57d0" }} />)}
    </div>
  );
}
