// Loaded lazily by LazyChart.jsx: in the browser build this becomes a separate chunk
// that is only downloaded when first rendered.
export default function Chart({ values }) {
  const max = Math.max(...values);
  return (
    <div className="chart" aria-label="bar chart">
      {values.map((v, i) => (
        <div key={i} className="bar" style={{ height: `${(v / max) * 60}px` }} title={String(v)} />
      ))}
    </div>
  );
}
